import test from 'node:test';
import assert from 'node:assert/strict';
import { qmul, qconj, mixPose, norm3, cross } from '../../src/math.js';

const near = (a, b, e = 1e-9) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < e, `${a} против ${b}`));
const quarter = { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 }; // четверть оборота вокруг вертикали

test('поворот на четверть оборота переводит x в минус z', () => near(qmul(quarter, [1, 0, 0]), [0, 0, -1]));
test('обратный поворот возвращает вектор на место', () => near(qmul(qconj(quarter), qmul(quarter, [.3, -2, 5])), [.3, -2, 5]));
test('середина между двумя положениями', () => {
  const a = { t: { x: 0, y: 0, z: 0 }, q: { x: 0, y: 0, z: 0, w: 1 } }, b = { t: { x: 2, y: 4, z: -2 }, q: { x: 0, y: 0, z: 0, w: -1 } };
  const m = mixPose(a, b, .5);
  near([m.t.x, m.t.y, m.t.z], [1, 2, -1]);
  assert.ok(Math.abs(Math.abs(m.q.w) - 1) < 1e-9, 'один и тот же поворот с разным знаком не должен схлопнуться в ноль');
});
test('нормировка нулевого вектора не даёт NaN', () => assert.deepEqual(norm3([0, 0, 0]), [0, 0, 0]));
test('векторное произведение', () => assert.deepEqual(cross([1, 0, 0], [0, 1, 0]), [0, 0, 1]));
