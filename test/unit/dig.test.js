// Раскопки в большой стране: земля крошится, постройки прочные, всё возвращается
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeConfig } from '../../src/config.js';
import { landOf } from '../../src/engine/land.js';
import { createDig, SOFT } from '../../src/play/dig.js';
import { M } from '../../src/materials.js';
import { T } from '../../src/stages.js';
import { P } from '../../src/world/paint.js';

const W = 40, H = 40, D = 40, TOP = 18;
function place(change = () => { }) {
  const map = new Uint8Array(W * H * D), set = (x, y, z, t) => { map[x + W * (y + H * z)] = t; }; for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) for (let y = 0; y < TOP; y++) set(x, y, z, y === TOP - 1 ? T.GRASS : y > TOP - 4 ? T.DIRT : P.ROCK); change(set);
  const cfg = makeConfig(3), crumbs = [], poured = [], told = { matter: 0, bodies: [], draw: [] }, land = landOf(map, [W, H, D], { big: true });
  const dig = createDig({ cfg, matter: { origin: [12, 14, 12], add: (...a) => crumbs.push(a), fill: (...a) => poured.push(a), redraw() { told.matter++; } }, bodies: { dug: l => told.bodies.push(...l) }, draw: { dug: l => told.draw.push(...l) } }); dig.set(land); return { dig, land, map, crumbs, poured, told, was: map.slice() };
}
const count = m => m.reduce((a, v) => a + (v ? 1 : 0), 0);

test('молот вынимает траву и землю, крошка нужного вещества, все соседи узнают', () => { const w = place(), n = count(w.map), r = w.dig.hit([20.5, TOP - .4, 20.5], 1.2); assert.ok(r.got >= 3 && r.got <= 12, 'вынуто ' + r.got); assert.equal(count(w.map), n - r.got); assert.equal(w.land.at(20, TOP - 1, 20), 0); assert.ok(w.crumbs.length > 30 && w.crumbs.every(c => c[3] === M.soil)); assert.equal(w.told.matter, 1); assert.equal(w.told.draw.length, r.got); assert.equal(w.told.bodies.length, r.got); });
test('постройка прочная', () => { const w = place(set => { for (let y = TOP; y < TOP + 6; y++) for (let x = 18; x < 23; x++) set(x, y, 20, P.BRICK); }), r = w.dig.hit([20.5, TOP + 3.5, 20.3], 1.2); assert.equal(r.got, 0); assert.equal(r.hard, true); assert.equal(count(w.map), count(w.was)); for (const k of [P.BRICK, P.PLASTER, P.LOG, P.GOLD, P.TRAVERTINE, P.TIMBER, P.TURF, T.MAGMA, T.GLASS]) assert.ok(!SOFT.has(k)); });
test('дно страны не пробить', () => { const w = place(); for (let i = 0; i < 40; i++) w.dig.hit([20.5, TOP - .5 - i * .7, 20.5], 1.4); for (let y = 0; y < 8; y++) assert.ok(w.land.at(20, y, 20), 'дыра на высоте ' + y); });
test('рядом с рекой вода становится настоящей и заливает яму', () => { const w = place(set => { for (let z = 0; z < D; z++) set(22, TOP - 1, z, P.WATER); }), r = w.dig.hit([21.3, TOP - .5, 20.5], .8); assert.ok(r.got > 0); assert.ok(w.poured.length >= 1 && w.poured.every(p => p[1] === M.water)); assert.equal(w.land.at(22, TOP - 1, 20), 0, 'нарисованная вода осталась'); });
test('перемотка и «Заново» возвращают землю блок в блок', () => { const w = place(set => { for (let z = 0; z < D; z++) set(22, TOP - 1, z, P.WATER); }); w.dig.hit([20.5, TOP - .4, 20.5], 1.2); const n = w.dig.meta(), mid = w.map.slice(); w.dig.hit([21.5, TOP - .4, 21.5], 1.2); w.dig.hit([19.5, TOP - 1.4, 20.5], 1.2); w.dig.setMeta(n); assert.deepEqual(w.map, mid); w.dig.setMeta(n); w.dig.reset(); assert.deepEqual(w.map, w.was); assert.equal(w.dig.meta(), 0); });
test('на обычном острове раскопок нет', () => { const w = place(); w.dig.set(landOf(new Uint8Array(16 * 11 * 16).fill(1), [16, 11, 16])); const r = w.dig.hit([5, 5, 5], 1.2); assert.equal(r.got, 0); assert.ok(!r.hard); });
test('закладка раскопок: стёрли всё, вернули блок в блок, и перемотка после этого работает', () => {
  const w = place(set => { for (let z = 0; z < D; z++) set(22, TOP - 1, z, P.WATER); }); w.dig.hit([20.5, TOP - .4, 20.5], 1.2); const n = w.dig.meta(), mid = w.map.slice(); w.dig.edit([[18, TOP, 18, P.BRICK], [18, TOP, 18, T.STONE]]); const all = w.map.slice(), len = w.dig.meta(), keep = w.dig.save();
  w.dig.reset(); assert.deepEqual(w.map, w.was); w.dig.edit([[10, TOP, 10, T.STONE]]); w.told.draw.length = 0; w.dig.load(keep); assert.deepEqual(w.map, all, 'вернулось не то'); assert.equal(w.dig.meta(), len); assert.ok(w.told.draw.length >= len - 1, 'картинка не узнала'); w.dig.setMeta(n); assert.deepEqual(w.map, mid); w.dig.load(keep); w.dig.reset(); assert.deepEqual(w.map, w.was, 'закладка испортилась');
});
