// Песчинки: размер в номере кубика, старые номера читаются как раньше, при смене сетки песок не теряется
import test from 'node:test'; import assert from 'node:assert/strict';
import { GRAIN, GRAINS, bulkOf, codeOf } from '../../src/config.js'; import { GONE, M } from '../../src/materials.js'; import { pack, rescale, unpack } from '../../src/play/afar.js';
test('номер помнит вещество и размер', () => {
  for (let n = 1; n <= 8; n++) assert.equal(bulkOf(M.sand + 16 * (n - 1)), n, 'старые записи'); assert.equal(bulkOf(M.sand + GRAIN), 1 / GRAINS);
  for (let t = 1; t <= 80; t++) { const c = codeOf(M.sand, t); assert.ok(Math.abs(bulkOf(c) - t / GRAINS) < 1e-9, `${t}`); assert.equal(c & 15, M.sand); assert.ok(c < GONE); }
});
test('другая сетка: песка столько же', () => {
  const list = Array.from({ length: 3000 }, (_, i) => [i % 40 + 1, 5, 6, codeOf(M.sand, [1, 10, 23][i % 3]), 20]), sum = a => a.reduce((s, c) => s + bulkOf(c[3]), 0), was = sum(list), now = sum(unpack(rescale(pack(list), 3, 4)));
  assert.ok(Math.abs(now / was / (4 / 3) ** 3 - 1) < .03, `${was} → ${now}`);
});
