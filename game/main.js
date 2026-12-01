import { H, W, SEED, screenToWorld } from './config.js';
import { Input } from './input.js';
import { render } from './render.js';
import { applyShot } from './shots.js';
import { advance, buildWall, craftWall, eatBerry, gather, newGame, restart, setFlare, say } from './survival.js';
import { clampPlayer } from './world.js';
import { updateWraith } from './encounters.js';

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d', { alpha: false });
canvas.width = W; canvas.height = H;
const shotParams = new URLSearchParams(location.search);
const selectedSeed = Number(shotParams.get('seed') ?? SEED);
let state = newGame(Number.isSafeInteger(selectedSeed) ? selectedSeed : SEED);
const shotMode = applyShot(state, shotParams);
const input = new Input(canvas, action);
const captureFrame = shotMode && shotParams.get('capture') === '1';
if (captureFrame) { input.pointer.x = 576; input.pointer.y = 260; }
let lastTime = performance.now(), accumulator = 0;

function action(event) {
  if (event.type === 'key') {
    if (event.key === 'c') craftWall(state);
    if (event.key === 'f') setFlare(state);
    if (event.key === '2') eatBerry(state);
    if (event.key === 'r') { restart(state); say(state, 'A fresh night. Make the peat count.'); }
  } else if (event.type === 'gather' || event.type === 'build') {
    const target = screenToWorld(state.world, event.x, event.y);
    state.world.lastPointer = target;
    if (event.type === 'gather') gather(state, target.x, target.y);
    else buildWall(state, target.x, target.y);
  }
}

function step() {
  if (!state.ended && !captureFrame) {
    const move = input.movement();
    const player = state.world.player;
    const spd = state.playerSpeed;
    const oldX = player.x, oldY = player.y;
    player.x += move.x * spd; player.y += move.y * spd;
    if (state.world.walls.some(w => Math.hypot(w.x - player.x, w.y - oldY) < player.r + 18)) player.x = oldX;
    if (state.world.walls.some(w => Math.hypot(w.x - player.x, w.y - player.y) < player.r + 18)) player.y = oldY;
    clampPlayer(state.world);
    advance(state);
    updateWraith(state);
  }
}

function frame(now) {
  const delta = Math.min(100, now - lastTime);
  lastTime = now;
  accumulator += delta;
  const quantum = 1000 / 60;
  let catchup = 0;
  while (accumulator >= quantum && catchup < 6) {
    step(); accumulator -= quantum; catchup++;
  }
  const p = state.world.player;
  state.world.lastPointer = screenToWorld(state.world, input.pointer.x, input.pointer.y);
  render(ctx, state, canvas);
  window.__shotReady = true;
  if (!captureFrame) requestAnimationFrame(frame);
}

window.__game = { state: () => state, shotMode: () => shotMode, input };
window.__shotReady = false;
requestAnimationFrame(frame);
