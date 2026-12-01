import { DAY_TICKS, FLARE_COST, SEED, START_PEAT, WALL_COST } from './config.js';
import { makeWorld } from './world.js';

export function newGame(seed = SEED) {
  const world = makeWorld(seed);
  return {
    world, tick: 0, health: 100, hunger: 100, peat: START_PEAT, berries: 0,
    wallKit: 0, flareTicks: 0, nightCount: 0, ended: '', notice: 'Gather peat. Save some for the night.', noticeTicks: 240,
    wraith: null, playerSpeed: 3.1, attackFlash: 0,
  };
}

export function say(state, message, frames = 150) {
  state.notice = message;
  state.noticeTicks = frames;
}

export function setFlare(state) {
  if (state.ended) return;
  if (state.flareTicks > 0) {
    state.flareTicks = 0;
    say(state, 'The peat flare gutters out.');
  } else if (state.peat >= FLARE_COST) {
    state.peat -= FLARE_COST;
    state.flareTicks = 480;
    say(state, 'PEAT -1 · Flare lit for 8 seconds.');
  } else say(state, 'Need 1 peat to light the flare.');
}

export function craftWall(state) {
  if (state.ended) return;
  if (state.peat < WALL_COST) {
    say(state, `Need ${WALL_COST} peat for a sod wall.`);
    return;
  }
  state.peat -= WALL_COST;
  state.wallKit++;
  say(state, `Crafted sod wall · PEAT -${WALL_COST}.`);
}

export function buildWall(state, x, y) {
  if (state.ended) return;
  const p = state.world.player;
  const dx = Math.round(x / 32) * 32, dy = Math.round(y / 32) * 32;
  if (Math.hypot(p.x - dx, p.y - dy) > 145) return say(state, 'Move closer to place the sod wall.');
  if (!state.wallKit) return say(state, 'Craft a sod wall first · press C.');
  if (state.world.walls.some(w => Math.hypot(w.x - dx, w.y - dy) < 36)) return say(state, 'There is already a wall there.');
  state.world.walls.push({ x: dx, y: dy, hp: 3 });
  state.wallKit--;
  say(state, 'Sod wall placed. The peat is now defense.');
}

export function gather(state, x, y) {
  if (state.ended) return;
  const p = state.world.player;
  if (Math.hypot(p.x - x, p.y - y) > 115) return say(state, 'Move closer to gather.');
  const node = state.world.nodes.find(n => !n.taken && Math.hypot(n.x - x, n.y - y) < n.r + 15);
  if (!node) return say(state, 'Nothing to gather here.');
  node.taken = true;
  if (node.kind === 'berry') {
    state.berries++;
    const restored = Math.min(34, 100 - state.hunger);
    state.hunger = Math.min(100, state.hunger + 34);
    say(state, `Bog berries +1 · HUNGER +${restored}.`);
  } else {
    state.peat += 2;
    say(state, 'Peat +2 · fuel, walls, or both.');
  }
}

export function eatBerry(state) {
  if (state.ended) return;
  if (state.berries < 1) return say(state, 'Gather bog berries first.');
  if (state.hunger >= 96) return say(state, 'You are not hungry yet.');
  state.berries--;
  state.hunger = Math.min(100, state.hunger + 38);
  say(state, 'Bog berries eaten · HUNGER +38.');
}

export function advance(state, frames = 1) {
  if (state.ended) return;
  for (let i = 0; i < frames; i++) {
    state.tick++;
    if (state.noticeTicks > 0) state.noticeTicks--;
    if (state.attackFlash > 0) state.attackFlash--;
    if (state.flareTicks > 0 && --state.flareTicks === 0) say(state, 'The peat flare dies.');
    if (state.tick % 60 === 0 && state.hunger > 0) state.hunger = Math.max(0, state.hunger - 1);
    if (state.tick % 60 === 0 && state.hunger === 0) state.health = Math.max(0, state.health - 2);
    if (state.health <= 0) state.ended = 'death';
    const phase = state.tick % (DAY_TICKS * 2);
    if (state.tick > 0 && phase === DAY_TICKS) {
      state.nightCount++;
      say(state, 'NIGHTFALL · Keep the wraith away until dawn.', 240);
    }
    if (state.nightCount > 0 && state.tick > 0 && phase === 0) {
      state.ended = 'survived';
      say(state, 'DAWN · You survived the night.', 999999);
    }
  }
}

export function restart(state) {
  const fresh = newGame(state.world.seed ?? SEED);
  Object.keys(state).forEach(key => delete state[key]);
  Object.assign(state, fresh);
}
