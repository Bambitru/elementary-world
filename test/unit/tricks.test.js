// Приёмы: награда один раз на этапе, чужое в сохранении не принимается; ролик честно отказывает
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TRICKS, learn, mergeTricks, readTricks, tricksOf } from '../../src/play/tricks.js';
import { ICONS } from '../../src/ui/icons.js';
import { kindOf } from '../../src/ui/clip.js';
import { emptySave, mergeSaves, readSave } from '../../src/score.js';
const rec = more => ({ id: 'pit', S: 4, n: 60, tools: ['water'], aims: [], cams: [], keys: [], pays: [], events: [], flows: [], things: [], mechs: [[], []], kicks: 1, spent: {}, points: 900, ...more });
test('приёмы узнаются по толчкам и расходу', () => { assert.ok(tricksOf(rec({ kicks: 0 })).includes('still')); assert.ok(!tricksOf(rec({})).includes('still')); assert.ok(tricksOf(rec({ spent: { water: 5 } })).includes('cheap')); assert.ok(!tricksOf(rec({ spent: {} })).includes('cheap')); assert.ok(tricksOf(rec({ spent: { water: 50, sand: 50 } })).includes('alloy')); });
test('приём даётся один раз на этапе, у FUN-режима счёт свой', () => { const a = learn(emptySave(), rec({ kicks: 0 }), false); assert.ok(a.fresh.includes('still')); const b = learn(a.save, rec({ kicks: 0 }), false); assert.deepEqual(b.fresh, []); assert.equal(b.save, a.save); assert.ok(learn(a.save, rec({ kicks: 0 }), true).fresh.includes('still')); });
test('сохранение помнит приёмы, чужое отбрасывает, копии складывает', () => { assert.deepEqual(readTricks({ still: ['pit', 'нет', 'pit:fun', 'pit'], bad: ['pit'] }), { still: ['pit', 'pit:fun'] }); assert.equal(readTricks({ still: 5 }), null); assert.deepEqual(mergeTricks({ still: ['pit'] }, { still: ['lava'], cheap: ['pit'] }), { still: ['pit', 'lava'], cheap: ['pit'] }); const one = JSON.stringify({ ...emptySave(), tricks: { still: ['pit'] } }), two = JSON.stringify({ ...emptySave(), tricks: { alloy: ['lava'] } }); assert.deepEqual(readSave(one).tricks, { still: ['pit'] }); const m = mergeSaves(one, two), got = typeof m === 'string' ? JSON.parse(m) : m; assert.deepEqual(got.tricks, { still: ['pit'], alloy: ['lava'] }); });
test('у каждого приёма есть рисунок', () => { for (const t of TRICKS) assert.ok(ICONS.includes(t.icon), t.id); });
test('ролик: без записи видео в браузере отказ, mp4 раньше webm', () => { class C { captureStream() { } } assert.equal(kindOf(undefined, C), ''); assert.equal(kindOf({ isTypeSupported: () => true }, class { }), ''); assert.equal(kindOf({ isTypeSupported: () => false }, C), ''); assert.match(kindOf({ isTypeSupported: () => true }, C), /mp4/); assert.match(kindOf({ isTypeSupported: t => t.includes('webm') }, C), /webm/); });
