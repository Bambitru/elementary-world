// Показ записи глазами зрителя: скорость от половины до трёх, камеру можно повернуть и вернуть, просто щелчок её не трогает
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCamera } from '../../src/view/camera.js';
import { createInput } from '../../src/play/input.js';
import { createReplay, SPEEDS } from '../../src/play/replay.js';
import { createRecorder } from '../../src/play/recorder.js';
import { stageById } from '../../src/stages.js';

const HOME = [.25, .75, 18, 8, 3, 8];
function show() {
  const rec = createRecorder(); rec.start({ id: 'pit', S: 3 }); for (let i = 0; i < 400; i++) { const down = i % 100 > 40 && i % 100 < 80; rec.input({ eye: [1, 9, 3], dir: [0, -1, 0], cam: HOME, down, start: i % 100 === 41, up: i % 100 === 80, tool: 'water', slow: false, touch: false }); rec.frame({ things: [[0, 'ball', [4 + i / 60, 4, 8, 0, 0, 0, 1]]], mechs: [{ open: 0, fill: 0, on: false, angle: 0, turned: 0, spin: 0 }] }); }
  const on = {}, canvas = { addEventListener: (k, f) => { on[k] = f; }, setPointerCapture() { }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) }, camera = createCamera(), input = createInput(canvas, camera), stage = stageById('pit'), cam = { yaw: 1, pitch: .5, dist: 20, tx: 8, ty: 3, tz: 8 }, begin = () => camera.set(stage.cam); camera.set(cam);
  const game = { stage, showing: null, mech: {}, twin: {}, startShow() { game.showing = {}; begin(); return {}; }, endShow() { game.showing = null; }, shelf: () => null, again: begin, tools: ['water'] }, tools = { id: 'water', aim: null, choose() { } };
  const replay = createReplay({ game, screen: { hint() { }, replay() { } }, input, camera, tools, bodies: { list: [] } }); replay.start(rec.finish({ points: 500, spent: {}, kicks: 0 }));
  const e = (id, x, y) => ({ pointerId: id, pointerType: 'mouse', clientX: x, clientY: y, button: 0, buttons: 1, preventDefault() { } }), drag = (dx, dy) => { on.pointerdown(e(1, 400, 300)); on.pointermove(e(1, 400 + dx, 300 + dy)); on.pointerup(e(1, 400 + dx, 300 + dy)); }, run = n => { for (let i = 0; i < n; i++) { replay.step(); camera.update(1.5, 1 / 60); } };
  return { replay, camera, input, on, e, drag, run, cam };
}
test('скорость ходит по ступеням и не выходит за края', () => {
  const { replay } = show(); assert.deepEqual(SPEEDS, [.5, 1, 1.5, 2, 2.5, 3]); assert.equal(replay.speed, 1); replay.faster(-1); replay.faster(-1); assert.equal(replay.at().speed, .5); for (let i = 0; i < 9; i++) replay.faster(1); assert.equal(replay.at().speed, 3);
});
test('щелчок камеру не трогает, а повёрнутая остаётся у зрителя, и после перехода к началу тоже', () => {
  const w = show(); w.run(5); assert.equal(w.camera.goal.yaw, HOME[0]); w.drag(2, 1); assert.equal(w.replay.free, false); w.drag(100, 20); assert.equal(w.replay.at().free, true); const { yaw, pitch } = w.camera.goal; assert.notEqual(yaw, HOME[0]); w.run(60); assert.equal(w.camera.goal.yaw, yaw); assert.ok(Math.abs(w.camera.target.yaw - yaw) < .01);
  w.replay.seek(-1); w.run(3); assert.equal(w.camera.goal.yaw, yaw); assert.equal(w.camera.goal.pitch, pitch); assert.equal(w.input.down, false, 'рука зрителя льёт воду');
});
test('«Камера» возвращает вид записи плавно и коротким путём, и на паузе тоже', () => {
  const w = show(); w.run(5); for (let i = 0; i < 30; i++) w.drag(100, 0); w.run(60); w.replay.home(); assert.equal(w.replay.free, false); assert.equal(w.camera.goal.yaw, HOME[0]); assert.ok(Math.abs(w.camera.target.yaw - HOME[0]) <= Math.PI + 1e-9); const from = w.camera.target.yaw; w.run(1); assert.ok(Math.abs(w.camera.target.yaw - from) < 1.5, 'прыжок');
  for (let i = 0; i < 90; i++) w.camera.update(1.5, 1 / 60); assert.ok(Math.abs(w.camera.target.yaw - HOME[0]) < .01); w.run(95); assert.equal(w.camera.target.yaw, HOME[0]);
});
test('колесо и два пальца приближают, после показа камера игрока прежняя, а рука снова его', () => {
  const w = show(); w.run(5); w.on.wheel({ deltaY: 300, preventDefault() { } }); assert.ok(w.replay.free && w.camera.goal.dist > HOME[2]); const d = w.camera.goal.dist; w.on.pointerdown(w.e(1, 300, 300)); w.on.pointerdown(w.e(2, 400, 300)); w.on.pointermove(w.e(2, 500, 300)); assert.ok(Math.abs(w.camera.goal.dist - d / 2) < 1e-6); w.on.pointerup(w.e(1, 300, 300)); w.on.pointerup(w.e(2, 500, 300));
  w.replay.stop(); for (const k in w.cam) assert.equal(w.camera.goal[k], w.cam[k], k); w.on.pointerdown(w.e(1, 400, 300)); assert.equal(w.input.down, true);
});
