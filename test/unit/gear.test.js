// Ветер, магнит и насос: силы на предметы, что заслоняет ветер, что уходит видеокарте
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { makeConfig } from '../../src/config.js';
import { createBus } from '../../src/bus.js';
import { createBodies } from '../../src/engine/bodies.js';
import { landOf } from '../../src/engine/land.js';
import { airOf, createGear, gustAt, jetOf } from '../../src/play/gear.js';
import { T } from '../../src/stages.js';

before(async () => { const w = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = w; });
const cfg = makeConfig(3), DT = 1 / 60;
function field(build = () => { }) { // ровная площадка, пол на высоте 4
  const map = new Uint8Array(16 * 11 * 16), set = (x0, x1, y0, y1, z0, z1, t) => { for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) map[x + 16 * (y + 11 * z)] = t; }; set(0, 15, 3, 3, 0, 15, T.STONE); build(set);
  const bus = createBus(), heard = [], bodies = createBodies({ RAPIER, cfg, bus, spit() { } }), matter = { air: [], pumps: [], born: 0, add() { this.born++; } }; bus.on('*', e => heard.push(e.type)); bodies.reset(landOf(map, [16, 11, 16])); bodies.make('ball', 4, 4.76, 8); const gear = createGear({ cfg, matter, bodies, bus, land: () => landOf(map, [16, 11, 16]) });
  const at = o => { const t = o.rb.translation(); return [t.x, t.y, t.z]; }, run = (n, each = () => { }) => { for (let i = 0; i < n; i++) { each(i); gear.step(DT, { mech: { on: false }, twin: { on: false }, ...run.state }); bodies.step(DT); } }; run.state = {}; return { bodies, matter, gear, heard, at, run };
}
const BREEZE = { at: [2.5, 4.75, 8], dir: [1, 0, 0] };

test('струя: внутри дует, сбоку, сзади и за концом нет, дальше слабее', () => { const j = jetOf({ at: [2, 5, 8], dir: [1, 0, 0], r: 1, len: 6, v: 10 }); assert.ok(gustAt(j, [3, 5, 8]) > 8); assert.ok(gustAt(j, [7, 5, 8]) < gustAt(j, [3, 5, 8])); assert.equal(gustAt(j, [3, 5, 9.6]), 0); assert.equal(gustAt(j, [1, 5, 8]), 0); assert.equal(gustAt(j, [8.6, 5, 8]), 0); });
test('ветер катит шар, а ящик, камень и железо на земле стоят', () => {
  const w = field(), others = ['crate', 'stone', 'iron'].map((k, i) => w.bodies.make(k, 4, 4.5, 2 + i * 4 + (i > 0 ? 1.5 : 0))), was = others.map(w.at); w.run(20); const from = w.at(w.bodies.ball)[0]; w.run(60, () => { w.gear.blow(BREEZE); }); assert.ok(w.at(w.bodies.ball)[0] - from > 1.5, 'шар проехал ' + (w.at(w.bodies.ball)[0] - from).toFixed(2));
  for (const [i, o] of others.entries()) { w.run(40, () => { w.gear.blow({ at: [2.5, 4.6, was[i][2]], dir: [1, 0, 0] }); }); assert.ok(Math.abs(w.at(o)[0] - was[i][0]) < .15, o.kind + ' уехал'); }
});
test('стена, стекло и камень заслоняют от ветра', () => {
  for (const wall of [T.STONE, T.GLASS]) { const w = field(set => set(3, 3, 4, 5, 7, 8, wall)); w.bodies.ball.rb.setTranslation({ x: 5, y: 4.76, z: 8 }, true); w.run(60, () => { w.gear.blow({ at: [2.4, 4.75, 8], dir: [1, 0, 0] }); }); assert.ok(Math.abs(w.at(w.bodies.ball)[0] - 5) < .1, 'ветер прошёл сквозь ' + wall); }
  const w = field(); w.bodies.make('stone', 3.6, 4.5, 7.5); w.bodies.make('stone', 3.6, 4.5, 8.5); w.bodies.make('stone', 3.6, 5.5, 7.5); w.bodies.make('stone', 3.6, 5.5, 8.5); w.bodies.ball.rb.setTranslation({ x: 5.4, y: 4.76, z: 8 }, true); w.run(3); w.run(60, () => { w.gear.blow(BREEZE); }); assert.ok(Math.abs(w.at(w.bodies.ball)[0] - 5.4) < .1, 'камень не заслонил: ' + w.at(w.bodies.ball)[0]);
});
test('ветер снизу держит шар на весу и не выбрасывает его', () => { const w = field(); w.gear.reset({ gear: [{ kind: 'fan', at: [4, 4, 8], dir: [0, 1, 0], r: 1, len: 6, v: 12 }] }); w.run(240); let lo = 99, hi = 0; w.run(240, () => { const y = w.at(w.bodies.ball)[1]; lo = Math.min(lo, y); hi = Math.max(hi, y); }); assert.ok(lo > 6 && hi < 10.5, `шар между ${lo.toFixed(1)} и ${hi.toFixed(1)}`); const [x, , z] = w.at(w.bodies.ball); assert.ok(Math.hypot(x - 4, z - 8) < .9, 'шар унесло вбок'); });
test('вентилятор слушается механизма: на токе дует, без тока нет, и наоборот', () => {
  for (const [on, state, blows] of [['mech', true, true], ['mech', false, false], ['!mech', true, false], ['!mech', false, true], [undefined, false, true]]) { const w = field(); w.gear.reset({ gear: [{ kind: 'fan', at: [2, 4.75, 8], dir: [1, 0, 0], r: 1, len: 9, v: 13, on }] }); w.run.state = { mech: { on: state } }; w.run(90); assert.equal(w.at(w.bodies.ball)[0] > 5, blows, `${on}, ток ${state}`); assert.equal(w.matter.air.length > 0, blows); }
});

