// Лабиринт из клеток: один путь между любыми двумя, без петель
const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export function random(seed) { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 >>> 0; let t = Math.imul(s ^ s >>> 13, 3266489917); return ((t ^ t >>> 16) >>> 0) / 4294967296; }; }

function carve(nx, nz, rnd, z0 = 0, z1 = nz) { // ход вглубь: длинные извилистые коридоры. Строки вне z0..z1 остаются пустыми: там поедет аттракцион
  const open = new Uint8Array(nx * nz), seen = new Uint8Array(nx * nz), stack = [Math.floor(rnd() * nx * (z1 - z0)) + nx * z0]; seen[stack[0]] = 1;
  while (stack.length) {
    const c = stack[stack.length - 1], x = c % nx, z = Math.floor(c / nx), ways = DIR.map(([a, b], k) => [x + a, z + b, k]).filter(([a, b]) => a >= 0 && b >= z0 && a < nx && b < z1 && !seen[a + nx * b]); if (!ways.length) { stack.pop(); continue; }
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

// Самый первый лабиринт, совсем маленький: вход → самая дальняя точка → выход. У больших кроме ходов есть аттракцион
export function mazeOf(nx, nz, seed, inRow, outRow, { lane = 0, far = 0, short = true, tries = lane ? 900 : 60 } = {}) { // lane: сколько строк у края отдано аттракциону; far: сколько клеток от входа до ключа; short: нужен ли короткий проход
  if (lane) return withRide(nx, nz, seed, inRow, outRow, lane, far, short, tries); const a = nx * inRow, b = nx - 1 + nx * outRow; let best = null;
  for (let i = 0; i < tries; i++) {
    const open = carve(nx, nz, random(seed * 977 + i * 131 + 7)), A = reach(open, nx, a), B = reach(open, nx, b), ends = [...open.keys()].filter(c => c !== a && c !== b && ways(open[c]) === 1); if (!ends.length) continue;
    const key = ends.reduce((p, c) => A.far[c] + B.far[c] > A.far[p] + B.far[p] ? c : p), length = A.far[key] + B.far[key]; if (!best || length > best.length) best = { open, key, ends, length, A, B, a, b };
  }
  const K = reach(best.open, nx, best.key), route = [...trail(best.A, best.key), ...trail(K, best.b).slice(1)], on = new Set(route), cell = c => [c % nx, Math.floor(c / nx)];
  const gems = best.ends.filter(c => c !== best.key && !on.has(c)).sort((p, q) => K.far[q] - K.far[p]).slice(0, 2);
  return { nx, nz, open: best.open, length: best.length, key: cell(best.key), exit: cell(best.b), gems: gems.map(cell), route: route.map(cell), cut: null, joined: (x, z, k) => !!(best.open[x + nx * z] >> k & 1) };
}
const ways = v => (v & 1) + (v >> 1 & 1) + (v >> 2 & 1) + (v >> 3 & 1);
// Живой лабиринт: у края со стороны выхода едет аттракцион. Ключ лежит в тупике у его начала, под стеной с первой колонкой.
// Из многих зёрен берём то, где до ключа почти far клеток, есть прямые для разгона и место, где стихия сокращает дорогу
function withRide(nx, nz, seed, inRow, outRow, lane, far, short, tries) {
  const low = outRow > nz / 2, z0 = low ? 0 : lane, z1 = low ? nz - lane : nz, near = low ? z1 - 1 : z0, a = nx * inRow, key = nx * near, inLane = outRow < z0 || outRow >= z1, door = nx - 1 + nx * near, exit = nx - 1 + nx * outRow, cell = c => [c % nx, Math.floor(c / nx)]; let best = null;
  for (let i = 0; i < tries; i++) {
    const open = carve(nx, nz, random(seed * 977 + i * 131 + 7), z0, z1); if (ways(open[key]) !== 1) continue; const A = reach(open, nx, a), off = Math.abs(A.far[key] - far); if (off > 4) continue; const route = trail(A, key), on = new Set(route); if (on.has(door)) continue;
    let runs = 0; for (let j = 2, n = 1; j <= route.length; j++) { const same = j < route.length && route[j] - route[j - 1] === route[j - 1] - route[j - 2]; if (same) n++; else { if (n >= 2) runs += n; n = 1; } }
    const R = new Map(route.map((c, k) => [c, k])), dead = [...open.keys()].filter(c => { const z = Math.floor(c / nx); return z >= z0 && z < z1 && ways(open[c]) === 1 && !on.has(c) && c !== door; }).map(c => { let q = c, n = 0; while (!on.has(q)) { q = A.prev[q]; n++; } return [c, n]; }).filter(([, n]) => n >= 1 && n <= 7).sort((p, q) => q[1] - p[1]); if (!dead.length) continue;
    let cut = null; if (short) for (const c of route) DIR.forEach(([dx, dz], k) => { const x = c % nx + dx, z = Math.floor(c / nx) + dz, d = x + nx * z; if (x < 0 || x >= nx || z < z0 || z >= z1 || open[c] >> k & 1 || !R.has(d)) return; const p = R.get(c), save = R.get(d) - p - 1; if (p < 3 || save < 8 || R.get(d) > route.length - 3) return; const good = -Math.abs(save - far * .4); if (!cut || good > cut.good) cut = { a: cell(c), b: cell(d), k, save, good }; });
    const good = runs * 1.2 - off * 1.5 + (cut ? 9 + cut.good * .5 : 0) + Math.min(5, dead[0][1]); if (!best || good > best.good) best = { good, open, route, dead, cut, A };
  }
  const { open, route, dead, cut } = best; if (inLane) { const k = low ? 1 : 3; open[door] |= 1 << k; open[exit] |= 1 << (k + 2) % 4; } // пешком до двери тоже можно
  return { nx, nz, open, length: route.length - 1, key: cell(key), exit: cell(exit), gems: [cell(dead[0][0])], route: route.map(cell), cut: cut && { a: cut.a, b: cut.b, k: cut.k, save: cut.save }, lane: { low, rows: lane, first: low ? nz - lane : 0, near }, joined: (x, z, k) => !!(open[x + nx * z] >> k & 1) };
}
