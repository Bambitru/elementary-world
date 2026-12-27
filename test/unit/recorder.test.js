// Запись прохождения: нажатия, места предметов, обрезка при перемотке, пропуск раздумий и лента действий
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRecorder, createTrack, pausesOf, readRecord, stepsOf, tapeOf, LIMIT } from '../../src/play/recorder.js';

const pose = (x, y = 4, z = 8, q = [0, 0, 0, 1]) => [x, y, z, ...q], near = (a, b, eps, text) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= eps, `${text}: ${a} и ${b}`));
const aim = (x = 0) => ({ eye: [1, 2, 3], dir: [x, -1, 0] }), CAM = [0, .8, 18, 8, 3, 8];
// play: [[сколько шагов, что нажато, инструмент, скорость шара]]
function record(plan, { things = null, rec = createRecorder() } = {}) {
  rec.start({ id: 'pit', S: 3 }); let x = 4, held = false; for (const [n, tool, down, v = 0, more] of plan) for (let i = 0; i < n; i++) { rec.input({ ...aim(x / 20), cam: CAM, down, start: down && !held, up: !down && held, tool, slow: false, touch: false }); held = down; if (more) more(rec, i); x += v / 60; rec.frame({ things: things ? things(x, i) : [[0, 'ball', pose(x)]], mechs: [{ open: 0, fill: 0, on: false, angle: 0, turned: 0, spin: 0 }] }); } return rec;
}

test('ключи: на прямой их мало, на дуге ошибка меньше полутора сотых блока', () => {
  const line = createTrack(); for (let n = 0; n < 200; n++) line.add(n, pose(4 + n * .02)); assert.ok(line.size <= 7, `ключей ${line.size}`); near(line.at(77), pose(4 + 77 * .02), .002, 'прямая');
  const arc = createTrack(), way = n => { const t = n / 60, a = t * 5; return pose(4 + 3 * t, 5 + 6 * t - 10 * t * t, 8, [0, 0, Math.sin(a / 2), Math.cos(a / 2)]); }; for (let n = 0; n <= 60; n++) arc.add(n, way(n)); assert.ok(arc.size < 30, `ключей ${arc.size}`); for (let n = 0; n <= 60; n++) near(arc.at(n), way(n), .021, `шаг ${n}`);
});
test('ключи: долго стоял, потом поехал: не ползёт заранее', () => { const t = createTrack(); for (let n = 0; n < 500; n++) t.add(n, pose(4)); for (let n = 500; n < 520; n++) t.add(n, pose(4 + (n - 499) * .05)); near(t.at(499), pose(4), .001, 'стоит'); near(t.at(250), pose(4), .001, 'стоит'); assert.ok(t.size < 8, `ключей ${t.size}`); });
test('ключи после обрезки продолжаются с нового места', () => { const t = createTrack(); for (let n = 0; n < 100; n++) t.add(n, pose(4 + n * .03, 4 + Math.sin(n / 9))); t.cut(50); for (let n = 50; n < 90; n++) t.add(n, pose(5.5 - (n - 50) * .04)); near(t.at(60), pose(5.1), .02, 'после'); near(t.at(20), pose(4.6, 4 + Math.sin(20 / 9)), .02, 'до'); });

