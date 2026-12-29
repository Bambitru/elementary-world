// Таблица узлов: быстрый счёт даёт то же, что прямой перебор; стекло твёрдое для веществ; грани у стекла не пропадают
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeConfig, WORLD } from '../../src/config.js';
import { STAGES, T, groundOf } from '../../src/stages.js';
import { groundNodes, glassOf } from '../../src/engine/ground.js';
import { facesOf } from '../../src/view/faces.js';
import { landOf } from '../../src/engine/land.js';

const { BX, BY, BZ } = WORLD;
function slow(cfg, map) { // прямой перебор 216 точек на узел: медленно, зато очевидно
  const { S, NX, NY, NZ, NN } = cfg, solid = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < BX && y < BY && z < BZ ? map[x + BX * (y + BY * z)] : 0, at = (x, y, z) => solid(Math.floor(x / S), Math.floor(y / S), Math.floor(z / S));
  const out = new Uint32Array(NN), sg = v => Math.sign(v) + 1, OF = [-1.25, -.75, -.25, .25, .75, 1.25], OW = [.015625, .140625, .34375, .34375, .140625, .015625];
  for (let z = 0; z < NZ; z++) for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
    let n = 0, sx = 0, sy = 0, sz = 0, hot = false; for (let o = 0; o < 8; o++) { const dx = o & 1 ? 1 : -1, dy = o & 2 ? 1 : -1, dz = o & 4 ? 1 : -1, t = at(x + dx * .5, y + dy * .5, z + dz * .5); if (t) { n++; if (t === T.MAGMA) hot = true; } else { sx += dx; sy += dy; sz += dz; } }
    if (n > 4) sx = sy = sz = 0; let miss = 0; for (let k = 0; k < 6; k++) for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) if (at(x + OF[i], y + OF[j], z + OF[k])) miss += OW[i] * OW[j] * OW[k];
    out[x + NX * (y + NY * z)] = (n ? 64 | (hot ? 128 : 0) | sg(sx) | sg(sy) << 2 | sg(sz) << 4 : 21) | Math.round(Math.min(1, miss) * 255) << 16;
  }
  return out;
}
test('быстрый счёт узлов совпадает с прямым перебором', () => {
  for (const S of [3, 4]) for (const st of [STAGES[0], STAGES[3], STAGES[9]]) {
    const cfg = makeConfig(S), map = groundOf(st), a = slow(cfg, map), b = groundNodes(cfg, map); let bad = 0; for (let i = 0; i < cfg.NN; i++) { const m = b[i] || 21; if ((a[i] & 0xffff) !== (m & 0xfeff) || Math.abs((a[i] >>> 16) - (m >>> 16)) > 1) bad++; }
    assert.equal(bad, 0, `S ${S}, ${st.id}: разных узлов ${bad}`); assert.deepEqual([...b.subarray(cfg.NN)], [...map]);
  }
});
test('таблица узлов считается быстро: окно большого мира двигается на ходу', () => { const cfg = makeConfig(3), map = groundOf(STAGES[0]); for (let i = 0; i < 5; i++) groundNodes(cfg, map); const t = performance.now(); for (let i = 0; i < 10; i++) groundNodes(cfg, map); const ms = (performance.now() - t) / 10; assert.ok(ms < 25, `${ms.toFixed(1)} мс`); });
const box = groundOf({ ground(g) { g.base(T.GRASS, T.DIRT); g.set(6, 8, 4, 6, 6, 8, T.GLASS); g.set(7, 7, 4, 6, 7, 7, 0); } });
test('под стеклом земля нарисована, а само стекло рисуется отдельно', () => {
  const f = facesOf(landOf(box, [BX, BY, BZ])); let under = 0; for (let i = 0; i < f.count; i++) { const a = f.data[i * 3], x = a & 511, y = a >>> 9 & 127, z = a >>> 16 & 511; assert.notEqual(f.data[i * 3 + 2], T.GLASS); if ((a >>> 25 & 7) === 2 && y === 3 && x >= 6 && x <= 8 && z >= 6 && z <= 8) under++; } assert.equal(under, 9);
});
test('у стекла есть панели и каркас по краям, внутри сплошного стекла ничего лишнего', () => {
  const g = glassOf(box, [BX, BY, BZ]); assert.equal(g.panes.length, 3 * 3 * 4 + 4 * 3 + 8, 'панелей ' + g.panes.length); assert.ok(g.bars.length > 12 && g.bars.length < 120, 'реек ' + g.bars.length); for (const b of g.bars) assert.ok(b[3] > b[0] && b[4] > b[1] && b[5] > b[2]);
  const none = glassOf(groundOf(STAGES[0]), [BX, BY, BZ]); assert.equal(none.panes.length + none.bars.length, 0);
});
