import test from 'node:test'; import assert from 'node:assert/strict';
import { paintTiles, TILES, LAYERS } from '../../src/view/rich/tiles.js'; import { paintNoise, NOISE } from '../../src/view/rich/noise.js'; import { richMesh } from '../../src/view/rich/mesh.js'; import { LIGHTS, lightOf } from '../../src/view/rich/lights.js';
import { glassOf, groundMesh } from '../../src/engine/ground.js'; import { SANDBOX, STAGES, groundOf } from '../../src/stages.js'; import { makeConfig } from '../../src/config.js';
const cfg = makeConfig(3), all = [...STAGES, SANDBOX];

test('плитки: пять уровней, края в пределах, у площадки и горячего дна есть свечение', () => {
  const L = paintTiles(); assert.deepEqual(L.map(l => l.size), [16, 8, 4, 2, 1]); for (const l of L) { assert.equal(l.color.length, LAYERS * l.size ** 2 * 4); assert.equal(l.detail.length, l.color.length); }
  const glow = name => { const [k] = TILES[name]; let m = 0; for (let i = 0; i < 256; i++) m = Math.max(m, L[0].color[(k * 256 + i) * 4 + 3]); return m; }; assert.equal(glow('pad'), 255); assert.equal(glow('magma'), 255); assert.equal(glow('grassTop'), 0);
});
test('шум стыкуется сам с собой и занимает весь размах', () => { const n = paintNoise(), at = (x, y, c) => n[(y * NOISE + x) * 4 + c]; for (const c of [0, 1, 2]) { let gap = 0, lo = 255, hi = 0; for (let i = 0; i < NOISE; i++) { gap = Math.max(gap, Math.abs(at(0, i, c) - at(NOISE - 1, i, c))); lo = Math.min(lo, at(i, 77, c)); hi = Math.max(hi, at(i, 77, c)); } assert.ok(gap < 40, `шов ${gap}`); assert.ok(hi - lo > 90, `размах ${hi - lo}`); } });
test('красивый остров: те же грани, что у простого, плитка есть у каждой', () => { for (const s of all) { const map = groundOf(s), m = richMesh(cfg, map); assert.equal(m.count, groundMesh(cfg, map).count - glassOf(map, [16, 11, 16]).bars.length * 36, s.id); const w = new Uint32Array(m.data.buffer); for (let i = 0; i < m.count; i++) assert.ok((w[i * 5 + 3] & 255) < LAYERS); } });
test('угол у стены темнее, край острова скруглён, середина ровная', () => {
  const map = new Uint8Array(cfg.BX * cfg.BY * cfg.BZ), set = (x, y, z) => { map[x + cfg.BX * (y + cfg.BY * z)] = 1; }; for (let x = 4; x < 9; x++) for (let z = 4; z < 9; z++) set(x, 3, z); set(4, 4, 6);
  const m = richMesh(cfg, map), f = new Float32Array(m.data.buffer), w = new Uint32Array(m.data.buffer), top = (x, z) => { for (let i = 0; i < m.count; i += 6) if (f[i * 5] === x && f[i * 5 + 1] === 4 && f[i * 5 + 2] === z && (w[i * 5 + 3] >> 8 & 7) === 2) return { edges: w[i * 5 + 3] >> 11 & 15, corners: [0, 2, 4, 6].map(k => w[i * 5 + 4] >> k & 3) }; };
  assert.deepEqual(top(7, 6), { edges: 0, corners: [3, 3, 3, 3] }); assert.equal(top(8, 6).edges, 2, 'правый край'); assert.equal(top(8, 8).edges, 2 | 8, 'угол острова'); assert.ok(top(5, 6).corners[0] < 3 && top(5, 6).corners[2] < 3, 'у стены темнее'); assert.equal(top(5, 6).corners[1], 3);
});
test('у каждого этапа есть свет, солнце выше горизонта', () => { for (const s of all) { const l = lightOf(s); assert.ok(l && l.sun[1] > .4 && (!s.light || LIGHTS[s.light] === l), s.id); } for (const l of Object.values(LIGHTS)) assert.ok(Math.abs(Math.hypot(...l.sun) - 1) < .03); assert.equal(lightOf({ id: 'новый', theme: 1 }), LIGHTS.volcano); });
import { decorOf } from '../../src/view/rich/decor.js';
test('украшения: повторяются от запуска к запуску, вокруг дорожки высокие, на дорожке короткие, числа целые', () => {
  for (const s of all) {
    const map = groundOf(s), a = decorOf(s, map, cfg), b = decorOf(s, map, cfg), few = decorOf(s, map, cfg, .5); assert.deepEqual(a.data, b.data, s.id); assert.equal(a.data.length, (a.still + a.blades) * 16); assert.ok(a.data.every(Number.isFinite)); assert.ok(a.still + a.blades < 12000, `${s.id}: ${a.still + a.blades}`); if (a.blades) assert.ok(few.blades < a.blades * .7);
    if (s.pad && !['vessels', 'lift', 'cannon'].includes(s.id)) for (let i = a.still; i < a.still + a.blades; i++) { const o = i * 16, [x, y, z] = a.data.subarray(o, o + 3); if (x > 3 && x < 13 && z > 6 && z < 9 && y === 4) assert.ok(a.data[o + 9] * 2 < .14, `${s.id}: высокая трава на дорожке`); }
  }
});
