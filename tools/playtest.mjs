import { spawn } from 'node:child_process';
import { createServer, request } from 'node:http';
import { readFileSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../game/', import.meta.url)));
const chromePath = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const profile = fileURLToPath(new URL(`../.capture-playtest-${process.pid}`, import.meta.url));
let chromeStderr = '';
const contentTypes = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
function availableKb() {
  const text = readFileSync('/proc/meminfo', 'utf8');
  return Number(text.match(/^MemAvailable:\s+(\d+)/m)?.[1] ?? 0);
}
if (availableKb() < 500 * 1024) throw new Error('Headless Chrome requires at least 500 MB MemAvailable before launch.');
const server = createServer(async (request, response) => {
  try {
    const name = new URL(request.url ?? '/', 'http://localhost').pathname.replace(/^\/+/, '') || 'index.html';
    const path = resolve(root, decodeURIComponent(name));
    if (path !== root && !path.startsWith(root + sep)) throw new Error('path outside game');
    response.writeHead(200, { 'content-type': contentTypes[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    response.end(await readFile(path));
  } catch {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); response.end('Not found');
  }
});

const chrome = spawn(chromePath, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--disable-background-networking',
  '--disable-default-apps', '--disable-extensions', '--disable-sync', '--no-first-run', '--no-default-browser-check', '--no-proxy-server',
  '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=9228', '--remote-allow-origins=*', `--user-data-dir=${profile}`, '--window-size=960,600', 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });
chrome.stderr.setEncoding('utf8'); chrome.stderr.on('data', chunk => chromeStderr = (chromeStderr + chunk).slice(-4000));
const ramGuard = setInterval(() => {
  if (availableKb() < 400 * 1024) {
    process.stderr.write('PLAYTEST STOPPED: MemAvailable fell below 400 MB with Chrome running.\n');
    chrome.kill('SIGTERM'); socket?.close(); server.close(); process.exit(2);
  }
}, 700);
ramGuard.unref();

let socket;
try {
  await new Promise((resolveListen, reject) => {
    server.once('error', reject); server.listen(8080, '127.0.0.1', resolveListen);
  });
  const browser = await waitFor(async () => {
    try { return await getJson('http://127.0.0.1:9228/json/version'); }
    catch (error) {
      if (chrome.exitCode !== null) throw new Error(`Chrome exited ${chrome.exitCode}: ${chromeStderr || error.message}`);
      return null;
    }
  }, 12000);
  const pages = await getJson('http://127.0.0.1:9228/json/list');
  const page = pages.find(item => item.type === 'page');
  if (!page) throw new Error('Chrome has no page target');
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolveOpen, reject) => { socket.addEventListener('open', resolveOpen, { once: true }); socket.addEventListener('error', reject, { once: true }); });
  let nextId = 0;
  const pending = new Map();
  const listeners = new Map();
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const waiter = pending.get(message.id); pending.delete(message.id);
      if (message.error) waiter?.reject(new Error(message.error.message)); else waiter?.resolve(message.result);
    } else for (const handler of listeners.get(message.method) ?? []) handler(message.params);
  });
  const call = (method, params = {}) => new Promise((resolveCall, rejectCall) => {
    const id = ++nextId; pending.set(id, { resolve: resolveCall, reject: rejectCall }); socket.send(JSON.stringify({ id, method, params }));
  });
  const listen = (method, fn) => listeners.set(method, [...(listeners.get(method) ?? []), fn]);
  const externalRequests = [];
  const failedRequests = [];
  const consoleErrors = [];
  listen('Network.requestWillBeSent', event => {
    if (event.request.url.startsWith('http') && !event.request.url.startsWith('http://127.0.0.1:8080/')) externalRequests.push(event.request.url);
  });
  listen('Network.loadingFailed', event => failedRequests.push(event.errorText));
  listen('Runtime.exceptionThrown', event => consoleErrors.push(event.exceptionDetails.text));
  listen('Runtime.consoleAPICalled', event => { if (event.type === 'error') consoleErrors.push(event.args.map(arg => arg.value ?? arg.description).join(' ')); });
  await Promise.all([call('Page.enable'), call('Runtime.enable'), call('Network.enable')]);
  await call('Emulation.setDeviceMetricsOverride', { width: 960, height: 600, deviceScaleFactor: 1, mobile: false });
  await call('Page.navigate', { url: 'http://127.0.0.1:8080/' });
  await sleep(450);
  const evaluate = async expression => {
    const result = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    return result.result.value;
  };
  const defaultState = await evaluate('({title:document.title,shot:window.__game?.shotMode(),tick:window.__game?.state().tick})');
  assert(defaultState.title === 'Kindlebog' && defaultState.shot === false && defaultState.tick > 0, `default page did not start: ${JSON.stringify(defaultState)}`);
  const distinctPixels = await evaluate('(()=>{const d=document.querySelector("canvas").getContext("2d").getImageData(0,0,960,600).data;const s=new Set();for(let i=0;i<d.length;i+=2400)s.add(`${d[i]},${d[i+1]},${d[i+2]}`);return s.size})()');
  assert(distinctPixels > 40, `canvas looks blank (${distinctPixels} sampled colors)`);

  await call('Page.navigate', { url: 'http://127.0.0.1:8080/?shot=dusk&seed=1' });
  await sleep(250);
  const peatPoint = await evaluate('(()=>{const s=window.__game.state(),p=s.world.player,n=s.world.nodes.filter(n=>n.kind==="peat"&&!n.taken).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];return {x:480+n.x-p.x,y:300+n.y-p.y,peat:s.peat}})()');
  await click(peatPoint.x, peatPoint.y, 'left'); await sleep(60);
  const gatheredPeat = await evaluate('window.__game.state().peat');
  assert(gatheredPeat === peatPoint.peat + 2, `peat gathering failed (${peatPoint.peat} -> ${gatheredPeat})`);

  const beforeMove = await evaluate('window.__game.state().world.player.y');
  await key('s', true); await sleep(420); await key('s', false); await sleep(60);
  const afterMove = await evaluate('window.__game.state().world.player.y');
  assert(afterMove - beforeMove > 25, `WASD did not move player (${beforeMove} -> ${afterMove})`);

  await evaluate('window.__game.state().hunger = 40');
  const berryPoint = await evaluate('(()=>{const s=window.__game.state(),p=s.world.player,n=s.world.nodes.filter(n=>n.kind==="berry"&&!n.taken).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];return {x:480+n.x-p.x,y:300+n.y-p.y,berries:s.berries,hunger:s.hunger}})()');
  await click(berryPoint.x, berryPoint.y, 'left'); await sleep(60);
  const gatheredBerry = await evaluate('window.__game.state().berries');
  assert(gatheredBerry === berryPoint.berries + 1, `berry gathering failed (${berryPoint.berries} -> ${gatheredBerry})`);
  await key('2', true); await key('2', false); await sleep(50);
  const fed = await evaluate('({hunger:window.__game.state().hunger,berries:window.__game.state().berries})');
  assert(fed.hunger > berryPoint.hunger && fed.berries === berryPoint.berries, `berry did not restore hunger: ${JSON.stringify(fed)}`);

  const kitsBeforeCraft = await evaluate('window.__game.state().wallKit');
  await key('c', true); await key('c', false); await sleep(60);
  const crafted = await evaluate('({peat:window.__game.state().peat,kits:window.__game.state().wallKit})');
  assert(crafted.kits === kitsBeforeCraft + 1 && crafted.peat === gatheredPeat - 3, `wall recipe failed: ${JSON.stringify(crafted)}`);
  const buildPoint = await evaluate('(()=>{const s=window.__game.state(),p=s.world.player,a=[];for(let x=Math.round(p.x/32)*32-64;x<=p.x+64;x+=32)for(let y=Math.round(p.y/32)*32-64;y<=p.y+64;y+=32){const d=Math.hypot(x-p.x,y-p.y),free=s.world.walls.every(w=>Math.hypot(x-w.x,y-w.y)>=36);if(d<42&&d>0&&d<=145&&free)a.push({x,y,d})}a.sort((u,v)=>u.d-v.d);const q=a[0];return q&&{x:480+q.x-p.x,y:300+q.y-p.y,walls:s.world.walls.length}})()');
  assert(buildPoint, 'no free nearby sod-wall placement point');
  await click(buildPoint.x, buildPoint.y, 'right'); await sleep(60);
  const built = await evaluate('({walls:window.__game.state().world.walls.length,kits:window.__game.state().wallKit})');
  assert(built.walls === buildPoint.walls + 1 && built.kits === kitsBeforeCraft, `wall placement failed: ${JSON.stringify({ before: buildPoint, after: built })}`);
  await key('f', true); await key('f', false); await sleep(40);
  const flare = await evaluate('({peat:window.__game.state().peat,ticks:window.__game.state().flareTicks})');
  assert(flare.peat === crafted.peat - 1 && flare.ticks > 0, `flare did not spend peat: ${JSON.stringify(flare)}`);

  const sawTelegraph = await waitFor(async () => evaluate('window.__game.state().wraith?.phase === "tell"'), 7000);
  assert(sawTelegraph, 'wraith telegraph never appeared');
  const survived = await waitFor(async () => evaluate('window.__game.state().ended'), 23000);
  assert(survived === 'survived', `night did not end in survival (${survived})`);

  await call('Page.navigate', { url: 'http://127.0.0.1:8080/?shot=death&seed=1' });
  await sleep(250);
  const death = await waitFor(async () => evaluate('window.__game.state().ended'), 7000);
  assert(death === 'death', `wraith death route failed (${death})`);
  await key('r', true); await key('r', false); await sleep(100);
  const restarted = await evaluate('({ended:window.__game.state().ended,tick:window.__game.state().tick,health:window.__game.state().health})');
  assert(restarted.ended === '' && restarted.tick < 15 && restarted.health === 100, `restart failed: ${JSON.stringify(restarted)}`);

  await sleep(120);
  assert(externalRequests.length === 0, `external requests: ${externalRequests.join(', ')}`);
  assert(failedRequests.length === 0, `failed requests: ${failedRequests.join(', ')}`);
  assert(consoleErrors.length === 0, `browser errors: ${consoleErrors.join(' | ')}`);
  process.stdout.write(JSON.stringify({ browser: browser.Browser, defaultState, distinctPixels, movement: afterMove - beforeMove, peat: gatheredPeat, berries: gatheredBerry, fed, crafted, built, flare, sawTelegraph, survived, death, restarted, externalRequests, failedRequests, consoleErrors }, null, 2) + '\n');

  async function click(x, y, button) {
    await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, buttons: 0 });
    await call('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button, buttons: button === 'right' ? 2 : 1, clickCount: 1 });
    await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button, buttons: 0, clickCount: 1 });
  }
  async function key(name, down) {
    const code = name === '2' ? 'Digit2' : `Key${name.toUpperCase()}`;
    await call('Input.dispatchKeyEvent', { type: down ? 'keyDown' : 'keyUp', key: name, code, windowsVirtualKeyCode: name.toUpperCase().charCodeAt(0) });
  }
} catch (error) {
  process.stderr.write(`PLAYTEST FAILED: ${error.stack ?? error}\n`);
  process.exitCode = 1;
} finally {
  clearInterval(ramGuard);
  socket?.close();
  const exited = new Promise(done => chrome.once('exit', done));
  if (chrome.exitCode === null) { chrome.kill('SIGTERM'); await exited; }
  await new Promise(done => server.close(done));
  rmSync(profile, { recursive: true, force: true });
}

function assert(condition, message) { if (!condition) throw new Error(message); }
function sleep(ms) { return new Promise(resolveSleep => setTimeout(resolveSleep, ms)); }
function getJson(url) {
  return new Promise((resolveJson, rejectJson) => {
    const req = request(url, response => {
      if (response.statusCode !== 200) { response.resume(); rejectJson(new Error(`HTTP ${response.statusCode} from local Chrome`)); return; }
      let body = '';
      response.setEncoding('utf8'); response.on('data', chunk => body += chunk);
      response.on('end', () => { try { resolveJson(JSON.parse(body)); } catch (error) { rejectJson(error); } });
    });
    req.once('error', rejectJson); req.end();
  });
}
async function waitFor(check, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) { const value = await check(); if (value) return value; await sleep(120); }
  return false;
}
