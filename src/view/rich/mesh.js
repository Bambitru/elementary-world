// Остров для красивой графики: каждая грань знает свою плитку, скруглённые рёбра и тень в углах
import { T } from '../../stages.js';
import { TILES } from './tiles.js';

const FACES = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]], AXES = [[2, 1], [0, 2], [0, 1]]; // нормаль; какие оси мира идут вдоль плитки: вправо и вверх
const dice = (x, y, z, f) => { let h = Math.imul(x * 73856093 ^ y * 19349663 ^ z * 83492791 ^ f * 7129, 2246822519); h = Math.imul(h ^ h >>> 13, 3266489917); return (h ^ h >>> 16) >>> 0; };
function tileName(kind, axis, y, covered) {
  const top = axis === 1;
  switch (kind) {
    case T.GRASS: return top ? 'grassTop' : covered ? 'dirt' : 'grassSide'; case T.SNOW: return top ? 'snowTop' : covered ? 'dirt' : 'snowSide'; case T.DIRT: return 'dirt';
    case T.STONE: return y > 3 ? top ? 'brickTop' : 'brick' : 'stone'; case T.SANDSTONE: return top ? 'sandstoneTop' : 'sandstone'; case T.FROST: return top ? 'frostTop' : 'frost'; case T.ASH: return 'ash'; case T.MAGMA: return 'magma';
    case T.PAD: return top ? 'pad' : 'sandstone'; case T.TRUNK: return top ? 'rings' : 'bark'; case T.LEAF: return 'leaf'; case T.SPRUCE: return top ? 'snowTop' : 'spruce'; case T.METAL: return 'metal'; case T.DUNE: return 'dune'; case T.PLANK: return 'plank'; default: return 'stone';
  }
}
// На вершину: место (3 числа) и два слова. Первое: плитка, сторона, выпуклые рёбра. Второе: тень в четырёх углах, случайный оттенок блока
export function richMesh(cfg, map) {
  const { BX, BY, BZ } = cfg, raw = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < BX && y < BY && z < BZ ? map[x + BX * (y + BY * z)] : 0, solid = (x, y, z) => { const t = raw(x, y, z); return t === T.GLASS ? 0 : t; }, out = []; const f = new Float32Array(1), u = new Uint32Array(f.buffer), bits = v => { u[0] = v >>> 0; return u[0]; };
  for (let z = 0; z < BZ; z++) for (let y = 0; y < BY; y++) for (let x = 0; x < BX; x++) {
    const kind = solid(x, y, z); if (!kind) continue;
    FACES.forEach(([axis, sign], face) => {
      const n = [0, 0, 0]; n[axis] = sign; const c = [x, y, z], up = c.map((v, i) => v + n[i]); if (solid(...up)) return; const [a, b] = AXES[axis], step = (p, i, j) => { const q = [...p]; q[a] += i; q[b] += j; return q; };
      const [first, many] = TILES[tileName(kind, axis, y, !!solid(x, y + 1, z))], h = dice(x, y, z, face); let word = first + h % many | face << 8, corners = 0;
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([i, j], k) => { if (!solid(...step(up, i, j)) && !solid(...step(c, i, j))) word |= 1 << 11 + k; });
      [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([i, j], k) => { const p = i * 2 - 1, q = j * 2 - 1, s = !!solid(...step(up, p, 0)), t = !!solid(...step(up, 0, q)), d = !!solid(...step(up, p, q)); corners |= (s && t ? 0 : 3 - s - t - d) << k * 2; });
      for (const [i, j] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) { const p = step(c, i, j); if (sign > 0) p[axis]++; out.push([...p, bits(word), bits(corners | (h >>> 8 & 255) << 8)]); }
    });
  }
  const buf = new ArrayBuffer(out.length * 20), F = new Float32Array(buf), W = new Uint32Array(buf); out.forEach((v, i) => { F.set(v.slice(0, 3), i * 5); W[i * 5 + 3] = v[3]; W[i * 5 + 4] = v[4]; }); return { data: new Uint8Array(buf), count: out.length };
}
