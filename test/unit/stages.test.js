import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, SANDBOX, stageById, groundOf } from '../../src/stages.js';
import { WORLD } from '../../src/config.js';

const { BX, BY, BZ } = WORLD, at = (g, x, y, z) => x < 0 || y < 0 || z < 0 || x >= BX || y >= BY || z >= BZ ? 0 : g[x + BX * (y + BY * z)];
const cell = v => Math.floor(v + 1e-6);

test('пять этапов по порядку, всего одиннадцать способов', () => {
  assert.deepEqual(STAGES.map(s => s.name), ['Яма', 'Завал', 'Колодец', 'Лава', 'Лёд']);
  assert.deepEqual(STAGES.map(s => s.n), [1, 2, 3, 4, 5]);
  assert.equal(STAGES.reduce((a, s) => a + s.tools.length, 0), 11);
  assert.equal(new Set([...STAGES, SANDBOX].map(s => s.id)).size, 6);
  assert.equal(stageById('sandbox'), SANDBOX); assert.equal(stageById('нет такого'), STAGES[0]);
});
for (const s of STAGES) {
  const g = groundOf(s);
  test(`«${s.name}»: два или три инструмента, у каждого цена`, () => {
    assert.ok(s.tools.length >= 2 && s.tools.length <= 3);
    for (const t of s.tools) assert.ok(s.price[t] > 0, t);
    assert.ok(s.hint.length > 10);
  });
  test(`«${s.name}»: шар и предметы не внутри земли`, () => {
    for (const [x, y, z] of [s.ball, s.back || s.ball]) for (const dx of [-.7, 0, .7]) for (const dz of [-.7, 0, .7]) assert.equal(at(g, cell(x + dx), cell(y), cell(z + dz)), 0, `шар ${x},${y},${z}`);
    for (const [kind, x, y, z] of s.bodies) assert.equal(at(g, cell(x), cell(y), cell(z)), 0, `${kind} ${x},${y},${z}`);
  });
  test(`«${s.name}»: площадка стоит на твёрдом и закрыта бортом`, () => {
    const [x0, x1, z0, z1] = s.pad; let n = 0;
    for (let x = cell(x0 + .5); x < x1; x++) for (let z = z0; z < z1; z++) { assert.ok(at(g, x, 3, z), `дыра под площадкой ${x},${z}`); assert.equal(at(g, x, 4, z), 0); n++; }
    assert.ok(n >= 4); for (let z = z0; z < z1; z++) assert.ok(at(g, x1, 4, z) && at(g, x1, 5, z), 'за площадкой нет стены');
  });
  test(`«${s.name}»: борта вдоль дорожки без просветов`, () => {
    const z0 = s.pad[2] - 1, z1 = s.pad[3];
    for (let x = 2; x <= 13; x++) { assert.ok(at(g, x, 4, z0), `просвет ${x},${z0}`); assert.ok(at(g, x, 4, z1), `просвет ${x},${z1}`); }
    for (let z = z0; z <= z1; z++) assert.ok(at(g, 2, 4, z));
  });
}
test('в песочнице нет ни площадки, ни цен', () => { assert.equal(SANDBOX.pad, null); assert.deepEqual(SANDBOX.price, {}); assert.ok(SANDBOX.bodies.length > 5); });
