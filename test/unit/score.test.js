import test from 'node:test';
import assert from 'node:assert/strict';
import { points, stars, usedTools, emptySave, readSave, mergeSaves, finish, rating, isOpen, openTools, TOOL_ORDER } from '../../src/score.js';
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
