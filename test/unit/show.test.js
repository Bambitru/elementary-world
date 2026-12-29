// Показ записи: сам не закрывается, а по действиям можно ходить вперёд и назад
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { DT, makeConfig } from '../../src/config.js';
import { createBus } from '../../src/bus.js';
import { createBodies } from '../../src/engine/bodies.js';
import { createGame } from '../../src/play/game.js';
import { BEFORE, createReplay } from '../../src/play/replay.js';
import { createCamera } from '../../src/view/camera.js';
import { emptySave } from '../../src/score.js';

before(async () => { const w = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = w; });
const any = () => new Proxy({}, { get: (o, k) => o[k] || (() => { }) });
function play({ shelf = true } = {}) { // этап понарошку: видеокарты нет, но её закладки считаем
  const log = { kept: [], back: [], dropped: 0, begun: 0 }, matter = { zones: [], turned: [], touch: { burn: 0, grain: 0 }, origin: [0, 0, 0], reset() { log.begun++; }, fill() { }, add() { }, watch() { }, setGround() { }, keep: slot => ({ slot }), recall() { } }; if (shelf) matter.shelf = n => ({ places: n, keep(slot) { log.kept.push(slot); return { slot, id: log.kept.length }; }, recall(m) { log.back.push(m.slot); }, drop() { log.dropped++; } });
  const bodies = createBodies({ RAPIER, cfg: makeConfig(3), bus: createBus(), spit() { } }), camera = createCamera(), game = createGame({ cfg: makeConfig(3), matter, bodies, draw: any(), camera, screen: any(), bus: createBus(), save: { ...emptySave(), all: true } }); game.load('pit');
  const input = { lock() { }, release() { this.down = false; } }, tools = { id: 'water', aim: null, choose(t) { this.id = t; }, reset() { } }, r = createReplay({ game, screen: { replay() { }, hint() { } }, input, camera, tools, bodies });
  return { game, bodies, matter, log, input, r, at: () => { const t = bodies.ball.rb.translation(); return [t.x, t.y, t.z]; }, run(n) { for (let i = 0; i < n; i++) { r.step(); bodies.step(DT); } } };
}
// запись, которой не было: шар едет вправо, льют три раза по пятнадцать шагов, потом толчок
const PLAN = [[90, 105], [300, 315], [520, 535]], N = 700, X = n => 4 + 8 * n / N;
function tape() { const keys = [], pays = []; for (const [a, b] of PLAN) { keys.push([a, 3, 0], [a + 1, 1, 0], [b, 4, 0], [b + 1, 0, 0]); for (let n = a; n < b; n++) pays.push([n, 'water', .05]); } return { v: 1, id: 'pit', S: 3, n: N, points: 700, spent: { water: 30 }, kicks: 0, tidy: true, tools: ['water'], aims: Float32Array.from([0, 0, 9, 0, 0, -1, 0]), cams: Float32Array.from([0, 0, .8, 18, 8, 3, 8]), keys: Int32Array.from([[0, 0, 0], ...keys].flat()), pays, events: [], things: [{ slot: 0, kind: 'ball', from: 0, to: N - 1, t: Int32Array.from([0, N - 1]), p: Float32Array.from([X(0), 4.75, 8, 0, 0, 0, 1, X(N - 1), 4.75, 8, 0, 0, 0, 1]) }], mechs: [new Float32Array(0), new Float32Array(0)] }; }
const stands = (n, want, text) => assert.ok(Math.abs(n - want) <= 1, `${text || ''} шаг ${n}, а нужен ${want}`), near = (w, n, text) => assert.ok(Math.abs(w.at()[0] - X(n)) < .05, `${text}: шар у ${w.at()[0].toFixed(2)}, а должен у ${X(n).toFixed(2)}`);