test('магнит подтягивает железо под курсор и останавливает, камень и шар не трогает', () => {
  const w = field(), iron = w.bodies.make('iron', 4, 4.5, 4.5), stone = w.bodies.make('stone', 4, 4.5, 11.5); w.run(10); w.run(150, () => { w.gear.tug([6.5, 4.5, 4.5]); }); assert.ok(Math.hypot(w.at(iron)[0] - 6.5, w.at(iron)[2] - 4.5) < .3, 'железо в ' + w.at(iron)); w.run(60, () => { w.gear.tug([6.2, 4.5, 11.5]); }); assert.ok(Math.abs(w.at(stone)[0] - 4) < .1); assert.ok(Math.abs(w.at(w.bodies.ball)[0] - 4) < .1);
});
test('магнит тянет сквозь стекло, но не поднимает: через порог железо не перелезет', () => {
  const w = field(set => { set(3, 9, 5, 5, 3, 5, T.GLASS); set(3, 9, 4, 4, 3, 3, T.GLASS); set(3, 9, 4, 4, 5, 5, T.GLASS); }), iron = w.bodies.make('iron', 4, 4.5, 4.5); w.run(10); for (let i = 0; i < 160; i++) w.run(1, () => { w.gear.tug([Math.min(8.4, 5 + i * .04), 4.5, 4.5]); }); assert.ok(w.at(iron)[0] > 8, 'железо в ходе: ' + w.at(iron));
  const v = field(set => set(6, 6, 4, 4, 0, 15, T.STONE)), cube = v.bodies.make('iron', 4.6, 4.5, 4.5); v.run(10); v.run(200, () => { v.gear.tug([7.5, 4.5, 4.5]); }); assert.ok(v.at(cube)[0] < 5.6 && v.at(cube)[1] < 4.7, 'перелезло: ' + v.at(cube));
});
test('электромагнит держит железо на весу, пока есть ток', () => { const w = field(set => set(6, 6, 9, 9, 4, 4, T.METAL)), iron = w.bodies.make('iron', 6.5, 8.4, 4.5); w.gear.reset({ gear: [{ kind: 'magnet', at: [6.5, 9, 4.5], r: 2.5, on: 'mech' }] }); w.run.state = { mech: { on: true } }; w.run(120); assert.ok(w.at(iron)[1] > 8.2, 'упало: ' + w.at(iron)); w.run.state = { mech: { on: false } }; w.run(90); assert.ok(w.at(iron)[1] < 4.8, 'висит: ' + w.at(iron)); });

