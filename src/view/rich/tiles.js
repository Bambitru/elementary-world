// Рисунок блоков: пиксельные плитки 16×16, нарисованные кодом. color: цвет и свечение, detail: наклон поверхности, блеск, впадины
import { PAINT, SHINES } from '../../world/paint.js';
export const TILE = 16;
const wrap = (v, n) => ((v % n) + n) % n, hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), clamp = v => Math.max(0, Math.min(1, v));
const rnd = (x, y, s) => { let h = Math.imul(x + 374761393 * (s + 1), 668265263) ^ Math.imul(y + 1274126177, 2246822519) ^ Math.imul(s, 3266489917); h = Math.imul(h ^ h >>> 15, 2246822519); h = Math.imul(h ^ h >>> 13, 3266489917); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function soft(x, y, cells, s) { // плавный шум, плитка стыкуется сама с собой
  const k = cells / TILE, u = x * k, v = y * k, a = Math.floor(u), b = Math.floor(v), f = t => t * t * (3 - 2 * t), p = f(u - a), q = f(v - b), at = (i, j) => rnd(wrap(i, cells), wrap(j, cells), s);
  return (at(a, b) * (1 - p) + at(a + 1, b) * p) * (1 - q) + (at(a, b + 1) * (1 - p) + at(a + 1, b + 1) * p) * q;
}

// Полотно одной плитки: тон от 0 до 1 выбирает цвет из палитры, h высота рельефа, g блеск, e свечение
function tile(pal, paint) {
  const P = pal.map(hex), n = TILE * TILE, c = new Float32Array(n * 3), h = new Float32Array(n), g = new Float32Array(n), e = new Float32Array(n);
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const r = paint(x, y), k = y * TILE + x, col = r.c || P[Math.max(0, Math.min(P.length - 1, Math.floor(clamp(r.t) * P.length * .9999)))], m = r.m ?? 1;
    for (let i = 0; i < 3; i++) c[k * 3 + i] = col[i] * m; h[k] = r.h ?? r.t ?? .5; g[k] = r.g ?? .2; e[k] = r.e ?? 0;
  }
  return { c, h, g, e };
}
const PAL = {
  grass: ['#3b7f31', '#468e37', '#529d3e', '#60ac46', '#70ba4f', '#86c95f'], dirt: ['#5b3c28', '#6b4830', '#7c5639', '#8c6544', '#9d7651'], stone: ['#676b76', '#767a85', '#868a95', '#979ba5', '#a9adb6'],
  brick: ['#70747f', '#7f838e', '#8e929d', '#9ea2ac', '#b0b4bd'], sandstone: ['#c49a5c', '#d3ab6b', '#e0bc7d', '#ebcc92', '#f5dfae'], pad: ['#e08f0f', '#f2ab1f', '#fdc53a', '#ffdb63', '#fff0a6'], bark: ['#3f2a1a', '#503622', '#62432b', '#755236', '#8a6444'],
  rings: ['#8a6841', '#a17c50', '#b78f60', '#cba574', '#dcb988'], leaf: ['#22601f', '#2c7426', '#38882e', '#469c37', '#58b043', '#70c455'], snow: ['#c5d8ee', '#d7e6f6', '#e6f0fb', '#f2f8fe', '#ffffff'], ash: ['#26222a', '#322d36', '#3e3842', '#4b444f', '#5a525d'],
  frost: ['#8db6da', '#a5c8e6', '#bdd9f0', '#d4e8f8', '#ecf7ff'], spruce: ['#123f2f', '#18503a', '#206247', '#2b7455', '#3a8866'], magma: ['#1d1217', '#291a1f', '#372329', '#472e33'], metal: ['#343945', '#424856', '#525968', '#646c7c', '#7b8495']
};
const mix = (x, y, s) => soft(x, y, 4, 40) * .5 + soft(x, y, 8, s) * .3 + rnd(x, y, s) * .32 - .06; // крупные пятна общие у всех вариантов, мелочь своя
const line = (y, h) => y === h; // шов

