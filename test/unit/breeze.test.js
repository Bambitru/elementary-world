// Ветер и магнит в руках игрока: нажал, повёл, отпустил. Предметы и камера настоящие, вещества и экран понарошку
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { DT, makeConfig } from '../../src/config.js';
import { createBus } from '../../src/bus.js';
import { createBodies } from '../../src/engine/bodies.js';
import { createGame } from '../../src/play/game.js';
import { createTools } from '../../src/play/tools.js';
import { createCamera } from '../../src/view/camera.js';
import { T } from '../../src/stages.js';

before(async () => { const w = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = w; });
const any = (o = {}) => new Proxy(o, { get: (q, k) => q[k] !== undefined ? q[k] : () => { } });
function desk(more = {}) {
  const cfg = makeConfig(3), bus = createBus(), camera = createCamera(), matter = { pick: null, air: [], pumps: [], zones: [], touch: { burn: 0, grain: 0 }, origin: [0, 0, 0], budget: 4e4, alive: () => 0, reset() { }, fill() { }, add() { }, watch() { }, setGround() { }, keep: slot => ({ slot }), recall() { } }, bodies = createBodies({ RAPIER, cfg, bus, spit() { } }), input = { x: 0, y: 0, down: false, start: false, up: false, over: true, touch: false, used() { this.start = this.up = false; } };
  const game = createGame({ cfg, matter, bodies, draw: any(), camera, screen: any({ hinting: () => false }), bus, save: { best: {}, ways: {}, all: true } }), tools = createTools({ cfg, matter, bodies, camera, input, game, screen: any({ hinting: () => false }), bus });
  game.enter({ id: 'try', n: 0, name: 'Проба', theme: 0, tools: ['wind', 'magnet'], price: { wind: 100, magnet: 80 }, gives: [], hint: '', pad: [12, 14, 1, 3], trap: null, kick: { max: 7.8, up: .1 }, help: () => '', bodies: [], fills: [], ball: [4.2, 4.76, 8], cam: { yaw: -.36, pitch: .9, dist: 18.5, tx: 7.9, ty: 3.2, tz: 8.2 }, ground(g) { g.set(0, 15, 3, 3, 0, 15, T.STONE); }, ...more }); tools.reset(); camera.update(1.6);
  let clock = 0; const at = o => { const t = o.rb.translation(); return [t.x, t.y, t.z]; }, aim = p => { const q = camera.project({ x: p[0], y: p[1], z: p[2] }); input.x = q.x; input.y = q.y; }, run = n => { for (let i = 0; i < n; i++) { clock += 1000 / 60; tools.step(clock, DT); game.machines(DT); bodies.step(DT); } };
  return { game, tools, bodies, input, at, aim, run, matter, camera, press: p => { aim(p); input.down = input.start = true; }, let_: () => { input.down = false; input.up = true; } };
}

