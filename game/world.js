import { TILE, WORLD_W, WORLD_H, hash2 } from './config.js';

export function makeWorld() {
  const props = [];
  const nodes = [];
  for (let y = 0; y < WORLD_H; y++) for (let x = 0; x < WORLD_W; x++) {
    const v = hash2(x, y, 8);
    if (v > 0.83 && Math.hypot(x - 14, y - 12) > 3) props.push({ x, y, kind: v > 0.94 ? 'snag' : 'reed', size: 0.65 + hash2(x, y, 9) * 0.6 });
    if (v < 0.05 && Math.hypot(x - 14, y - 12) > 2) nodes.push({ x: x * TILE + 24, y: y * TILE + 24, kind: 'peat', taken: false, r: 19 });
    if (hash2(x, y, 2) > 0.997 && Math.hypot(x - 14, y - 12) > 5) nodes.push({ x: x * TILE + 24, y: y * TILE + 24, kind: 'berry', taken: false, r: 18 });
  }
  nodes.push({ x: 19 * TILE, y: 13 * TILE, kind: 'berry', taken: false, r: 20 });
  return { width: WORLD_W * TILE, height: WORLD_H * TILE, props, nodes, walls: [], player: { x: 14 * TILE, y: 12 * TILE, r: 14 } };
}

export function terrainAt(x, y) {
  const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  const wet = hash2(tx, ty, 42);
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
