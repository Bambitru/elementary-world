// Электричество: что проводит, что показывает видеокарта процессору, приёмник, инструмент «Ток», бочка и железо под током
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { powerOf } from '../../src/engine/matter.js';
import { ACT, CHARGE, MARK, SPREAD, WIRES } from '../../src/engine/wgsl/power.js';
import { HBODY, HDIFF } from '../../src/engine/wgsl/heat.js';
import { SHOW } from '../../src/engine/wgsl/life.js';
import { makeConfig } from '../../src/config.js';
import { createBus } from '../../src/bus.js';
import { createBodies } from '../../src/engine/bodies.js';
import { createMech } from '../../src/play/mech.js';
import { sparks } from '../../src/play/sparks.js';
import { STAGES, groundOf } from '../../src/stages.js';
import { facesOf } from '../../src/view/faces.js';
import { LAYERS, TILES } from '../../src/view/rich/tiles.js';
import { landOf } from '../../src/engine/land.js';
import { KINDS, paintOf } from '../../src/objects.js';
import { T } from '../../src/stages/blocks.js';
import { P } from '../../src/world/paint.js';

before(async () => { const w = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = w; });
const cfg = makeConfig(3), size = [cfg.BX, cfg.BY, cfg.BZ], floor = () => landOf(new Uint8Array(size[0] * size[1] * size[2]).fill(3, 0, size[0]), size);
test('проводят железо, провод, батарея и приёмник; пресная вода озёр, дерево, камень и лёд нет', () => { for (const t of [T.METAL, P.WIRE, P.BATTERY, P.COIL]) assert.ok(WIRES.includes(t), String(t)); for (const t of [P.WATER, T.STONE, T.PLANK, T.FROST, T.GLASS, P.LAKEICE]) assert.ok(!WIRES.includes(t), String(t)); });
test('из веществ ток пускает только солёная вода', () => { const code = MARK(cfg); assert.match(code, /if\(m==BRINE\)\{ f=256u; \}/); assert.doesNotMatch(code, /m==WATER/); assert.match(SHOW(cfg), /if\(m==BRINE\)/); assert.doesNotMatch(SHOW(cfg), /m==WATER/); });
test('в проходах тока не больше восьми буферов', () => { for (const code of [CHARGE, MARK, SPREAD, HDIFF, HBODY, SHOW]) assert.ok((code(cfg).match(/var<storage/g) || []).length <= 8, (code(cfg).match(/var<storage/g) || []).length); assert.ok(ACT.VALUE === 255); });
test('ответ видеокарты: сколько тока в отмеченном месте, какие предметы под током и где гудит', () => {
  const i = new Int32Array(48 * 16), S = 3, steps = 2; i[12 * 16 + 12] = S ** 3 * steps * .5; i[(16 + 1) * 16 + 12 + 2] = 40; i.set([54 * 2, 54 * 2 * 12, 54 * 2 * 15, 54 * 2 * 24], 15 * 16 + 12);
  const q = powerOf(i, steps, S, [16, 0, 32]); assert.deepEqual(q.zones, [.5, 0, 0]); assert.equal(q.bodies[6], 20); assert.equal(q.bodies.filter(Boolean).length, 1); assert.ok(q.hum.n > 0); assert.deepEqual([q.hum.x, q.hum.y, q.hum.z], [20, 5, 40]);
});
function rig(press) { const bus = createBus(), heard = [], matter = { zones: [], watch() { }, add() { }, origin: [0, 0, 0] }, bodies = createBodies({ RAPIER, cfg, spit() { }, bus }); bus.on('*', e => heard.push(e.type)); bodies.reset(floor()); bodies.make('ball', 3, 2, 3); const m = createMech({ cfg, matter, bodies, bus }); m.reset({ ball: [3, 2, 3], mech: { press: { zone: [8, 1, 8, 9, 2, 9], need: .1, ...press }, moves: { kind: 'gate', at: [[8.5, 1.5, 4.5]], by: [0, -1, 0], sec: .5 } } }); return { m, matter, heard, run(power, n) { matter.zones = [{ steam: 0, weight: 0, liquid: 0, hot: 0, power }]; for (let i = 0; i < n; i++) m.step(1 / 60); } }; }
test('приёмник: пока идёт ток, ворота открыты; ток пропал, закрылись', () => { const r = rig({ by: 'power' }); r.run(0, 60); assert.ok(!r.m.on && r.m.open === 0); r.run(.4, 60); assert.ok(r.m.on && r.m.open === 1); r.run(0, 90); assert.ok(!r.m.on && r.m.open === 0); assert.deepEqual(r.heard.filter(t => t === 'press' || t === 'release'), ['press', 'release']); });
test('приёмник наоборот: ворота держит ток, и открываются они, когда цепь разорвали', () => { const r = rig({ by: 'power', off: true, latch: true }); r.run(0, 60); assert.ok(!r.m.on, 'пока ток ещё не дошёл, рано'); r.run(.4, 60); assert.ok(!r.m.on); r.run(0, 60); assert.ok(r.m.on && r.m.open === 1); r.run(.4, 90); assert.ok(r.m.on, 'защёлка держит'); });
test('железо, без которого этап не пройти, с острова не теряется: упало и вернулось на место', () => {
  const bus = createBus(), bodies = createBodies({ RAPIER, cfg, spit() { }, bus }), fall = o => { o.rb.setTranslation({ x: 6, y: -9, z: 6 }, true); for (let i = 0; i < 60; i++) bodies.step(1 / 60); }, all = new Uint8Array(size[0] * size[1] * size[2]); for (let z = 0; z < size[2]; z++) for (let x = 0; x < size[0]; x++) all[x + size[0] * size[1] * z] = 3; bodies.reset(landOf(all, size)); bodies.make('ball', 3, 2, 3); const need = bodies.make('iron', 6, 1.5, 6, { back: true }), extra = bodies.make('iron', 9, 1.5, 9);
  fall(extra); assert.equal(bodies.list.filter(o => o && o.kind === 'iron').length, 1, 'лишнее пропадает как раньше'); fall(need); const t = need.rb.translation(); assert.equal(bodies.list[need.slot], need); assert.ok(Math.hypot(t.x - 6, t.y - 1.5, t.z - 6) < .2, JSON.stringify(t));
  for (const s of STAGES.filter(s => s.power)) for (const [kind, , , , more] of s.bodies) if (kind === 'iron') assert.ok(more && more.back, `${s.id}: железо можно потерять`);
});
test('после перемотки механизм не верит старым числам, пока видеокарта не ответила', () => {
  const r = rig({ by: 'power' }); r.run(.4, 60); assert.ok(r.m.on && r.m.open === 1); r.heard.length = 0; r.matter.blind = 3; r.run(0, 20); assert.ok(r.m.on && r.m.open === 1, 'ворота дёрнулись'); assert.deepEqual(r.heard, []); r.matter.blind = 0; r.run(0, 90); assert.ok(!r.m.on && r.m.open === 0);
});
test('железо под током светится, бочка от тока загорается', () => {
  const bus = createBus(), heard = [], bodies = createBodies({ RAPIER, cfg, spit() { }, bus }); bus.on('blast', () => heard.push('blast')); bodies.reset(floor()); bodies.make('ball', 3, 2, 3); const iron = bodies.make('iron', 6, 1.5, 6), barrel = bodies.make('barrel', 11, 1.5, 11), was = paintOf('iron', 0, 0, 2, 6, false); assert.notEqual(paintOf('iron', 0, 0, 2, 6, true), was); assert.ok(KINDS.iron.wire);
  const live = new Array(48).fill(0); live[iron.slot] = 12; bus.on('change', e => heard.push(e.id)); bodies.charge(live); bodies.charge(live); assert.ok(iron.on); assert.deepEqual(heard.splice(0), ['iron-live'], 'книга узнаёт один раз'); live[iron.slot] = 0; bodies.charge(live); assert.ok(!iron.on); live[barrel.slot] = 9; bodies.charge(live); for (let i = 0; i < 90; i++) bodies.step(1 / 60); assert.deepEqual(heard, ['blast']);
});
test('дуги от железа под током бьют только в сторону провода, без тока их нет', () => {
  const at = (x, y, z) => y === 0 && z === 4 && x !== 5 ? P.WIRE : y === 0 ? T.STONE : 0, o = { on: true, K: KINDS.iron, rb: { translation: () => ({ x: 5.4, y: 1.5, z: 4.5 }), rotation: () => ({ x: 0, y: 0, z: 0, w: 1 }) } }, out = []; for (let i = 0; i < 60; i++) sparks([null, o, { on: true, K: KINDS.plate }], at, (...a) => out.push(a));
  assert.ok(out.length > 100); assert.ok(out.every(([x, y, z]) => Math.abs(x - 5.4) > .4 && Math.abs(z - 4.5) < .55 && y > .95 && y < 2)); assert.ok(out.some(([x]) => x < 5) && out.some(([x]) => x > 6)); o.on = false; out.length = 0; sparks([o], at, (...a) => out.push(a)); assert.equal(out.length, 0);
});
test('провод рисуется полосой: у каждого блока рукава к тем соседям, которые проводят, и до края ямы', () => {
  const [W, H, D] = [8, 6, 8], map = new Uint8Array(W * H * D), set = (x, y, z, t) => { map[x + W * (y + H * z)] = t; }; for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) set(x, 0, z, T.STONE);
  for (const [x, z] of [[2, 3], [3, 3], [4, 3], [4, 4], [6, 6]]) set(x, 0, z, P.WIRE); set(5, 0, 4, T.METAL); set(7, 0, 6, 0); const f = facesOf({ map, size: [W, H, D] }), seen = {}; for (let i = 0; i < f.data.length; i += 3) if (f.data[i + 2] === P.WIRE && (f.data[i] >>> 25 & 7) === 2) seen[(f.data[i] & 511) + ',' + (f.data[i] >>> 16 & 511)] = (f.data[i + 1] & 255) - TILES['paint' + P.WIRE][0];
  assert.deepEqual(seen, { '2,3': 2, '3,3': 3, '4,3': 1 + 8, '4,4': 4 + 2, '6,6': 2 }); assert.equal(TILES['paint' + P.WIRE][1], 16); assert.ok(LAYERS <= 256, `слоёв ${LAYERS}`);
});
test('на этапах с током шар в начале ничего не касается и сам никуда не катится', () => {
  for (const s of STAGES.filter(s => s.power)) { const bodies = createBodies({ RAPIER, cfg, spit() { }, bus: createBus() }); bodies.reset(landOf(groundOf(s), size)); const ball = bodies.make('ball', ...s.ball); for (const b of s.bodies) bodies.make(...b); const m = [s.mech, s.twin && s.twin.mech].filter(Boolean); for (const k of m) if (k.moves) for (const at of k.moves.at) bodies.make(k.moves.kind, ...at); for (let i = 0; i < 300; i++) bodies.step(1 / 60); const t = ball.rb.translation(); assert.ok(Math.hypot(t.x - s.ball[0], t.z - s.ball[2]) < .06, `${s.id}: шар ушёл на ${Math.hypot(t.x - s.ball[0], t.z - s.ball[2]).toFixed(2)}`); }
});
