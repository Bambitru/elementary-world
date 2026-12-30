// Механизмы этапов: кнопка, ворота, поршень, колесо, пушка. Вещества понарошку, предметы настоящие
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { makeConfig, MAXB } from '../../src/config.js';
import { createBus } from '../../src/bus.js';
import { createBodies } from '../../src/engine/bodies.js';
import { createMech } from '../../src/play/mech.js';
import { landOf } from '../../src/engine/land.js';
import { createGear } from '../../src/play/gear.js';
import { STAGES, groundOf } from '../../src/stages.js';

before(async () => { const w = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = w; });
const GATE = { kind: 'gate', at: [[8.5, 4.5, 7.5], [8.5, 5.5, 7.5]], by: [0, -2.06, 0], sec: .8 };
function world(mech, ball = [4.2, 4.76, 8]) {
  const cfg = makeConfig(3), bus = createBus(), heard = [], matter = { zones: [], spots: null, n: 0, watch(b) { this.spots = b; }, add() { this.n++; } }; bus.on('*', e => heard.push(e.type)); const bodies = createBodies({ RAPIER, cfg, bus, spit() { } }); bodies.reset(landOf(groundOf(STAGES[0]), [16, 11, 16])); bodies.make('ball', ...ball);
  const m = createMech({ cfg, matter, bodies, bus }), stage = { ball, mech }; m.reset(stage); const run = n => { for (let i = 0; i < n; i++) { m.step(1 / 60); bodies.step(1 / 60); } }, y = k => bodies.list[m.parts.moves[k].slot].rb.translation().y; return { m, bodies, matter, heard, run, y, stage };
}
const steam = { press: { by: 'steam', zone: [5, 7, 2, 8, 8, 4], need: .5, latch: true, at: [6.5, 7.5, 3], face: 'down' }, moves: GATE, wire: [[6.5, 8, 3], [8.5, 8, 3], [8.5, 6, 6]] };
const weight = { press: { by: 'weight', zone: [10, 4, 11, 12, 6, 13], need: 1.5, at: [11, 4.5, 12], face: 'up' }, moves: GATE, wire: [[11, 4, 11], [8.5, 4, 11]] };