test('насос качает, только когда включён, ровной струёй и в меру', () => {
  const w = field(); w.gear.reset({ gear: [{ kind: 'pump', from: [2, 4, 2, 4, 5, 4], to: [8.5, 8, 3], dir: [0, -1, 0], r: .4, on: 'mech' }] }); w.run(30); assert.deepEqual(w.matter.pumps, []); w.run.state = { mech: { on: true } }; let n = 0, most = 0; w.run(30); w.run(120, () => { for (const p of w.matter.pumps) { n += p.n; most = Math.max(most, p.n); } }); const blocks = n / 2 / 8 / 27; assert.ok(blocks > .8 && blocks < 4, `за секунду ${blocks.toFixed(2)} блока`); assert.ok(most <= 40);
});
test('гейзер выпускает пар порциями, и его немного', () => { const w = field(); w.gear.reset({ gear: [{ kind: 'vent', at: [6, 4, 6], r: .4, rate: 1 }] }); w.run(60); const born = w.matter.born / 8 / 27; assert.ok(born > .5 && born < 1.6, 'пара за секунду ' + born.toFixed(2)); });
test('гейзер заткнули валуном: пар идёт из запасного выхода, убрали валун: снова из жерла', () => {
  const w = field(set => { set(6, 6, 3, 3, 6, 6, 0); set(6, 6, 2, 2, 6, 6, T.STONE); }), from = []; w.matter.add = (x, y, z) => { from.push([x / 3, y / 3, z / 3]); }; w.gear.reset({ gear: [{ kind: 'vent', at: [6.5, 4, 6.5], r: .3, rate: 1, other: [10, 4.2, 4] }] }); const near = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]) < .8;
  w.run(30); assert.ok(from.length && from.every(p => near(p, [6.5, 4, 6.5])), 'сначала пар из жерла'); const o = w.bodies.make('boulder', 6.5, 4.6, 6.5); w.run(60); from.length = 0; w.run(30); assert.ok(from.length && from.every(p => near(p, [10, 4.2, 4])), 'валун сидит в жерле: пар пошёл по трубе'); assert.ok(w.heard.includes('gearon'), 'слышно');
  o.rb.setTranslation({ x: 2, y: 4.6, z: 12 }, true); w.run(20); from.length = 0; w.run(30); assert.ok(from.length && from.every(p => near(p, [6.5, 4, 6.5])), 'валун убрали'); w.bodies.make('ball', 0, 9, 0);
});
test('видеокарте уходят до четырёх струй, места в клетках окна', () => {
  const a = airOf([jetOf({ at: [102, 5, 208], dir: [1, 0, 0], r: 1, len: 6, v: 10 })], [], [100, 0, 200], 3); assert.equal(a.length, 112); assert.deepEqual([...a.slice(0, 4)], [6, 15, 24, 30]); assert.deepEqual([...a.slice(4, 8)], [1, 0, 0, 3]); assert.ok([...a.slice(8, 17)].every(v => v === 18)); assert.equal(a[17], 18); assert.ok([...a.slice(20)].every(v => v === 0)); assert.equal(airOf([], [], [0, 0, 0], 3).some(Boolean), false);
  const p = airOf([], [{ box: [102, 4, 202, 104, 5, 204], to: [108, 8, 203], dir: [0, -1, 0], r: .4, v: 3, n: 21, seed: 7 }], [100, 0, 200], 3); assert.deepEqual([...p.slice(80, 96)].map(v => +v.toFixed(3)), [6, 12, 6, 21, 12, 15, 12, 1.2, 24, 24, 9, 7, 0, -9, 0, 0]);
});
test('перемотка и показ: сила вентилятора часть состояния', () => { const w = field(); w.gear.reset({ gear: [{ kind: 'fan', at: [2, 4.75, 8], dir: [1, 0, 0], r: 1, len: 9, v: 13 }] }); w.run(60); const m = structuredClone(w.gear.meta()); w.gear.reset({ gear: [{ kind: 'fan', at: [2, 4.75, 8], dir: [1, 0, 0], r: 1, len: 9, v: 13 }] }); w.gear.setMeta(m); assert.deepEqual(w.gear.meta(), m); w.gear.reset({}); assert.deepEqual(w.gear.meta(), []); w.gear.setMeta(undefined); });
test('прибор, который работал с самого начала, ждёт первого тока, а потом слушается его', () => { const w = field(); w.gear.reset({ gear: [{ kind: 'fan', at: [2, 4.75, 8], dir: [1, 0, 0], r: 1, len: 9, v: 13, on: 'mech', born: true }] }); w.run(20); assert.equal(w.matter.air.length, 1, 'заглох раньше, чем ток добежал'); w.run.state = { mech: { on: true } }; w.run(20); assert.equal(w.matter.air.length, 1); w.run.state = { mech: { on: false } }; w.run(60); assert.equal(w.matter.air.length, 0); });
test('железо под магнитом скользит вдоль стен и не цепляется за углы, а отпущенное снова стоит крепко', () => {
  const w = field(set => { set(5, 5, 4, 5, 3, 3, T.STONE); set(8, 12, 4, 5, 5, 5, T.STONE); }), iron = w.bodies.make('iron', 6.6, 4.5, 4.4); w.run(10); w.run(150, () => { w.gear.tug([4, 4.5, 4.9]); }); assert.ok(w.at(iron)[0] < 4.5, 'застряло за угол: ' + w.at(iron)); assert.ok(iron.slick); w.run(3); assert.ok(!iron.slick); const c = iron.rb.collider(0); assert.ok(c.friction() > .3, 'осталось скользким');
  const v = field(set => set(0, 15, 4, 5, 6, 6, T.STONE)), cube = v.bodies.make('iron', 3, 4.5, 5.45); v.run(10); v.run(150, () => { v.gear.tug([5.6, 4.5, 6.6]); }); assert.ok(v.at(cube)[0] > 5, 'прилипло к стене: ' + v.at(cube));
});
