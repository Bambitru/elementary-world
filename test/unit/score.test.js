import test from 'node:test';
import assert from 'node:assert/strict';
import { points, stars, usedTools, ghostsOpen, hasGhost, funOpen, funOn, toolsOf, canPlay, funStars, funFound, FUN_TOTAL, emptySave, readSave, mergeSaves, finish, rating, isOpen, openTools, TOOL_ORDER } from '../../src/score.js';
import { STAGES } from '../../src/stages.js';

const [pit, rubble, well, lava, ice] = STAGES.map(s => s.id);

test('пример из описания: 240 очков воды и два толчка дают 616', () => assert.equal(points({ water: 240 }, 2), 616));
test('без расхода и толчков остаётся 1000', () => assert.equal(points({}, 0), 1000));
test('очки не опускаются ниже одного', () => assert.equal(points({ sand: 5000 }, 3), 1));
test('расходы разных инструментов складываются', () => assert.equal(points({ water: 100, sand: 200 }, 1), 630));
test('границы звёзд: 600 и 400', () => assert.deepEqual([600, 599, 400, 399, 1, 0].map(stars), [3, 2, 2, 1, 1, 0]));
test('способ засчитывается, только если работал один ресурс', () => {
  const one = finish(emptySave(), pit, { sand: 90 }, 1); assert.equal(one.way, 'sand'); assert.deepEqual(one.save.ways[pit], ['sand']); assert.deepEqual(one.used, ['sand']);
  const both = finish(emptySave(), pit, { water: 10, sand: 90 }, 1); assert.equal(both.way, null); assert.deepEqual(both.used, ['sand', 'water']); assert.equal(both.save.ways[pit], undefined); assert.equal(both.save.best[pit], 810, 'очки и рекорд остаются');
  const kept = finish(one.save, pit, { water: 1, sand: 1 }, 1); assert.deepEqual(kept.save.ways[pit], ['sand'], 'найденное раньше не пропадает'); assert.deepEqual(usedTools({}), []); assert.deepEqual(usedTools({ water: 0 }), []); assert.equal(finish(emptySave(), pit, {}, 1).way, null);
});

