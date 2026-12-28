// Чужие записи: строка от другого игрока, показ закрытого этапа и доступ к нему после показа
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { DT, makeConfig } from '../../src/config.js';
import { createBus } from '../../src/bus.js';
import { createBodies } from '../../src/engine/bodies.js';
import { createGame } from '../../src/play/game.js';
import { createReplay } from '../../src/play/replay.js';
import { createCamera } from '../../src/view/camera.js';
import { readLetter } from '../../src/play/letter.js';
import { STAGES, stageById } from '../../src/stages.js';
import { emptySave, isOpen, mergeSaves, readSave } from '../../src/score.js';
import { walker } from './walker.js';

before(async () => { const w = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = w; });
const any = () => new Proxy({}, { get: (o, k) => o[k] || (() => { }) });
function play(id = 'pit', save = emptySave()) {
  const cfg = makeConfig(3), bus = createBus(), matter = { zones: [], turned: [], touch: { burn: 0, grain: 0 }, origin: [0, 0, 0], reset() { }, fill() { }, add() { }, watch() { }, setGround(land) { this.land = land; }, keep(slot) { return { slot, land: this.land }; }, recall(m) { this.recalled = m; } }, camera = createCamera(), saved = [];
  const bodies = createBodies({ RAPIER, cfg, bus, spit() { } }), game = createGame({ cfg, matter, bodies, draw: any(), camera, screen: any(), bus, save, onSave: s => saved.push(s) }); game.load(id); return { game, bodies, matter, camera, saved };
}
const STILL = { eye: [0, 9, 0], dir: [0, -1, 0], cam: [0, .8, 18, 8, 3, 8], down: false, start: false, up: false, tool: 'water', slow: false, touch: false };
function steps(w, n) { for (let i = 0; i < n; i++) { if (w.game.rec.on) w.game.rec.input(STILL); w.game.watch(1 / 60); if (w.game.rec.on) w.game.rec.frame({ things: w.bodies.list.filter(o => o && !o.fixed).map(o => { const t = o.rb.translation(), q = o.rb.rotation(); return [o.slot, o.kind, [t.x, t.y, t.z, q.x, q.y, q.z, q.w]]; }), mechs: [w.game.mech, w.game.twin] }); } }
function pass(w, cost) { w.game.restart(); steps(w, 30); const t = w.game.stage.tools[0]; w.game.pay(t, cost / w.game.priceOf(t)); const [x0, x1, z0, z1] = w.game.stage.pad; w.bodies.ball.rb.setTranslation({ x: (x0 + x1) / 2, y: (w.game.stage.top ?? 4) + .8, z: (z0 + z1) / 2 }, true); w.bodies.ball.rb.setLinvel({ x: 0, y: 0, z: 0 }, true); steps(w, 20); assert.ok(w.game.done(), 'не победил'); }
const sight = w => { const { rec, ...meta } = w.game.meta(); return JSON.stringify([w.game.stage.id, w.bodies.list.map(o => o && [o.kind, o.pinned, ...Object.values(o.rb.translation()).map(v => +v.toFixed(3))]), meta]); };
async function stringOf(id, cost = 200) { const w = play(id, { ...emptySave(), all: true }); pass(w, cost); return w.game.letter(await w.game.tape(id)); }

