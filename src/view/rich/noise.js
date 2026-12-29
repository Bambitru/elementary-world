// Одна картинка с шумами на всё: облака, корка лавы, блики на дне, рябь. r: мягкий шум, g: ячейки, b: трещины между ячейками, a: случайная точка
export const NOISE = 256;
const wrap = (v, n) => ((v % n) + n) % n, h2 = (x, y, s) => { let h = Math.imul(x + 1013 * s, 668265263) ^ Math.imul(y + 7919 * s, 2246822519); h = Math.imul(h ^ h >>> 15, 3266489917); h = Math.imul(h ^ h >>> 13, 668265263); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

export function paintNoise() {
  const N = NOISE, out = new Uint8Array(N * N * 4), soft = new Float32Array(N * N), f = t => t * t * t * (t * (t * 6 - 15) + 10), CELLS = 14;
  for (const [cells, amp, s] of [[4, .5, 1], [8, .27, 2], [16, .14, 3], [32, .07, 4], [64, .035, 5]]) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * cells, v = y / N * cells, a = Math.floor(u), b = Math.floor(v), p = f(u - a), q = f(v - b), at = (i, j) => h2(wrap(i, cells), wrap(j, cells), s); soft[y * N + x] += amp * ((at(a, b) * (1 - p) + at(a + 1, b) * p) * (1 - q) + (at(a, b + 1) * (1 - p) + at(a + 1, b + 1) * p) * q);
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * CELLS, v = y / N * CELLS, a = Math.floor(u), b = Math.floor(v); let d1 = 9, d2 = 9;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const cx = wrap(a + i, CELLS), cy = wrap(b + j, CELLS), d = Math.hypot(a + i + h2(cx, cy, 11) - u, b + j + h2(cx, cy, 12) - v); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    const k = (y * N + x) * 4; out[k] = Math.max(0, Math.min(255, (soft[y * N + x] / 1.015 - .5) * 1.7 * 255 + 127.5)); out[k + 1] = Math.min(255, d1 * 220); out[k + 2] = Math.min(255, (d2 - d1) * 340); out[k + 3] = h2(x, y, 21) * 255;
  }
  return out;
}