test('место для пара передаётся видеокарте', () => assert.deepEqual(world(steam).matter.spots, [[5, 7, 2, 8, 8, 4]]));
test('пара мало: кнопка подалась, ворота закрыты; пара хватило: ворота ушли и не закрылись обратно', () => {
  const w = world(steam); w.run(30); assert.equal(w.m.fill, 0); w.matter.zones = [{ steam: .25, weight: 0 }]; w.run(120); assert.ok(Math.abs(w.m.fill - .5) < .02, 'нажата на ' + w.m.fill); assert.ok(!w.m.on); assert.ok(Math.abs(w.y(0) - 4.5) < 1e-3);
  w.matter.zones = [{ steam: .8, weight: 0 }]; w.run(150); assert.ok(w.m.on && w.m.open === 1); assert.ok(Math.abs(w.y(0) - 2.44) < .01 && Math.abs(w.y(1) - 3.44) < .01, 'ворота на ' + w.y(0)); w.matter.zones = [{ steam: 0, weight: 0 }]; w.run(300); assert.ok(w.m.on, 'защёлка не держит'); assert.equal(w.heard.filter(t => t === 'press').length, 1);
});
test('плита держит ворота, пока на ней груз: камень, песок, но не сам шар', () => {
  const w = world(weight); w.bodies.ball.rb.setTranslation({ x: 11, y: 5, z: 12 }, true); w.run(60); assert.ok(!w.m.on, 'шар нажал сам'); w.bodies.ball.rb.setTranslation({ x: 4.2, y: 4.76, z: 8 }, true);
  const s = w.bodies.make('stone', 11, 4.9, 12); w.run(120); assert.ok(w.m.on && w.m.open === 1, 'камень не нажал: ' + w.m.fill); s.rb.setTranslation({ x: 5, y: 4.5, z: 12 }, true); w.run(120); assert.ok(!w.m.on && w.m.open === 0, 'без камня ворота открыты'); assert.ok(Math.abs(w.y(0) - 4.5) < 1e-3);
  w.matter.zones = [{ steam: 0, weight: 1.7 }]; w.run(120); assert.ok(w.m.on, 'песок не нажал');
});
test('камень в руке над плитой не считается', () => { const w = world(weight), s = w.bodies.make('stone', 11, 5.2, 12); w.bodies.held = s; w.run(3); assert.equal(w.m.fill, 0); });
test('поршень идёт за паром и сверху защёлкивается', () => {
  const lift = { press: { by: 'steam', zone: [5, 2, 11, 7, 6, 13], need: 1, latch: true }, moves: { kind: 'lift', at: [[5.5, 4.5, 11.5], [6.5, 4.5, 11.5], [5.5, 4.5, 12.5], [6.5, 4.5, 12.5]], by: [0, 2, 0], sec: 1.5, follow: true } }, w = world(lift, [6, 5.8, 12]);
  w.matter.zones = [{ steam: .5, weight: 0 }]; w.run(200); assert.ok(Math.abs(w.y(0) - 5.5) < .1, 'на полпути ' + w.y(0)); w.matter.zones = [{ steam: 1.2, weight: 0 }]; w.run(200); assert.ok(Math.abs(w.y(0) - 6.5) < .01); assert.ok(w.bodies.ball.rb.translation().y > 7.6, 'шар не поднялся'); w.matter.zones = [{ steam: 0, weight: 0 }]; w.run(200); assert.ok(Math.abs(w.y(0) - 6.5) < .01, 'поршень упал'); assert.deepEqual(w.m.shift().map(v => +v.toFixed(2)), [0, 2, 0]);
});
test('колесо крутит то, что падает на лопасти; обороты открывают ворота и назад не идут', () => {
  const mill = { wheel: { at: [8, 7, 3], r: 1.2, n: 6, turns: .5, dir: -1 }, moves: { ...GATE, follow: true } }, w = world(mill); w.run(60); assert.equal(w.m.spin, 0, 'крутится само'); assert.equal(w.m.parts.wheel.length, 6);
  for (let i = 0; i < 240 && !w.m.on; i++) { for (const p of w.m.parts.wheel) { const o = w.bodies.list[p.slot], x = o.rb.translation().x; o.force = { J: [0, x > 8.6 ? -6 : 0, 0], L: [0, 0, 0] }; } w.run(1); } assert.ok(w.m.on, 'не докрутилось: ' + w.m.fill); assert.ok(w.m.spin < 0, 'не в ту сторону'); for (const p of w.m.parts.wheel) w.bodies.list[p.slot].force = null; w.run(900); assert.ok(Math.abs(w.m.spin) < .02, 'крутится вечно ' + w.m.spin); assert.equal(w.m.open, 1);
});
test('струя крутит колесо одинаково, как бы редко ни отвечала видеокарта', () => { // один ответ за несколько шагов: при 30 кадрах в секунду мельница стояла, хотя вода лилась
  const mill = { wheel: { at: [8, 7, 3], r: 1.2, n: 6, turns: .5, dir: -1 }, moves: { ...GATE, follow: true } }, S = 3;
  const turned = every => { const w = world(mill); w.run(2); for (let n = 1; n <= 120; n++) { if (n % every === 0) { const i = new Int32Array(MAXB * 16); for (const p of w.m.parts.wheel) if (w.bodies.list[p.slot].rb.translation().x > 8.6) i[p.slot * 16 + 1] = -.5 * 1000 * S * every; w.bodies.push({ i, steps: every, last: n }); } w.run(1); } return w.m.turned; };
  const usual = turned(1); assert.ok(usual > .5, 'не крутится и при частых ответах: ' + usual); for (const k of [2, 3, 6]) { const t = turned(k); assert.ok(Math.abs(t - usual) < usual * .15, `ответ раз в ${k} шага: повернулось на ${t.toFixed(2)}, а должно на ${usual.toFixed(2)}`); }
});
test('пушка стреляет, когда накопился пар, и заряжается снова', () => {
  const gun = { press: { by: 'steam', zone: [2, 6, 2, 4, 8, 4], need: .5 }, gun: { to: [7, 11, 0], wait: .3 } }, w = world(gun); w.matter.zones = [{ steam: 1, weight: 0 }]; let top = 0; for (let i = 0; i < 90; i++) { w.run(1); top = Math.max(top, w.bodies.ball.rb.translation().y); if (w.heard.includes('shot')) w.matter.zones = [{ steam: 0, weight: 0 }]; }
  assert.equal(w.heard.filter(t => t === 'shot').length, 1); assert.ok(top > 6.5, 'шар не взлетел: ' + top); assert.ok(w.matter.n > 10, 'нет клубов пара'); assert.ok(!w.m.on && w.m.fill < 1, 'не разрядилась');
});
test('состояние для перемотки возвращается', () => { const w = world(steam); w.matter.zones = [{ steam: .3, weight: 0 }]; w.run(100); const a = w.m.meta(), snap = w.bodies.save(); w.matter.zones = [{ steam: 1, weight: 0 }]; w.run(200); assert.ok(w.m.on); w.bodies.load(snap); w.m.setMeta(a); w.matter.zones = [{ steam: .3, weight: 0 }]; w.run(30); assert.ok(!w.m.on && w.m.open === 0 && Math.abs(w.m.fill - .6) < .03); assert.ok(Math.abs(w.y(0) - 4.5) < 1e-3); });
test('провод показывает, сколько набралось: огонёк бежит к воротам', () => { const w = world(steam), lit = () => { let n = 0, all = 0; w.m.marks((x, y, z, k, c) => { all++; if (c[0] > .7 || c[1] > .7) n++; }); return [n, all]; }; const [a, all] = lit(); assert.ok(all > 8 && all < 60); assert.equal(a, 0); w.matter.zones = [{ steam: .25, weight: 0 }]; w.run(120); const [b] = lit(); assert.ok(b > all * .3 && b < all * .7, `горит ${b} из ${all}`); w.matter.zones = [{ steam: 1, weight: 0 }]; w.run(100); assert.equal(lit()[0], all); });
test('этап без механизма: всё тихо', () => { const w = world(undefined); w.run(10); assert.deepEqual(w.matter.spots, []); assert.equal(w.m.fill, 0); w.m.marks(() => assert.fail('рисовать нечего')); assert.deepEqual(w.m.shift(), [0, 0, 0]); });

