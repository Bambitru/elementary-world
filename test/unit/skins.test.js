// Наряды для шара: раскраска, за что открываются, что помнит сохранение
import test from 'node:test';
import assert from 'node:assert/strict';
import { SKINS, gemsOf, isMine, lack, paintSkin, skinOf, starsOf, wear } from '../../src/skins.js';
import { emptySave, mergeSaves, readSave } from '../../src/score.js';
import { STAGES } from '../../src/stages.js';

const inside = (x, y, z, n) => Math.hypot(x + .5 - n / 2, y + .5 - n / 2, z + .5 - n / 2) <= n / 2, colors = (s, n) => { const out = []; for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (inside(x, y, z, n)) out.push(paintSkin(s, x, y, z, n)); return out; };
const kinds = list => new Set(list.map(c => c.map(v => v >> 5).join())).size;

test('двенадцать нарядов, у каждого своё имя, первый для всех', () => { assert.equal(SKINS.length, 12); assert.equal(new Set(SKINS.map(s => s.id)).size, 12); assert.equal(new Set(SKINS.map(s => s.name)).size, 12); assert.ok(isMine(emptySave(), SKINS[0].id)); for (const s of SKINS) assert.ok(!/[—–]/.test(s.name + s.about), s.name); });
test('каждый кубик раскрашен обычным цветом на обеих сетках, рисунок не сплошной', () => { for (const s of SKINS) for (const n of [9, 12]) { const c = colors(s, n); for (const v of c) assert.ok(v.length === 3 && v.every(q => Number.isFinite(q) && q >= 0 && q <= 255), `${s.name}: ${v}`); assert.ok(kinds(c) >= 2, `${s.name}: один цвет`); } });
test('наряды не похожи друг на друга', () => { const mean = SKINS.map(s => { const c = colors(s, 12); return [0, 1, 2].map(i => c.reduce((a, v) => a + v[i], 0) / c.length); }), spread = SKINS.map(s => { const c = colors(s, 12); return kinds(c); }); for (let i = 0; i < SKINS.length; i++) for (let k = 0; k < i; k++) assert.ok(Math.hypot(...mean[i].map((v, a) => v - mean[k][a])) > 14 || Math.abs(spread[i] - spread[k]) > 1, `${SKINS[i].name} и ${SKINS[k].name}`); });
test('раскраска всегда одна и та же', () => { for (const s of SKINS) assert.deepEqual(colors(s, 9), colors(s, 9)); });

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
