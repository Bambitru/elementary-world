// Звуки игры. Ни одной записи: каждый звук это формула, волну считаем при запуске. Одно зерно даёт одну и ту же волну.
// Удар это несколько затухающих тонов (у дерева короткие и низкие, у железа длинные и звонкие) и щелчок касания.
// Вода это множество пузырьков: каждый поёт на своей частоте, маленький тоньше. Огонь это гул и треск
import { random } from '../maze/gen.js';

const TAU = Math.PI * 2, exp = Math.exp, sin = Math.sin;

// ---------- кирпичики ----------
function sieve(a, rate, kind, f, q, loop) { // фильтр второго порядка: low, high, band, shelf. f число или функция от места 0..1. Петлю прогоняем дважды, чтобы начало сошлось с концом
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0; const n = a.length, moving = typeof f === 'function', src = loop ? a.slice() : a;
  const tune = hz => { const w = TAU * Math.min(hz, rate * .45) / rate, s = sin(w), c = Math.cos(w); if (kind === 'shelf') { const A = 10 ** (4 / 40), r = 2 * Math.sqrt(A) * s / (2 * q), d = A + 1 - (A - 1) * c + r; b0 = A * (A + 1 + (A - 1) * c + r) / d; b1 = -2 * A * (A - 1 + (A + 1) * c) / d; b2 = A * (A + 1 + (A - 1) * c - r) / d; a1 = 2 * (A - 1 - (A + 1) * c) / d; a2 = (A + 1 - (A - 1) * c - r) / d; return; }
    const l = s / (2 * q), d = 1 + l; a1 = -2 * c / d; a2 = (1 - l) / d; if (kind === 'low') { b1 = (1 - c) / d; b0 = b2 = b1 / 2; } else if (kind === 'high') { b1 = -(1 + c) / d; b0 = b2 = -b1 / 2; } else { b0 = l / d; b1 = 0; b2 = -b0; } };
  if (!moving) tune(f); for (let pass = loop ? 0 : 1; pass < 2; pass++) for (let i = 0; i < n; i++) { if (moving && i % 24 === 0) tune(f(i / n)); const x = src[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; a[i] = y; } return a;
}
const hiss = (n, rnd) => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = rnd() * 2 - 1; return a; };
const mix = (a, b, k = 1) => { for (let i = 0; i < a.length && i < b.length; i++) a[i] += b[i] * k; return a; };
const shape = (a, fn) => { const n = a.length; for (let i = 0; i < n; i++) a[i] *= fn(i / n, i); return a; };
function tone(a, rate, at, { f, to = f, glide = .05, amp, fade, rise = .0008, loop }) { // затухающий тон: частота съезжает от f к to за glide секунд. В петле хвост переходит в начало
  const n = a.length, s = Math.round(at * rate), len = Math.min(loop ? n : n - s, Math.ceil((fade * 6 + rise) * rate)), drop = exp(-1 / fade / rate), up = Math.ceil(rise * rate), slides = f !== to; let e = amp, x = 0, c = 1, cw = 1, sw = 0, j = s % n;
  for (let i = 0; i < len; i++) { if (i === 0 || slides && i % 16 === 0) { const w = TAU * (to + (f - to) * exp(-i / rate / glide)) / rate; cw = Math.cos(w); sw = sin(w); const l = 1 / Math.sqrt(x * x + c * c); x *= l; c *= l; } a[j] += i < up ? e * i / up * x : e * x; e *= drop; const q = x * cw + c * sw; c = c * cw - x * sw; x = q; if (++j === n) j = 0; } // синус и затухание считаем умножением: так вдесятеро быстрее
}
function bubble(a, rate, at, r, amp, loop, up = .12) { const f = 3 / r, d = .13 / r + .0072 * r ** -1.5; tone(a, rate, at, { f, to: f * (1 + up * 3), glide: 3 / d, amp, fade: 1 / d, rise: .0012, loop }); } // пузырёк радиуса r метров: частота и затухание как у настоящего
const waves = (rnd, list) => { const w = list.map(([k, a]) => [k, a, rnd() * TAU]); return p => w.reduce((s, [k, a, q]) => s + a * sin(TAU * k * p + q), 0); }; // медленные качания с целым числом волн на петлю

