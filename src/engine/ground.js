// Остров для движка: поверхность для рисования и таблица узлов сетки
import { T } from '../stages.js';

const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const NEAR = SIDES.map(d => d.map(v => v * 1.4)).concat([[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [0, 1, 1], [0, 1, -1], [0, -1, 1], [0, -1, -1], [1, 0, 1], [1, 0, -1], [-1, 0, 1], [-1, 0, -1]].map(d => d.map(v => v * 1.4)));
const solidIn = (cfg, map) => (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < cfg.BX && y < cfg.BY && z < cfg.BZ ? map[x + cfg.BX * (y + cfg.BY * z)] : 0;

// Видимые грани: на вершину 7 чисел, позиция, нормаль и вид земли
export function groundMesh(cfg, map) {
  const solid = solidIn(cfg, map), v = [], kinds = [];
  for (let z = 0; z < cfg.BZ; z++) for (let y = 0; y < cfg.BY; y++) for (let x = 0; x < cfg.BX; x++) {
    const t = solid(x, y, z); if (!t) continue;
    for (const d of SIDES) {
      if (solid(x + d[0], y + d[1], z + d[2])) continue;
      const a = d[0] ? 0 : d[1] ? 1 : 2, p = (i, j) => { const q = [x, y, z]; q[a] += d[a] > 0 ? 1 : 0; q[(a + 1) % 3] += i; q[(a + 2) % 3] += j; return q; };
      for (const [i, j] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) { v.push(...p(i, j), ...d, 0); kinds.push(t); }
    }
  }
  const data = new Float32Array(v), u = new Uint32Array(data.buffer); kinds.forEach((t, k) => { u[k * 7 + 6] = t; });
  return { data, count: kinds.length };
}

// Узлы: биты 0–5 направление наружу, 6 у земли, 7 у горячего дна, 16–23 доля места, занятая землёй. Дальше сами блоки
export function groundNodes(cfg, map) {
  const { S, NX, NY, NZ, NN } = cfg, solid = solidIn(cfg, map), at = (x, y, z) => solid(Math.floor(x / S), Math.floor(y / S), Math.floor(z / S));
  const out = new Uint32Array(NN + map.length), sg = v => Math.sign(v) + 1, OF = [-1.25, -.75, -.25, .25, .75, 1.25], OW = [.015625, .140625, .34375, .34375, .140625, .015625];
  for (let z = 0; z < NZ; z++) for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
    let n = 0, sx = 0, sy = 0, sz = 0, hot = false;
    for (let o = 0; o < 8; o++) {
      const dx = o & 1 ? 1 : -1, dy = o & 2 ? 1 : -1, dz = o & 4 ? 1 : -1, t = at(x + dx * .5, y + dy * .5, z + dz * .5);
      if (t) { n++; if (t === T.MAGMA) hot = true; } else { sx += dx; sy += dy; sz += dz; }
    }
    if (n > 4) sx = sy = sz = 0;
    if (!n && !NEAR.some(d => at(x + d[0], y + d[1], z + d[2]))) continue;
    let miss = 0; for (let k = 0; k < 6; k++) for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) if (at(x + OF[i], y + OF[j], z + OF[k])) miss += OW[i] * OW[j] * OW[k];
    out[x + NX * (y + NY * z)] = (n ? 64 | (hot ? 128 : 0) | sg(sx) | sg(sy) << 2 | sg(sz) << 4 : 21) | Math.round(Math.min(1, miss) * 255) << 16;
  }
  out.set(map, NN); return out;
}
