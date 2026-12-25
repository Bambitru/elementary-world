// Кирпичики для больших построек: коробки, круги, купола, арки, деревья, шумы. Координаты в блоках, y вверх, z на юг
export const SIZE = [320, 96, 320];
const [W, H, D] = SIZE;
export const hash = (x, z, s = 0) => { let h = Math.imul(x + 1013 * (s + 1), 668265263) ^ Math.imul(z + 7919 * (s + 1), 2246822519); h = Math.imul(h ^ h >>> 15, 3266489917); h = Math.imul(h ^ h >>> 13, 668265263); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const smooth = t => t * t * (3 - 2 * t);
export function noise(x, z, s = 0) { const a = Math.floor(x), b = Math.floor(z), p = smooth(x - a), q = smooth(z - b); return (hash(a, b, s) * (1 - p) + hash(a + 1, b, s) * p) * (1 - q) + (hash(a, b + 1, s) * (1 - p) + hash(a + 1, b + 1, s) * p) * q; }
export const hills = (x, z, s = 0) => noise(x, z, s) * .55 + noise(x * 2.1, z * 2.1, s + 1) * .3 + noise(x * 4.3, z * 4.3, s + 2) * .15;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, step = (a, b, v) => smooth(clamp((v - a) / (b - a), 0, 1));

export function createBuild(map = new Uint8Array(W * H * D)) {
  const id = (x, y, z) => x + W * (y + H * z), inside = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D, b = { map, W, H, D };
  b.set = (x, y, z, t) => { x = Math.round(x); y = Math.round(y); z = Math.round(z); if (inside(x, y, z)) map[id(x, y, z)] = t; };
  b.get = (x, y, z) => inside(x, y, z) ? map[id(x, y, z)] : 0;
  b.box = (x0, x1, y0, y1, z0, z1, t) => { for (let z = Math.max(0, z0); z <= Math.min(D - 1, z1); z++) for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) map[id(x, y, z)] = t; };
  b.shell = (x0, x1, y0, y1, z0, z1, t) => { b.box(x0, x1, y0, y1, z0, z0, t); b.box(x0, x1, y0, y1, z1, z1, t); b.box(x0, x0, y0, y1, z0, z1, t); b.box(x1, x1, y0, y1, z0, z1, t); }; // стены без крыши
  // Всё, что вписано в круг: fn(расстояние от центра, угол, x, z) возвращает вид блока или 0. Овал задаётся ox, oz
  b.round = (cx, cz, R, y0, y1, fn, ox = 1, oz = 1) => { const f = typeof fn === 'function' ? fn : () => fn; for (let z = Math.floor(cz - R * oz - 1); z <= cz + R * oz + 1; z++) for (let x = Math.floor(cx - R * ox - 1); x <= cx + R * ox + 1; x++) { const u = (x - cx) / ox, v = (z - cz) / oz, r = Math.hypot(u, v); if (r > R + .35) continue; const a = Math.atan2(v, u); for (let y = y0; y <= y1; y++) { const t = f(r, a, y, x, z); if (t !== undefined && t !== null && t !== false) b.set(x, y, z, t); } } };
  b.ring = (cx, cz, r0, r1, y0, y1, t, ox, oz) => b.round(cx, cz, r1, y0, y1, r => r >= r0 - .35 ? t : undefined, ox, oz);
  // Тело вращения по профилю: rows это радиусы снизу вверх; look(угол, строка, радиус) красит
  b.turn = (cx, cz, y0, rows, look, hollow = false) => rows.forEach((R, i) => b.round(cx, cz, R, y0 + i, y0 + i, (r, a) => hollow && r < R - 1.2 && rows[i + 1] >= R - 1 ? undefined : typeof look === 'function' ? look(a, i, r) : look));
  // Луковичный купол: барабан, луковица и крест
  b.onion = (cx, cz, y, R, look, { drum = 0, wall, cross, tall = 1.35 } = {}) => {
    if (drum) b.round(cx, cz, R * .72, y, y + drum - 1, wall); const n = Math.round(R * 2 * tall), rows = []; for (let i = 0; i < n; i++) { const t = (i + .5) / n; rows.push(t < .42 ? R * (.74 + .26 * Math.sin(t / .42 * Math.PI / 2)) : R * Math.max(.12, Math.cos((t - .42) / .58 * Math.PI / 2) ** .82 * (1 - .18 * Math.sin((t - .42) / .58 * Math.PI)))); }
    b.turn(cx, cz, y + drum, rows, look); const top = y + drum + n; if (cross) { b.set(cx, top, cz, cross); b.set(cx, top + 1, cz, cross); if (R > 2.4) { b.set(cx, top + 2, cz, cross); b.set(cx - 1, top + 1, cz, cross); b.set(cx + 1, top + 1, cz, cross); } } return top;
  };
  b.top = (x, z) => { x = Math.round(x); z = Math.round(z); for (let y = H - 1; y >= 0; y--) if (b.get(x, y, z)) return y; return -1; }; // верхний блок столбца
  b.line = (x0, z0, x1, z1, wide, fn) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(l * 1.6); for (let i = 0; i <= n; i++) { const x = mix(x0, x1, i / n), z = mix(z0, z1, i / n); for (let a = Math.ceil(-wide / 2); a <= wide / 2; a++) for (let c = Math.ceil(-wide / 2); c <= wide / 2; c++) if (a * a + c * c <= wide * wide / 4 + .3) fn(Math.round(x + a), Math.round(z + c), i / n); } };
  return b;
}
