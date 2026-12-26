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
  const was = { garden: 67, desert: 93, swamp: 101, frost: 97, volcano: 159 }; assert.equal(big().length, 5); for (const p of big()) { const m = p.maze; assert.ok(m.route.length >= 12 && m.route.length <= was[p.land] * .5, `${p.land}: ${m.route.length} клеток`); assert.deepEqual(m.route[m.route.length - 1], m.key); assert.equal(m.key[0], 0); }
});
test('от ключа до двери можно дойти и пешком, все кристаллы на полу лабиринта достижимы', () => { for (const p of big()) { const m = p.maze, far = walk(m, m.key); assert.ok(far.has(m.exit.join()), `${p.land}: пешком не дойти`); for (const g of m.gems) assert.ok(far.has(g.join()), p.land); assert.equal(p.take.length, 3); } });
test('короткий проход экономит не меньше восьми клеток и ведёт из дороги в дорогу', () => { for (const p of big()) { const c = p.maze.cut; if (p.land === 'garden') { assert.equal(c, null); continue; } assert.ok(c && c.save >= 8, `${p.land}: ${JSON.stringify(c)}`); assert.ok(!p.maze.joined(...c.a, c.k), 'обычного прохода там нет'); } });
test('разгонные плиты стоят на прямых и не выносят в стену', () => { let n = 0; for (const p of big()) for (const q of p.plates) { n++; for (let d = 0; d <= q.len; d++) { const x = q.at[0] + q.dir[0] * d, z = q.at[2] + q.dir[1] * d; assert.equal(at(x, q.at[1] + .5, z), 0, `${p.land}: плита у ${q.at} ведёт в стену через ${d}`); assert.ok(at(x, q.at[1] - .5, z), `${p.land}: плита у ${q.at} ведёт в яму`); } } assert.ok(n >= 12, `плит ${n}`); });
test('пружины бросают шар на твёрдое место', () => { for (const p of big()) { assert.ok(p.pads.length, p.land); for (const q of p.pads) { assert.ok(at(q.at[0], q.at[1] - .5, q.at[2]), `${p.land}: под пружиной пусто`); let floor = 0; for (let y = 0; y < 3 && !floor; y++) floor = at(q.to[0], q.to[1] - 1 - y, q.to[2]); assert.ok(floor && floor !== P.MUD, `${p.land}: пружина бросает в пустоту у ${q.to}`); assert.equal(at(...q.to), 0); } } });
test('генератор: одно зерно даёт один и тот же лабиринт, полоса аттракциона не занята ходами', () => { const o = { lane: 2, far: 24 }, a = mazeOf(11, 7, 31, 1, 5, o), b = mazeOf(11, 7, 31, 1, 5, o); assert.deepEqual(a.route, b.route); for (let x = 0; x < 11; x++) for (const z of [5, 6]) if (x !== 10 && x !== 0) for (let k = 0; k < 4; k++) assert.ok(!a.joined(x, z, k), `ход в полосе ${x},${z}`); });

// ---------- шар настоящий ----------
import RAPIER from '@dimforge/rapier3d-compat'; import { DT, makeConfig } from '../../src/config.js'; import { createBus } from '../../src/bus.js'; import { createBodies } from '../../src/engine/bodies.js'; import { createCamera } from '../../src/view/camera.js'; import { createGame } from '../../src/play/game.js'; import { runAt, walker } from './walker.js'; import { THINGS } from '../../src/maze/lands.js';
before(async () => { const w = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = w; });
const inside = (land, spot) => { const p = big().find(q => q.land === land), w = walker({ RAPIER, makeConfig, createBus, createBodies, createCamera, createGame, DT }); w.load(runAt(W, p.id)); const put = ([x, z]) => { w.bodies.ball.rb.setTranslation({ x: x + .3, y: p.floor + .8, z: z + .2 }, true); w.bodies.ball.rb.setLinvel({ x: 0, y: 0, z: 0 }, true); w.step(4); }; put(spot ? [p.org[0] + spot[0] * 4 + 4.5, p.org[2] + spot[1] * 4 + 4.5] : p.path[p.path.length - 1]); return { w, p, put, at: () => w.bodies.ball.rb.translation() }; };
const board = ({ w, p }) => { const s = p.pads[0]; w.go(s.at[0], s.at[2], { near: .3, until: () => !!w.q.meta().r.toss }); for (let i = 0; i < 200 && w.q.meta().r.toss; i++) w.step(); };

