export const W = 960;
export const H = 600;
export const TILE = 48;
export const WORLD_W = 48;
export const WORLD_H = 36;
export const DAY_TICKS = 900;
export const START_PEAT = 3;
export const WALL_COST = 3;
export const FLARE_COST = 1;
export const SEED = 617204;

export const COLORS = {
  water: '#172c35', peat: '#34463d', moss: '#58705a', reed: '#94a778',
  bark: '#604c3c', light: '#ffce78', night: '#101d2b', ink: '#e9dfc8',
};

export function screenToWorld(world, screenX, screenY) {
  const player = world.player;
  const cameraX = Math.max(W / 2, Math.min(world.width - W / 2, player.x));
  const cameraY = Math.max(H / 2, Math.min(world.height - H / 2, player.y));
  return { x: cameraX - W / 2 + screenX, y: cameraY - H / 2 + screenY };
}

export function makeRng(seed = SEED) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let n = state;
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x, y, salt = 0, seed = SEED) {
  let n = Math.imul(x + salt * 17 + seed, 374761393) + Math.imul(y - salt * 11 - seed, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