test('досмотрели до конца: показ стоит на последнем месте, пока его не закроют', () => { const w = play(), said = []; let ends = 0; w.r.start(tape(), { whole: () => { ends++; }, after: d => said.push(d) }); w.run(N + 900); assert.ok(w.r.on && w.r.over); assert.equal(ends, 1, 'о конце говорят один раз'); assert.deepEqual(said, []); near(w, N - 1, 'в конце'); assert.equal(w.r.at().over, true); w.r.stop(); assert.ok(!w.r.on); assert.deepEqual(said, [true]); assert.equal(w.log.dropped, 1, 'память видеокарты вернули'); });
test('щелчок по действию впереди: мир быстро доезжает до мгновения перед ним', () => { const w = play(); w.r.start(tape()); w.run(20); assert.ok(!w.r.seeking); w.r.seek(1); assert.ok(w.r.seeking); let n = 0; while (w.r.seeking && n++ < 900) w.run(1); stands(w.r.at().n, PLAN[1][0] - BEFORE); near(w, PLAN[1][0] - BEFORE, 'перед вторым действием'); w.run(BEFORE + 3); assert.equal(w.r.at().i, 1); assert.equal(w.input.down, true, 'дальше показ идёт как обычно'); });
test('щелчок по действию позади: возвращаемся по закладке, а не с самого начала', () => { const w = play(); w.r.start(tape()); w.run(600); const kept = w.log.kept.length, begun = w.log.begun; assert.ok(kept >= 2); w.r.seek(1); let n = 0; while (w.r.seeking && n < 900) { w.run(1); n++; } assert.ok(n <= 1, `ехали ${n} шагов`); assert.equal(w.log.begun, begun, 'этап не начинали заново'); assert.equal(w.log.back.length, 1); w.run(1); near(w, PLAN[1][0] - BEFORE, 'перед вторым'); w.run(500); assert.ok(w.r.over); });
test('после конца: и к действию, и на самое начало', () => { const w = play(); let ends = 0; w.r.start(tape(), { whole: () => { ends++; } }); w.run(N + 50); assert.ok(w.r.over); w.r.seek(2); w.run(3); assert.ok(!w.r.over); near(w, PLAN[2][0] - BEFORE + 1, 'перед третьим'); w.r.seek(-1); w.run(2); assert.ok(!w.r.over); near(w, 1, 'сначала'); w.run(N + 60); assert.ok(w.r.over); assert.equal(ends, 1); });
test('видеокарта не дала места под закладки: назад всё равно можно, просто с начала и быстро', () => { const w = play({ shelf: false }); w.r.start(tape()); w.run(600); const begun = w.log.begun; w.r.seek(0); assert.equal(w.log.begun, begun + 1); let n = 0; while (w.r.seeking && n++ < 900) w.run(1); stands(w.r.at().n, PLAN[0][0] - BEFORE); near(w, PLAN[0][0] - BEFORE, 'перед первым'); assert.ok(w.r.on); });
test('стрелками: к прошлому и к следующему действию', () => { const w = play(); w.r.start(tape()); const go = d => { w.r.hop(d); let n = 0; while (w.r.seeking && n++ < 900) w.run(1); return w.r.at().n; }; w.run(5); stands(go(1), PLAN[0][0] - BEFORE); w.run(BEFORE + 5); stands(go(1), PLAN[1][0] - BEFORE); w.run(BEFORE + 90); stands(go(-1), PLAN[1][0] - BEFORE, 'давно идёт: к началу этого же'); stands(go(-1), PLAN[0][0] - BEFORE, 'сразу ещё раз: к прошлому'); stands(go(-1), 0, 'раньше первого только начало'); });
test('ушли на другой этап посреди перемотки: показ кончился, память возвращена', () => { const w = play(); w.r.start(tape()); w.run(10); w.r.seek(2); w.run(3); w.game.load('rubble'); w.r.check(); assert.ok(!w.r.on && !w.r.seeking); assert.equal(w.log.dropped, 1); assert.equal(w.game.stage.id, 'rubble'); });