test('худший результат не портит рекорд', () => {
  let s = finish(emptySave(), pit, { water: 200 }, 1).save;
  const again = finish(s, pit, { water: 700 }, 4);
  assert.equal(again.save.best[pit], 720);
  assert.equal(again.before, 720);
  assert.equal(rating(again.save), 720);
});
test('рейтинг складывает лучшие результаты разных этапов', () => {
  let s = finish(emptySave(), pit, { water: 200 }, 1).save;
  s = finish(s, rubble, { hand: 100 }, 0).save;
  assert.equal(rating(s), 720 + 900);
});
test('исходное сохранение не меняется', () => {
  const s = emptySave(); finish(s, pit, { water: 10 }, 1);
  assert.deepEqual(s, emptySave());
});
test('пройденный этап открывает следующий и не открывает остальные', () => {
  assert.deepEqual(STAGES.map(x => isOpen(emptySave(), x.id)), STAGES.map((x, i) => i === 0));
  const s = finish(emptySave(), pit, { water: 10 }, 1).save;
  assert.deepEqual(STAGES.map(x => isOpen(s, x.id)), STAGES.map((x, i) => i < 2));
});
test('награда за этап выдаётся один раз', () => {
  const a = finish(emptySave(), pit, { water: 10 }, 1);
  assert.deepEqual(a.rewards, ['water', 'sand']);
  assert.deepEqual(finish(a.save, pit, { sand: 10 }, 1).rewards, []);
});
test('песочница пополняется в том порядке, что в описании', () => {
  let s = emptySave(); assert.deepEqual(openTools(s), []);
  s = finish(s, pit, { water: 10 }, 1).save; assert.deepEqual(openTools(s), ['water', 'sand']);
  s = finish(s, rubble, { hand: 10 }, 1).save; assert.deepEqual(openTools(s), ['hand', 'hammer', 'water', 'sand', 'stone']);
  s = finish(s, well, { water: 10 }, 1).save; assert.ok(openTools(s).includes('crate'));
  s = finish(s, lava, { cold: 10 }, 1).save; assert.ok(openTools(s).includes('cold') && openTools(s).includes('lava'));
  s = finish(s, ice, { fire: 10 }, 1).save; assert.ok(openTools(s).includes('fire') && openTools(s).includes('ice'));
  assert.ok(!openTools(s).includes('iron'));
});
test('железо дают за одиннадцать способов, и у старых игроков оно остаётся', () => {
  let s = emptySave(), n = 0, at = 0;
  for (const st of STAGES) for (const t of st.tools) { const r = finish(s, st.id, { [t]: 50 }, 1); s = r.save; n++; if (r.rewards.includes('iron')) at = n; }
  assert.equal(at, 11); assert.ok(openTools(s).includes('iron')); assert.deepEqual(openTools(s), TOOL_ORDER);
});
test('победа без инструментов не создаёт способа', () => assert.deepEqual(finish(emptySave(), pit, {}, 2).save.ways[pit] || [], []));
test('«Открыть всё» снимает замки и не трогает рекорды', () => {
  const s = { ...emptySave(), all: true };
  assert.ok(STAGES.every(x => isOpen(s, x.id))); assert.deepEqual(openTools(s), TOOL_ORDER); assert.equal(rating(s), 0);
});
test('испорченное сохранение превращается в чистое', () => {
  for (const bad of [null, undefined, '', '{bad', '5', 'null', '{"best":5}', '{"best":{},"ways":[]}', '[]']) assert.deepEqual(readSave(bad), emptySave(), String(bad));
});
test('чужие и невозможные значения отбрасываются', () => {
  const s = readSave(JSON.stringify({ best: { [pit]: 700, [rubble]: 99999, ghost: 500, [well]: 'x' }, ways: { [pit]: ['water', 'dynamite', 'water'], ghost: ['sand'] }, all: 1 }));
  assert.deepEqual(s.best, { [pit]: 700, [rubble]: 1000 }); assert.deepEqual(s.ways, { [pit]: ['water'] }); assert.equal(s.all, false);
});
test('хорошее сохранение читается обратно', () => {
  const s = finish(emptySave(), pit, { sand: 75 }, 2).save;
  assert.deepEqual(readSave(JSON.stringify(s)), s);
});
test('старые способы не пропадают: где раньше ток вела вода, теперь её солят', () => {
  const s = readSave(JSON.stringify({ v: 1, best: { chain: 700, thaw: 650 }, ways: { chain: ['water', 'hand'], thaw: ['fire'], pit: ['water'] } })); assert.deepEqual(s.ways.chain, ['salt', 'hand']); assert.deepEqual(s.ways.thaw, ['salt']); assert.deepEqual(s.ways.pit, ['water']); assert.equal(s.best.chain, 700);
  assert.deepEqual(readSave(JSON.stringify({ v: 1, best: {}, ways: { chain: ['salt', 'water'] } })).ways.chain, ['salt'], 'дважды один способ не считаем');
  assert.deepEqual(readSave(JSON.stringify({ v: 1, best: {}, ways: { lock: ['cold', 'hand'] } })).ways.lock, ['magnet', 'hand'], '«Шлюз» морозом стал «Шлюзом» магнитом');
});

test('у каких этапов есть запись, помнит сохранение; мусор отбрасывается, две копии складываются', () => { const s = readSave(JSON.stringify({ v: 1, best: { pit: 800 }, ways: {}, tapes: { pit: 800, lava: -4, нет: 5, ice: 'x' } })); assert.deepEqual(s.tapes, { pit: 800 }); assert.equal(readSave(JSON.stringify({ v: 1, best: {}, ways: {} })).tapes, undefined); const m = JSON.parse(mergeSaves(JSON.stringify({ v: 1, best: {}, ways: {}, tapes: { pit: 700 } }), JSON.stringify({ v: 1, best: {}, ways: {}, tapes: { pit: 900, plate: 600 } }))); assert.deepEqual(m.tapes, { pit: 900, plate: 600 }); });

