import { TILE, WORLD_W, WORLD_H, SEED, hash2, makeRng } from './config.js';

export function makeWorld(seed = SEED) {
  const props = [];
  const nodes = [];
  const random = makeRng(seed);
  for (let y = 0; y < WORLD_H; y++) for (let x = 0; x < WORLD_W; x++) {
    const v = random();
    if (v > 0.83 && Math.hypot(x - 14, y - 12) > 3) props.push({ x, y, kind: v > 0.94 ? 'snag' : 'reed', size: 0.65 + random() * 0.6 });
    if (random() < 0.05 && Math.hypot(x - 14, y - 12) > 2) nodes.push({ x: x * TILE + 24, y: y * TILE + 24, kind: 'peat', taken: false, r: 19 });
    if (random() > 0.997 && Math.hypot(x - 14, y - 12) > 5) nodes.push({ x: x * TILE + 24, y: y * TILE + 24, kind: 'berry', taken: false, r: 18 });
  }
  nodes.push({ x: 19 * TILE, y: 13 * TILE, kind: 'berry', taken: false, r: 20 });
  return { seed, width: WORLD_W * TILE, height: WORLD_H * TILE, props, nodes, walls: [], player: { x: 14 * TILE, y: 12 * TILE, r: 14 } };
}

export function terrainAt(x, y, seed = SEED) {
  const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  const wet = hash2(tx, ty, 42, seed);
  const pool = Math.sin(tx * 0.51 + ty * 0.21) + Math.cos(ty * 0.37 - tx * 0.18);
  return pool > 1.4 && wet > 0.34 ? 'water' : wet > 0.74 ? 'moss' : 'peat';
}

export function isWallNear(world, x, y, radius = 26) {
  return world.walls.some(w => Math.hypot(w.x - x, w.y - y) < radius + 15);
}

export function clampPlayer(world) {
  const p = world.player;
  p.x = Math.max(p.r, Math.min(world.width - p.r, p.x));
  p.y = Math.max(p.r, Math.min(world.height - p.r, p.y));
}
