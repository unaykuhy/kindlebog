import { DAY_TICKS } from './config.js';
import { isWallNear } from './world.js';
import { say } from './survival.js';

export function updateWraith(state) {
  const dark = state.tick % (DAY_TICKS * 2) >= DAY_TICKS;
  if (!dark) {
    state.wraith = null;
    return;
  }
  const p = state.world.player;
  if (!state.wraith) {
    const angle = Math.atan2(p.y - 200, p.x - 200) + Math.PI;
    state.wraith = { x: p.x + Math.cos(angle) * 230, y: p.y + Math.sin(angle) * 230, phase: 'stalk', timer: 80, aimX: p.x, aimY: p.y, hits: 0 };
  }
  const w = state.wraith;
  if (state.flareTicks > 0 && Math.hypot(w.x - p.x, w.y - p.y) < 205) {
    w.x += (w.x - p.x) * 0.014;
    w.y += (w.y - p.y) * 0.014;
  } else {
    const dx = p.x - w.x, dy = p.y - w.y, d = Math.max(1, Math.hypot(dx, dy));
    w.x += dx / d * (state.flareTicks ? 0.44 : 0.72);
    w.y += dy / d * (state.flareTicks ? 0.44 : 0.72);
  }
  w.timer--;
  if (w.timer <= 0 && w.phase === 'stalk') {
    w.phase = 'tell'; w.timer = 72; w.aimX = p.x; w.aimY = p.y;
    say(state, 'WRAITH WIND-UP · Break line of sight or move!', 110);
  } else if (w.timer <= 0 && w.phase === 'tell') {
    w.phase = 'recover'; w.timer = 125; w.hits++;
    const protectedByWall = isWallNear(state.world, p.x, p.y, 27);
    const escaped = Math.hypot(p.x - w.aimX, p.y - w.aimY) > 82;
    const bright = state.flareTicks > 0 && Math.hypot(p.x - w.x, p.y - w.y) < 175;
    if (!protectedByWall && !escaped && !bright) {
      state.health = Math.max(0, state.health - 22);
      state.attackFlash = 24;
      say(state, 'WRAITH STRIKE · Health -22.', 110);
      if (state.health <= 0) state.ended = 'death';
    } else if (protectedByWall) {
      const wall = state.world.walls.reduce((best, item) => Math.hypot(item.x - p.x, item.y - p.y) < Math.hypot(best.x - p.x, best.y - p.y) ? item : best);
      wall.hp--;
      if (wall.hp <= 0) state.world.walls.splice(state.world.walls.indexOf(wall), 1);
      say(state, 'The sod wall catches the strike.');
    } else say(state, bright ? 'The flare drives the wraith back.' : 'You slipped past the strike.');
  } else if (w.timer <= 0 && w.phase === 'recover') {
    w.phase = 'stalk'; w.timer = 115;
  }
}
