// Раскраски шаров точка за точкой. Считаются в отдельных потоках, чтобы страница открывалась быстро
export const W = 2048, H = 1024;
export const unit = v => { const l = Math.hypot(...v); return v.map(c => c / l); };
const F = (1 + Math.sqrt(5)) / 2, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const FIVE = [[0, 1, F], [0, 1, -F], [0, -1, F], [0, -1, -F], [1, F, 0], [1, -F, 0], [-1, F, 0], [-1, -F, 0], [F, 0, 1], [F, 0, -1], [-F, 0, 1], [-F, 0, -1]].map(unit); // двенадцать пятиугольников мяча
const SIX = (() => { const o = []; for (const a of [-1, 1]) for (const b of [-1, 1]) { for (const c of [-1, 1]) o.push([a, b, c]); o.push([0, a / F, b * F], [a / F, b * F, 0], [a * F, 0, b / F]); } return o.map(unit); })(); // двадцать шестиугольников
const soft = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const h3 = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const smooth = v => v * v * (3 - 2 * v), lerp = (a, b, t) => a + (b - a) * t;
function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = smooth(x - X), v = smooth(y - Y), w = smooth(z - Z);
  return lerp(lerp(lerp(h3(X, Y, Z), h3(X + 1, Y, Z), u), lerp(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v), lerp(lerp(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), lerp(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v), w);
}
const cloud = (d, k) => noise(d[0] * k + 9, d[1] * k + 9, d[2] * k + 9) * .6 + noise(d[0] * k * 2 + 5, d[1] * k * 2 + 5, d[2] * k * 2 + 5) * .4, stripes = (lon, n) => { const t = ((lon / (2 * Math.PI) + .5) * n) % 1; return Math.min(t, 1 - t) / n * 2 * Math.PI; }; // stripes: расстояние до ближайшего меридиана
const HOLES = [[.18, .95, .1], [-.18, .95, .1], [0, .92, -.32]].map(unit), EYES = [-1, 1].map(s => [[s * .36, .28, .9], [s * .33, .27, .9], [s * .33 + .05, .36, .9]].map(unit)), angle = (a, b) => Math.acos(Math.min(1, dot(a, b)));
// Каждая раскраска возвращает [цвет, высота рельефа]
const PAINT = {
  classic({ d, lon }) { const cap = soft(.79, .805, Math.abs(d[1])), k = Math.floor((lon / Math.PI + 1) * 3) % 2, edge = stripes(lon, 6) * Math.hypot(d[0], d[2]); const c = mix(k ? [226, 58, 52] : [250, 243, 230], k ? [205, 46, 44] : [232, 222, 205], 1 - soft(0, .03, edge)); return [mix(c, [252, 204, 56], cap), Math.min(soft(0, .022, edge) + cap, 1) * soft(0, .022, Math.abs(Math.abs(d[1]) - .797))]; },
  football({ d }) { let a = -1, b = -1, five = false; for (const [set, r, is] of [[FIVE, 1, true], [SIX, .974, false]]) for (const q of set) { const v = dot(d, q) / r; if (v > a) { b = a; a = v; five = is; } else if (v > b) b = v; } const seam = soft(.006, .034, a - b), n = noise(d[0] * 90, d[1] * 90, d[2] * 90) * .06; return [mix([92, 96, 108], five ? [30, 34, 48] : [250, 250, 252], seam), seam * .94 + n]; },
  basketball({ d }) { const w = .024, k = Math.min(Math.abs(d[1]), Math.abs(d[0]), Math.abs(Math.abs(d[0]) - .66) * 1.1), seam = soft(w * .6, w, k), g = noise(d[0] * 62, d[1] * 62, d[2] * 62); return [mix([32, 22, 20], mix([214, 92, 28], [236, 118, 44], cloud(d, 3)), seam), seam * .7 + soft(.45, .75, g) * .3]; },
  jumper({ d, lat, lon }) { const t = Math.sin(lon * 2 + lat * 5 + cloud(d, 3) * 5), u = Math.sin(lat * 7 - lon + cloud(d, 4) * 6); return [mix(mix([255, 40, 140], [60, 220, 255], soft(-.25, .25, t)), [255, 235, 60], soft(.45, .7, u)), .5]; },
  bowling({ d }) { const v = Math.abs(cloud(d, 3.2) - .5) * 2, h = Math.max(dot(HOLES[0], d), dot(HOLES[1], d), dot(HOLES[2], d)), hole = soft(.9945, .9958, h); return [mix(mix([110, 170, 255], [26, 30, 104], soft(.02, .3, v)), [4, 4, 10], hole), 1 - hole]; },
  beach({ d, lon }) { const C = [[255, 72, 72], [255, 255, 255], [255, 205, 40], [255, 255, 255], [40, 150, 255], [255, 255, 255]], i = Math.floor((lon / Math.PI + 1) * 3) % 6, e = stripes(lon, 6) * Math.hypot(d[0], d[2]), cap = soft(.955, .96, Math.abs(d[1])); return [mix(C[i], [255, 255, 255], cap), Math.max(soft(0, .02, e), cap)]; },
  jelly({ d }) { let c = mix([70, 220, 110], [130, 250, 150], cloud(d, 2.5)); for (const s of [-1, 1]) { const E = EYES[s < 0 ? 0 : 1], r = angle(E[0], d), q = angle(E[1], d), g = angle(E[2], d); if (r > .24) continue; c = mix(c, [255, 255, 255], 1 - soft(.215, .23, r)); c = mix(c, [18, 40, 30], 1 - soft(.115, .13, q)); c = mix(c, [255, 255, 255], 1 - soft(.035, .045, g)); } const y = d[1] + .16 - d[0] * d[0] * .75; if (d[2] > 0 && Math.abs(d[0]) < .3) c = mix(c, [18, 70, 40], 1 - soft(.02, .035, Math.abs(y))); return [c, .5]; },
};

export function maps(id) { // цвет и рельеф развёрткой
  const p = new Uint8ClampedArray(W * H * 4), q = new Uint8ClampedArray(W * H * 4), f = PAINT[id];
  for (let y = 0, i = 0; y < H; y++) { const lat = Math.PI / 2 - (y + .5) / H * Math.PI, r = Math.cos(lat), up = Math.sin(lat); for (let x = 0; x < W; x++, i += 4) { const a = (x + .5) / W * 2 * Math.PI, d = [-Math.cos(a) * r, up, Math.sin(a) * r], [c, h] = f({ d, lat, lon: Math.atan2(d[2], d[0]) }); p[i] = c[0]; p[i + 1] = c[1]; p[i + 2] = c[2]; q[i] = q[i + 1] = q[i + 2] = h * 255; p[i + 3] = q[i + 3] = 255; } }
  return [p, q];
}