test('ветер: нажали и держим на месте, не дует и не стоит ничего; повели, и дует в ту сторону', () => {
  const w = desk(); w.tools.choose('wind', true); w.run(5); w.press([2.4, 4, 8]); w.run(20); assert.equal(w.game.points(), 1000); assert.equal(w.matter.air.length, 0); w.aim([6, 4, 8]); w.run(30); assert.equal(w.matter.air.length, 1); const j = w.matter.air[0]; assert.ok(j.dir[0] > .98 && Math.abs(j.dir[1]) < 1e-6); assert.ok(Math.abs(j.at[0] - 2.4) < .1, 'дует не оттуда, где нажали'); assert.ok(w.game.points() < 960 && w.game.points() > 930, 'очков ' + w.game.points()); assert.ok(w.at(w.bodies.ball)[0] > 4.4);
  w.aim([2.4, 4, 4]); w.run(5); assert.ok(w.matter.air[0].dir[2] < -.98, 'не повернулся'); w.let_(); w.run(2); assert.equal(w.matter.air.length, 0); const p = w.game.points(); w.run(30); assert.equal(w.game.points(), p);
});
test('ветер не начинается на шаре: там толчок', () => { const w = desk(); w.tools.choose('wind', true); w.run(5); w.press(w.at(w.bodies.ball)); w.run(1); const b = w.at(w.bodies.ball); w.aim([b[0] + 3, b[1], b[2]]); w.run(10); assert.equal(w.matter.air.length, 0); assert.ok(w.tools.kicking()); });
test('магнит ведёт железо за курсором и не ползёт сам, когда курсор на железе', () => {
  const w = desk({ bodies: [['iron', 5, 4.5, 4], ['stone', 5, 4.5, 11]] }), iron = w.bodies.list.find(o => o && o.kind === 'iron'), stone = w.bodies.list.find(o => o && o.kind === 'stone'); w.tools.choose('magnet', true); w.run(20); w.press([5, 4.5, 4.5]); w.run(90); assert.ok(Math.hypot(w.at(iron)[0] - 5, w.at(iron)[2] - 4) < .75, 'уполз сам: ' + w.at(iron)); for (let i = 0; i < 90; i++) { w.aim([5 + i * .04, 4.5, 4]); w.run(1); } w.run(40); assert.ok(Math.hypot(w.at(iron)[0] - 8.56, w.at(iron)[2] - 4) < .4, 'не доехал: ' + w.at(iron)); assert.ok(w.game.points() < 760); w.let_(); w.run(5); assert.deepEqual(w.game.gear.tugged, []); assert.ok(Math.hypot(w.at(stone)[0] - 5, w.at(stone)[2] - 11) < .1);
});
test('магниту нечего тянуть: ничего и не стоит', () => { const w = desk(); w.tools.choose('magnet', true); w.run(5); w.press([9, 4, 9]); w.run(60); assert.equal(w.game.points(), 1000); });
test('приборы этапа работают от механизма, возвращаются при перемотке и сбрасываются на другом этапе', () => {
  const w = desk({ gear: [{ kind: 'fan', at: [2, 4.75, 8], dir: [1, 0, 0], r: 1, len: 9, v: 13 }] }); w.run(30); assert.equal(w.matter.air.length, 1); const m = w.game.meta(); w.run(30); w.game.setMeta(m); assert.deepEqual(w.game.meta().gear, m.gear); w.game.load('pit'); w.run(3); assert.equal(w.matter.air.length, 0);
});
test('молот бьёт по песку, который лежит на кнопке, а по голой кнопке нет', () => { const w = desk({ tools: ['hammer'], price: { hammer: 50 }, mech: { press: { by: 'weight', zone: [8, 4, 7, 9, 6, 9], need: 1, at: [8.5, 4.5, 8], face: 'up' } } }), hit = () => { w.press([8.5, 4.4, 8]); w.run(2); w.let_(); w.run(20); }; w.tools.choose('hammer', true); w.run(5); hit(); assert.equal(w.game.points(), 1000, 'за удар по кнопке взяли плату'); const top = { x: 8.5, y: 4.62, z: 8 }; w.matter.pick = [top.x, top.y, top.z].map(v => v * 3); let tool = 0; w.press([8.5, 4.4, 8]); w.run(1); tool = w.tools.act.tool; w.let_(); w.run(20); assert.equal(tool, 2, 'удар не дошёл до песка'); assert.equal(w.game.points(), 950); });
test('курсор убежал далеко: железо не теряется, а едет следом, пока держат', () => { const w = desk({ bodies: [['iron', 4, 4.5, 4]] }), iron = w.bodies.list.find(o => o && o.kind === 'iron'); w.tools.choose('magnet', true); w.run(10); w.press([4, 4.5, 4.4]); w.run(10); w.aim([12, 4.5, 4]); w.run(160); assert.ok(Math.hypot(w.at(iron)[0] - 12, w.at(iron)[2] - 4) < .6, 'потерялось: ' + w.at(iron)); w.let_(); w.run(3); assert.ok(!iron.slick); });
test('показ записи: толчок там, где он был в записи, а не там, где луч задел шар', () => {
  const w = desk(); w.tools.choose('wind', true); w.run(5); const eye = [...w.camera.eye], to = p => { const d = p.map((v, i) => v - eye[i]), l = Math.hypot(...d); return d.map(v => v / l); }, ball = w.at(w.bodies.ball);
  w.tools.aim = { eye, dir: to([ball[0] + 3, ball[1], ball[2]]), kick: true }; w.input.down = w.input.start = true; w.run(3); assert.ok(w.tools.kicking(), 'стрелки нет'); w.tools.aim = null; w.let_(); w.run(3);
  const kicks = w.game.kicks; w.tools.aim = { eye, dir: to(w.at(w.bodies.ball)), kick: false }; w.input.down = w.input.start = true; w.run(3); assert.ok(!w.tools.kicking(), 'в записи толчка нет'); w.tools.aim = null; w.let_(); w.run(2); assert.equal(w.game.kicks, kicks);
});
