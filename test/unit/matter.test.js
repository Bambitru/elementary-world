import test from 'node:test'; import assert from 'node:assert/strict';
import { spotsOf } from '../../src/engine/matter.js';
test('место, где считают воду и пар, стоит в мире: окно переехало, а место осталось', () => {
  const box = [41, 20, 34, 43, 23, 36], a = spotsOf([box], [16, 16, 32], 3), b = spotsOf([box], [32, 16, 32], 3);
  assert.deepEqual([...a.slice(0, 8)], [75, 12, 6, 1, 81, 21, 12, 0]); assert.deepEqual([...b.slice(0, 8)], [27, 12, 6, 1, 33, 21, 12, 0]); assert.equal(b[11], 0, 'второго места нет');
});
import { soundsOf, turnsOf } from '../../src/engine/matter.js'; import { CHANGES, MATERIALS, changesWGSL } from '../../src/materials.js'; import { SHOW } from '../../src/engine/wgsl/life.js'; import { REACT } from '../../src/engine/wgsl/heat.js'; import { makeConfig } from '../../src/config.js';
test('из ответа видеокарты видно, сколько вещества звучит и где оно', () => {
  const S = 3, i = new Int32Array(48 * 16), steps = 2, blocks = 1.5, sum = blocks * 8 * S ** 3 * steps; i.set([sum, sum * 12, sum * 15, sum * 24], 4 * 16 + 12); const q = soundsOf(i, steps, S, [16, 4, 32]);
  assert.ok(Math.abs(q.water.n - 1.5) < 1e-6); assert.deepEqual([q.water.x, q.water.y, q.water.z], [20, 9, 40]); assert.equal(q.lava.n, 0); assert.deepEqual(Object.keys(q), ['water', 'lava', 'steam', 'fire', 'sand']);
});
test('каждое превращение вещества видеокарта считает на своём месте', () => {
  assert.equal(CHANGES.length, 11); assert.equal(new Set(CHANGES.map(c => c.id)).size, 11); assert.ok(CHANGES.length <= 12, 'места 9..11 у предметов вмещают двенадцать'); const text = changesWGSL(); CHANGES.forEach((c, k) => assert.match(text, new RegExp(`m=${c.to.toUpperCase()}; e=0\\.0; how=${k}u;`), c.id));
  const i = new Int32Array(48 * 16); i[9 * 16 + 12 + 1] = 5; i[10 * 16 + 12] = 7; const t = turnsOf(i); assert.equal(t[1], 5); assert.equal(t[4], 7); assert.equal(t.reduce((a, v) => a + v, 0), 12); assert.equal(MATERIALS.flatMap(m => [...(m.turns || []), ...(m.fuel ? [m.fuel] : [])]).length, 11);
});
test('в проходах не больше восьми буферов на запись и чтение: таков предел у всех видеокарт', () => { for (const code of [SHOW, REACT]) assert.ok((code(makeConfig(3)).match(/var<storage/g) || []).length <= 8); });
