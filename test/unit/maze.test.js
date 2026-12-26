// Живые лабиринты: короткая дорога до ключа, от ключа к двери аттракцион, номера отрезков и находок прежние
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { mazeOf } from '../../src/maze/gen.js';
import { labyrinth } from '../../src/maze/plan.js';
import { P } from '../../src/world/paint.js';

let W; before(() => { W = labyrinth(); }); const big = () => W.parts.filter(p => p.maze && p.ride), at = (x, y, z) => W.map[Math.floor(x) + 320 * (Math.floor(y) + 96 * Math.floor(z))], D = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const walk = (m, from) => { const far = new Map([[from.join(), 0]]), q = [from]; for (let i = 0; i < q.length; i++) { const [x, z] = q[i]; D.forEach(([a, b], k) => { const c = [x + a, z + b]; if (m.joined(x, z, k) && !far.has(c.join())) { far.set(c.join(), far.get(q[i].join()) + 1); q.push(c); } }); } return far; };

test('отрезков 33, находки лежат в прежнем порядке: прогресс из старой игры подходит', () => {
  assert.deepEqual(W.parts.map(p => p.room + (p.take.length ? ':' + p.take.map(t => t.what).join('+') : '')), ['maze', 'moat', 'bowl', 'mill', 'maze:bronze+gem+gem', 'port:speed', 'dune:sand', 'ford', 'storm', 'pyramid:jump+gem', 'maze:gold+gem+gem', 'port:speed', 'mire:gem', 'thorns:fire', 'steam', 'geyser', 'maze:emerald+gem+gem', 'port:speed', 'rink:spikes+gem', 'hole:cold', 'dam', 'icicles', 'maze:sapphire+gem+gem', 'port:speed', 'crust', 'blast:powder', 'escape:dash', 'maze:ruby+gem+gem', 'cannon', 'craters:gem', 'cubes:stone', 'jets:hover+gem', 'last:star']);
});
test('дорога до ключа вдвое короче прежней, а ключ лежит в тупике у начала аттракциона', () => {
  const was = { garden: 53, desert: 65, swamp: 65, frost: 65, volcano: 81 }; assert.equal(big().length, 5); for (const p of big()) { const m = p.maze; assert.ok(m.route.length >= 12 && m.route.length <= was[p.land] * .55, `${p.land}: ${m.route.length} клеток`); assert.deepEqual(m.route[m.route.length - 1], m.key); assert.equal(m.key[0], 0); }
});
test('от ключа до двери можно дойти и пешком, все кристаллы на полу лабиринта достижимы', () => { for (const p of big()) { const m = p.maze, far = walk(m, m.key); assert.ok(far.has(m.exit.join()), `${p.land}: пешком не дойти`); for (const g of m.gems) assert.ok(far.has(g.join()), p.land); assert.equal(p.take.length, 3); } });
test('короткий проход экономит не меньше восьми клеток и ведёт из дороги в дорогу', () => { for (const p of big()) { const c = p.maze.cut; if (p.land === 'garden') { assert.equal(c, null); continue; } assert.ok(c && c.save >= 8, `${p.land}: ${JSON.stringify(c)}`); assert.ok(!p.maze.joined(...c.a, c.k), 'обычного прохода там нет'); } });
test('разгонные плиты стоят на прямых и не выносят в стену', () => { let n = 0; for (const p of big()) for (const q of p.plates) { n++; for (let d = 0; d <= q.len; d++) { const x = q.at[0] + q.dir[0] * d, z = q.at[2] + q.dir[1] * d; assert.equal(at(x, q.at[1] + .5, z), 0, `${p.land}: плита у ${q.at} ведёт в стену через ${d}`); assert.ok(at(x, q.at[1] - .5, z), `${p.land}: плита у ${q.at} ведёт в яму`); } } assert.ok(n >= 12, `плит ${n}`); });
test('пружины бросают шар на твёрдое место', () => { for (const p of big()) { assert.ok(p.pads.length, p.land); for (const q of p.pads) { assert.ok(at(q.at[0], q.at[1] - .5, q.at[2]), `${p.land}: под пружиной пусто`); let floor = 0; for (let y = 0; y < 3 && !floor; y++) floor = at(q.to[0], q.to[1] - 1 - y, q.to[2]); assert.ok(floor && floor !== P.MUD, `${p.land}: пружина бросает в пустоту у ${q.to}`); assert.equal(at(...q.to), 0); } } });
test('генератор: одно зерно даёт один и тот же лабиринт, полоса аттракциона не занята ходами', () => { const o = { lane: 2, far: 24 }, a = mazeOf(11, 7, 31, 1, 5, o), b = mazeOf(11, 7, 31, 1, 5, o); assert.deepEqual(a.route, b.route); for (let x = 0; x < 11; x++) for (const z of [5, 6]) if (x !== 10 && x !== 0) for (let k = 0; k < 4; k++) assert.ok(!a.joined(x, z, k), `ход в полосе ${x},${z}`); });
