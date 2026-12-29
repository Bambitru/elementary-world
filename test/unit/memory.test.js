// Память игры: рекорды переживают пустой localStorage и закрытую базу
import test from 'node:test';
import assert from 'node:assert/strict';
import { openMemory } from '../../src/memory.js';
import { mergeSaves, readSave } from '../../src/score.js';

const shelf = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); } }; };
const box = (o = {}, { dead = false, silent = false } = {}) => { const m = { ...o }; return { m, read: async () => { if (dead) throw new Error('закрыто'); if (silent) await new Promise(() => { }); return structuredClone(m); }, write: async (k, change) => { if (dead) throw new Error('закрыто'); m[k] = change(m[k]); } }; };
const save = (best, ways = {}, all = false) => JSON.stringify({ v: 1, best, ways, all }), KEYS = { game: mergeSaves, video: null };
const open = (local, base, wait = 30) => openMemory(KEYS, { local: () => local, base, wait });

test('localStorage после перезагрузки пуст: рекорды берутся из запасной копии и возвращаются на место', async () => {
  const base = box(), a = await open(shelf(), base); await a.set('game', save({ pit: 700 }, { pit: ['water'] })); await a.set('video', '{"rich":false}');
  const empty = shelf(), b = await open(empty, base); assert.equal(readSave(b.get('game')).best.pit, 700); assert.equal(b.get('video'), '{"rich":false}'); assert.equal(readSave(empty.getItem('game')).best.pit, 700, 'localStorage не вылечен');
});

test('запись поверх пустого не губит старые рекорды, даже если база ответила поздно', async () => {
  const base = box({ game: { v: save({ pit: 900, rubble: 640 }, { pit: ['sand'] }), t: 5 } }), late = { ...base, read: () => new Promise(() => { }) };
  const a = await open(shelf(), late, 5); assert.equal(a.get('game'), null); await a.set('game', save({ pit: 610 }, { pit: ['water'] }));
  const s = readSave((await open(shelf(), base)).get('game')); assert.equal(s.best.pit, 900); assert.equal(s.best.rubble, 640); assert.deepEqual([...s.ways.pit].sort(), ['sand', 'water']);
});

test('старые записи прошлых выпусков без времени читаются и уходят в запасную копию', async () => {
  const base = box(), a = await open(shelf({ game: save({ pit: 555 }) }), base); assert.equal(readSave(a.get('game')).best.pit, 555); await new Promise(ok => setTimeout(ok, 5)); assert.equal(readSave(base.m.game.v).best.pit, 555);
});

test('база закрыта или молчит: хватает localStorage; закрыто всё: помним до конца игры', async () => {
  for (const base of [box({}, { dead: true }), box({}, { silent: true })]) { const l = shelf(), a = await open(l, base); await a.set('game', save({ pit: 501 })); assert.equal(readSave((await open(l, base)).get('game')).best.pit, 501); }
  const none = await openMemory(KEYS, { local: () => { throw new Error('нельзя'); }, base: box({}, { dead: true }), wait: 5 }); assert.equal(none.get('game'), null); await none.set('game', save({ pit: 502 })); assert.equal(readSave(none.get('game')).best.pit, 502);
});

test('две копии складываются: рекорд лучший, способы вместе, настройка из новой', () => {
  const s = readSave(mergeSaves(save({ pit: 600, well: 700 }, { pit: ['water'] }, false), save({ pit: 800, lava: 650 }, { pit: ['sand', 'water'], lava: ['cold'] }, true)));
  assert.deepEqual(s.best, { pit: 800, well: 700, lava: 650 }); assert.deepEqual([...s.ways.pit].sort(), ['sand', 'water']); assert.deepEqual(s.ways.lava, ['cold']); assert.equal(s.all, false);
  assert.equal(readSave(mergeSaves('{"v":1,"best":[7],', save({ pit: 777 }))).best.pit, 777, 'испорченная копия испортила целую');
});

test('настройки видеокарты не складываются: берётся более новая запись', async () => {
  const base = () => box({ video: { v: '{"coarse":true}', t: 10 } }), at = t => shelf({ video: '{"coarse":false}', 'video-t': t });
  assert.equal((await open(at('20'), base())).get('video'), '{"coarse":false}'); assert.equal((await open(at('3'), base())).get('video'), '{"coarse":true}');
});

test('некуда записать: игра знает об этом и не перезапускается по кругу', async () => {
  const shut = () => { throw new Error('нельзя'); }, lasting = async (local, base) => (await openMemory(KEYS, { local, base, wait: 5 })).lasting;
  assert.equal(await lasting(shut, box({}, { dead: true })), false); assert.equal(await lasting(shut, box()), true); const l = shelf(); assert.equal(await lasting(() => l, box({}, { dead: true })), true); assert.equal(l.m.size, 0, 'проба осталась лежать');
  assert.equal(await lasting(() => ({ getItem: () => null, setItem() { }, removeItem() { } }), box({}, { dead: true })), false, 'хранилище молча ничего не помнит');
});
import { openVault } from '../../src/memory.js';
test('ящик для больших записей: хранит как есть, а закрытая или молчащая база игру не останавливает', async () => {
  const base = box(), v = openVault({ base }), r = { v: 1, cubes: new Uint8Array([1, 2, 3]) }; await v.set('страна', r); assert.deepEqual((await openVault({ base }).get('страна')).cubes, r.cubes); assert.equal(await v.get('нет'), null);
  assert.equal(await openVault({ base: box({}, { dead: true }) }).get('страна'), undefined, 'не ответила: это не «записи нет»'); assert.equal(await openVault({ base: box({}, { silent: true }), wait: 20 }).get('страна'), undefined); await assert.rejects(openVault({ base: box({}, { dead: true }) }).set('страна', r));
});
