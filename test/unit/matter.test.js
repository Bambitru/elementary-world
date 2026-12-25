import test from 'node:test'; import assert from 'node:assert/strict';
import { spotsOf } from '../../src/engine/matter.js';
test('место, где считают воду и пар, стоит в мире: окно переехало, а место осталось', () => {
  const box = [41, 20, 34, 43, 23, 36], a = spotsOf([box], [16, 16, 32], 3), b = spotsOf([box], [32, 16, 32], 3);
  assert.deepEqual([...a.slice(0, 8)], [75, 12, 6, 1, 81, 21, 12, 0]); assert.deepEqual([...b.slice(0, 8)], [27, 12, 6, 1, 33, 21, 12, 0]); assert.equal(b[11], 0, 'второго места нет');
});
