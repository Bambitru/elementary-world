// Сцепленный лёд, как в иглу: держится за соседние глыбы и за стены. Падает только то, что отрезали от всего
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { makeConfig } from '../../src/config.js';
import { createBus } from '../../src/bus.js';
import { createBodies } from '../../src/engine/bodies.js';
import { landOf } from '../../src/engine/land.js';
import { groundOf, stageById } from '../../src/stages.js';

before(async () => { const w = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = w; });
const ICE = stageById('ice'), count = o => o.vox.reduce((a, v) => a + v, 0), at = o => o.rb.translation();
function wall(S = 4) { // стена пятого этапа. put(z, y): глыба, которая стоит в этом месте
  const crumbs = [], b = createBodies({ RAPIER, cfg: makeConfig(S), bus: createBus(), spit: (...a) => crumbs.push(a) }); b.reset(landOf(groundOf(ICE), [16, 11, 16])); b.make('ball', ...ICE.ball); for (const q of ICE.bodies) b.make(...q); const ice = () => b.list.filter(o => o && o.kind === 'ice');
  return { b, crumbs, ice, run: n => { for (let i = 0; i < n; i++) b.step(1 / 60); }, melt: (test, o) => b.chip(o, test), all: () => ice().reduce((a, o) => a + count(o), 0), put: (z, y) => ice().find(o => Math.abs(at(o).z - z) < .1 && Math.abs(at(o).y - y) < .1) };
}
const gone = () => true, low = half => (x, y) => y < half;

test('сожгли весь нижний ряд: верхний висит на месте', () => { for (const S of [3, 4]) { const w = wall(S); w.run(20); for (const z of [7.5, 8.5, 9.5]) w.melt(gone, w.put(z, 4.5)); w.run(120); for (const z of [7.5, 8.5, 9.5]) { const o = w.put(z, 5.5); assert.ok(o && o.pinned, `S=${S}: глыба над ${z} упала`); assert.equal(count(o), o.full); } assert.equal(w.ice().length, 3); } });
test('подтаявшая снизу глыба тоже висит, сколько бы от неё ни осталось', () => { const w = wall(); w.run(5); for (const z of [7.5, 8.5, 9.5]) w.melt(gone, w.put(z, 4.5)); for (const z of [8.5, 9.5]) w.melt(low(.1), w.put(z, 5.5)); w.run(120); const o = w.put(8.5, 5.5), q = w.put(9.5, 5.5); assert.ok(o && o.pinned && count(o) < o.full * .6, 'середина упала'); assert.ok(q && q.pinned, 'край упал'); });
test('отрезали от стены и от соседей: падает отрезанное, остальное висит', () => {
  const w = wall(); w.run(5); for (const z of [7.5, 8.5, 9.5]) w.melt(gone, w.put(z, 4.5)); w.melt((x, y, z) => Math.abs(z) < .2, w.put(8.5, 5.5)); w.run(90); const top = w.ice().filter(o => o.pinned), fallen = w.ice().filter(o => !o.pinned); assert.ok(w.put(7.5, 5.5).pinned, 'глыба у стены упала'); assert.ok(fallen.length >= 1 && fallen.every(o => at(o).y < 5.2), 'отрезанное висит: ' + fallen.map(o => at(o).y.toFixed(2)));
  assert.ok(top.every(o => at(o).z < 9), 'край ни на чём не держится, а висит'); const half = top.find(o => Math.abs(at(o).z - 8.5) < .1); assert.ok(half && count(half) > half.full * .2, 'половина глыбы у соседа отвалилась');
});
test('всё, что держало, сгорело: падает и последнее', () => { const w = wall(); w.run(5); for (const [z, y] of [[7.5, 4.5], [8.5, 4.5], [9.5, 4.5], [7.5, 5.5]]) w.melt(gone, w.put(z, y)); w.run(60); assert.ok(w.ice().every(o => !o.pinned && at(o).y < 5.2), w.ice().map(o => `${o.pinned} ${at(o).y.toFixed(2)}`).join()); });
test('верх сгорел, низ стоит как стоял', () => { const w = wall(); w.run(5); for (const z of [7.5, 8.5, 9.5]) w.melt(gone, w.put(z, 5.5)); w.run(60); assert.equal(w.ice().length, 3); assert.ok(w.ice().every(o => o.pinned && Math.abs(at(o).y - 4.5) < 1e-3)); });
test('мелкие остатки не висят в воздухе и не торчат из пола', () => { const w = wall(); w.run(5); w.melt((x, y, z) => Math.hypot(x, z) > .12 || y > -.3, w.put(8.5, 4.5)); w.run(10); assert.equal(w.put(8.5, 4.5), undefined, 'осталась крошка'); assert.ok(w.crumbs.length > 0); });
test('молот пробивает дыру, свод держится', () => { const w = wall(); w.run(5); for (const z of [7.6, 8.6]) for (const y of [4.3, 4.9]) w.b.strike({ x: 7, y, z }, .62, .6); w.run(90); const roof = w.ice().filter(o => at(o).y > 5.3); assert.ok(roof.length >= 2 && roof.every(o => o.pinned), 'свод упал'); assert.ok(w.all() < 6 * 512 * .85, 'молот не пробил: ' + w.all()); });
test('огонь у пола: дыра растёт, а верх на месте', () => { const w = wall(); w.run(5); for (let i = 0; i < 260; i++) { const o = w.ice().filter(o => Math.abs(at(o).z - 8.5) < .1).sort((a, c) => at(a).y - at(c).y)[0]; if (!o || at(o).y > 5) break; w.b.heat(o, { x: 7.1, y: 4.4, z: 8.5 }, 1 / 60, 'fire'); w.run(1); } w.run(60); const o = w.put(8.5, 5.5); assert.ok(o && o.pinned && Math.abs(at(o).y - 5.5) < 1e-3, 'верхняя глыба сдвинулась'); });
test('перемотка возвращает и дыру, и свод', () => { const w = wall(); w.run(5); const was = w.b.save(); for (const z of [7.5, 8.5, 9.5]) w.melt(gone, w.put(z, 4.5)); w.run(30); w.b.load(was); w.run(30); assert.equal(w.ice().length, 6); assert.ok(w.ice().every(o => o.pinned && o.together === 'frozen')); w.melt(gone, w.put(8.5, 4.5)); w.run(60); assert.ok(w.put(8.5, 5.5).pinned); });
test('запись, где верхний лёд ещё падал, показывается как была', () => { const w = wall(); w.run(5); const o = w.put(8.5, 5.5); let y = 5.5; w.b.lead = q => q === o ? [7.5, y, 8.5, 0, 0, 0, 1] : null; w.melt(gone, w.put(8.5, 4.5)); for (let i = 0; i < 30; i++) { y = Math.max(4.5, y - .06); w.b.step(1 / 60); } assert.ok(Math.abs(at(o).y - 4.5) < .02, 'глыба на высоте ' + at(o).y); assert.ok(w.put(7.5, 5.5).pinned, 'соседняя отвалилась за компанию'); });