function knock(n, rate, rnd, { f, modes, tap = [], thud }) { // удар: тона [во сколько раз выше, громкость, затухание], щелчок [громкость, ниже скольких герц, затухание], глухой толчок [частота, до, громкость, затухание]
  const a = new Float32Array(n); for (const [k, amp, fade] of modes) tone(a, rate, 0, { f: f * k * (1 + (rnd() - .5) * .03), amp: amp * (.8 + rnd() * .4), fade });
  if (tap.length) { const [amp, low, fade] = tap, c = sieve(hiss(n, rnd), rate, 'low', low, .7); mix(a, shape(c, (_, i) => Math.min(1, i / rate / .0006) * exp(-i / rate / fade)), amp); } if (thud) tone(a, rate, 0, { f: thud[0], to: thud[1], glide: .03, amp: thud[2], fade: thud[3], rise: .002 }); return a;
}
const bell = (a, rate, at, f, amp, fade) => { for (const [k, v, q] of [[1, 1, 1], [2, .28, .6], [3.01, .16, .35], [4.2, .07, .2]]) tone(a, rate, at, { f: f * k, amp: amp * v, fade: fade * q, rise: .003 }); }; // мягкий колокольчик для наград

// ---------- звуки: sec длина, loop звучит без конца, db громкость ----------
export const SOUNDS = {
  wood: { sec: .42, make: (n, r, g) => knock(n, r, g, { f: 215, modes: [[1, 1, .055], [2.57, .55, .034], [4.35, .3, .02], [6.4, .16, .012]], tap: [.7, 2600, .007], thud: [120, 88, .5, .05] }) },
  stone: { sec: .34, make: (n, r, g) => knock(n, r, g, { f: 610, modes: [[1, .8, .03], [1.52, .6, .024], [2.31, .5, .018], [3.17, .35, .012], [4.6, .2, .008]], tap: [1.1, 5200, .006], thud: [130, 92, .6, .045] }) },
  iron: { sec: 1.9, make: (n, r, g) => knock(n, r, g, { f: 392, modes: [[1, .7, .34], [2.76, .6, .27], [5.4, .42, .18], [8.93, .22, .1], [1.72, .2, .22], [2.79, .4, .26]], tap: [.8, 7000, .005], thud: [150, 100, .5, .04] }) },
  ice: { sec: .5, make: (n, r, g) => knock(n, r, g, { f: 1480, modes: [[1, .7, .05], [1.41, .5, .06], [2.13, .45, .04], [2.94, .3, .03], [3.86, .2, .022]], tap: [.9, 9000, .005], thud: [170, 120, .3, .03] }) },
  glass: { sec: .9, make: (n, r, g) => knock(n, r, g, { f: 1850, modes: [[1, .6, .16], [2.32, .4, .1], [4.25, .25, .05], [1.03, .35, .15]], tap: [.5, 9000, .004], thud: [180, 130, .25, .03] }) },
  domino: { sec: .16, make: (n, r, g) => knock(n, r, g, { f: 1150, modes: [[1, .8, .018], [1.83, .5, .012], [2.9, .3, .008]], tap: [.8, 6500, .004], thud: [260, 200, .35, .016] }) },
  barrel: { sec: .7, make: (n, r, g) => knock(n, r, g, { f: 104, modes: [[1, 1, .12], [1.9, .6, .09], [2.9, .5, .06], [4.7, .25, .03]], tap: [.6, 2200, .01] }) },
  ball: { sec: .34, make: (n, r, g) => knock(n, r, g, { f: 168, modes: [[1, 1, .05], [2.14, .42, .03], [3.6, .22, .018]], tap: [.45, 1800, .008], thud: [105, 74, .5, .05] }) },
  ground: { sec: .3, make: (n, r, g) => knock(n, r, g, { f: 92, modes: [], tap: [1.5, 520, .035], thud: [112, 62, 1, .05] }) },
  sand: { sec: .3, make(n, r, g) { const a = sieve(hiss(n, g), r, 'band', 1500, .6); return shape(a, p => Math.min(1, p * 26) * exp(-p * 9)); } },
  snow: { sec: .3, make(n, r, g) { const a = new Float32Array(n); for (let k = 0; k < 46; k++) { const t = g() ** 1.6 * .15; tone(a, r, t, { f: 900 + g() * 3200, amp: .3 * g() * exp(-t * 9), fade: .0035, rise: .0006 }); } return mix(a, shape(sieve(hiss(n, g), r, 'band', 900, .7), p => Math.min(1, p * 30) * exp(-p * 12)), .5); } },
  splash: { sec: 1.2, make(n, r, g) {
    const a = shape(sieve(hiss(n, g), r, 'band', p => 700 + 2600 * exp(-p * 9), .55), p => Math.min(1, p * 90) * exp(-p * 11)); shape(a, () => 1.5); tone(a, r, .004, { f: 150, to: 330, glide: .09, amp: .5, fade: .06, rise: .004 });
    for (let k = 0; k < 60; k++) { const t = .02 - Math.log(1 - g() * .98) * .2; if (t < .95) bubble(a, r, t, .0012 + g() ** 2 * .0055, .34 * g() * exp(-t * 2.2), false, .2); } return a; } },
  drop: { sec: .22, make(n, r, g) { const a = new Float32Array(n); bubble(a, r, 0, .0032 + g() * .002, .8, false, .35); bubble(a, r, .035, .002 + g() * .001, .3, false, .3); return a; } },
  blast: { sec: 2.6, db: 5, make(n, r, g) {
    const a = shape(sieve(hiss(n, g), r, 'low', p => 60 + 5200 * exp(-p * 13) + 420 * exp(-p * 3), .8), p => Math.min(1, p * 700) * (exp(-p * 9) + .22 * exp(-p * 3.4))); shape(a, () => 3); tone(a, r, 0, { f: 92, to: 30, glide: .12, amp: 1.5, fade: .3, rise: .002 });
    for (let k = 0; k < 26; k++) { const t = .25 + g() * 1.2; tone(a, r, t, { f: 300 + g() * 900, amp: .12 * g() * exp(-t * 1.6), fade: .012 }); } for (let i = 0; i < n; i++) a[i] = Math.tanh(a[i] * 1.6); return shape(a, p => Math.min(1, (1 - p) * 6)); } },
  shot: { sec: 1.4, db: 3, make(n, r, g) {
    const a = shape(sieve(hiss(n, g), r, 'low', p => 180 + 3600 * exp(-p * 11), .9), p => Math.min(1, p * 500) * exp(-p * 9)); shape(a, () => 2.4); tone(a, r, 0, { f: 160, to: 46, glide: .07, amp: 1.3, fade: .14, rise: .002 });
    mix(a, shape(sieve(hiss(n, g), r, 'high', 2600, .7), p => Math.min(1, p * 30) * exp(-p * 5)), .3); for (let i = 0; i < n; i++) a[i] = Math.tanh(a[i] * 1.3); return shape(a, p => Math.min(1, (1 - p) * 8)); } },
  crack: { sec: .8, make(n, r, g) { const a = new Float32Array(n); for (let k = 0; k < 16; k++) { const t = k ? g() ** 2 * .3 : 0, f = 240 + g() * 900; for (const m of [1, 1.6, 2.7]) tone(a, r, t, { f: f * m, amp: (k ? .5 * g() : 1) * exp(-t * 6) / m, fade: .012 + g() * .02 }); } return mix(a, shape(sieve(hiss(n, g), r, 'low', 3400, .7), p => Math.min(1, p * 400) * exp(-p * 16)), 1.4); } },
  shatter: { sec: .9, make(n, r, g) { const a = shape(sieve(hiss(n, g), r, 'high', 2400, .7), p => Math.min(1, p * 400) * exp(-p * 20)); shape(a, () => .9); for (let k = 0; k < 34; k++) { const t = k < 3 ? 0 : g() ** 1.7 * .5; tone(a, r, t, { f: 1700 + g() * 4600, amp: .5 * g() * exp(-t * 4), fade: .02 + g() * .05 }); } return a; } },
  quench: { sec: 1.5, make(n, r, g) { const wob = waves(g, [[7, .2], [17, .16], [31, .12]]); return shape(sieve(hiss(n, g), r, 'high', p => 1500 + 2200 * p, .6), p => Math.min(1, p * 40) * exp(-p * 4.6) * (1 + wob(p)) * Math.min(1, (1 - p) * 8)); } },
  press: { sec: .42, make(n, r, g) { const a = knock(n, r, g, { f: 520, modes: [[1, .5, .03], [2.4, .3, .015]], tap: [.7, 4200, .004], thud: [170, 120, .5, .035] }); bell(a, r, .06, 784, .5, .11); return a; } },
  release: { sec: .34, make(n, r, g) { const a = knock(n, r, g, { f: 430, modes: [[1, .5, .03], [2.4, .25, .014]], tap: [.6, 3600, .004] }); bell(a, r, .05, 523, .34, .08); return a; } },
  creak: { sec: .5, make(n, r, g) { const a = new Float32Array(n); let t = .01; while (t < .36) { tone(a, r, t, { f: 330 + 160 * t, amp: .5 * sin(Math.PI * Math.min(1, t / .37)) * (.6 + g() * .4), fade: .006 }); t += .014 + g() * .009 - t * .012; } return a; } },
  win: { sec: 2.4, make(n, r) { const a = new Float32Array(n); [523, 659, 784, 1047, 1319].forEach((f, i) => bell(a, r, i * .105, f, .5 + i * .05, .42 + i * .06)); bell(a, r, .62, 1568, .4, .5); return shape(a, p => Math.min(1, (1 - p) * 5)); } },
  found: { sec: 1.1, make(n, r) { const a = new Float32Array(n); bell(a, r, 0, 784, .7, .2); bell(a, r, .11, 1175, .8, .26); return shape(a, p => Math.min(1, (1 - p) * 6)); } },
  gem: { sec: .9, make(n, r) { const a = new Float32Array(n); bell(a, r, 0, 1319, .6, .14); bell(a, r, .07, 1976, .6, .2); return shape(a, p => Math.min(1, (1 - p) * 6)); } },
  page: { sec: 1.5, make(n, r) { const a = new Float32Array(n); [587, 880, 1109, 1480].forEach((f, i) => bell(a, r, i * .08, f, .5, .3)); return shape(a, p => Math.min(1, (1 - p) * 5)); } },
  oops: { sec: .7, make(n, r) { const a = new Float32Array(n); tone(a, r, 0, { f: 392, to: 300, glide: .1, amp: .7, fade: .1, rise: .006 }); tone(a, r, .15, { f: 311, to: 208, glide: .14, amp: .8, fade: .13, rise: .006 }); return a; } },
  jump: { sec: .26, make(n, r) { const a = new Float32Array(n); tone(a, r, 0, { f: 190, to: 520, glide: .09, amp: .8, fade: .05, rise: .005 }); return a; } },
  spring: { sec: .5, make(n, r) { const a = new Float32Array(n); tone(a, r, 0, { f: 170, to: 430, glide: .06, amp: .8, fade: .09, rise: .004 }); tone(a, r, 0, { f: 344, to: 872, glide: .06, amp: .3, fade: .06, rise: .004 }); return shape(a, p => (1 + .5 * sin(TAU * 13 * p)) * Math.min(1, (1 - p) * 8)); } },
  dash: { sec: .6, make: (n, r, g) => shape(sieve(hiss(n, g), r, 'band', p => 500 + 2600 * sin(Math.PI * Math.min(1, p * 1.7)), .9), p => Math.min(1, p * 14) * exp(-p * 5.4) * Math.min(1, (1 - p) * 8)) },
  fall: { sec: 2.4, db: -2, make(n, r, g) { const a = shape(sieve(hiss(n, g), r, 'low', 240, .8), p => Math.min(1, p * 22) * exp(-p * 4.2)); shape(a, () => 3.4); for (let k = 0; k < 44; k++) { const t = g() * 1.5, f = 90 + g() * 420; for (const m of [1, 1.7]) tone(a, r, t, { f: f * m, amp: .5 * g() * exp(-t * 1.5), fade: .02 + g() * .03 }); } for (let i = 0; i < n; i++) a[i] = Math.tanh(a[i] * 1.4); return shape(a, p => Math.min(1, (1 - p) * 6)); } },
  tick: { sec: .24, make(n, r) { const a = new Float32Array(n); tone(a, r, 0, { f: 660, amp: .8, fade: .04, rise: .003 }); tone(a, r, 0, { f: 1320, amp: .2, fade: .025, rise: .003 }); return a; } },
  go: { sec: .8, make(n, r) { const a = new Float32Array(n); for (const f of [990, 1238, 1485]) tone(a, r, 0, { f, amp: .45, fade: .12, rise: .004 }); return a; } },
  zap: { sec: .5, make(n, r, g) { const a = sieve(hiss(n, g), r, 'high', 1800, .7); let on = 1; shape(a, (p, i) => { if (i % Math.round(r / 210) === 0) on = g() < .62 ? .4 + g() * .6 : .05; return Math.min(1, p * 90) * on * exp(-p * 7); }); tone(a, r, 0, { f: 2400, to: 180, glide: .03, amp: .5, fade: .04 }); return a; } },

  water: { sec: 3.4, loop: true, make(n, r, g) {
    const a = sieve(hiss(n, g), r, 'band', 1300, .5, true), sway = waves(g, [[1, .2], [3, .14], [5, .1]]); shape(a, p => .16 * (1 + sway(p))); for (let k = 0; k < n / r * 120; k++) { const big = g() < .12, rad = big ? .004 + g() * .004 : .0009 + g() ** 2 * .0036; bubble(a, r, g() * n / r, rad, (big ? .42 : .3) * g() ** 1.5, true, g() < .4 ? .25 : .04); } return a; } },
  lava: { sec: 4.2, loop: true, make(n, r, g) {
    const a = sieve(sieve(hiss(n, g), r, 'low', 95, .8, true), r, 'high', 34, .7, true), sway = waves(g, [[1, .3], [2, .25], [5, .2]]); shape(a, p => 3.6 * (1 + sway(p))); for (let k = 0; k < n / r * 7; k++) { const rad = .011 + g() * .024; bubble(a, r, g() * n / r, rad, .8 * (.3 + g() * .7), true, .3); }
    for (let i = 0; i < n; i++) a[i] = Math.tanh(a[i] * 1.5); return a; } },
  steam: { sec: 2.6, loop: true, make(n, r, g) { const a = sieve(hiss(n, g), r, 'high', 3200, .6, true), sway = waves(g, [[3, .12], [7, .1], [13, .08]]); mix(a, sieve(hiss(n, g), r, 'band', 1700, .8, true), .8); return shape(a, p => 1 + sway(p)); } },
  fire: { sec: 3.6, loop: true, make(n, r, g) {
    const a = sieve(hiss(n, g), r, 'band', 210, .6, true), sway = waves(g, [[9, .3], [17, .25], [29, .2], [41, .15]]); shape(a, p => 1.7 * Math.max(.1, 1 + sway(p))); for (let k = 0; k < n / r * 26; k++) { const t = g() * n / r, amp = g() ** 4 * 1.5; tone(a, r, t, { f: 1100 + g() * 3600, amp, fade: .0012 + g() * .003, rise: .0003, loop: true }); if (g() < .2) tone(a, r, t, { f: 260 + g() * 300, amp: amp * .8, fade: .01, loop: true }); } return a; } },
  frost: { sec: 3.8, loop: true, make(n, r, g) { const a = sieve(hiss(n, g), r, 'high', 6200, .7, true); shape(a, () => .12); for (let k = 0; k < n / r * 9; k++) { const t = g() * n / r, f = 2600 + g() * 3800; tone(a, r, t, { f, amp: .3 * g(), fade: .05 + g() * .16, rise: .002, loop: true }); } return a; } },
  grains: { sec: 2.4, loop: true, make(n, r, g) { const a = sieve(hiss(n, g), r, 'band', 3000, .55, true); let k = 1; shape(a, (p, i) => { if (i % 60 === 0) k = .45 + g() ** 2 * 1.3; return k; }); return mix(sieve(a, r, 'low', 7000, .7, true), sieve(hiss(n, g), r, 'band', 650, .7, true), .35); } },
  roll: { sec: 2, loop: true, make(n, r, g) { const a = sieve(hiss(n, g), r, 'band', 190, .6, true), beat = waves(g, [[8, .35], [16, .2], [24, .12]]); return shape(a, p => 1 + beat(p)); } },
  rattle: { sec: 2, loop: true, make(n, r, g) { const a = sieve(hiss(n, g), r, 'band', 330, .7, true), beat = waves(g, [[8, .3], [16, .2]]); shape(a, p => 1.6 * (1 + beat(p))); for (let k = 0; k < 46; k++) { const t = g() * n / r; tone(a, r, t, { f: 420 + g() * 700, amp: .3 * g(), fade: .006, loop: true }); } return a; } },
  slide: { sec: 2.2, loop: true, make(n, r, g) { const a = sieve(hiss(n, g), r, 'band', 2500, .8, true), sway = waves(g, [[3, .18], [7, .12]]); mix(a, sieve(hiss(n, g), r, 'band', 860, 6, true), .8); return shape(a, p => 1 + sway(p)); } },
  wind: { sec: 5, loop: true, make(n, r, g) { const sway = waves(g, [[1, .4], [2, .3], [3, .2]]), blow = waves(g, [[1, .22], [2, .16], [5, .08]]); return shape(mix(sieve(hiss(n, g), r, 'band', p => 430 * 2 ** (sway(p) * .8), 1.6, true), sieve(hiss(n, g), r, 'band', 180, .7, true), .7), p => 1 + blow(p)); } },
  grind: { sec: 2.2, loop: true, make(n, r, g) { const a = sieve(hiss(n, g), r, 'band', 230, .7, true), sway = waves(g, [[3, .2]]); mix(a, sieve(hiss(n, g), r, 'band', 900, 3, true), .4); return shape(a, p => { const s = p * 62 % 1; return (.35 + .9 * exp(-s * 3.2) * Math.min(1, s * 18)) * (1 + sway(p)); }); } },
  rumble: { sec: 2.6, loop: true, make(n, r, g) { const a = sieve(hiss(n, g), r, 'band', 74, .8, true), beat = waves(g, [[7, .3], [13, .25], [19, .15]]); shape(a, p => 3 * (1 + beat(p))); for (let k = 0; k < 40; k++) { const t = g() * n / r; for (const m of [1, 1.6]) tone(a, r, t, { f: (110 + g() * 130) * m, amp: .7 * g(), fade: .025, loop: true }); } for (let i = 0; i < n; i++) a[i] = Math.tanh(a[i] * 1.5); return a; } },
  rewind: { sec: 1.5, loop: true, make(n, r, g) { const a = sieve(hiss(n, g), r, 'band', 1900, 1.1, true); shape(a, p => .5 * (.5 + .5 * sin(TAU * 21 * p))); for (let k = 0; k < 21; k++) tone(a, r, k / 21 * n / r, { f: 380, to: 900 + 500 * sin(TAU * k / 21), glide: .05, amp: .34, fade: .022, rise: .004, loop: true }); return a; } },
  hum: { sec: 2, loop: true, make(n, r, g) { const a = new Float32Array(n), sway = waves(g, [[5, .12], [11, .1]]); for (let i = 0; i < n; i++) { let s = 0; for (let k = 1; k < 12; k++) s += sin(TAU * 100 * k * i / r) / k * (k % 2 ? 1 : .5); a[i] = s * .5 * (1 + sway(i / n)); } for (let k = 0; k < 60; k++) tone(a, r, g() * n / r, { f: 3000 + g() * 4000, amp: .4 * g() ** 3, fade: .002, rise: .0003, loop: true }); return a; } }
};

