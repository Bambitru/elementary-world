import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { PAGES, SAME, createBook } from '../../src/book.js';
import { CHANGES, LIVE } from '../../src/materials.js';
import { createBus } from '../../src/bus.js';
import { emptySave, finish, mergeSaves, readSave } from '../../src/score.js';
import { ICONS } from '../../src/ui/icons.js';
import { makeConfig } from '../../src/config.js';
import { createBodies } from '../../src/engine/bodies.js';
import { landOf } from '../../src/engine/land.js';
import { STAGES } from '../../src/stages.js';

before(async () => { const w = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = w; });
const open = (save = emptySave()) => { const bus = createBus(), found = [], book = createBook({ bus, has: () => save.book || [], onFound: p => { save.book = [...(save.book || []), p.id]; found.push(p.id); } }); return { bus, found, book, save }; }, turned = (o, live = 0) => { const l = new Array(LIVE + 1).fill(0); CHANGES.forEach((c, k) => { l[k] = o[c.id] || 0; }); l[LIVE] = live; return l; };

test('в книге есть страница на каждое превращение вещества и на предметы', () => { for (const c of CHANGES) assert.ok(PAGES.some(p => p.id === (SAME[c.id] || c.id)), c.id); assert.equal(PAGES.length, 23); assert.equal(new Set(PAGES.map(p => p.id)).size, 23); });
test('соль: растворилась, растопила лёд, осталась после кипения; солёная вода кипит и мёрзнет на тех же страницах, что и пресная', () => {
  const b = open(); b.book.look(turned({ 'salt-brine': 40, 'ice-brine': 40, 'brine-salt': 40 })); assert.deepEqual([...b.found].sort(), ['brine-salt', 'ice-brine', 'salt-brine']); b.found.length = 0; b.book.look(turned({ 'brine-steam': 90, 'brine-saltice': 90 })); assert.deepEqual(b.found, ['water-steam', 'water-ice']);
  const p = id => PAGES.find(q => q.id === id); assert.match(p('water-live').text, /[Сс]олёная вода/); assert.equal(p('water-live').from, 'brine');
});
test('ток: солёная вода и железо открывают свои страницы, когда проводят', () => {
  const b = open(), live = n => turned({}, n); b.book.look(live(30)); assert.deepEqual(b.found, [], 'пара капель не в счёт'); b.book.look(live(5000)); assert.deepEqual(b.found, ['water-live']); b.bus.emit('change', { id: 'iron-live' }); assert.deepEqual(b.found, ['water-live', 'iron-live']);
});
test('страницы заполнены: картинки есть, загадка не выдаёт ответа длинным рассказом, тире нет', () => { for (const p of PAGES) { for (const k of [p.from, p.by, p.to]) assert.ok(ICONS.includes(k), `${p.id}: нет картинки ${k}`); for (const t of [p.name, p.text, p.riddle]) assert.ok(t && t.length < 130 && !/[—–]/.test(t), `${p.id}: ${t}`); } });
test('превращение открывается, когда вещества набралось заметно, и только один раз', () => { const b = open(); b.book.look(turned({ 'water-steam': 5 })); assert.deepEqual(b.found, []); b.book.look(turned({ 'water-steam': 60 })); b.book.look(turned({ 'water-steam': 900 })); assert.deepEqual(b.found, ['water-steam']); });
test('предметы открывают свои страницы', () => { const b = open(); b.bus.emit('crack', { kind: 'cold', what: 'stone' }); b.bus.emit('crack', { kind: 'hammer', what: 'stone' }); b.bus.emit('crack', { kind: 'hit', what: 'crate' }); b.bus.emit('blast', {}); b.bus.emit('change', { id: 'ice-melt' }); b.bus.emit('crack', { kind: 'dig', what: 3 }); b.bus.emit('blast', {}); assert.deepEqual(b.found, ['stone-crack', 'stone-crush', 'crate-crush', 'barrel-blast', 'ice-melt']); });
test('открытое помнит сохранение: старое читается, чужое отбрасывается, две копии складываются', () => {
  const old = readSave(JSON.stringify({ v: 1, best: { [STAGES[0].id]: 700 }, ways: {} })); assert.equal(old.book, undefined); const s = readSave(JSON.stringify({ ...old, book: ['water-ice', 'dragon', 'water-ice', 'lava-rock', 7] })); assert.deepEqual(s.book, ['water-ice', 'lava-rock']);
  assert.deepEqual(finish(s, STAGES[0].id, { water: 10 }, 1).save.book, s.book); assert.deepEqual(JSON.parse(mergeSaves(JSON.stringify({ ...old, book: ['oil-smoke'] }), JSON.stringify(s))).book.sort(), ['lava-rock', 'oil-smoke', 'water-ice']);
});
test('настоящие предметы: лёд тает, камень плавится, ящик сгорает и разбивается, и книга это видит', () => {
  const cfg = makeConfig(3), bus = createBus(), bodies = createBodies({ RAPIER, cfg, spit() { }, bus }), found = [], size = [cfg.BX, cfg.BY, cfg.BZ], land = landOf(new Uint8Array(size[0] * size[1] * size[2]).fill(3, 0, size[0] * 4), size); createBook({ bus, has: () => found, onFound: p => found.push(p.id) });
  const lay = kind => { bodies.reset(land); bodies.make('ball', 2, 9, 2); return bodies.make(kind, 8, 9, 8, { pinned: true }); };
  for (const [kind, id] of [['ice', 'ice-melt'], ['stone', 'stone-melt'], ['crate', 'crate-burn']]) { const o = lay(kind); for (let i = 0; i < 900 && !found.includes(id); i++) { const t = o.rb.translation(); if (bodies.list[o.slot] === o) { if (kind === 'ice') o.T.fill(30), o.hot = true; else bodies.heat(o, { x: t.x, y: t.y + .5, z: t.z }, 1 / 60, 'fire'); } bodies.step(1 / 60); } assert.ok(found.includes(id), `${kind}: ${found}`); }
  const c = lay('crate'); bodies.strike({ x: 8, y: 9.4, z: 8 }, .62, .6); assert.ok(found.includes('crate-crush'), String(found)); assert.ok(c);
});
