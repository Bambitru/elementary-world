// Наряды для шара: раскраска, за что открываются, что помнит сохранение
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOULDER, PENALTY, SKINS, gemsOf, isMine, lack, paintSkin, skinOf, starsOf, wear } from '../../src/skins.js';
import { ROCK } from '../../src/objects.js';
import { createBalls, halve, paintMap } from '../../src/view/balls.js';
import { emptySave, mergeSaves, readSave } from '../../src/score.js';
import { STAGES } from '../../src/stages.js';

const colors = (s, n) => { const out = [], k = n * n * 4; for (let i = 0; i < k; i++) { const y = 1 - (i + .5) / k * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; out.push(paintSkin(s, [r * Math.cos(a), y, r * Math.sin(a)]).slice(0, 3)); } return out; }; // точки, ровно рассыпанные по шару
const kinds = list => new Set(list.map(c => c.map(v => v >> 5).join())).size;

test('двенадцать нарядов, у каждого своё имя, первый для всех', () => { assert.equal(SKINS.length, 12); assert.equal(new Set(SKINS.map(s => s.id)).size, 12); assert.equal(new Set(SKINS.map(s => s.name)).size, 12); assert.ok(isMine(emptySave(), SKINS[0].id)); for (const s of SKINS) assert.ok(!/[—–]/.test(s.name + s.about), s.name); });
test('каждая точка раскрашена обычным цветом, рисунок не сплошной', () => { for (const s of SKINS) for (const n of [9, 12]) { const c = colors(s, n); for (const v of c) assert.ok(v.length === 3 && v.every(q => Number.isFinite(q) && q >= 0 && q <= 255), `${s.name}: ${v}`); assert.ok(kinds(c) >= 2, `${s.name}: один цвет`); } });
test('наряды не похожи друг на друга', () => { const mean = SKINS.map(s => { const c = colors(s, 12); return [0, 1, 2].map(i => c.reduce((a, v) => a + v[i], 0) / c.length); }), spread = SKINS.map(s => { const c = colors(s, 12); return kinds(c); }); for (let i = 0; i < SKINS.length; i++) for (let k = 0; k < i; k++) assert.ok(Math.hypot(...mean[i].map((v, a) => v - mean[k][a])) > 14 || Math.abs(spread[i] - spread[k]) > 1, `${SKINS[i].name} и ${SKINS[k].name}`); });
test('раскраска всегда одна и та же', () => { for (const s of SKINS) assert.deepEqual(colors(s, 9), colors(s, 9)); });
test('развёртка сходится на шве и целая у полюсов, уменьшенная копия хранит средний цвет', () => {
  for (const s of [...SKINS, PENALTY, BOULDER]) { const a = paintSkin(s, [-1, 0, 1e-9]), b = paintSkin(s, [-1, 0, -1e-9]); if (!/classic|disco/.test(s.id)) assert.ok(a.every((v, i) => Math.abs(v - b[i]) < 12), `${s.id}: ${a} и ${b}`); for (const y of [1, -1]) assert.ok(paintSkin(s, [0, y, 0]).every(v => v >= 0 && v <= 255), s.id); }
  const m = paintMap(SKINS[0], 64, 32), h = halve(m, 64, 32), mean = a => a.reduce((q, v) => q + v, 0) / a.length; assert.equal(m.length, 64 * 32 * 4); assert.equal(h.length, m.length / 4); assert.ok(Math.abs(mean(m) - mean(h)) < 1);
});
test('круглое рисуется сферой: кубиков нет, шар в первом слое, валун во втором, полная развёртка готовится понемногу', () => {
  globalThis.GPUTextureUsage ||= { TEXTURE_BINDING: 1, COPY_DST: 2 }; const sent = [], dev = { createTexture: () => ({ createView: () => ({}) }), createSampler: () => ({}), queue: { writeTexture: (to, data, row, size) => { assert.equal(data.length, size[0] * size[1] * 4); sent.push([to.origin[2], to.mipLevel]); } } }, data = new Float32Array(44 * 4);
  const put = (slot, look) => { data[slot * 44 + 3] = 1; data[slot * 44 + 19] = look; }; put(0, 2); put(1, -2); put(3, ROCK); const b = createBalls(dev), drawn = []; b.step({ data, nb: 4 }); assert.deepEqual(b.slots, [0, 3]); b.draw({ draw: (n, k, a, i) => drawn.push(i) }); assert.deepEqual(drawn, [0, 3]); assert.ok(sent.some(s => s[0] === 0) && sent.some(s => s[0] === 1)); assert.ok(b.blur[0] > 0 && !b.ready, 'полная развёртка за один кадр');
  let n = 0; while (!b.ready && n++ < 5000) b.step({ data, nb: 4 }); assert.deepEqual(b.blur, [0, 0]); const was = sent.length; b.step({ data, nb: 4 }); assert.equal(sent.length, was, 'лишняя работа'); put(0, 3); b.step({ data, nb: 4 }); assert.ok(sent.length > was && b.blur[0] > 0, 'переодели');
});