// ---------- FUN-режим и фантомные звёзды ----------
const done = more => ({ ...emptySave(), best: Object.fromEntries(STAGES.map(s => [s.id, 500])), ...more }), odd = STAGES.find(s => s.fun), [extra] = Object.keys(odd.fun);
test('FUN-режим открывается, когда пройдены все этапы, и включается отдельно', () => {
  assert.equal(funOpen(emptySave()), false); const { [STAGES[7].id]: _, ...most } = done().best; assert.equal(funOpen({ ...done(), best: most }), false); assert.equal(funOpen(done()), true); assert.equal(funOpen({ ...emptySave(), all: true }), true, '«Открыть всё» открывает и его');
  assert.equal(funOn(done()), false); assert.equal(funOn(done({ fun: { on: true, best: {}, ways: {} } })), true); assert.equal(funOn({ ...emptySave(), fun: { on: true, best: {}, ways: {} } }), false, 'без пройденной игры не работает');
});
test('в FUN-режиме материалы только чужие, в обычном только свои, и чужих не больше двух', () => {
  assert.deepEqual(toolsOf(odd, false), odd.tools); assert.deepEqual(toolsOf(odd, true), Object.keys(odd.fun)); const none = STAGES.find(s => !s.fun); assert.deepEqual(toolsOf(none, true), none.tools);
  for (const s of STAGES) { const list = Object.keys(s.fun || {}); assert.ok(list.length <= 2, s.id); for (const t of list) { assert.ok(TOOL_ORDER.includes(t) && !s.tools.includes(t), `${s.id} ${t}`); assert.ok(s.fun[t] > 0); } if (s.haunt) assert.ok(s.fun, s.id + ': звезда обещана там, где FUN-режима нет'); } assert.equal(FUN_TOTAL, STAGES.reduce((a, s) => a + Object.keys(s.fun || {}).length, 0));
});
test('играть в FUN-режиме можно только там, где он есть, и только когда он открыт', () => { const none = STAGES.find(s => !s.fun); assert.equal(canPlay(done(), odd.id, true), true); assert.equal(canPlay(done(), none.id, true), false); assert.equal(canPlay(done(), none.id, false), true); assert.equal(canPlay(emptySave(), odd.id, true), false); });
test('победа в FUN-режиме идёт в свои рекорды: рейтинг, способы и награды прежние', () => {
  const was = done(), r = finish(was, odd.id, { [extra]: 100 }, 1, true); assert.equal(r.fun, true); assert.equal(r.points, 810); assert.equal(r.way, extra); assert.equal(r.before, 0); assert.deepEqual(r.save.best, was.best); assert.deepEqual(r.save.ways, was.ways); assert.equal(r.save.fun.best[odd.id], 810); assert.deepEqual(r.save.fun.ways[odd.id], [extra]); assert.equal(rating(r.save), rating(was)); assert.equal(funFound(r.save), 1); assert.equal(funStars(r.save), 3); assert.equal(funStars(was), 0);
  const usual = finish(r.save, odd.id, { [odd.tools[0]]: 100 }, 1); assert.equal(usual.fun, false); assert.equal(usual.save.best[odd.id], 810); assert.deepEqual(usual.save.fun, r.save.fun, 'обычная победа FUN не трогает');
});
test('фантомные звёзды у режимов разные: пойманная в одном не считается в другом', () => {
  const a = finish(done(), odd.id, { [extra]: 100 }, 0, true); assert.equal(a.ghost, true); assert.equal(a.save.ghosts, undefined); assert.deepEqual(a.save.fun.ghosts, [odd.id]); const b = finish(a.save, odd.id, { [odd.tools[0]]: 100 }, 0); assert.equal(b.ghost, true, 'обычная ещё не поймана'); assert.deepEqual(b.save.ghosts, [odd.id]); assert.equal(finish(b.save, odd.id, { [extra]: 5 }, 0, true).ghost, false);
  const s = done({ fun: { on: true, best: { [odd.id]: 700 }, ways: {}, tapes: { [odd.id]: 700 }, ghosts: [odd.id] } }); assert.deepEqual(readSave(JSON.stringify(s)), s); const m = JSON.parse(mergeSaves(JSON.stringify(s), JSON.stringify(done({ fun: { on: false, best: {}, ways: {}, tapes: { [odd.id]: 900 }, ghosts: [lava] } })))); assert.deepEqual([...m.fun.ghosts].sort(), [odd.id, lava].sort()); assert.deepEqual(m.fun.tapes, { [odd.id]: 900 }); assert.equal(m.ghosts, undefined);
  const take = { k: 'a1', id: odd.id, n: 100, kicks: 0, points: 900, at: 5, lost: 0, fun: true }, back = readSave(JSON.stringify({ ...emptySave(), takes: [take] })); assert.deepEqual(back.takes, [take]); assert.equal(back.ghosts, undefined, 'проход в FUN-режиме обычной звезды не даёт');
});
test('фантомная звезда: проход без единого толчка. Раз поймана, остаётся', () => {
  const haunted = STAGES.find(s => s.ghost), a = finish(done(), haunted.id, { [haunted.tools[0]]: 100 }, 0); assert.equal(a.ghost, true); assert.deepEqual(a.save.ghosts, [haunted.id]); const b = finish(a.save, haunted.id, { [haunted.tools[0]]: 10 }, 0); assert.equal(b.ghost, false, 'уже поймана'); assert.deepEqual(b.save.ghosts, [haunted.id]); assert.equal(finish(done(), haunted.id, { [haunted.tools[0]]: 10 }, 1).save.ghosts, undefined);
  assert.equal(ghostsOpen(emptySave()), false); assert.equal(ghostsOpen(done()), true); assert.equal(ghostsOpen({ ...emptySave(), all: true }), false, 'это награда за пройденную игру');
});
test('где толкать и так не нужно, фантомной звезды нет: ни за победу, ни в списке, ни в старом сохранении', () => {
  const free = STAGES.filter(s => s.free); assert.deepEqual(free.map(s => s.n), [15, 22, 23, 27, 28], 'пушка забрасывает шар, на остальных его гонит ветер'); for (const s of free) {
    assert.ok(!s.ghost, s.id + ': список её обещает'); assert.equal(hasGhost(s.id), false); for (const t of [...s.tools, ...Object.keys(s.fun || {})]) { const r = finish(done(), s.id, { [t]: 40 }, 0); assert.equal(r.ghost, false); assert.equal(r.save.ghosts, undefined); }
    const old = JSON.stringify({ ...emptySave(), best: { [s.id]: 960 }, ghosts: [s.id, pit], takes: [{ k: 'a1', id: s.id, n: 100, kicks: 0, points: 960, at: 5, lost: 0 }] }), read = readSave(old); assert.deepEqual(read.ghosts, [pit], 'даровая звезда убрана, честная осталась'); assert.equal(read.best[s.id], 960, 'рекорд прежний'); assert.ok(!read.doubt); assert.deepEqual(JSON.parse(mergeSaves(old, old)).ghosts, [pit]);
  }
});
test('где дают ветер, фантомной звезды нет ни в обычном режиме, ни в FUN: дунуть слишком легко', () => {
  const windy = STAGES.flatMap(s => [[s, false], [s, true]].filter(([s, fun]) => fun ? s.fun && s.fun.wind : s.tools.includes('wind'))); assert.deepEqual(windy.map(([s, fun]) => s.n + (fun ? ' FUN' : '')), ['8 FUN', '14 FUN', '22', '23', '27', '28']);
  for (const [s, fun] of windy) { assert.equal(hasGhost(s.id, fun), false, s.id); assert.ok(!(fun ? s.haunt : s.ghost), s.id + ': список её обещает'); const r = finish(done(), s.id, { wind: 60 }, 0, fun); assert.equal(r.ghost, false, s.id); }
  const old = readSave(JSON.stringify(done({ fun: { on: true, best: { domino: 700, dam: 700 }, ways: {}, ghosts: ['domino', 'mill', 'dam'] } }))); assert.deepEqual(old.fun.ghosts, ['dam'], 'даровые звёзды FUN-режима убраны');
});
test('этап 13: песок сам шар не докатывает, за проход без толчков звезда есть. Пройденное раньше находится по попыткам', () => {
  const r = finish(done(), 'tower', { fire: 26325 }, 0); assert.equal(r.points, 1); assert.equal(r.ghost, true); assert.deepEqual(r.save.ghosts, ['tower']); assert.equal(finish(done(), 'tower', { fire: 260 }, 1).ghost, false);
  assert.deepEqual(readSave(JSON.stringify({ ...emptySave(), takes: [{ k: 'a1', id: 'tower', n: 100, kicks: 0, points: 1, at: 5, lost: 0 }] })).ghosts, ['tower']);
});
test('FUN и фантомные звёзды читаются обратно, мусор отбрасывается, две копии складываются', () => {
  const s = done({ fun: { on: true, best: { [odd.id]: 700 }, ways: { [odd.id]: [extra] } }, ghosts: [odd.id] }); assert.deepEqual(readSave(JSON.stringify(s)), s); const bad = readSave(JSON.stringify({ v: 1, best: {}, ways: {}, fun: { on: 'да', best: { [odd.id]: 5000, нет: 3 }, ways: { [odd.id]: [odd.tools[0], 'dynamite', extra] } }, ghosts: ['нет', 5, odd.id, odd.id] })); assert.deepEqual(bad.fun, { on: false, best: { [odd.id]: 1000 }, ways: { [odd.id]: [extra] } }); assert.deepEqual(bad.ghosts, [odd.id]); assert.equal(readSave(JSON.stringify(emptySave())).fun, undefined);
  const m = JSON.parse(mergeSaves(JSON.stringify(done({ fun: { on: false, best: { [odd.id]: 600 }, ways: {} }, ghosts: [ice] })), JSON.stringify(done({ fun: { on: true, best: { [odd.id]: 900 }, ways: { [odd.id]: [extra] } }, ghosts: [lava] })))); assert.deepEqual(m.fun, { on: false, best: { [odd.id]: 900 }, ways: { [odd.id]: [extra] } }); assert.deepEqual([...m.ghosts].sort(), [ice, lava].sort());
});
test('кто прошёл без толчков ещё до выпуска 17, свою звезду не потеряет: она видна по недавним попыткам', () => {
  const take = (k, id, points, kicks) => ({ k, id, n: 100, kicks, points, at: 5, lost: 0 }); assert.deepEqual(readSave(JSON.stringify({ ...emptySave(), takes: [take('a1', rubble, 960, 0), take('a2', pit, 0, 0), take('a3', well, 800, 1)] })).ghosts, [rubble]);
});
test('последний непройденный этап открывает FUN-режим и фантомные звёзды, и об этом говорят один раз', () => {
  const ids = STAGES.map(s => s.id), last = ids[ids.length - 1], most = { ...emptySave(), best: Object.fromEntries(ids.slice(0, -1).map(id => [id, 700])) }; assert.equal(funOpen(most), false); assert.equal(finish(most, ids[0], {}, 1).opened, false, 'повторная победа ничего не открывает');
  const r = finish(most, last, {}, 1); assert.equal(r.opened, true); assert.ok(funOpen(r.save) && ghostsOpen(r.save)); assert.equal(finish(r.save, last, {}, 1).opened, false, 'второй раз говорить не о чем');
});