test('сохранение помнит, какие этапы открыты просмотром, и какие чужие записи есть', () => {
  const g = (k, id, points = 700) => ({ k, id, points, n: 300, kicks: 1 }), s = readSave(JSON.stringify({ v: 1, best: {}, ways: {}, seen: ['mill', 'нет такого', 5, 'mill'], guests: [g('aB3', 'mill'), { k: 7 }, g('x', 'pit', 5000), g('<b>', 'pit'), null, g('c4', 'нет'), g('d5', 'lava')] })); assert.deepEqual(s.seen, ['mill']); assert.deepEqual(s.guests, [g('aB3', 'mill'), g('d5', 'lava')]); assert.ok(isOpen(s, 'mill')); assert.ok(!isOpen(s, 'lava')); assert.equal(readSave('{"v":1,"best":{},"ways":{}}').seen, undefined);
  const both = JSON.parse(mergeSaves(JSON.stringify({ v: 1, best: {}, ways: {}, seen: ['mill'], guests: [g('a1', 'mill'), g('b2', 'pit')] }), JSON.stringify({ v: 1, best: {}, ways: {}, seen: ['lava'], guests: [g('b2', 'pit'), g('c3', 'lava')] }))); assert.deepEqual(both.seen.sort(), ['lava', 'mill']); assert.deepEqual(both.guests.map(q => q.k), ['a1', 'b2', 'c3']);
});
test('строка с одного компьютера читается на другом, где этап ещё закрыт', async () => {
  const line = await stringOf('mill'), w = play(), kept = {}; w.game.onGuest = (k, s) => { kept[k] = s; }; assert.ok(!isOpen(w.game.save, 'mill')); const got = w.game.peek(`Держи: ${line}`); assert.equal(got.guest.id, 'mill'); assert.equal(got.guest.points, 800); assert.equal(w.game.guests().length, 0, 'пока только посмотрели, что в строке'); const g = w.game.keepGuest(got); assert.deepEqual(w.game.guests(), [g]); assert.equal(kept[g.k], line, 'хранится сама строка, без лишних слов'); assert.deepEqual(w.saved.at(-1).guests, [g]); assert.ok(!isOpen(w.game.save, 'mill'), 'этап открывает просмотр, а не вставка');
  const v = play('pit', readSave(JSON.stringify(w.game.save))); v.game.fetchGuest = async k => kept[k]; assert.equal((await v.game.guest(g.k)).points, 800); v.game.dropGuest(g.k); assert.equal(v.game.guests().length, 0);
});
test('та же строка второй раз не удваивается, а новых не больше сорока', async () => { const w = play(), gone = []; w.game.onGuest = (k, s) => { if (s === null) gone.push(k); }; const got = w.game.peek(await stringOf('pit')); w.game.keepGuest(got); w.game.keepGuest(got); assert.equal(w.game.guests().length, 1); for (let i = 0; i < 45; i++) w.game.keepGuest({ ...got, guest: { ...got.guest, k: 'q' + i } }); assert.equal(w.game.guests().length, 40); assert.equal(w.game.guests()[0].k, 'q44', 'новые сверху'); assert.equal(gone.length, 6, 'старые убраны и с диска'); });
test('подправленные очки, неизвестный этап и испорченная строка: у каждого случая своё слово', async () => {
  const line = await stringOf('pit'), w = play(), { rec } = readLetter(line); assert.equal(w.game.peek(w.game.letter({ ...rec, points: 990 })).bad, 'torn'); assert.equal(w.game.peek(w.game.letter({ ...rec, id: 'volcano' })).bad, 'stage'); assert.equal(w.game.peek(line.slice(0, -5)).bad, 'torn'); assert.equal(w.game.peek('привет').bad, 'none'); assert.equal(w.game.peek('').bad, 'empty');
});
test('пропавшая с диска чужая запись убирается из списка', async () => { const w = play('pit', { ...emptySave(), guests: [{ k: 'zz', id: 'pit', points: 700, n: 300, kicks: 1 }] }); w.game.fetchGuest = async () => null; assert.equal(await w.game.guest('zz'), null); assert.equal(w.game.guests().length, 0); });
test('просмотр открывает этап, но ни очков, ни способов не даёт', () => { const w = play(); assert.equal(w.game.watched('mill'), true); assert.ok(isOpen(w.game.save, 'mill')); assert.deepEqual([w.game.save.best, w.game.save.ways], [{}, {}]); w.game.load('mill'); assert.equal(w.game.stage.id, 'mill'); assert.equal(w.game.watched('mill'), false, 'уже открыт'); assert.equal(w.game.watched('pit'), false); assert.ok(!isOpen(w.game.save, STAGES[stageById('mill').n].id), 'следующий за ним закрыт, пока этот не пройден'); });

