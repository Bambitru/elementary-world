// Остров для движка: поверхность для рисования, стекло отдельно, и таблица узлов сетки
import { T } from '../stages.js';

export const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
export const reader = (map, [W, H, D]) => (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D ? map[x + W * (y + H * z)] : 0;
const sizeOf = cfg => [cfg.BX, cfg.BY, cfg.BZ];

// Видимые грани: на вершину 7 чисел, позиция, нормаль и вид земли. Сквозь стекло видно, поэтому грани за ним остаются
export function groundMesh(cfg, map) {
  const get = reader(map, sizeOf(cfg)), solid = (x, y, z) => { const t = get(x, y, z); return t === T.GLASS ? 0 : t; }, v = [], kinds = [];
  const face = (lo, hi, d, t) => { const a = d[0] ? 0 : d[1] ? 1 : 2, b = (a + 1) % 3, c = (a + 2) % 3; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) { const q = [0, 0, 0]; q[a] = d[a] > 0 ? hi[a] : lo[a]; q[b] = i ? hi[b] : lo[b]; q[c] = j ? hi[c] : lo[c]; v.push(...q, ...d, 0); kinds.push(t); } };
  for (let z = 0; z < cfg.BZ; z++) for (let y = 0; y < cfg.BY; y++) for (let x = 0; x < cfg.BX; x++) { const t = solid(x, y, z); if (t) for (const d of SIDES) if (!solid(x + d[0], y + d[1], z + d[2])) face([x, y, z], [x + 1, y + 1, z + 1], d, t); }
  for (const b of glassOf(map, sizeOf(cfg)).bars) for (const d of SIDES) face(b.slice(0, 3), b.slice(3), d, T.METAL);
  const data = new Float32Array(v), u = new Uint32Array(data.buffer); kinds.forEach((t, k) => { u[k * 7 + 6] = t; });
  return { data, count: kinds.length };
}

// Стекло: панели [x, y, z, ось, сторона] там, где за стеклом воздух, и рейки каркаса [x0, y0, z0, x1, y1, z1] по краям панелей
export function glassOf(map, size) {
  const [W, H, D] = size, at = reader(map, size), panes = [], runs = new Map(), k = .045, sum = (c, a, n) => { const q = [...c]; q[a] += n; return q; };
  for (let z = 0; z < D; z++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (at(x, y, z) !== T.GLASS) continue; const c = [x, y, z];
    for (let a = 0; a < 3; a++) for (const s of [1, -1]) {
      if (at(...sum(c, a, s))) continue; panes.push([x, y, z, a, s]);
      for (const b of [(a + 1) % 3, (a + 2) % 3]) for (const e of [1, -1]) {
        const n = sum(c, b, e); if (at(...n) === T.GLASS && !at(...sum(n, a, s))) continue; const t = 3 - a - b, p = [0, 0, 0]; p[a] = c[a] + (s > 0 ? 1 : 0); p[b] = c[b] + (e > 0 ? 1 : 0); const key = [t, p[(t + 1) % 3], p[(t + 2) % 3]].join(); if (!runs.has(key)) runs.set(key, new Set()); runs.get(key).add(c[t]);
      }
    }
  }
  const bars = []; for (const [key, cells] of runs) { // соседние кусочки рейки в одну
    const [t, p, q] = key.split(',').map(Number), list = [...cells].sort((a, b) => a - b); for (let i = 0; i < list.length;) { let j = i; while (list[j + 1] === list[j] + 1) j++; const lo = [0, 0, 0], hi = [0, 0, 0]; lo[t] = list[i] - k; hi[t] = list[j] + 1 + k; lo[(t + 1) % 3] = p - k; hi[(t + 1) % 3] = p + k; lo[(t + 2) % 3] = q - k; hi[(t + 2) % 3] = q + k; bars.push([...lo, ...hi]); i = j + 1; }
  }
  return { panes, bars };
}

