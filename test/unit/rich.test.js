import test from 'node:test'; import assert from 'node:assert/strict';
import { paintTiles, TILES, LAYERS } from '../../src/view/rich/tiles.js'; import { paintNoise, NOISE } from '../../src/view/rich/noise.js';  import { LIGHTS, lightOf } from '../../src/view/rich/lights.js';
import { landOf } from '../../src/engine/land.js'; import { facesOf, seer, sunHeights } from '../../src/view/faces.js'; import { createCamera } from '../../src/view/camera.js'; import { STAGES, T, groundOf } from '../../src/stages.js'; import { makeConfig } from '../../src/config.js';
const cfg = makeConfig(3), all = STAGES;

test('плитки: пять уровней, края в пределах, у площадки и горячего дна есть свечение', () => {
  const L = paintTiles(); assert.deepEqual(L.map(l => l.size), [16, 8, 4, 2, 1]); for (const l of L) { assert.equal(l.color.length, LAYERS * l.size ** 2 * 4); assert.equal(l.detail.length, l.color.length); }
  const glow = name => { const [k] = TILES[name]; let m = 0; for (let i = 0; i < 256; i++) m = Math.max(m, L[0].color[(k * 256 + i) * 4 + 3]); return m; }; assert.equal(glow('pad'), 255); assert.equal(glow('magma'), 255); assert.equal(glow('grassTop'), 0);
});
test('шум стыкуется сам с собой и занимает весь размах', () => { const n = paintNoise(), at = (x, y, c) => n[(y * NOISE + x) * 4 + c]; for (const c of [0, 1, 2]) { let gap = 0, lo = 255, hi = 0; for (let i = 0; i < NOISE; i++) { gap = Math.max(gap, Math.abs(at(0, i, c) - at(NOISE - 1, i, c))); lo = Math.min(lo, at(i, 77, c)); hi = Math.max(hi, at(i, 77, c)); } assert.ok(gap < 40, `шов ${gap}`); assert.ok(hi - lo > 90, `размах ${hi - lo}`); } });
const unpack = f => { const out = []; for (let i = 0; i < f.count; i++) { const a = f.data[i * 3], b = f.data[i * 3 + 1]; out.push({ x: a & 511, y: a >>> 9 & 127, z: a >>> 16 & 511, side: a >>> 25 & 7, lit: a >>> 28, layer: b & 255, edges: b >>> 8 & 15, corners: [12, 14, 16, 18].map(k => b >>> k & 3), kind: f.data[i * 3 + 2] }); } return out; };
test('земля: грань есть ровно там, где за блоком воздух или стекло, и плитка есть у каждой', () => {
  const N = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; for (const s of all) { const land = landOf(groundOf(s), [16, 11, 16]), see = (x, y, z) => { const t = land.at(x, y, z); return !t || t === T.GLASS; }, want = new Set(); for (let z = 0; z < 16; z++) for (let y = 0; y < 11; y++) for (let x = 0; x < 16; x++) if (!see(x, y, z)) N.forEach((d, k) => { if (see(x + d[0], y + d[1], z + d[2])) want.add([x, y, z, k].join()); });
    const got = unpack(facesOf(land)); assert.equal(got.length, want.size, s.id); for (const f of got) { assert.ok(want.has([f.x, f.y, f.z, f.side].join()), s.id); assert.ok(f.layer < LAYERS); assert.equal(f.kind, land.at(f.x, f.y, f.z)); } }
});
test('земля кусками та же, что целиком', () => { const land = landOf(groundOf(all[0]), [16, 11, 16]), key = f => [f.x, f.y, f.z, f.side, f.layer, f.edges, f.corners].join('/'), whole = unpack(facesOf(land)).map(key).sort(), parts = [[0, 8, 0, 8], [8, 16, 0, 8], [0, 8, 8, 16], [8, 16, 8, 16]].flatMap(a => unpack(facesOf(land, a)).map(key)).sort(); assert.deepEqual(parts, whole); });
test('угол у стены темнее, край острова скруглён, середина ровная', () => {
  const map = new Uint8Array(cfg.BX * cfg.BY * cfg.BZ), set = (x, y, z) => { map[x + cfg.BX * (y + cfg.BY * z)] = 1; }; for (let x = 4; x < 9; x++) for (let z = 4; z < 9; z++) set(x, 3, z); set(4, 4, 6);
  const list = unpack(facesOf(landOf(map, [16, 11, 16]))), top = (x, z) => list.find(f => f.x === x && f.y === 3 && f.z === z && f.side === 2);
  assert.deepEqual([top(7, 6).edges, top(7, 6).corners], [0, [3, 3, 3, 3]]); assert.equal(top(8, 6).edges, 2, 'правый край'); assert.equal(top(8, 8).edges, 2 | 8, 'угол острова'); assert.ok(top(5, 6).corners[0] < 3 && top(5, 6).corners[2] < 3, 'у стены темнее'); assert.equal(top(5, 6).corners[1], 3);
});
test('кусок земли виден камере, а за спиной нет', () => { const c = createCamera(); c.set({ yaw: 0, pitch: .6, dist: 20, tx: 100, ty: 20, tz: 100 }); c.update(1.5); const org = [92, 14, 92], see = seer(c.uniform(3, { org }), 3, org); assert.ok(see([96, 10, 96, 112, 24, 112])); assert.ok(!see([96, 10, 150, 112, 24, 166]), 'за спиной'); assert.ok(!see([200, 10, 96, 216, 24, 112]), 'сбоку'); });
test('у каждого этапа есть свет, солнце выше горизонта', () => { for (const s of all) { const l = lightOf(s); assert.ok(l && l.sun[1] > .4 && (!s.light || LIGHTS[s.light] === l), s.id); } for (const l of Object.values(LIGHTS)) assert.ok(Math.abs(Math.hypot(...l.sun) - 1) < .03); assert.equal(lightOf({ id: 'новый', theme: 1 }), LIGHTS.volcano); });
import { decorOf } from '../../src/view/rich/decor.js';
test('украшения: повторяются от запуска к запуску, вокруг дорожки высокие, на дорожке короткие, числа целые', () => {
  for (const s of all) {
    const map = landOf(groundOf(s), [16, 11, 16]), a = decorOf(s, map), b = decorOf(s, map), few = decorOf(s, map, .5); assert.deepEqual(a.data, b.data, s.id); assert.equal(a.data.length, (a.still + a.blades) * 16); assert.ok(a.data.every(Number.isFinite)); assert.ok(a.still + a.blades < 12000, `${s.id}: ${a.still + a.blades}`); if (a.blades) assert.ok(few.blades < a.blades * .7);
    if (s.pad && !['vessels', 'lift', 'cannon'].includes(s.id)) for (let i = a.still; i < a.still + a.blades; i++) { const o = i * 16, [x, y, z] = a.data.subarray(o, o + 3); if (x > 3 && x < 13 && z > 6 && z < 9 && y === 4) assert.ok(a.data[o + 9] * 2 < .14, `${s.id}: высокая трава на дорожке`); }
  }
});
test('далёкая тень: за башней темно, перед ней светло, под навесом темно', () => {
  const W = 40, H = 24, D = 40, map = new Uint8Array(W * H * D), set = (x, y, z) => { map[x + W * (y + H * z)] = 1; }; for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) for (let y = 0; y < 4; y++) set(x, y, z); for (let y = 4; y < 14; y++) for (let x = 20; x < 23; x++) for (let z = 20; z < 23; z++) set(x, y, z); set(5, 7, 30);
  const land = landOf(map, [W, H, D], { big: true }), shade = sunHeights(land, [-.6, .6, -.53]), list = unpack(facesOf(land, undefined, shade)), top = (x, z, y = 3) => list.find(f => f.side === 2 && f.x === x && f.y === y && f.z === z).lit; assert.equal(top(26, 26), 0, 'за башней'); assert.equal(top(16, 16), 15, 'перед башней'); assert.equal(top(38, 6), 15); assert.equal(top(21, 21, 13), 15, 'крыша'); assert.equal(top(5, 30), 0, 'под навесом'); assert.ok(unpack(facesOf(land)).every(f => f.lit === 15), 'без солнца теней нет');
});
