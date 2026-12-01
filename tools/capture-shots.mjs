import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const artifacts = resolve(root, '.artifacts');
const shotsDir = resolve(root, 'screenshots');
const profile = resolve(root, `.capture-${process.pid}`);
const chromeBin = process.env.CHROME_BIN ?? '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const localOrigin = 'http://127.0.0.1:8080';
const scenes = [
  ['1-dusk-siege.jpg', 'dusk'], ['2-day-build.jpg', 'day'],
  ['3-night-fight.jpg', 'night'], ['4-fog-dawn.jpg', 'dawn'],
];
const available = () => Number(readFileSync('/proc/meminfo', 'utf8').match(/^MemAvailable:\s+(\d+)/m)?.[1] ?? 0);
const pause = ms => new Promise(done => setTimeout(done, ms));
assert(available() >= 500 * 1024, 'Need 500 MiB available before launching Chrome.');
mkdirSync(artifacts, { recursive: true });
mkdirSync(shotsDir, { recursive: true });
// Import the same server used by `node serve.ts`, keeping one Node process.
const { server } = await import('../serve.ts');
if (!server.listening) await new Promise((done, fail) => { server.once('listening', done); server.once('error', fail); });
let chrome, socket, guard;
let minAvailable = available();
let stderr = '';
const failures = [], external = [], errors = [];
const report = [];
try {
  chrome = spawn(chromeBin, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--disable-background-networking', '--disable-component-update', '--disable-default-apps',
    '--disable-extensions', '--disable-sync', '--no-first-run', '--no-proxy-server',
    '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0',
    `--user-data-dir=${profile}`, '--window-size=1280,800', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  chrome.stderr.on('data', bytes => { stderr = (stderr + bytes.toString()).slice(-5000); });
  guard = setInterval(() => {
    minAvailable = Math.min(minAvailable, available());
    if (minAvailable < 400 * 1024) { errors.push('RAM below 400 MiB'); chrome.kill('SIGTERM'); socket?.close(); }
  }, 300);
  const portFile = resolve(profile, 'DevToolsActivePort');
  let port;
  for (let attempt = 0; attempt < 120 && !port; attempt++) {
    try { port = Number(readFileSync(portFile, 'utf8').split('\n')[0]); } catch {}
    if (chrome.exitCode !== null) throw new Error(`Chrome exited: ${stderr}`);
    if (!port) await pause(100);
  }
  assert(port, `Chrome debugging port unavailable: ${stderr}`);
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = targets.find(target => target.type === 'page');
  assert(page, 'Missing Chrome page target.');
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = fail; });
  let sequence = 0;
  const pending = new Map();
  socket.onmessage = ({ data }) => {
    const packet = JSON.parse(data);
    if (packet.id) {
      const task = pending.get(packet.id);
      if (!task) return;
      clearTimeout(task.timer); pending.delete(packet.id);
      if (packet.error) task.fail(new Error(packet.error.message)); else task.done(packet.result);
      return;
    }
    const event = packet.params;
    if (packet.method === 'Fetch.requestPaused') {
      const local = event.request.url.startsWith(`${localOrigin}/`);
      const method = local ? 'Fetch.continueRequest' : 'Fetch.failRequest';
      const params = local ? { requestId: event.requestId } : { requestId: event.requestId, errorReason: 'BlockedByClient' };
      command(method, params).catch(error => errors.push(error.message));
    }
    if (packet.method === 'Runtime.exceptionThrown') errors.push(event.exceptionDetails.text);
    if (packet.method === 'Runtime.consoleAPICalled' && event.type === 'error') errors.push(event.args.map(arg => arg.value ?? arg.description).join(' '));
    if (packet.method === 'Network.loadingFailed') failures.push(event.errorText);
    if (packet.method === 'Network.responseReceived' && event.response.status >= 400) failures.push(`${event.response.status} ${event.response.url}`);
    if (packet.method === 'Network.requestWillBeSent' && /^https?:/.test(event.request.url) && !event.request.url.startsWith(`${localOrigin}/`)) external.push(event.request.url);
  };
  const command = (method, params = {}) => new Promise((done, fail) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); fail(new Error(`CDP timeout: ${method}`)); }, 10000);
    pending.set(id, { done, fail, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expression => {
    const result = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    assert(!result.exceptionDetails, JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  await Promise.all(['Page.enable', 'Runtime.enable', 'Network.enable'].map(method => command(method)));
  await command('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  // Refuse external traffic, rather than depending on an available internet link.
  await command('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
  for (const [filename, scene] of scenes) {
    await command('Page.navigate', { url: `${localOrigin}/?shot=${scene}&seed=617204&capture=1` });
    let ready = false;
    for (let attempt = 0; attempt < 80 && !ready; attempt++) {
      await pause(50);
      ready = await evaluate('window.__shotReady === true');
    }
    assert(ready, `${scene}: __shotReady timeout`);
    const state = await evaluate('(()=>{const s=window.__game.state();return {scene:s.shotScene,tick:s.tick,health:s.health,hunger:s.hunger,peat:s.peat,kits:s.wallKit,walls:s.world.walls.length,wraith:s.wraith?.phase??null,ended:s.ended,ready:window.__shotReady}})()');
    assert.equal(state.scene, scene);
    if (scene === 'dusk') assert.equal(state.wraith, 'tell');
    if (scene === 'dawn') assert.equal(state.ended, 'survived');
    const result = await command('Page.captureScreenshot', { format: 'jpeg', quality: 86, fromSurface: true, captureBeyondViewport: false });
    const bytes = Buffer.from(result.data, 'base64');
    assert(bytes.length < 256 * 1024, `${filename}: image exceeds 256 KiB.`);
    writeFileSync(resolve(shotsDir, filename), bytes);
    report.push({ filename, bytes: bytes.length, ...state });
  }
  assert.equal(errors.length, 0, `Console/runtime errors: ${errors.join('; ')}`);
  assert.equal(external.length, 0, `External requests: ${external.join('; ')}`);
  assert.equal(failures.length, 0, `Failed requests: ${failures.join('; ')}`);
  const summary = { width: 1280, height: 800, minAvailableKiB: minAvailable, external, failures, errors, scenes: report };
  writeFileSync(resolve(artifacts, 'capture-report.json'), JSON.stringify(summary, null, 2) + '\n');
  process.stdout.write(JSON.stringify(summary, null, 2) + '\n');
} catch (error) {
  process.stderr.write(`${error.stack ?? error}\n`); process.exitCode = 1;
} finally {
  clearInterval(guard);
  socket?.close();
  if (chrome && chrome.exitCode === null) {
    const exited = new Promise(done => chrome.once('exit', done));
    chrome.kill('SIGTERM');
    await Promise.race([exited, pause(2000)]);
    if (chrome.exitCode === null) { chrome.kill('SIGKILL'); await exited; }
  }
  await new Promise(done => server.close(done));
  rmSync(profile, { recursive: true, force: true });
}
