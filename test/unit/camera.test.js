import test from 'node:test'; import assert from 'node:assert/strict';
import { createCamera } from '../../src/view/camera.js';
const VIEW = { yaw: -.36, pitch: .78, dist: 18.5, tx: 7.9, ty: 3.2, tz: 8.2 }, far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
test('без времени камера сразу на месте: так играет робот', () => { const c = createCamera(); c.set(VIEW); c.update(1.6); const a = [...c.eye]; c.turn(100, 0); c.update(1.6); assert.ok(far(a, c.eye) > 5); const b = [...c.eye]; c.update(1.6); assert.ok(far(b, c.eye) < 1e-9); });
test('поворот идёт плавно и заканчивается ровно там же', () => {
  const quick = createCamera(), smooth = createCamera(); for (const c of [quick, smooth]) { c.set(VIEW); c.update(1.6); c.turn(120, 40); c.zoom(1.3); } quick.update(1.6); const start = [...smooth.eye]; smooth.update(1.6, 1 / 60); const one = far(start, smooth.eye); assert.ok(one > .1 && one < far(start, quick.eye) * .6, `за кадр ${one}`);
  let last = one; for (let i = 0; i < 90; i++) smooth.update(1.6, 1 / 60); assert.ok(far(smooth.eye, quick.eye) < .01, `не доехала ${far(smooth.eye, quick.eye)}`);
});
test('облёт в начале этапа приходит на место меньше чем за три секунды и не ныряет под остров', () => { const c = createCamera(); c.set(VIEW); c.update(1.6); const home = [...c.eye]; c.intro(); c.update(1.6, 1 / 60); assert.ok(far(home, c.eye) > 4, 'облёта не видно'); for (let i = 0; i < 180; i++) { c.update(1.6, 1 / 60); assert.ok(c.eye[1] > 6); } assert.ok(far(home, c.eye) < .05, `не доехала ${far(home, c.eye)}`); });
test('луч из центра экрана и обратно попадает в ту же точку', () => { const c = createCamera(); c.set(VIEW); c.update(1.6); const d = c.ray(.3, -.4), p = { x: c.eye[0] + d[0] * 15, y: c.eye[1] + d[1] * 15, z: c.eye[2] + d[2] * 15 }, q = c.project(p); assert.ok(Math.abs(q.x - .3) < 1e-6 && Math.abs(q.y + .4) < 1e-6); });
