// Ноша в руке едет низко и сама толкает всё на пути, а поднимается, только когда надо перелезть или перелететь. Без колёсика и секретов: пальцем так же
import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../../src/stages.js';
import { yard } from './yard.js';

const lead = (w, from, to, n) => w.run(n, i => w.aim(from.map((v, a) => v + (to[a] - v) * Math.min(1, (i + 1) / n)))); // вести курсор ровно из точки в точку. Высота точки: то место ноши, за которое взяли
const row = (w, n) => w.pos(w.bodies.list[n]); // камни этапа 2: 1–3 нижние, 4–6 верхние

test('ноша висит у самой земли, а не над головами остальных', () => { const w = yard({ bodies: [['stone', 4, 4.5, 8]] }), o = w.thing('stone'); w.take(o); w.run(60, () => w.aim([5, 4, 11])); const [x, y, z] = w.pos(o); assert.ok(y > 4.5 && y < 4.8, 'висит на ' + y.toFixed(2)); assert.ok(Math.hypot(x - 5, z - 11) < .15, `не под курсором: ${x.toFixed(2)}, ${z.toFixed(2)}`); });
test('ведём ношу на соседний предмет: она его толкает, медленно и быстро, даже когда курсор уже на нём самом', () => {
  for (const kind of ['stone', 'crate', 'iron', 'ice']) for (const speed of [1.5, 3, 5, 7]) { const w = yard({ bodies: [[kind, 3, 4.5, 11], [kind, 5.5, 4.5, 11]] }), o = w.thing(kind), b = w.thing(kind, 1); w.take(o); w.run(10); lead(w, [3, 4, 11], [9, 4, 11], Math.round(6 / speed * 60)); w.run(40); const p = w.pos(b), q = w.pos(o); assert.ok(p[0] > 8.6, `${kind}, ${speed} блока в секунду: сдвинут до ${p[0].toFixed(2)}`); assert.ok(p[1] < 4.7 && q[1] < 5, `${kind}, ${speed}: ноша на ${q[1].toFixed(2)}, предмет на ${p[1].toFixed(2)}`); }
});
test('этап 2: нижний камень вытаскивается из-под верхних, влево и вправо', () => {
  for (const n of [1, 2, 3]) for (const side of [-1, 1]) { const w = yard({ stage: 'rubble' }), o = w.bodies.list[n], [x, , z] = w.pos(o); w.tools.choose('hand', true); w.aim([x - .48, 4.8, z - .1]); w.run(2); w.input.down = w.input.start = true; w.run(1); assert.equal(w.bodies.held, o, `камень ${n} не взят`); lead(w, [x - .48, 4.8, z - .1], [x + side * 2.6 - .48, 4.8, z - .1], 60); w.run(30); const p = w.pos(o); assert.ok((p[0] - x) * side > 1.9, `камень ${n} в сторону ${side}: уехал на ${(p[0] - x).toFixed(2)}`); assert.ok(p[1] < 4.8, `камень ${n}: поднялся до ${p[1].toFixed(2)}`); }
});
test('этап 2: камнем в руке сдвигается весь нижний ряд', () => {
  const w = yard({ stage: 'rubble' }), o = w.bodies.list[5]; w.tools.choose('hand', true); w.aim([7.5, 6, 8.5]); w.run(2); w.input.down = w.input.start = true; w.run(1); assert.equal(w.bodies.held, o); lead(w, [7.5, 6, 8.5], [6, 5.1, 8], 30); w.run(30); lead(w, [6, 5.1, 8], [11, 5.1, 8], 100); w.run(20);
  for (const n of [1, 2]) assert.ok(row(w, n)[0] > 9.5, `нижний камень ${n} остался на ${row(w, n)[0].toFixed(2)}`);
});
test('быстрый взмах несёт ношу поверху и кладёт сверху', () => { const w = yard({ bodies: [['stone', 3, 4.5, 11], ['stone', 8, 4.5, 11]] }), o = w.thing('stone'), b = w.thing('stone', 1); w.take(o); w.run(10); lead(w, [3, 4, 11], [8, 5, 11], 6); w.run(50); w.drop(); w.run(60); const p = w.pos(o), q = w.pos(b); assert.ok(Math.abs(q[0] - 8) < .15, `нижний сдвинут до ${q[0].toFixed(2)}`); assert.ok(p[1] > 5.4 && Math.hypot(p[0] - q[0], p[2] - q[2]) < .5, `ноша на ${p.map(v => v.toFixed(2))}`); });
test('через стенку острова ноша перелезает, медленно и быстро', () => { for (const n of [12, 40, 120]) { const w = yard({ bodies: [['stone', 5, 4.5, 8]], ball: [12, 4.76, 3], walls: g => g.set(8, 8, 4, 5, 0, 15, T.STONE) }), o = w.thing('stone'); w.take(o); w.run(10); lead(w, [5, 4, 8], [11, 4, 8], n); w.run(60); const p = w.pos(o); assert.ok(Math.abs(p[0] - 11) < .3 && p[1] < 4.8, `за ${n} шагов: ноша на ${p.map(v => v.toFixed(2))}`); } });
test('упёрлась в то, что не сдвинуть: перелезает, а не дёргается', () => {
  const w = yard({ bodies: [['stone', 5, 4.5, 8], ['stone', 7.5, 4.5, 8]], ball: [12, 4.76, 3], walls: g => g.set(8, 8, 4, 4, 0, 15, T.STONE) }), o = w.thing('stone'); w.take(o); w.run(10); lead(w, [5, 4, 8], [11, 4, 8], 40); w.run(120); const p = w.pos(o); assert.ok(p[0] > 10.5 && p[1] < 4.8, `ноша на ${p.map(v => v.toFixed(2))}`);
  const v = yard({ bodies: [['stone', 5, 4.5, 8]], ball: [12, 4.76, 3], walls: g => g.set(8, 8, 4, 11, 0, 15, T.STONE) }), q = v.thing('stone'); v.take(q); v.run(10); lead(v, [5, 4, 8], [11, 4, 8], 40); v.run(200); let low = 9, high = 0; v.run(180, () => { const y = v.pos(q)[1]; low = Math.min(low, y); high = Math.max(high, y); }); assert.ok(high - low < .05, `за высокой стеной ноша прыгает на ${(high - low).toFixed(2)}`);
});