test('показ записи: ворота, кнопка и колесо стоят, как в записи, а нажатие слышно один раз', () => {
  const w = world(steam); w.m.lead = { open: .5, fill: .7, on: false, angle: 0, turned: 0, spin: 0 }; w.run(3); assert.ok(Math.abs(w.y(0) - (4.5 - 2.06 * .5)) < .01, 'ворота на ' + w.y(0)); assert.equal(w.m.fill, .7); w.m.lead = { ...w.m.lead, open: 1, fill: 1, on: true }; w.run(5); assert.ok(w.m.on && Math.abs(w.y(0) - 2.44) < .01); assert.equal(w.heard.filter(t => t === 'press').length, 1); w.m.lead = null; w.run(60); assert.ok(w.m.on, 'отпустили, а защёлка не держит');
  const mill = { wheel: { at: [8, 7, 3], r: 1.2, n: 6, turns: .5, dir: -1 }, moves: { ...GATE, follow: true } }, v = world(mill); v.m.lead = { open: .3, fill: .3, on: false, angle: .9, turned: 1.2, spin: -2 }; v.run(3); assert.equal(v.m.angle, .9); const t = v.bodies.list[v.m.parts.wheel[0].slot].rb.translation(); assert.ok(Math.hypot(t.x - (8 + Math.cos(.9) * 1.2), t.y - (7 + Math.sin(.9) * 1.2)) < .01, 'лопасть не там');
});
test('у второго механизма своё место: первый смотрит на своё, второй на своё', () => {
  const w = world(weight), twin = createMech({ cfg: makeConfig(3), matter: w.matter, bodies: w.bodies, bus: createBus() }); twin.reset({ ball: [4, 5, 8], mech: { press: { by: 'power', zone: [1, 4, 4, 2, 5, 5], need: .3 } } }, true); twin.slot = 1; w.matter.zones = [{ weight: 0, power: 0 }, { weight: 0, power: 2 }]; for (let i = 0; i < 60; i++) { w.m.step(1 / 60); twin.step(1 / 60); } assert.ok(twin.on && !w.m.on); w.matter.zones = [{ weight: 9, power: 0 }, { weight: 0, power: 0 }]; for (let i = 0; i < 60; i++) { w.m.step(1 / 60); twin.step(1 / 60); } assert.ok(!twin.on && w.m.on); twin.reset({}, true); assert.equal(twin.slot, 0);
});
test('кнопка наоборот с запасом: горстка песка не мешает, а пока лежит куча, ворота закрыты', () => {
  const w = world({ press: { ...weight.press, off: true, latch: true, need: 2, tare: 1 }, moves: GATE }); w.matter.zones = [{ weight: 5 }]; w.run(90); assert.ok(!w.m.on && w.m.open === 0); w.matter.zones = [{ weight: 2 }]; w.run(90); assert.ok(!w.m.on, 'открылась раньше времени'); w.matter.zones = [{ weight: .8 }]; w.run(90); assert.ok(w.m.on && w.m.open === 1); w.matter.zones = [{ weight: 5 }]; w.run(90); assert.ok(w.m.on, 'защёлка не держит');
});
test('ветер крутит колесо, если дуть на верхние лопасти, а по середине не крутит', () => {
  const spin = y => { const w = world({ wheel: { at: [6.5, 7.4, 3.5], r: 1.2, n: 6, turns: .8, dir: -1 }, moves: GATE }), gear = createGear({ cfg: makeConfig(3), matter: w.matter, bodies: w.bodies, bus: createBus() }); for (let i = 0; i < 420; i++) { gear.blow({ at: [3.6, y, 3.5], dir: [1, 0, 0] }); gear.step(1 / 60, { mech: w.m, twin: {} }); w.m.step(1 / 60); w.bodies.step(1 / 60); } return w.m; };
  const top = spin(8.4), mid = spin(7.4); assert.ok(top.on, 'повернулось на ' + top.turned.toFixed(2)); assert.ok(!mid.on, 'закрутилось и от середины'); });
