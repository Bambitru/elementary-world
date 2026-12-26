// Гонка вдвоём: правила без экрана. Общий старт, кто впереди, победитель, счёт
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRace, progressOf } from '../../src/race.js';

function table() { // два игрока понарошку
  const seat = n => { const p = { n, at: 0, log: [], shown: [], held: false, race: { ready: goal => { p.goal = goal; p.at = 0; p.done = false; }, progress: () => p.at, done: () => p.done, hold: on => { p.held = on; }, leave: () => { p.goal = null; p.log.push('ушёл'); }, same: () => !p.moved, show: s => { p.shown.push(s); p.last = s; }, tell: e => p.log.push(e) } }; return p; };
  const players = [seat(0), seat(1)], race = createRace(players); return { race, players, a: players[0], b: players[1], run(sec, from = 0) { for (let i = 0; i <= sec * 60; i++) race.tick(from + i * 1000 / 60); return from + sec * 1000; } };
}
test('общий старт: пока идёт отсчёт, оба стоят, потом оба свободны в один миг', () => {
  const t = table(); t.race.start({ kind: 'stage', id: 'pit', name: 'Яма' }, 0); assert.equal(t.a.goal.id, 'pit'); assert.equal(t.b.goal.id, 'pit'); let now = t.run(1); assert.ok(t.a.held && t.b.held); assert.equal(t.a.last.count, 2); now = t.run(1.5, now); assert.equal(t.a.last.count, 1); now = t.run(1, now); assert.ok(!t.a.held && !t.b.held); assert.deepEqual(t.a.log.filter(e => e === 'tick').length, 3); assert.deepEqual(t.b.log.filter(e => e === 'go').length, 1); assert.equal(t.race.on, true);
});
test('видно, кто впереди: каждый видит себя и соперника', () => { const t = table(); t.race.start({ kind: 'stage', id: 'pit' }, 0); const now = t.run(4); t.a.at = .7; t.b.at = .2; t.run(.2, now); assert.deepEqual([t.a.last.me, t.a.last.other], [.7, .2]); assert.deepEqual([t.b.last.me, t.b.last.other], [.2, .7]); assert.equal(t.a.last.lead, 1); assert.equal(t.b.last.lead, -1); });
test('кто первым закончил, тот победил; счёт копится, «ещё раз» начинает снова', () => {
  const t = table(); t.race.start({ kind: 'stage', id: 'pit' }, 0); let now = t.run(5); t.b.done = true; now = t.run(.1, now); assert.equal(t.race.on, false); assert.equal(t.b.last.end, 'win'); assert.equal(t.a.last.end, 'lose'); assert.deepEqual(t.a.last.score, [0, 1]); assert.deepEqual(t.b.last.score, [1, 0], 'каждый видит свои победы первыми'); assert.ok(t.a.last.time > 1.5 && t.a.last.time < 2.3, `${t.a.last.time}`); assert.ok(t.a.held && t.b.held, 'после финиша оба стоят');
  t.race.again(now); now = t.run(5, now); assert.equal(t.a.goal.id, 'pit'); t.a.done = true; t.run(.1, now); assert.deepEqual(t.race.wins, [1, 1]);
});
test('закончили в один шаг: ничья, счёт не меняется', () => { const t = table(); t.race.start({ kind: 'stage', id: 'pit' }, 0); const now = t.run(5); t.a.done = t.b.done = true; t.run(.1, now); assert.equal(t.a.last.end, 'draw'); assert.equal(t.b.last.end, 'draw'); assert.deepEqual(t.race.wins, [0, 0]); });
test('ушёл на другой этап: гонка прервана, никто не держится', () => { const t = table(); t.race.start({ kind: 'stage', id: 'pit' }, 0); const now = t.run(5); t.b.moved = true; t.run(.1, now); assert.equal(t.race.on, false); assert.ok(!t.a.held && !t.b.held); assert.equal(t.a.last, null); assert.deepEqual(t.a.log.filter(e => e === 'stop').length, 1); });
test('закончить гонку: оба возвращаются к своей игре', () => { const t = table(); t.race.start({ kind: 'land', land: 'desert' }, 0); const now = t.run(5); t.a.done = true; t.run(.1, now); t.race.finish(); assert.ok(!t.a.held && !t.b.held); assert.deepEqual([t.a.goal, t.b.goal], [null, null]); assert.equal(t.a.last, null); });
test('путь в лабиринте растёт от входа в землю до перелёта, на этапе от старта до площадки', () => {
  assert.equal(progressOf.stage({ x: 2, z: 4 }, { x: 2, z: 4 }, { x: 12, z: 4 }), 0); assert.ok(Math.abs(progressOf.stage({ x: 7, z: 4 }, { x: 2, z: 4 }, { x: 12, z: 4 }) - .5) < 1e-9); assert.equal(progressOf.stage({ x: -9, z: 4 }, { x: 2, z: 4 }, { x: 12, z: 4 }), 0);
  const parts = [{ id: 0, org: [0, 0, 0], size: [1, 1] }, { id: 1, org: [16, 0, 0], size: [2, 1], path: [[18, 4], [18, 12], [40, 12]] }, { id: 2, org: [48, 0, 0], size: [1, 1] }]; const at = (part, x, z) => progressOf.land({ part, x, z }, parts); assert.equal(at(0, 0, 8), 0); assert.ok(at(0, 8, 8) > 0 && at(0, 8, 8) < at(1, 18, 4)); assert.ok(at(1, 18, 4) < at(1, 18, 12) && at(1, 18, 12) < at(1, 40, 12)); assert.ok(at(2, 60, 8) > .9 && at(2, 64, 8) <= 1);
});