// ---------- показ записи другого этапа ----------
const built = w => { w.game.kicks = 2; w.game.pay(w.game.stage.tools[0], 1); const o = w.bodies.list.find(o => o && !o.fixed && !o.isBall && !o.pinned); if (o) o.rb.setTranslation({ x: 9, y: 6, z: 3 }, true); w.bodies.ball.rb.setTranslation({ x: 5, y: 7, z: 5 }, true); w.matter.zones = [{ steam: 9, weight: 9, liquid: 9, hot: 0, power: 9 }]; for (let i = 0; i < 40; i++) { w.game.machines(1 / 60); w.bodies.step(1 / 60); } w.matter.zones = []; };
test('показали запись другого этапа, и свой мир стоит точно как был', () => {
  for (const [home, far] of [['plate', 'mill'], ['domino', 'pit'], ['pit', 'lock'], ['lock', 'chain']]) { const w = play(home, { ...emptySave(), all: true }); steps(w, 25); built(w); const was = sight(w), land = w.game.land, n = w.game.rec.length; const m = w.game.startShow(stageById(far)); assert.equal(w.game.stage.id, far); assert.ok(w.game.showing); assert.equal(w.game.rec.on, false); assert.equal(w.game.points(), 1000); w.game.kicks = 5; for (let i = 0; i < 20; i++) { w.game.machines(1 / 60); w.bodies.step(1 / 60); w.game.watch(1 / 60); }
    w.game.endShow(m); assert.equal(sight(w), was, `${home} после ${far}`); assert.deepEqual(w.game.land.map, land.map, 'земля не та'); assert.deepEqual(w.matter.land.map, land.map); assert.deepEqual(w.matter.recalled.land.map, land.map); assert.equal(w.game.showing, null); assert.equal(w.game.rec.length, n, 'своя попытка пишется дальше'); assert.ok(w.game.rec.on); }
});
test('из песочницы и лабиринта: после показа снова там', () => { for (const home of ['sandbox', 'maze']) { const w = walker({ RAPIER, makeConfig, createBus, createBodies, createCamera, createGame, DT }); w.game.load(home); const m = w.game.startShow(stageById('mill')); assert.equal(w.game.stage.id, 'mill'); assert.ok(!w.game.quest.on && !w.game.travel.on); w.game.endShow(m); assert.equal(w.game.stage.id, home); assert.equal(w.game.showing, null); } });
function show(w, rec, opt) { const log = [], input = { lock: on => log.push('lock ' + on), release() { } }, tools = { id: 'water', aim: null, choose(t) { this.id = t; } }, camera = w.camera, r = createReplay({ game: w.game, screen: { replay: s => log.push(s ? `лента ${s.guest ? 'чужая' : 'своя'} ${s.stage || ''} ${s.points}` : 'лента убрана'), hint: t => log.push(t) }, input, camera, tools, bodies: w.bodies }); r.start(rec, opt); return { r, log }; }
test('чужую запись досмотрели: сказано «да», бросили на полпути: «нет». Мир возвращается всегда', async () => {
  const { rec } = readLetter(await stringOf('mill')); for (const end of [true, false]) { const w = play('plate', { ...emptySave(), all: true }); built(w); const was = sight(w), said = [], { r, log } = show(w, rec, { guest: true, after: done => said.push(done) }); assert.ok(r.on); assert.equal(w.game.stage.id, 'mill'); assert.ok(log.some(t => t.startsWith('лента чужая 14')), log.join('; ')); let n = 0; while (r.on && n < (end ? 4000 : 30)) { r.step(); n++; } if (!end) r.stop(); assert.ok(!r.on); assert.deepEqual(said, [end]); assert.equal(sight(w), was); assert.equal(log.at(-1), 'лента убрана'); }
});
test('своя запись этого же этапа показывается, как раньше: без номера этапа и со словами в конце', async () => { const w = play('pit', { ...emptySave(), all: true }); pass(w, 200); w.game.restart(); const { r, log } = show(w, await w.game.tape('pit')); assert.ok(log.includes('лента своя  800'), log.join('; ')); let n = 0; while (r.on && n++ < 4000) r.step(); assert.match(log.at(-1), /лучшая попытка/); });
test('пока шла чужая запись, игрок ушёл на другой этап: показ бросает дело и нового этапа не портит', async () => { const { rec } = readLetter(await stringOf('mill')), w = play('plate', { ...emptySave(), all: true }), said = [], { r } = show(w, rec, { guest: true, after: d => said.push(d) }); r.step(); w.game.load('pit'); r.check(); assert.ok(!r.on); assert.equal(w.game.stage.id, 'pit'); assert.deepEqual(said, [], 'этап за это не открывается'); });
