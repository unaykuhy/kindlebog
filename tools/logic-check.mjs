import assert from 'node:assert/strict';
import { DAY_TICKS } from '../game/config.js';
import { makeWorld } from '../game/world.js';
import { newGame, gather, craftWall, buildWall, setFlare, eatBerry, advance } from '../game/survival.js';
import { updateWraith } from '../game/encounters.js';

const first = makeWorld(), second = makeWorld();
assert.deepEqual(first.props, second.props);
assert.deepEqual(first.nodes, second.nodes);
assert.notDeepEqual(first.props, makeWorld(1).props);

const tradeoff = newGame(), p = tradeoff.world.player;
tradeoff.world.nodes = [
  { x: p.x + 24, y: p.y, kind: 'peat', taken: false, r: 19 },
  { x: p.x + 48, y: p.y, kind: 'berry', taken: false, r: 18 },
];
tradeoff.hunger = 45;
gather(tradeoff, p.x + 24, p.y);
assert.equal(tradeoff.peat, 5);
craftWall(tradeoff);
assert.equal(tradeoff.peat, 2);
assert.equal(tradeoff.wallKit, 1);
buildWall(tradeoff, p.x + 50, p.y);
assert.equal(tradeoff.world.walls.length, 1);
assert.equal(tradeoff.wallKit, 0);
setFlare(tradeoff);
assert.equal(tradeoff.peat, 1);
assert.ok(tradeoff.flareTicks > 0);
gather(tradeoff, p.x + 48, p.y);
const beforeMeal = tradeoff.hunger;
eatBerry(tradeoff);
assert.ok(tradeoff.hunger > beforeMeal);

const defended = newGame();
defended.tick = DAY_TICKS - 1;
defended.world.walls.push({ x: defended.world.player.x + 40, y: defended.world.player.y, hp: 4 });
for (let i = 0; i <= DAY_TICKS; i++) { advance(defended); updateWraith(defended); }
assert.equal(defended.ended, 'survived');
assert.equal(defended.nightCount, 1);

const doomed = newGame();
doomed.tick = DAY_TICKS + 440;
doomed.health = 20;
for (let i = 0; i < 220 && !doomed.ended; i++) { advance(doomed); updateWraith(doomed); }
assert.equal(doomed.ended, 'death');
process.stdout.write('Logic check passed: deterministic world, peat tradeoff, berry recovery, defended dawn, wraith death.\n');
