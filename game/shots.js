import { DAY_TICKS } from './config.js';

// Scene starts are fixed so visual checks are repeatable and use the playable game state.
export function applyShot(state, params) {
  const scene = params.get('shot');
  if (!scene) return false;
  const p = state.world.player;
  if (scene === 'dusk') {
    state.tick = DAY_TICKS - 110;
    state.peat = 4; state.berries = 1; state.hunger = 30;
    state.world.walls.push({ x: p.x + 88, y: p.y + 18, hp: 3 });
    const peat = state.world.nodes.find(n => n.kind === 'peat' && !n.taken);
    if (peat) { peat.x = p.x - 112; peat.y = p.y + 32; }
    const berry = state.world.nodes.find(n => n.kind === 'berry' && !n.taken);
    if (berry) { berry.x = p.x + 119; berry.y = p.y + 54; }
  } else if (scene === 'night') {
    state.tick = DAY_TICKS + 360;
    state.peat = 3; state.health = 78; state.hunger = 54;
    state.world.walls.push({ x: p.x + 60, y: p.y + 5, hp: 2 });
    state.flareTicks = 120;
  } else if (scene === 'dawn') {
    state.tick = DAY_TICKS * 2 - 70; state.nightCount = 1;
    state.peat = 2; state.health = 92; state.hunger = 42;
    state.world.walls.push({ x: p.x + 60, y: p.y + 5, hp: 1 });
  } else if (scene === 'death') {
    state.tick = DAY_TICKS + 440; state.peat = 0; state.health = 20; state.hunger = 42;
  } else return false;
  return true;
}
