import { DAY_TICKS } from './config.js';
import { advance, buildWall, craftWall, gather, say, setFlare } from './survival.js';
import { updateWraith } from './encounters.js';

// Each exhibition scene plays the same gather, craft, defense and night rules.
// Nodes are staged around the spawn, then consumed through the normal actions.
export function applyShot(state, params) {
  const scene = params.get('shot');
  if (!['day', 'dusk', 'night', 'dawn', 'death'].includes(scene)) return false;
  if (scene === 'death') {
    state.tick = DAY_TICKS + 440; state.health = 20; state.peat = 0;
    return true;
  }
  const p = state.world.player;
  const deposits = state.world.nodes.filter(node => node.kind === 'peat');
  for (const node of deposits.slice(0, 6)) {
    node.x = p.x - 80; node.y = p.y + 40;
    gather(state, node.x, node.y);
  }
  const displayNode = deposits[6];
  if (displayNode) { displayNode.x = p.x - 100; displayNode.y = p.y + 44; }
  const berries = state.world.nodes.find(node => node.kind === 'berry');
  if (berries) { berries.x = p.x + 88; berries.y = p.y + 68; }
  craftWall(state);
  buildWall(state, p.x + 32, p.y);
  craftWall(state);
  buildWall(state, p.x + 96, p.y + 32);
  // Keep one crafted wall in hand, so its live placement preview is visible.
  craftWall(state);
  state.world.lastPointer = { x: p.x + 96, y: p.y - 40 };
  const target = { day: 420, dusk: DAY_TICKS + 102, night: DAY_TICKS + 430, dawn: DAY_TICKS * 2, death: DAY_TICKS + 440 }[scene];
  while (state.tick < target && !state.ended) {
    // Relight through the actual resource-consuming action. The nearby wall also
    // absorbs strikes and loses durability; dawn is earned by this simulation.
    if (state.tick >= DAY_TICKS + 160 && !state.flareTicks && state.peat > 0 && scene !== 'death') setFlare(state);
    advance(state);
    updateWraith(state);
  }
  state.shotScene = scene;
  if (scene === 'day') say(state, 'SOD WALL · 3 peat   /   FLARE · 1 peat', 100000);
  if (scene === 'dusk') say(state, 'NIGHTFALL · A wall or one more light?', 100000);
  if (scene === 'night') say(state, 'KEEP THE LIGHT · Survive until dawn', 100000);
  if (scene === 'dawn' && state.ended !== 'survived') throw new Error('Dawn scene did not survive the simulated night.');
  return true;
}
