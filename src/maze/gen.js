// Лабиринт из клеток: один путь между любыми двумя, без петель. Из многих зёрен берём то, где дорога вход → ключ → выход длиннее
const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export function random(seed) { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 >>> 0; let t = Math.imul(s ^ s >>> 13, 3266489917); return ((t ^ t >>> 16) >>> 0) / 4294967296; }; }

function carve(nx, nz, rnd) { // ход вглубь: длинные извилистые коридоры
  const open = new Uint8Array(nx * nz), seen = new Uint8Array(nx * nz), stack = [Math.floor(rnd() * nx * nz)]; seen[stack[0]] = 1;
  while (stack.length) {
    const c = stack[stack.length - 1], x = c % nx, z = Math.floor(c / nx), ways = DIR.map(([a, b], k) => [x + a, z + b, k]).filter(([a, b]) => a >= 0 && b >= 0 && a < nx && b < nz && !seen[a + nx * b]); if (!ways.length) { stack.pop(); continue; }
    const [a, b, k] = ways[Math.floor(rnd() * ways.length)], d = a + nx * b; open[c] |= 1 << k; open[d] |= 1 << (k + 2) % 4; seen[d] = 1; stack.push(d);
  }
  return open;
}
export function reach(open, nx, from) { // шаги от клетки до всех остальных и откуда пришли
  const far = new Int32Array(open.length).fill(-1), prev = new Int32Array(open.length).fill(-1), q = [from]; far[from] = 0;
  for (let i = 0; i < q.length; i++) { const c = q[i], x = c % nx, z = Math.floor(c / nx); DIR.forEach(([a, b], k) => { if (!(open[c] >> k & 1)) return; const d = x + a + nx * (z + b); if (far[d] < 0) { far[d] = far[c] + 1; prev[d] = c; q.push(d); } }); }
  return { far, prev };
}
const trail = ({ prev }, to) => { const out = [to]; while (prev[out[0]] >= 0) out.unshift(prev[out[0]]); return out; };

export function mazeOf(nx, nz, seed, inRow, outRow, tries = 60) {
  const a = nx * inRow, b = nx - 1 + nx * outRow; let best = null;
  for (let i = 0; i < tries; i++) {
    const open = carve(nx, nz, random(seed * 977 + i * 131 + 7)), A = reach(open, nx, a), B = reach(open, nx, b), ends = [...open.keys()].filter(c => c !== a && c !== b && [0, 1, 2, 3].filter(k => open[c] >> k & 1).length === 1); if (!ends.length) continue;
    const key = ends.reduce((p, c) => A.far[c] + B.far[c] > A.far[p] + B.far[p] ? c : p), length = A.far[key] + B.far[key]; if (!best || length > best.length) best = { open, key, ends, length, A, B, a, b };
  }
  const K = reach(best.open, nx, best.key), route = [...trail(best.A, best.key), ...trail(K, best.b).slice(1)], on = new Set(route), cell = c => [c % nx, Math.floor(c / nx)];
  const gems = best.ends.filter(c => c !== best.key && !on.has(c)).sort((p, q) => K.far[q] - K.far[p]).slice(0, 2);
  return { nx, nz, open: best.open, length: best.length, key: cell(best.key), gems: gems.map(cell), route: route.map(cell), joined: (x, z, k) => !!(best.open[x + nx * z] >> k & 1) };
}
