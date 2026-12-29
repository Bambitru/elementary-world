import test from 'node:test';
import assert from 'node:assert/strict';
import { FIELD_BYTES, fieldMesh, fieldOf } from '../../src/view/field.js';
import { STAGES } from '../../src/stages.js';
import { groundOf, T } from '../../src/stages/blocks.js';

const reader = s => { const map = groundOf(s); return (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < 16 && y < 11 && z < 16 ? map[x + 16 * (y + 11 * z)] : 0; };
const limited = STAGES.filter(s => s.pour);

test('поле есть у каждого этапа, где лить можно не везде, и обнимает всю струю', () => {
  assert.ok(limited.length >= 16); for (const s of limited) { const f = fieldOf(s.pour, .8, reader(s)), r = s.pour.r || .8; assert.ok(f.sides.length > 3, s.id); assert.ok(f.x0 <= s.pour.x[0] - r + 1e-9 && f.x1 >= s.pour.x[1] + r - 1e-9 && f.z0 <= s.pour.z[0] - r + 1e-9 && f.z1 >= s.pour.z[1] + r - 1e-9, s.id); assert.equal(f.top, s.pour.top || s.pour.y + 2.5); }
});
test('стенки стоят на земле: ниже земли и выше струи ничего нет', () => {
  for (const s of limited) { const at = reader(s), f = fieldOf(s.pour, .8, at); for (const q of f.sides) { assert.ok(q.foot < f.top, s.id); const x = Math.floor(Math.min(q.from[0], q.to[0]) + 1e-6), z = Math.floor(Math.min(q.from[1], q.to[1]) + 1e-6), under = at(x, q.foot - 1, z), here = at(x, q.foot, z); if (q.solid) assert.ok(under && under !== T.GLASS && (!here || here === T.GLASS), `${s.id} ${x} ${q.foot} ${z}`); } }
});
test('стенка идёт без дыр: куски вместе дают всю её длину', () => {
  const at = () => 0, f = fieldOf({ y: 4, x: [4, 12], z: [6.95, 9.05] }, .8, (x, y) => y < 4 ? T.DIRT || 1 : at()); const sum = f.sides.reduce((a, q) => a + Math.abs(q.to[0] - q.from[0]) + Math.abs(q.to[1] - q.from[1]), 0);
  assert.ok(Math.abs(sum - 2 * (9.6 + 3.7)) < 1e-6); assert.ok(f.sides.every(q => q.foot === 4 && q.solid)); assert.equal(f.tall, false);
});
test('над пропастью поле не тянется до самого низа и без черты земли', () => { const f = fieldOf({ y: 4, top: 9, r: .4, x: [7.6, 7.6], z: [3.5, 3.5] }, .8, () => 0); assert.ok(f.sides.every(q => !q.solid && q.foot === 2.5)); const m = fieldMesh(f, [1, 1, 1], 1); for (let i = 0; i < m.count; i++) assert.ok(m.data[i * 12 + 5] >= 2); });
test('вершины помещаются в отведённое место, цвет и сила доходят до каждой', () => {
  for (const s of limited) { const m = fieldMesh(fieldOf(s.pour, .8, reader(s)), [.4, .7, 1], .5); assert.ok(m.data.byteLength <= FIELD_BYTES, s.id); assert.equal(m.count % 6, 0); for (let i = 0; i < m.count; i++) { assert.ok(Math.abs(m.data[i * 12 + 7] - .4) < 1e-6 && m.data[i * 12 + 10] === .5); assert.ok(m.data[i * 12 + 4] >= -1e-5 && m.data[i * 12 + 6] >= -1e-5); } }
});