const DRAW = { // имя: [палитра, сколько вариантов, рисунок(x, y, вариант)]; y растёт вверх
  grassTop: ['grass', 4, (x, y, v) => { const t = mix(x, y, v), blade = rnd(x, y, v + 70) > .86; return { t: t + (blade ? .28 : 0), h: t * .7 + (blade ? .5 : 0), g: .12 }; }],
  grassSide: ['dirt', 4, (x, y, v) => { const deep = 11 - Math.floor(rnd(x, 0, v + 3) * 3.4), t = mix(x, y, v + 9); if (y >= deep) { const k = clamp(.25 + (y - deep) * .16 + rnd(x, y, v) * .25); return { c: hex(PAL.grass[Math.floor(k * 5.99)]), h: 1, g: .12 }; } return { t, h: t * .6, g: .08, m: y === deep - 1 ? .72 : 1 }; }],
  dirt: ['dirt', 4, (x, y, v) => { const t = mix(x, y, v + 9), peb = rnd(x >> 1, y >> 1, v + 33) > .965; return peb ? { c: hex('#8f7f6c'), h: 1, g: .2 } : { t, h: t * .7, g: .08 }; }],
  stone: ['stone', 4, (x, y, v) => { const t = mix(x, y, v + 17), crack = Math.abs(soft(x, y, 4, v + 50) - .5) < .035; return { t: t - (crack ? .4 : 0), h: crack ? 0 : .4 + t * .5, g: .22 }; }],
  brick: ['brick', 4, (x, y, v) => { const r = y >> 3, X = wrap(x + (r ? 4 : 0), 16), i = X >> 3, a = X & 7, b = y & 7, s = rnd(i, r, v + 5); if (a === 7 || b === 0) return { c: hex('#565a64'), h: 0, g: .1, m: .92 }; const t = .22 + s * .42 + rnd(x, y, v) * .22 + (b === 7 ? .22 : 0) - (b === 1 ? .16 : 0) + (a === 0 ? .08 : 0) - (a === 6 ? .08 : 0), moss = rnd(x >> 1, y >> 1, v + 90) > (y < 5 ? .90 : .985); return moss ? { c: hex(['#5d7f4a', '#6d9150', '#7da35a'][s * 3 | 0]), h: .9, g: .1 } : { t, h: .8 + rnd(x, y, v) * .12, g: .3 }; }],
  brickTop: ['brick', 4, (x, y, v) => { const edge = x === 0 || y === 0, lip = x === 15 || y === 15, t = .34 + mix(x, y, v + 21) * .55 + (lip ? .12 : 0); return edge ? { c: hex('#60646f'), h: .1, g: .12 } : { t, h: .8 + rnd(x, y, v) * .14, g: .3 }; }],
  sandstone: ['sandstone', 4, (x, y, v) => { const band = y === 4 || y === 11, t = .3 + soft(x, y, 4, 40) * .15 + rnd(x >> 1, y, v) * .3 + Math.sin(y * 1.1) * .08 + (y > 11 ? .18 : 0); return { t: band ? .02 : t, h: band ? .1 : .8, g: .14 }; }],
  sandstoneTop: ['sandstone', 4, (x, y, v) => { const rim = x === 1 || y === 1 || x === 14 || y === 14, edge = x === 0 || y === 0 || x === 15 || y === 15; return { t: rim ? .22 : (edge ? .72 : .58) + rnd(x, y, v) * .26, h: rim ? .2 : .85, g: .14 }; }],
  pad: ['pad', 1, (x, y) => { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)), ring = d > 4 && d < 6, dot = d < 2; return { t: ring || dot ? .95 : d > 7 ? .1 : .42 + rnd(x, y, 4) * .16, h: ring || dot ? 1 : d > 7 ? .1 : .6, g: .65, e: ring || dot ? 1 : .18 }; }],
  bark: ['bark', 2, (x, y, v) => { const s = rnd(x, 0, v + 2), n = rnd(x, y >> 2, v + 8), cut = s > .72; return { t: cut ? .06 : .3 + s * .4 + n * .25, h: cut ? 0 : .5 + s * .5, g: .1 }; }],
  rings: ['rings', 1, (x, y) => { const d = Math.hypot(x - 7.5, y - 7.5); return d > 7.4 ? { c: hex(PAL.bark[2]), h: 1, g: .1 } : { t: .5 + .42 * Math.sin(d * 2.3) + rnd(x, y, 1) * .1, h: .6, g: .12 }; }],
  leaf: ['leaf', 3, (x, y, v) => { const t = soft(x, y, 8, v) * .7 + rnd(x, y, v) * .4; return { t: t < .3 ? 0 : t, h: t, g: .16, m: t < .3 ? .7 : 1 }; }],
  snowTop: ['snow', 4, (x, y, v) => { const t = .35 + mix(x, y, v + 60) * .75; return { t, h: t * .6, g: .5 }; }],
  snowSide: ['dirt', 4, (x, y, v) => { const deep = 9 - Math.floor(soft(x, 0, 4, v + 3) * 5); if (y >= deep) return { c: hex(PAL.snow[Math.min(4, 1 + Math.floor(rnd(x, y, v) * 1.6 + (y - deep) * .3))]), h: 1, g: .45 }; const t = mix(x, y, v + 9); return { t, h: t * .5, g: .08, m: y === deep - 1 ? .7 : .95 }; }],
  ash: ['ash', 6, (x, y, v) => { const t = mix(x, y, v + 25), crack = v === 0 && Math.abs(soft(x, y, 4, 55) - .5) < .035 && soft(x, y, 4, 91) > .45; return crack ? { c: hex(rnd(x, y, 3) > .5 ? '#ff7a22' : '#e4510f'), h: 0, g: .1, e: .5 } : { t, h: .3 + t * .6, g: .26 }; }],
  frost: ['frost', 4, (x, y, v) => { const r = y >> 3, X = wrap(x + (r ? 4 : 0), 16), a = X & 7, b = y & 7, s = rnd(X >> 3, r, v + 5); return a === 7 || b === 0 ? { c: hex('#7ba3c9'), h: .1, g: .5 } : { t: .3 + s * .34 + rnd(x, y, v) * .16 + (b === 7 ? .28 : 0) + (a + b === 9 ? .16 : 0), h: .8, g: .85 }; }],
  frostTop: ['snow', 4, (x, y, v) => { const t = .45 + mix(x, y, v + 61) * .7; return { t, h: t * .6, g: .55 }; }],
  spruce: ['spruce', 3, (x, y, v) => { const t = soft(x, y, 8, v + 4) * .7 + rnd(x, y, v + 4) * .4; return { t: t < .28 ? 0 : t, h: t, g: .14, m: t < .28 ? .7 : 1 }; }],
  magma: ['magma', 3, (x, y, v) => { const d = Math.abs(soft(x, y, 4, v + 31) - .5), hot = d < .07; return hot ? { c: hex(d < .03 ? '#ffd23f' : '#ff7a1a'), h: 0, g: .1, e: 1 } : { t: mix(x, y, v + 14), h: .8, g: .2 }; }],
  metal: ['metal', 2, (x, y, v) => { const seam = x === 0 || y === 0, lip = x === 15 || y === 15, bolt = (x === 2 || x === 13) && (y === 2 || y === 13); return bolt ? { c: hex('#aab3c2'), h: 1, g: .9 } : { t: seam ? 0 : .34 + rnd(x >> 2, y, v) * .22 + (lip ? .3 : 0), h: seam ? 0 : .6, g: seam ? .1 : .72 }; }],
  dune: ['sandstone', 4, (x, y, v) => { const t = .42 + soft(x, y, 4, 40) * .34 + soft(x, y, 8, v) * .18 + Math.sin((x + y * 2.2) * .8 + soft(x, y, 4, 7) * 5) * .07 + rnd(x, y, v) * .12; return { t, h: t * .7, g: .1 }; }],
  plank: ['rings', 3, (x, y, v) => { const p = y >> 2, seam = (y & 3) === 0, end = (x + p * 7 + v * 5) % 16 === 0, s = rnd(p, 1, v), n = rnd(x >> 2, y, v + 3), nail = !seam && (y & 3) === 2 && (x + p * 7 + v * 5) % 16 === 2; return nail ? { c: hex('#4d3a28'), h: .3, g: .5 } : { t: seam || end ? 0 : .28 + s * .34 + n * .3, h: seam || end ? 0 : .7, g: .16, m: seam || end ? .62 : 1 }; }]
};
// Краски больших построек: палитра из одного цвета, рисунок по стилю
const shades = c => [.70, .86, 1, 1.10, 1.20].map(k => '#' + hex(c).map(v => Math.max(0, Math.min(255, Math.round(v * k + (k > 1 ? (k - 1) * 60 : 0)))).toString(16).padStart(2, '0')).join(''));
const STYLE = {
  plain: (x, y, v) => ({ t: .42 + rnd(x, y, v) * .16 + (y === 15 || x === 15 ? .12 : 0) - (x === 0 || y === 0 ? .14 : 0), h: x === 0 || y === 0 ? .5 : .8, g: .28 }), noise: (x, y, v) => { const t = mix(x, y, v + 5); return { t: .12 + t * .8, h: t * .7, g: .12 }; },
  slab: (x, y, v) => { const seam = y === 0 || (x + (v ? 8 : 0)) % 16 === 0, vein = Math.abs(soft(x, y, 4, v + 71) - .5) < .04; return { t: seam ? .1 : .46 + soft(x, y, 8, v) * .18 + rnd(x, y, v) * .10 - (vein ? .16 : 0), h: seam ? .2 : .8, g: .4 }; },
  brick: (x, y, v) => { const r = y >> 2, X = wrap(x + (r % 2 ? 4 : 0), 16), a = X & 7, b = y & 3, s = rnd(X >> 3, r, v + 5); return a === 7 || b === 0 ? { t: .04, h: 0, g: .1, m: 1.12 } : { t: .30 + s * .34 + rnd(x, y, v) * .16 + (b === 3 ? .12 : 0), h: .8, g: .2 }; },
  tile: (x, y, v) => { const r = y >> 2, X = wrap(x + (r % 2 ? 2 : 0), 16) & 3, b = y & 3; return { t: (b === 0 ? .08 : b === 3 ? .72 : .46) + rnd(x >> 2, r, v) * .18 - (X === 0 ? .14 : 0), h: b / 4 + .2, g: .42 }; },
  plank: (x, y, v) => { const p = y >> 2, seam = (y & 3) === 0; return { t: seam ? 0 : .30 + rnd(p, 1, v) * .3 + rnd(x >> 2, y, v + 3) * .26, h: seam ? 0 : .7, g: .16 }; }, log: (x, y, v) => { const b = y & 3; return { t: [.08, .46, .70, .40][b] + rnd(x >> 2, y, v) * .16 - (rnd(x, y >> 2, v + 4) > .95 ? .2 : 0), h: [0, .7, 1, .6][b], g: .12 }; },
  lines: (x, y, v) => ({ t: (y & 3) === 0 ? .28 : .5 + rnd(x, y, v) * .22, h: (y & 3) === 0 ? .3 : .7, g: .2 }), metal: (x, y, v) => ({ t: .40 + soft(x, y, 4, 40) * .2 + (x === 15 || y === 15 ? .22 : 0) - (x === 0 || y === 0 ? .2 : 0), h: x === 0 || y === 0 ? .4 : .8, g: .95 }), glow: (x, y, v) => ({ t: .5 + rnd(x, y, v) * .3, h: .8, g: .4, e: x === 0 || y === 0 ? .25 : .75 }),
  ...Object.fromEntries([['east', (x, y) => x + Math.abs(y - 7.5)], ['west', (x, y) => 15 - x + Math.abs(y - 7.5)], ['south', (x, y) => y + Math.abs(x - 7.5)], ['north', (x, y) => 15 - y + Math.abs(x - 7.5)]].map(([key, way]) => [key, (x, y) => { const on = wrap(Math.floor(way(x, y)), 8) < 4; return { t: on ? .96 : .04, h: on ? 1 : .4, g: .4, m: on ? 1 : .42, e: on ? 1 : .06 }; }])), bolt: (x, y) => { const Z = ['................', '........###.....', '.......###......', '......###.......', '.....###........', '....########....', '...########.....', '.......###......', '......###.......', '.....###........', '....###.........', '....##..........', '...#............', '................', '................', '................'][15 - y] || '', on = Z[x] === '#', rim = x === 0 || y === 0 || x === 15 || y === 15; return { t: on ? .96 : .06, h: on ? 1 : .5, g: .5, m: on ? 1 : rim ? .5 : .32, e: on ? 1 : .05 }; }, cable: (x, y, v) => { // медная полоса в камне; v: в какие стороны от неё идут рукава, 1 влево, 2 вправо, 4 вниз, 8 вверх
    const a = x - 7.5, b = y - 7.5, wide = Math.abs(a) > Math.abs(b), off = wide ? Math.abs(b) : Math.abs(a), far = wide ? Math.abs(a) : Math.abs(b), on = off < 3 && (far < 3 || v & (wide ? a < 0 ? 1 : 2 : b < 0 ? 4 : 8)); if (!on) { const s = mix(x, y, 17); return { c: hex(PAL.stone[Math.floor(clamp(s) * 4.99)]), h: .3 + s * .4, g: .04, m: off < 4 && (far < 3 || v & (wide ? a < 0 ? 1 : 2 : b < 0 ? 4 : 8)) ? .55 : .92 }; }
    return { t: off < 1 ? .95 : off < 2 ? .72 : .42, h: 1, g: .95 };
  }, coil: (x, y) => { const d = Math.hypot(x - 7.5, y - 7.5), ring = d > 4.2 && d < 6.4, core = d < 2.2; return { t: ring ? .8 : core ? .96 : .2, h: ring || core ? 1 : .4, g: .9, m: ring || core ? 1 : .55 }; },
  target: (x, y) => { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)), on = d > 5 && d < 7 || d < 3; return { t: on ? .95 : .1, h: on ? 1 : .4, g: .4, m: on ? 1 : .5, e: on ? 1 : .08 }; },
  leaf: (x, y, v) => { const t = soft(x, y, 8, v) * .7 + rnd(x, y, v) * .4; return { t: t < .3 ? 0 : t, h: t, g: .16, m: t < .3 ? .75 : 1 }; }, water: (x, y, v) => ({ t: .35 + soft(x, y, 4, v) * .4, h: .5, g: 1 }), ice: (x, y, v) => { const c = Math.abs(soft(x, y, 4, v + 12) - .5) < .02; return { t: c ? 1 : .40 + soft(x, y, 4, 40) * .3 + rnd(x, y, v) * .06, h: c ? .9 : .6, g: 1 }; },
  rock: (x, y, v) => { const t = mix(x, y, v + 17), crack = Math.abs(soft(x, y, 4, v + 50) - .5) < .04; return { t: .1 + t * .8 - (crack ? .35 : 0), h: crack ? 0 : .4 + t * .5, g: .2 }; }
};
for (const p of PAINT) { PAL['paint' + p.id] = shades(p.color); DRAW['paint' + p.id] = ['paint' + p.id, p.style === 'cable' ? 16 : ['plain', 'water', 'metal', ...SHINES].includes(p.style) ? 1 : 2, STYLE[p.style]]; }
export const TILES = {}; { let k = 0; for (const [name, [, n]] of Object.entries(DRAW)) { TILES[name] = [k, n]; k += n; } }
export const LAYERS = Object.values(TILES).reduce((a, [, n]) => a + n, 0);

