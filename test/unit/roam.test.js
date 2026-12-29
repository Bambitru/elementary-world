// Большой мир для предметов: земля приходит кусками туда, где она нужна
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { makeConfig } from '../../src/config.js';
import { createBus } from '../../src/bus.js';
import { createBodies } from '../../src/engine/bodies.js';
import { landOf } from '../../src/engine/land.js';
import { T } from '../../src/stages.js';
import { P } from '../../src/world/paint.js';

before(async () => { const w = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = w; });
const W = 96, H = 32, D = 96, TOP = 10;
function field(change = () => { }) { // ровное поле, верх на высоте TOP
  const map = new Uint8Array(W * H * D), set = (x, y, z, t) => { map[x + W * (y + H * z)] = t; }; for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) for (let y = 0; y < TOP; y++) set(x, y, z, T.STONE); change(set);
  const cfg = makeConfig(3), drops = [], bodies = createBodies({ RAPIER, cfg, bus: createBus(), spit: (...a) => drops.push(a) }), land = landOf(map, [W, H, D], { big: true }); bodies.origin = [0, 6, 0]; bodies.reset(land); const run = n => { for (let i = 0; i < n; i++) bodies.step(1 / 60); }; return { bodies, land, run, set, drops };
}
const pos = o => o.rb.translation();

test('шар далеко от окна стоит на земле, а не проваливается', () => { const f = field(), b = f.bodies.make('ball', 80, TOP + .76, 80); f.run(120); assert.ok(Math.abs(pos(b).y - TOP - .75) < .02, 'высота ' + pos(b).y); });
test('шар катится через всё поле, земля успевает прийти', () => { const f = field(), b = f.bodies.make('ball', 6, TOP + .76, 48); let low = 99; b.rb.setLinvel({ x: 22, y: 0, z: 0 }, true); for (let i = 0; i < 240; i++) { f.run(1); low = Math.min(low, pos(b).y); if (i % 20 === 0) b.rb.setLinvel({ x: 18, y: 0, z: 0 }, true); if (pos(b).x > 88) break; } assert.ok(pos(b).x > 60, 'докатился до ' + pos(b).x); assert.ok(low > TOP + .7, 'провалился до ' + low); });
test('в озере предмет погружается наполовину, по льду едет далеко', () => {
  const f = field(set => { for (let x = 0; x < W; x++) for (let z = 0; z < 20; z++) set(x, TOP - 1, z, P.WATER); for (let x = 0; x < W; x++) for (let z = 40; z < 60; z++) set(x, TOP - 1, z, P.LAKEICE); });
  const b = f.bodies.make('ball', 20, TOP + .8, 10); f.run(120); assert.ok(Math.abs(pos(b).y - (TOP - .45 + .75)) < .03, 'в воде на ' + pos(b).y); const ice = f.bodies.make('crate', 10, TOP + .5, 50), dry = f.bodies.make('crate', 10, TOP + .5, 80); f.run(10); for (const o of [ice, dry]) o.rb.setLinvel({ x: 6, y: 0, z: 0 }, true); f.run(120); assert.ok(pos(ice).x - 10 > 4 * (pos(dry).x - 10), `лёд ${pos(ice).x}, земля ${pos(dry).x}`);
});
test('луч находит блок земли далеко от окна, а предмет ближе земли', () => { const f = field(set => { for (let y = TOP; y < TOP + 8; y++) set(70, y, 70, T.STONE); }), h = f.bodies.ray([70.5, TOP + 3.5, 10.5], [0, 0, 1]); assert.ok(Math.abs(h.t - 59.5) < 1e-6, 'расстояние ' + h.t); assert.deepEqual([h.normal.x, h.normal.y, h.normal.z], [0, 0, -1]); assert.deepEqual(h.block, [70, TOP + 3, 70]); assert.equal(h.body, null); const s = f.bodies.make('stone', 70.5, TOP + 3.5, 30); f.run(1); const q = f.bodies.ray([70.5, TOP + 3.5, 10.5], [0, 0, 1]); assert.equal(q.body, s); assert.ok(Math.abs(q.t - 19) < .1); });
test('вынули блок из-под камня: камень падает', () => { const f = field(), s = f.bodies.make('stone', 50.5, TOP + .5, 50.5); f.run(90); const y = pos(s).y; for (let x = 49; x < 52; x++) for (let z = 49; z < 52; z++) for (let k = TOP - 3; k < TOP; k++) f.set(x, k, z, 0); f.bodies.dug([[50, TOP - 1, 50], [49, TOP - 1, 49]]); f.run(90); assert.ok(pos(s).y < y - 2.5, 'остался на ' + pos(s).y); });
test('окно уехало от плавающего шара: он ждёт, окно вернулось: он снова живой', () => { const f = field(), b = f.bodies.make('ball', 8, TOP + 3, 8); b.wet = 5; f.bodies.origin = [60, 6, 60]; f.bodies.around(); f.bodies.park(); f.run(60); assert.ok(Math.abs(pos(b).y - TOP - 3) < .01, 'утонул до ' + pos(b).y); f.bodies.origin = [0, 6, 0]; b.wet = 0; f.bodies.park(); f.run(60); assert.ok(pos(b).y < TOP + 1); });
test('снимок и возврат помнят, какая земля была загружена', () => { const f = field(), b = f.bodies.make('ball', 70, TOP + .76, 70); f.run(30); const s = f.bodies.save(); b.rb.setTranslation({ x: 10, y: TOP + .76, z: 10 }, true); f.run(60); f.bodies.load(s); f.run(60); const p = pos(f.bodies.ball); assert.ok(Math.abs(p.x - 70) < .1 && Math.abs(p.y - TOP - .75) < .02, `${p.x} ${p.y}`); });
const river = () => field(set => { for (let x = 0; x < W; x++) for (let z = 20; z < 40; z++) set(x, TOP - 1, z, P.WATER); });
test('в реке камень тонет до дна, а ящик и шар плавают', () => { const f = river(), a = f.bodies.make('stone', 30, TOP + 1, 30), b = f.bodies.make('crate', 33, TOP + 1, 30), c = f.bodies.make('ball', 36, TOP + 1.2, 30), d = f.bodies.make('iron', 39, TOP + 1, 10); f.run(150); assert.ok(Math.abs(pos(a).y - (TOP - .5)) < .03, 'камень ' + pos(a).y); assert.ok(Math.abs(pos(b).y - (TOP + .05)) < .04, 'ящик ' + pos(b).y); assert.ok(Math.abs(pos(c).y - (TOP + .3)) < .04, 'шар ' + pos(c).y); assert.ok(Math.abs(pos(d).y - (TOP + .5)) < .03, 'железо на берегу ' + pos(d).y); });
test('вода тормозит шар, а при падении плещет', () => { const f = river(), a = f.bodies.make('ball', 10, TOP + .31, 30), b = f.bodies.make('ball', 10, TOP + .76, 60); f.run(30); for (const o of [a, b]) o.rb.setLinvel({ x: 8, y: 0, z: 0 }, true); f.run(90); assert.ok(pos(a).x - 10 < .6 * (pos(b).x - 10), `в воде ${pos(a).x}, по земле ${pos(b).x}`); assert.equal(f.drops.length, 0); f.bodies.make('crate', 50, TOP + 5, 30); f.run(80); assert.ok(f.drops.length > 15, 'капель ' + f.drops.length); });