test('запись помнит, что нажимали и куда смотрели, на каждом шаге', () => {
  const rec = record([[30, 'water', false], [60, 'water', true], [20, 'sand', false], [10, 'sand', true], [30, 'sand', false, 2]]), r = rec.finish({ points: 800, spent: { water: 100 }, kicks: 0 }), tape = tapeOf(r); assert.equal(r.n, 150); assert.equal(r.points, 800);
  assert.deepEqual([tape.input(0).tool, tape.input(0).down], ['water', false]); assert.deepEqual([tape.input(30).down, tape.input(30).start, tape.input(31).start], [true, true, false]); assert.deepEqual([tape.input(90).down, tape.input(90).up, tape.input(91).up, tape.input(90).tool], [false, true, false, 'sand']); assert.deepEqual(tape.input(105).down, false); assert.equal(tape.input(112).down, true);
  near(tape.input(149).eye, [1, 2, 3], 1e-6, 'глаз'); near(tape.input(149).cam, CAM, 1e-6, 'камера'); near(tape.pose(0, 'ball', 149), pose(5), .02, 'шар в конце');
});
test('перемотка отрезает и запись, дальше пишется новое', () => {
  const rec = record([[30, 'water', false], [60, 'water', true]]), at = rec.mark(); for (let i = 0; i < 50; i++) { rec.input({ ...aim(), cam: CAM, down: false, start: false, up: false, tool: 'fire', slow: false, touch: false }); rec.frame({ things: [[0, 'ball', pose(9)]], mechs: [] }); }
  assert.equal(rec.length, 140); rec.resume(at); assert.equal(rec.length, 90); rec.input({ ...aim(), cam: CAM, down: false, start: false, up: false, tool: 'sand', slow: false, touch: false }); rec.frame({ things: [[0, 'ball', pose(4.2)]], mechs: [] }); const tape = tapeOf(rec.finish({ points: 1, spent: {}, kicks: 0 })); assert.equal(tape.input(90).tool, 'sand'); near(tape.pose(0, 'ball', 90), pose(4.2), .001, 'место');
});
test('«Заново» и «Вернуть»: закладка возвращает прежнюю запись целиком', () => { const rec = record([[40, 'water', true]]), at = rec.mark(); record([[10, 'fire', false]], { rec }); assert.equal(rec.length, 10); rec.resume(at); assert.equal(rec.length, 40); assert.equal(tapeOf(rec.finish({ points: 1, spent: {}, kicks: 0 })).input(5).tool, 'water'); });
test('предмет пропал и на его место встал другой: у каждого своя дорожка', () => {
  const rec = createRecorder(); rec.start({ id: 'pit', S: 3 }); for (let n = 0; n < 60; n++) { rec.input({ ...aim(), cam: CAM, down: false, start: false, up: false, tool: 'hand', slow: false, touch: false }); rec.frame({ things: [[0, 'ball', pose(4)], ...(n < 20 ? [[1, 'stone', pose(7)]] : n >= 40 ? [[1, 'ice', pose(9)]] : [])], mechs: [] }); }
  const tape = tapeOf(rec.finish({ points: 1, spent: {}, kicks: 0 })); near(tape.pose(1, 'stone', 10), pose(7), .001, 'камень'); assert.equal(tape.pose(1, 'stone', 30), null); assert.equal(tape.gone(1, 'stone', 10), false); assert.equal(tape.gone(1, 'stone', 30), true); near(tape.pose(1, 'ice', 50), pose(9), .001, 'лёд'); assert.equal(tape.pose(2, 'ice', 50), null); assert.equal(tape.gone(2, 'ice', 50), false, 'про чужой предмет запись молчит');
});
test('раздумья пропускаются, а движение и нажатия нет', () => {
  const r = record([[600, 'water', false], [60, 'water', true], [400, 'water', false], [60, 'water', false, 3], [30, 'water', false]]).finish({ points: 1, spent: {}, kicks: 0 }), p = pausesOf(r); assert.equal(p.length, 2, JSON.stringify(p)); assert.ok(p[0][0] < 100 && p[0][1] > 560 && p[0][1] < 600, JSON.stringify(p)); assert.ok(p[1][0] > 680 && p[1][1] > 1000 && p[1][1] < 1060, JSON.stringify(p));
});
test('лента: по значку на нажатие, соседние одинаковые вместе, пустые щелчки не в счёт', () => {
  const pay = (tool, u) => rec => rec.pay(tool, u), r = record([
    [30, 'water', false], [60, 'water', true, 0, pay('water', .02)], [20, 'water', false], [30, 'water', true, 0, pay('water', .02)], [90, 'water', false], // две струи подряд: один значок
    [10, 'fire', true], [30, 'fire', false], // огонь мимо: ничего не стоил
    [2, 'hammer', true, 0, (rec, i) => { if (!i) rec.pay('hammer', 1); }], [20, 'hammer', false], [2, 'hammer', true, 0, (rec, i) => { if (!i) rec.pay('hammer', 1); }], [120, 'hammer', false],
    [20, 'hammer', true], [1, 'hammer', false, 0, rec => rec.event('kick', { power: .7 })], [60, 'hammer', false, 3], [1, 'hammer', false, 0, rec => rec.event('return')], [60, 'hammer', false]
  ]).finish({ points: 1, spent: {}, kicks: 1 }), list = stepsOf(r);
  assert.deepEqual(list.map(s => [s.id, s.times]), [['water', 2], ['hammer', 2], ['kick', 1], ['return', 1]]); assert.ok(Math.abs(list[0].secs - 1.5) < .1, String(list[0].secs)); assert.equal(list[0].from, 30); assert.equal(list[2].power, .7);
});
test('рука: что именно взяли', () => { const r = record([[10, 'hand', false], [40, 'hand', true, 0, (rec, i) => { if (!i) { rec.pay('hand', 1); rec.event('grab', { what: 'iron' }); } }], [30, 'hand', false], [50, 'hand', true], [30, 'hand', false]]).finish({ points: 1, spent: {}, kicks: 0 }); assert.deepEqual(stepsOf(r).map(s => [s.id, s.what]), [['hand', 'iron'], ['hand', 'sweep']]); });
test('слишком длинную попытку не пишем', () => { const rec = createRecorder(); rec.start({ id: 'pit', S: 3 }); assert.ok(rec.on); rec.skipTo(LIMIT); rec.input({ ...aim(), cam: CAM, down: false, start: false, up: false, tool: 'hand', slow: false, touch: false }); rec.frame({ things: [], mechs: [] }); assert.equal(rec.on, false); assert.equal(rec.finish({ points: 1, spent: {}, kicks: 0 }), null); });
test('запись переживает хранилище, а испорченную не берём', () => { const r = record([[30, 'water', true]]).finish({ points: 700, spent: { water: 5 }, kicks: 2 }), copy = structuredClone(r); assert.deepEqual(readRecord(copy, 'pit').points, 700); near(tapeOf(readRecord(copy, 'pit')).pose(0, 'ball', 10), pose(4), .001, 'шар'); for (const bad of [null, 5, {}, { ...copy, v: 9 }, { ...copy, keys: 'нет' }, { ...copy, things: [{ slot: 0 }] }]) assert.equal(readRecord(bad, 'pit'), null); assert.equal(readRecord(copy, 'lava'), null); });
