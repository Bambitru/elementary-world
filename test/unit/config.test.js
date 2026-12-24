import test from 'node:test';
import assert from 'node:assert/strict';
import { makeConfig, LIMIT, DT, G } from '../../src/config.js';

test('встроенная видеокарта получает сетку в 3 клетки на блок', () => {
  const c = makeConfig(3);
  assert.deepEqual([c.S, c.SUB, c.VB, c.NX, c.NY, c.NZ, c.QX, c.QY, c.QZ, c.KK], [3, 3, 6, 48, 33, 48, 12, 9, 12, 5040]);
  assert.equal(c.NN, 48 * 33 * 48);
  assert.equal(c.snap.count * c.snap.every * DT, 5);
});
test('мощная видеокарта получает 4 клетки на блок и 10 секунд перемотки', () => {
  const c = makeConfig(4);
  assert.deepEqual([c.NX, c.NY, c.NZ, c.KK], [64, 44, 64, 8960]);
  assert.equal(Math.round(c.snap.count * c.snap.every * DT), 10);
});
test('предел кубиков и шаг времени как в описании', () => {
  assert.equal(LIMIT, 40000);
  assert.equal(DT, 1 / 60);
  assert.equal(G, 20);
});