const best = n => Object.fromEntries(STAGES.slice(0, n).map(s => [s.id, 900]));
test('открываются за звёзды и за кристаллы, по одному, и всё достижимо', () => {
  const none = emptySave(), some = { ...none, best: best(4) }; assert.equal(starsOf(none), 0); assert.equal(starsOf(some), 12); const open = s => SKINS.filter(k => isMine(s, k.id)).length; assert.equal(open(none), 1); assert.ok(open(some) > 1 && open(some) < 12); assert.equal(open({ ...none, all: true }), 12); const all = { ...none, best: best(STAGES.length), gems: 15 }, late = SKINS.filter(k => !isMine(all, k.id)); if (STAGES.length >= 30) assert.equal(late.length, 0, late.map(k => k.name).join()); else assert.ok(late.length <= 1); /* золотой ждёт этапов 21–30 */
  const need = SKINS.find(k => k.need.stars > 12), gem = SKINS.find(k => k.need.gems); assert.equal(lack(some, need), need.need.stars - 12); assert.equal(lack({ ...some, gems: 1 }, gem), gem.need.gems - 1); assert.equal(lack(all, SKINS[3]), 0);
});
test('кристаллы считаем по лучшему: по прохождению, по рекорду и по памяти', () => { const s = { ...emptySave(), maze: { run: { gems: [1, 2, 3] }, best: { points: 800, gems: 5 } } }; assert.equal(gemsOf(s), 5); assert.equal(gemsOf({ ...s, gems: 9 }), 9); assert.equal(gemsOf({ ...s, maze: { run: { gems: [1, 2, 3, 4, 5, 6] }, best: null } }), 6); assert.equal(gemsOf(emptySave()), 0); });
test('надеть можно только открытое, сохранение помнит выбор, мусор не мешает', () => {
  const s = { ...emptySave(), best: best(4) }, mine = SKINS.filter(k => k.need.stars && isMine(s, k.id))[0], shut = SKINS.find(k => !isMine(s, k.id)); assert.equal(wear(s, mine.id).skin, mine.id); assert.equal(wear(s, shut.id), s); assert.equal(skinOf(wear(s, mine.id)).id, mine.id); assert.equal(skinOf(s).id, SKINS[0].id); assert.equal(skinOf({ ...s, skin: shut.id }).id, SKINS[0].id, 'закрытый наряд надет');
  assert.equal(readSave(JSON.stringify(wear(s, mine.id))).skin, mine.id); assert.equal(readSave(JSON.stringify({ ...s, skin: 'нет такого' })).skin, undefined); assert.equal(readSave(JSON.stringify({ ...s, gems: 7 })).gems, 7); assert.equal(readSave(JSON.stringify({ ...s, gems: 'x' })).gems, undefined); const m = JSON.parse(mergeSaves(JSON.stringify({ ...s, gems: 3 }), JSON.stringify({ ...s, gems: 8, skin: mine.id }))); assert.equal(m.gems, 8); assert.equal(m.skin, mine.id);
});