// Узлы: биты 0–5 направление наружу, 6 у земли, 7 у горячего дна, 8 у скользкой стенки (стекло и металл), 16–23 доля места, занятая землёй. Дальше сами блоки.
// Вес узла по каждой оси делится между двумя блоками, поэтому вместо сотен точек хватает восьми блоков
const OF = [-1.25, -.75, -.25, .25, .75, 1.25], OW = [.015625, .140625, .34375, .34375, .140625, .015625];
const axis = (N, S) => { const lo = new Int32Array(N), hi = new Int32Array(N), a = new Int32Array(N), b = new Int32Array(N), w = new Float64Array(N); for (let i = 0; i < N; i++) { lo[i] = Math.floor((i - .5) / S); hi[i] = Math.floor((i + .5) / S); a[i] = Math.floor((i - 1.25) / S); b[i] = Math.floor((i + 1.25) / S); OF.forEach((o, k) => { if (Math.floor((i + o) / S) === a[i]) w[i] += OW[k]; }); } return { lo, hi, a, b, w }; };
export function groundNodes(cfg, map, at = reader(map, sizeOf(cfg))) { // at: блок в клетках окна, если карта больше окна
  const { S, NX, NY, NZ, NN, BX, BY, BZ } = cfg, W = BX + 2, H = BY + 2, box = new Uint8Array(W * H * (BZ + 2)), id = (x, y, z) => x + 1 + W * (y + 1 + H * (z + 1)); let any = false;
  for (let z = -1; z <= BZ; z++) for (let y = -1; y <= BY; y++) for (let x = -1; x <= BX; x++) { const t = at(x, y, z); if (t) { box[id(x, y, z)] = t; any = true; } }
  const out = new Uint32Array(NN + BX * BY * BZ); for (let z = 0, i = NN; z < BZ; z++) for (let y = 0; y < BY; y++) for (let x = 0; x < BX; x++) out[i++] = box[id(x, y, z)]; if (!any) return out;
  const X = axis(NX, S), Y = axis(NY, S), Z = axis(NZ, S), c = new Uint8Array(8), sg = v => v > 0 ? 2 : v < 0 ? 0 : 1;
  for (let z = 0, i = 0; z < NZ; z++) for (let y = 0; y < NY; y++) {
    const r0 = W * (Y.a[y] + 1 + H * (Z.a[z] + 1)) + 1, r1 = W * (Y.b[y] + 1 + H * (Z.a[z] + 1)) + 1, r2 = W * (Y.a[y] + 1 + H * (Z.b[z] + 1)) + 1, r3 = W * (Y.b[y] + 1 + H * (Z.b[z] + 1)) + 1, wy = Y.w[y], wz = Z.w[z];
    for (let x = 0; x < NX; x++, i++) {
      const a = X.a[x], b = X.b[x], wx = X.w[x]; let miss = 0; if (box[r0 + a]) miss += wx * wy * wz; if (box[r0 + b]) miss += (1 - wx) * wy * wz; if (box[r1 + a]) miss += wx * (1 - wy) * wz; if (box[r1 + b]) miss += (1 - wx) * (1 - wy) * wz; if (box[r2 + a]) miss += wx * wy * (1 - wz); if (box[r2 + b]) miss += (1 - wx) * wy * (1 - wz); if (box[r3 + a]) miss += wx * (1 - wy) * (1 - wz); if (box[r3 + b]) miss += (1 - wx) * (1 - wy) * (1 - wz);
      if (miss <= 0) continue; let n = 0, sx = 0, sy = 0, sz = 0, hot = 0;
      for (let o = 0; o < 8; o++) { const t = c[o] = box[id(o & 1 ? X.hi[x] : X.lo[x], o & 2 ? Y.hi[y] : Y.lo[y], o & 4 ? Z.hi[z] : Z.lo[z])]; if (t) { n++; if (t === T.MAGMA) hot |= 128; else if (t === T.GLASS || t === T.METAL) hot |= 256; } else { sx += o & 1 ? 1 : -1; sy += o & 2 ? 1 : -1; sz += o & 4 ? 1 : -1; } }
      if (n > 4) sx = sy = sz = 0; out[i] = (n ? 64 | hot | sg(sx) | sg(sy) << 2 | sg(sz) << 4 : 21) | Math.round(Math.min(1, miss) * 255) << 16;
    }
  }
  return out;
}
