// Стеклянный колодец «Насоса» и «Завода»: предмет встаёт внутрь, а о забитом колодце игра говорит сама
import test from 'node:test';
import assert from 'node:assert/strict';
import { yard } from './yard.js';

const put = (w, p) => { w.tools.choose('iron', true); w.aim(p); w.run(2); w.input.down = w.input.start = true; w.run(1); w.input.down = false; w.input.up = true; w.run(1); };
const said = w => w.hints.filter(t => /Насос работает/.test(String(t))).length;

test('железо, нацеленное в колодец сквозь стекло, встаёт в колодец, а не за него', () => {
  for (const stage of ['pump', 'factory']) for (const p of [[4.6, 5.1, 8.4], [5, 5.6, 9.2], [5.4, 6.1, 9.6], [5, 6.6, 9]]) { const w = yard({ stage }), n = w.bodies.list.filter(o => o && o.kind === 'iron').length; w.bodies.ball.rb.setTranslation({ x: 12, y: 9, z: 9 }, true); put(w, p); const o = w.bodies.list.filter(o => o && o.kind === 'iron')[n]; assert.ok(o, `${stage} ${p}: не встал`); const [x, y, z] = w.pos(o); assert.ok(x > 2 && x < 6 && z > 8 && z < 10 && y > 4, `${stage} ${p}: встал в ${[x, y, z].map(v => v.toFixed(1))}`); }
});
test('снаружи колодца всё как прежде: блок встаёт там, куда показали', () => {
  const w = yard({ stage: 'pump' }), n = w.bodies.list.filter(o => o && o.kind === 'iron').length; put(w, [9, 4, 12.5]); const [x, , z] = w.pos(w.bodies.list.filter(o => o && o.kind === 'iron')[n]); assert.ok(Math.hypot(x - 9, z - 12.5) < .3, `${x} ${z}`);
});
test('насос работает, а шар двенадцать секунд внизу: подсказка, и только одна. Пока насос стоит, молчим', () => {
  const w = yard({ stage: 'factory' }), wait = s => { for (let i = 0; i < s * 60; i++) { w.run(1); w.game.watch(1 / 60); } }; wait(14); assert.equal(said(w), 0, 'насос ещё не пущен'); w.zones[0] = { power: 1 }; wait(10); assert.equal(said(w), 0, 'рано'); wait(6); assert.equal(said(w), 1); wait(10); assert.equal(said(w), 1);
});
