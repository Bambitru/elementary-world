import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, SANDBOX, T, stageById, groundOf } from '../../src/stages.js';
import { WORLD } from '../../src/config.js';
import { wayOf } from '../../src/play/ways.js';

const { BX, BY, BZ } = WORLD, at = (g, x, y, z) => x < 0 || y < 0 || z < 0 || x >= BX || y >= BY || z >= BZ ? 0 : g[x + BX * (y + BY * z)];
const cell = v => Math.floor(v + 1e-6);

test('тридцать этапов по порядку, всего шестьдесят два способа', () => {
  assert.deepEqual(STAGES.map(s => s.name), ['Яма', 'Завал', 'Колодец', 'Лава', 'Лёд', 'Плита', 'Пар', 'Домино', 'Плотина', 'Сосуды', 'Лифт', 'Порох', 'Песочная башня', 'Мельница', 'Паровая пушка', 'Цепь', 'Обрыв', 'Запал', 'Оттепель', 'Шлюз', 'Стеклянный ход', 'Дюна', 'Гейзер', 'Насос', 'Кран', 'Встречный ветер', 'Ветряк', 'Озеро', 'Осушение', 'Завод']);
  assert.deepEqual(STAGES.map(s => s.n), STAGES.map((s, i) => i + 1));
  assert.equal(STAGES.reduce((a, s) => a + s.tools.length, 0), 62);
  assert.equal(new Set([...STAGES, SANDBOX].map(s => s.id)).size, 31);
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
    const [x0, x1, z0, z1] = s.pad, y = s.top ?? 4; let n = 0;
    for (let x = cell(x0 + .5); x < x1; x++) for (let z = z0; z < z1; z++) { assert.ok(at(g, x, y - 1, z), `дыра под площадкой ${x},${z}`); assert.equal(at(g, x, y, z), 0); n++; }
    assert.ok(n >= 4); for (let z = z0; z < z1; z++) assert.ok(at(g, x1, y, z) && at(g, x1, y + 1, z), 'за площадкой нет стены');
  });
  if (s.n <= 5) test(`«${s.name}»: борта вдоль дорожки без просветов`, () => {
    const z0 = s.pad[2] - 1, z1 = s.pad[3];
    for (let x = 2; x <= 13; x++) { assert.ok(at(g, x, 4, z0), `просвет ${x},${z0}`); assert.ok(at(g, x, 4, z1), `просвет ${x},${z1}`); }
    for (let z = z0; z <= z1; z++) assert.ok(at(g, 2, 4, z));
  });
}
test('каждый способ каждого этапа проходит робот', () => { // этап без проверенных способов в игру не попадает
  for (const s of STAGES) { assert.ok(s.tools.length >= 2, s.name + ': способ всего один'); for (const t of s.tools) assert.ok(wayOf(s.id, t), `${s.name}: способ ${t} роботом не проверен`); }
});
test('с дорожки и площадки нельзя скатиться с острова', () => {
  for (const s of STAGES) { const g = groundOf(s), y = s.top ?? 4, seen = new Set(), q = [[11, 8]]; while (q.length) { const [x, z] = q.pop(), k = x + ',' + z; if (seen.has(k) || at(g, x, y, z) || s.bodies.some(([kind, a, , c, o]) => kind === 'ice' && o && o.pinned && cell(a) === x && cell(c) === z)) continue; /* в дырку от ледяной пробки шар не пролезет */ seen.add(k); assert.ok([1, 2, 3, 4, 5].some(d => at(g, x, y - d, z)), `${s.name}: обрыв у ${k}`); q.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]); } assert.ok(seen.size > 5 && seen.size < 60, `${s.name}: дорожка из ${seen.size} клеток`); }
});
test('вода, с которой этап начинается, не касается раскалённых камней: иначе вскипит без игрока', () => {
  for (const s of STAGES) { const g = groundOf(s); for (const [[x0, y0, z0, x1, y1, z1], kind] of s.fills) { if (kind !== 'water') continue; for (let x = cell(x0) - 1; x <= Math.ceil(x1); x++) for (let y = cell(y0) - 1; y <= Math.ceil(y1); y++) for (let z = cell(z0) - 1; z <= Math.ceil(z1); z++) assert.notEqual(at(g, x, y, z), T.MAGMA, `${s.name}: раскалённый камень ${x},${y},${z} рядом с водой`); } }
});
test('в песочнице нет ни площадки, ни цен', () => { assert.equal(SANDBOX.pad, null); assert.deepEqual(SANDBOX.price, {}); assert.equal(SANDBOX.world, 'russia'); });
test('ток и соль: чистая вода цепь не замыкает, поэтому в разрывах или рассол, или есть чем посолить', () => {
  const s = id => STAGES.find(q => q.id === id), fills = id => s(id).fills.map(f => f[1]);
  assert.deepEqual(s('chain').tools, ['salt', 'hand']); assert.deepEqual(fills('chain'), ['water', 'water']); assert.deepEqual(s('chain').gives, ['salt'], 'соль появляется в песочнице');
  assert.deepEqual(fills('gap'), ['brine']); assert.deepEqual(fills('lock'), ['brine']); assert.deepEqual(s('fuse').tools, ['water', 'spark']); assert.deepEqual(fills('fuse'), ['salt']); assert.deepEqual(s('thaw').tools, ['salt', 'hand']);
  for (const id of ['chain', 'gap', 'fuse', 'thaw', 'lock']) assert.doesNotMatch(s(id).hint, /[Вв]ода и железо проводят|в воду или/, id);
});
test('магнит, ветер и насос: награды, приборы и цена, при которой одним магнитом железо со стола не сдвинуть даром', () => {
  const s = id => STAGES.find(q => q.id === id); assert.deepEqual(s('magnet').gives, ['magnet']); assert.deepEqual(s('dune').gives, ['wind']); for (const id of ['pump', 'crane', 'gale', 'factory']) assert.ok(s(id).power, id + ': нет тока'); const kinds = STAGES.flatMap(q => (q.gear || []).map(g => g.kind)); for (const k of ['fan', 'pump', 'magnet', 'vent']) assert.ok(kinds.includes(k), k);
  for (const q of STAGES) for (const g of q.gear || []) { if (g.on) assert.ok(g.on.endsWith('twin') ? q.twin : q.mech, q.name + ': прибору нечего слушать'); if (g.kind === 'pump') { const map = groundOf(q), [x, y, z] = g.to; assert.equal(at(map, cell(x), cell(y), cell(z)), 0, q.name + ': насос льёт в стену'); } if (g.kind === 'fan') { const map = groundOf(q), p = g.at.map((v, i) => v + g.dir[i] * .4); assert.equal(at(map, ...p.map(cell)), 0, q.name + ': вентилятор дует в стену'); } }
});
