import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, SANDBOX, T, stageById, groundOf } from '../../src/stages.js';
import { WORLD } from '../../src/config.js';
import { wayOf } from '../../src/play/ways.js';

const { BX, BY, BZ } = WORLD, at = (g, x, y, z) => x < 0 || y < 0 || z < 0 || x >= BX || y >= BY || z >= BZ ? 0 : g[x + BX * (y + BY * z)];
const cell = v => Math.floor(v + 1e-6);

test('тридцать пять этапов по порядку, всего семьдесят два способа', () => {
  assert.deepEqual(STAGES.map(s => s.name), ['Яма', 'Завал', 'Колодец', 'Лава', 'Лёд', 'Плита', 'Пар', 'Домино', 'Плотина', 'Сосуды', 'Лифт', 'Порох', 'Песочная башня', 'Мельница', 'Паровая пушка', 'Цепь', 'Обрыв', 'Запал', 'Оттепель', 'Шлюз', 'Стеклянный ход', 'Дюна', 'Гейзер', 'Насос', 'Кран', 'Встречный ветер', 'Заслон', 'Озеро', 'Осушение', 'Завод', 'Губка', 'Живой провод', 'Весы', 'Уступ', 'Паром']);
  assert.deepEqual(STAGES.map(s => s.n), STAGES.map((s, i) => i + 1));
  assert.equal(STAGES.reduce((a, s) => a + s.tools.length, 0), 72);
  assert.equal(new Set([...STAGES, SANDBOX].map(s => s.id)).size, 36);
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
  for (const s of STAGES.filter(s => s.id !== 'ferry') /* там пропасть и есть задача */) { const g = groundOf(s), y = s.top ?? 4, seen = new Set(), q = [[11, 8]]; while (q.length) { const [x, z] = q.pop(), k = x + ',' + z; if (seen.has(k) || at(g, x, y, z) || s.bodies.some(([kind, a, , c, o]) => kind === 'ice' && o && o.pinned && cell(a) === x && cell(c) === z)) continue; /* в дырку от ледяной пробки шар не пролезет */ seen.add(k); assert.ok([1, 2, 3, 4, 5].some(d => at(g, x, y - d, z)), `${s.name}: обрыв у ${k}`); q.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]); } assert.ok(seen.size > 5 && seen.size < 60, `${s.name}: дорожка из ${seen.size} клеток`); }
});
test('вода, с которой этап начинается, не касается раскалённых камней: иначе вскипит без игрока', () => {
  for (const s of STAGES) { const g = groundOf(s); for (const [[x0, y0, z0, x1, y1, z1], kind] of s.fills) { if (kind !== 'water') continue; for (let x = cell(x0) - 1; x <= Math.ceil(x1); x++) for (let y = cell(y0) - 1; y <= Math.ceil(y1); y++) for (let z = cell(z0) - 1; z <= Math.ceil(z1); z++) assert.notEqual(at(g, x, y, z), T.MAGMA, `${s.name}: раскалённый камень ${x},${y},${z} рядом с водой`); } }
});
test('в песочнице нет ни площадки, ни цен', () => { assert.equal(SANDBOX.pad, null); assert.deepEqual(SANDBOX.price, {}); assert.equal(SANDBOX.world, 'russia'); });
test('ток и соль: чистая вода цепь не замыкает, поэтому в разрывах или рассол, или есть чем посолить', () => {
  const s = id => STAGES.find(q => q.id === id), fills = id => s(id).fills.map(f => f[1]);
  assert.deepEqual(s('chain').tools, ['salt', 'hand']); assert.deepEqual(fills('chain'), ['water', 'water']); assert.deepEqual(s('chain').gives, ['salt'], 'соль появляется в песочнице');
  assert.deepEqual(fills('gap'), ['brine']); assert.deepEqual(fills('lock'), ['brine']); assert.deepEqual(s('fuse').tools, ['water', 'spark']); assert.deepEqual(fills('fuse'), ['salt']); assert.deepEqual(s('thaw').tools, ['fire', 'salt']);
  for (const id of ['chain', 'gap', 'fuse', 'thaw', 'lock']) assert.doesNotMatch(s(id).hint, /[Вв]ода и железо проводят|в воду или/, id);
});
test('магнит, ветер и насос: награды, приборы и цена, при которой одним магнитом железо со стола не сдвинуть даром', () => {
  const s = id => STAGES.find(q => q.id === id); assert.deepEqual(s('magnet').gives, ['magnet']); assert.deepEqual(s('dune').gives, ['wind']); for (const id of ['pump', 'crane', 'gale', 'factory']) assert.ok(s(id).power, id + ': нет тока'); const kinds = STAGES.flatMap(q => (q.gear || []).map(g => g.kind)); for (const k of ['fan', 'pump', 'magnet', 'vent']) assert.ok(kinds.includes(k), k);
  for (const q of STAGES) for (const g of q.gear || []) { if (g.on) assert.ok(g.on.endsWith('twin') ? q.twin : q.mech, q.name + ': прибору нечего слушать'); if (g.kind === 'pump') { const map = groundOf(q), [x, y, z] = g.to; assert.equal(at(map, cell(x), cell(y), cell(z)), 0, q.name + ': насос льёт в стену'); } if (g.kind === 'fan') { const map = groundOf(q), p = g.at.map((v, i) => v + g.dir[i] * .4); assert.equal(at(map, ...p.map(cell)), 0, q.name + ': вентилятор дует в стену'); } }
});