// Громкость на слух: басы и писк слышны хуже середины. У петли средняя, у одиночного звука самые громкие сто миллисекунд
export function level(a, rate, loop) {
  const b = sieve(sieve(a.slice(), rate, 'high', 90, .6, loop), rate, 'shelf', 1600, .7, loop), w = loop ? b.length : Math.min(b.length, rate * .1 | 0); let s = 0, best = 0; for (let i = 0; i < b.length; i++) { s += b[i] * b[i]; if (i >= w) s -= b[i - w] * b[i - w]; if (i >= w - 1) best = Math.max(best, s); } return Math.sqrt(Math.max(best, 0) / w);
}
export function sound(name, rate = 44100, seed = 1) {
  const { sec, loop, db = 0, make } = SOUNDS[name], n = Math.round(sec * rate), a = make(n, rate, random(seed * 7919 + name.length * 131 + name.charCodeAt(0) * 17 + name.charCodeAt(1))), want = (loop ? .09 : .16) * 10 ** (db / 20); let k = want / (level(a, rate, loop) || 1), top = 0; for (const v of a) top = Math.max(top, Math.abs(v)); // выравниваем по слуху, но не громче предела
  const soft = v => { const x = Math.abs(v); return x < .7 ? v : Math.sign(v) * (.7 + .28 * Math.tanh((x - .7) / .28)); }; for (let i = 0; i < n; i++) a[i] = soft(a[i] * k); if (!loop) { const f = Math.min(n >> 2, rate * .012 | 0); for (let i = 0; i < f; i++) a[n - 1 - i] *= i / f; } return a;
}