test('валун: кто остановился, того догонит, и время вернётся к началу аттракциона', () => {
  const a = inside('desert'), { w, p } = a, rock = () => w.bodies.list.find(o => o && o.kind === 'boulder'); assert.ok(rock().pinned, 'пока шар не взлетел, валун стоит'); board(a); w.q.want = [0, 0]; for (let i = 0; i < 60 * 8 && !w.q.back; i++) w.step(); assert.equal(w.q.back && w.q.back.why, 'Валун догнал шар');
  w.q.returned(false); const t = a.at(); assert.ok(Math.hypot(t.x - p.camp[0], t.z - p.camp[2]) < .5, `шар у ${t.x.toFixed(1)},${t.z.toFixed(1)}, а начало у ${p.camp}`); assert.ok(rock().pinned && Math.abs(rock().rb.translation().x - p.chase.from) < .1, 'валун снова на месте'); assert.equal(w.q.meta().r.hunt, null);
});
test('лава: кто остановился, того догонит; кто едет, успевает', () => { const a = inside('volcano'); board(a); for (let i = 0; i < 60; i++) { a.w.q.want = [i < 40 ? .6 : 0, 1]; a.w.step(); } a.w.q.want = [0, 0]; for (let i = 0; i < 60 * 14 && !a.w.q.back; i++) a.w.step(); if (!a.w.q.meta().r.hunt) return assert.fail('погоня не началась'); assert.equal(a.w.q.back && a.w.q.back.why, 'Лава догнала шар'); });
test('мимо гриба: трясина, а не вечное падение', () => { const a = inside('swamp'); board(a); const { w, p } = a; w.bodies.ball.rb.setTranslation({ x: p.org[0] + 13.4, y: p.floor + 1, z: p.pads[1].at[2] }, true); w.q.want = [0, 0]; for (let i = 0; i < 60 * 9 && !w.q.back; i++) w.step(); assert.equal(w.q.back && w.q.back.why, 'Трясина затянула шар'); });
test('пробел на грибе подбрасывает до кристалла, а просто проскакать мало', () => {
  const ride = high => { const a = inside('swamp'), { w, p } = a; board(a); for (let i = 0; i < 60 * 12 && a.at().x < p.org[0] + 41; i++) { w.q.want = [0, 1]; if (high && i % 6 === 0) w.q.leap(true); w.step(); w.q.leap(false); } return w.q.gems.includes(p.id + ':2'); }; assert.equal(ride(false), false); assert.equal(ride(true), true);
});
test('короткий путь: колючки и лёд прожигает огонь, стену сносит бочка', () => {
  for (const land of ['swamp', 'frost', 'volcano']) {
    const cut = big().find(p => p.land === land).maze.cut, a = inside(land, cut.a), { w, p } = a, [dx, dz] = D[cut.k], cx = p.org[0] + cut.a[0] * 4 + 4.5, cz = p.org[2] + cut.a[1] * 4 + 4.5, far = [cx + dx * 4, cz + dz * 4];
    if (land === 'volcano') { const o = w.bodies.list.find(q => q && q.kind === 'barrel'); assert.ok(o, 'бочки нет'); w.bodies.ball.rb.setTranslation({ x: cx - dx * 1.2, y: p.floor + .8, z: cz - dz * 1.2 }, true); w.q.returned(true); a.put([p.org[0] + p.maze.route[1][0] * 4 + 4.5, p.org[2] + p.maze.route[1][1] * 4 + 4.5]); w.step(30); o.fuse = .03; w.step(90); assert.equal(w.q.back, null, 'взрыв достал до шара издалека'); a.put([cx, cz]); }
    else { const wall = [[Math.floor(cx + dx * 2), p.floor, Math.floor(cz + dz * 2)]], kind = w.game.land.at(...wall[0]); assert.ok(kind === (land === 'swamp' ? P.BRAMBLE : P.LAKEICE), `${land}: в проходе ${kind}`); for (let i = 0; i < 60; i++) { w.q.scorch('fire', { block: wall[0], kind }, DT); w.step(); } w.step(120); }
    w.q.want = [0, 0]; assert.ok(w.go(...far, { near: .9, limit: 6, jump: true }), `${land}: ${w.stuck}`);
  }
});
test('плита разгоняет, но назад по той же дороге не швыряет', () => { const a = inside('desert'), { w, p, put } = a, s = p.plates[0], [dx, dz] = s.dir; put([s.at[0] - dx * 1.4 - .3, s.at[2] - dz * 1.4 - .2]); w.go(s.at[0] + dx * 2, s.at[2] + dz * 2, { near: .5, brake: false }); const v = w.bodies.ball.rb.linvel(); assert.ok(v.x * dx + v.z * dz > 9, `скорость ${(v.x * dx + v.z * dz).toFixed(1)}`); put([s.at[0] + dx * 1.6 - .3, s.at[2] + dz * 1.6 - .2]); w.go(s.at[0] - dx * 1.5, s.at[2] - dz * 1.5, { near: .6 }); assert.equal(w.q.meta().r.push, null); });
test('подсказки лабиринтов короткие и без длинных тире', () => { for (const p of W.parts) if (p.hint) assert.ok(p.hint.length < 150 && !/[—–]/.test(p.hint), p.hint); assert.ok(THINGS.water); });