test('дюна слежалась: сама не осыпается и ворот не откроет, а насыпанный песок остаётся сыпучим', async () => {
  const { M, MATERIALS } = await import('../../src/materials.js'), { SPAWN } = await import('../../src/engine/wgsl/life.js'), { PACKED } = await import('../../src/config.js'), dune = STAGES.find(s => s.id === 'dune'), sand = MATERIALS[M.sand];
  assert.ok(dune.fills.every(f => f[1] === 'sand' && f[3] === 'heap'), 'куча отмечена слежавшейся'); const { heapIn } = await import('../../src/math.js'), [box] = dune.fills[0], inside = heapIn(box), wide = y => { let n = 0; for (let x = box[0]; x <= box[3]; x += .02) n += inside(x, y, 3.5) ? .02 : 0; return n; }; assert.ok(wide(box[1] + .01) > 2.6 && wide(box[4] - .01) < .9 && wide(box[4] - .01) > .5, 'внизу широко, вверху узко'); assert.ok(!inside(box[0] + .05, box[1], box[2] + .05), 'круглая, без углов'); assert.ok(sand.coh > 0 && sand.coh < .1, 'сцепление есть, но слабое: ветер и молот его ломают'); assert.ok(!sand.bond, 'песок из рук и с неба не слипается');
  assert.ok(PACKED > 9000 && PACKED % 16 === 0, 'отметка не путается с номером вещества и с пустым местом'); const { makeConfig } = await import('../../src/config.js'); assert.match(SPAWN(makeConfig(3)), new RegExp(String(PACKED)), 'видеокарта знает отметку');
});

test('гейзер бьёт в небо, запасной выход под колпаком с кнопкой, и сам пар туда не заходит', async () => {
  const s = STAGES.find(q => q.id === 'geyser'), vent = s.gear.find(q => q.kind === 'vent'), g = groundOf(s), z = s.mech.press.zone; assert.ok(vent.other, 'есть запасной выход'); for (const i of [0, 2]) assert.ok(vent.other[i] > z[i] && vent.other[i] < z[i + 3], 'он под колпаком');
  for (let y = 4; y < 11; y++) assert.ok(!g.at(Math.floor(vent.at[0]), y, Math.floor(vent.at[2])), 'над гейзером чистое небо'); assert.ok(z[0] - vent.at[0] > 2.5, 'колпак поодаль');
  const { G2P } = await import('../../src/engine/wgsl/flow.js'), { makeConfig } = await import('../../src/config.js'); assert.ok(s.sky, 'пар улетает в небо'); assert.match(G2P(makeConfig(3)), /gas&&\(U\.late\.w&1u\)>0u\)\{ gone\(i\); return; \}/, 'пар у потолка острова исчезает, а не проливается дождём'); assert.deepEqual(STAGES.filter(q => q.sky).map(q => q.id), ['geyser']);
});

test('FUN-режим: у каждого лишнего материала есть подсказка и показ, лишнего без показа нет', async () => {
  const { FUN_WAYS, wayOf } = await import('../../src/play/ways.js'); for (const s of STAGES) for (const t of Object.keys(s.fun || {})) { const w = wayOf(s.id, t); assert.ok(w && FUN_WAYS.includes(w), `${s.id}: ${t} без способа`); assert.ok(w.take && w.place && w.at.length, s.id); }
  for (const w of FUN_WAYS) { const s = STAGES.find(s => s.id === w.stage); assert.ok(s && s.fun && s.fun[w.tool], `${w.stage}: ${w.tool} есть в показах, но не в игре`); }
});