const toLin = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }, toRGB = v => 255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055);
export function paintTiles() { // слои с уменьшенными копиями: levels[уровень] = { size, color, detail }
  const base = []; for (const [pal, n, fn] of Object.values(DRAW)) for (let v = 0; v < n; v++) base.push(tile(PAL[pal], (x, y) => fn(x, y, v)));
  let cur = base.map(t => { // линейные числа, чтобы уменьшать честно
    const n = TILE * TILE, o = new Float32Array(n * 8); for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const k = y * TILE + x, at = (i, j) => t.h[wrap(j, TILE) * TILE + wrap(i, TILE)], dx = at(x - 1, y) - at(x + 1, y), dy = at(x, y - 1) - at(x, y + 1), low = (at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)) / 4 - at(x, y);
      o.set([toLin(t.c[k * 3]), toLin(t.c[k * 3 + 1]), toLin(t.c[k * 3 + 2]), t.e[k], dx * .5, dy * .5, t.g[k], 1 - clamp(low * 1.1)], k * 8);
    } return o;
  }); const levels = [];
  for (let size = TILE; size >= 1; size >>= 1) {
    const n = size * size, color = new Uint8Array(LAYERS * n * 4), detail = new Uint8Array(LAYERS * n * 4), b = v => Math.max(0, Math.min(255, Math.round(v)));
    cur.forEach((o, l) => { for (let k = 0; k < n; k++) { const i = (l * n + k) * 4, j = k * 8; color[i] = b(toRGB(o[j])); color[i + 1] = b(toRGB(o[j + 1])); color[i + 2] = b(toRGB(o[j + 2])); color[i + 3] = b(o[j + 3] * 255); detail[i] = b(127.5 + o[j + 4] * 127.5); detail[i + 1] = b(127.5 + o[j + 5] * 127.5); detail[i + 2] = b(o[j + 6] * 255); detail[i + 3] = b(o[j + 7] * 255); } });
    levels.push({ size, color, detail }); if (size === 1) break; const s = size >> 1; cur = cur.map(o => { const q = new Float32Array(s * s * 8); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) for (let i = 0; i < 8; i++) q[(y * s + x) * 8 + i] = (o[(y * 2 * size + x * 2) * 8 + i] + o[(y * 2 * size + x * 2 + 1) * 8 + i] + o[((y * 2 + 1) * size + x * 2) * 8 + i] + o[((y * 2 + 1) * size + x * 2 + 1) * 8 + i]) / 4; return q; });
  }
  return levels;
}
