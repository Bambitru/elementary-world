// Украшения острова: трава, цветы, листва, лианы, сугробы, кристаллы и летающие островки вдали. Только для глаз: физика о них не знает.
// Каждая деталь это коробочка из 16 чисел: корень и фаза; смещение от корня и поворот; половины сторон и качание; цвет и вид (−1 травинка, >0 свечение).
// Качание меньше нуля: вся деталь плавно плавает вверх и вниз
import { T } from '../../stages.js';
import { P } from '../../world/paint.js';
import { glassOf } from '../../engine/ground.js';

const lin = h => [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
const C = Object.fromEntries(Object.entries({ blade: ['#458f36', '#519f3d', '#5eae45', '#6fbc4e', '#86ca5e'], leaf: ['#2c7430', '#378538', '#449640', '#54a74a', '#69b856'], stem: ['#4c9a34'], white: ['#ffffff', '#f7f3ff'], yellow: ['#ffcf33', '#ffe070'], red: ['#f0443a', '#ff6a55'], blue: ['#5c86ff', '#87a8ff'], pink: ['#ff8fc7', '#ffb3da'],
  rock: ['#8d919b', '#a3a7b0', '#b7bac2'], dark: ['#2d2831', '#3b3540', '#4a434f'], fire: ['#ff8a2a', '#ffb03a'], violet: ['#8a5cff', '#b08cff'], pine: ['#17503a', '#1f6348', '#2a7656', '#378965'], snow: ['#e9f3fd', '#f6fbff', '#ffffff'], ice: ['#a9d4f2', '#c6e5fa'], dirt: ['#6b4830', '#7c5639'], stone: ['#767a85', '#868a95'], bark: ['#5a3d28'], cap: ['#e0382f'], cream: ['#f5ead6'], hedge: ['#234f27', '#2b5e2f', '#357038'], lavender: ['#7c5cc4', '#9478da', '#b49bec'], sunflower: ['#e89d10', '#f6b826', '#ffd04a'], cherry: ['#e88fb4', '#f3a9c8', '#ffd0e2'], taiga: ['#2c5f45', '#35704f', '#417f58', '#4e9062'], steppe: ['#a39b48', '#b5ac55', '#c7bd66'], ash: ['#322d36', '#3e3842'], brass: ['#8a6a3c'] }).map(([k, v]) => [k, v.map(lin)]));

const CROWN = { [T.LEAF]: ['leaf', 17], [T.SPRUCE]: ['pine', 17], [P.FOLIAGE]: ['leaf', 7], [P.PINE]: ['pine', 7], [P.CHERRY]: ['cherry', 7], [P.HEDGE]: ['hedge', 6], [P.LAVENDER]: ['lavender', 7], [P.SUNFLOWER]: ['sunflower', 5] }; // листва: цвет и сколько листочков на грань
export function decorOf(stage, land, rich = 1, area = null) { // rich: доля густоты для слабых видеокарт; area: лоскут [x0, x1, z0, z1], без него весь остров с далёкими островками
  const { map, at, size: [BX, BY, BZ] } = land, [X0, X1, Z0, Z1] = area || [0, BX, 0, BZ]; let seed = area ? Math.imul(X0 + 1, 73856093) ^ Math.imul(Z0 + 1, 19349663) : 7 + stage.n * 101;
  const r = () => { seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 1640531527 | 0; const h = Math.imul(seed ^ seed >>> 13, 3266489917); return ((h ^ h >>> 16) >>> 0) / 4294967296; }, span = (a, b) => a + (b - a) * r(), pick = list => list[Math.floor(r() * list.length)];
  const still = [], blades = [], put = (to, root, off, half, col, { yaw = 0, sway = 0, look = 0, phase = 0, m = 1 } = {}) => to.push(...root, phase, ...off, yaw, ...half, sway, col[0] * m, col[1] * m, col[2] * m, look);
  const [bx, , bz] = stage.ball, inside = new Set(), key = (x, y, z) => x + BX * (y + BY * z), flood = (sx, y, sz) => { const q = [[Math.floor(sx), Math.floor(sz)]]; while (q.length) { const [x, z] = q.pop(); if (x < 0 || z < 0 || x >= BX || z >= BZ || inside.has(key(x, y - 1, z)) || at(x, y, z)) continue; if (![1, 2, 3].some(d => at(x, y - d, z))) continue; inside.add(key(x, y - 1, z)); q.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]); } };
  if (!area) { flood(bx, 4, bz); if (stage.pad) flood((stage.pad[0] + stage.pad[1]) / 2, stage.top ?? 4, (stage.pad[2] + stage.pad[3]) / 2); } // где катается шар
  const free = stage.pad === null; // песочница: играют везде, поэтому высокое только по краям

  const grass = (x, y, z, n, h0, h1, colors = C.blade) => { for (let i = 0; i < n * rich; i++) { const h = span(h0, h1), w = span(.022, .04); put(blades, [x + r(), y, z + r()], [0, h / 2, 0], [w, h / 2, w], pick(colors), { yaw: r() * 6.3, sway: 1, look: -1, phase: r() * 6.3, m: span(.75, 1.12) }); } };
  function flower(x, y, z) {
    const h = span(.26, .5), root = [x, y, z], yaw = r() * 1.6, phase = r() * 6.3, kind = Math.floor(r() * 5), o = { yaw, sway: 1, phase }, head = [C.white, C.red, C.blue, C.pink, C.yellow][kind]; put(still, root, [0, h / 2, 0], [.017, h / 2, .017], C.stem[0], o); const s = span(.045, .06), k = pick(head);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(still, root, [a * s * 1.75, h, b * s * 1.75], [s * .85, s * .5, s * .85], k, { ...o, m: span(.9, 1.05) }); put(still, root, [0, h + s * .45, 0], [s * .8, s * .55, s * .8], kind === 4 ? C.red[1] : C.yellow[0], o);
  }
  const clump = (x, y, z, R, n, colors, squash = .8) => { for (let i = 0; i < n * (.4 + .6 * rich); i++) { const a = r() * 6.3, u = r(), q = Math.sqrt(1 - u * u), s = span(.085, .15); put(still, [x, y, z], [Math.cos(a) * q * R, u * R * squash + s * .3, Math.sin(a) * q * R], [s, s, s], pick(colors), { yaw: r() * 1.6, sway: .3, phase: r() * 6.3, m: colors === C.snow ? .92 + .1 * u : .72 + .42 * u }); } }; // куст или сугроб
  const pebble = (x, y, z, colors) => { for (let i = 0; i < 1 + r() * 3; i++) { const s = span(.05, .13); put(still, [x + span(-.2, .2), y, z + span(-.2, .2)], [0, s * .4, 0], [s, s * .6, s * span(.7, 1.1)], pick(colors), { yaw: r() * 1.6 }); } };
  function mushroom(x, y, z) { const h = span(.13, .2), root = [x, y, z], yaw = r(), s = span(.09, .12); put(still, root, [0, h / 2, 0], [.035, h / 2, .035], C.cream[0], { yaw }); put(still, root, [0, h + .03, 0], [s, .045, s], C.cap[0], { yaw }); put(still, root, [0, h + .085, 0], [s * .62, .022, s * .62], C.cap[0], { yaw, m: 1.15 }); for (const [a, b] of [[.6, .3], [-.5, .6], [-.2, -.7]]) put(still, root, [a * s, h + .08, b * s], [.018, .016, .018], C.white[0], { yaw }); }
  function crystal(x, y, z, colors) { for (let i = 0; i < 3 + r() * 3; i++) { const h = span(.18, .62), w = span(.045, .085); put(still, [x + span(-.24, .24), y, z + span(-.24, .24)], [0, h / 2, 0], [w, h / 2, w], pick(colors), { yaw: r() * 1.6, look: 1.1, phase: r() * 6.3 }); } }
  function foliage(x, y, z, colors, snowy, thick = 17) { // пушистая листва вокруг блока кроны
    for (const [a, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) { const n = [0, 0, 0]; n[a] = s; if (at(x + n[0], y + n[1], z + n[2])) continue; const many = (a === 1 && s < 0 ? thick * .3 : thick) * (.45 + .55 * rich);
      for (let i = 0; i < many; i++) { const p = [r(), r(), r()], half = span(.07, .15); p[a] = (s > 0 ? 1 : 0) + s * span(-.03, .13); const top = snowy && a === 1 && s > 0 || snowy && r() < .12; put(still, [x + .5, y - .4, z + .5], [p[0] - .5, p[1] + .4, p[2] - .5], [half, half, half], pick(top ? C.snow : colors), { yaw: r() * 1.6, sway: .16, phase: r() * 1.2 + x, m: .68 + .4 * p[1] }); } }
  }
  function vine(x, y, z, dx, dz, colors) { const n = 2 + Math.floor(r() * 7), t = r(); for (let i = 0; i < n; i++) { const s = span(.05, .095); put(still, [x + .5, y + 1, z + .5], [dx * .55 + (dz ? t - .5 + span(-.05, .05) : 0), -.08 - i * .15, dz * .55 + (dx ? t - .5 + span(-.05, .05) : 0)], [s, s * 1.1, s], pick(colors), { yaw: r(), sway: .1, phase: t * 6, m: 1.05 - i * .05 }); } }
  const icicle = (x, y, z, dx, dz) => { for (let i = 0; i < 3; i++) { const h = span(.08, .32), t = r(); put(still, [x + .5, y, z + .5], [dx * .53 + (dz ? t - .5 : 0), -h, dz * .53 + (dx ? t - .5 : 0)], [.03, h, .03], pick(C.ice), { look: .12 }); } };

  if (area) for (let z = Z0; z < Z1; z++) for (let x = X0; x < X1; x++) { // большая страна: только самое верхнее в столбце и кроны
    let y = BY - 1; while (y >= 0 && !at(x, y, z)) y--; if (y < 0) continue; const k = at(x, y, z), px = x + span(.2, .8), pz = z + span(.2, .8);
    for (let v = y, n = 0; v > y - 14 && v >= 0; v--) { const c = CROWN[at(x, v, z)]; if (c) { foliage(x, v, z, C[c[0]], c[0] === 'pine' && (k === T.SNOW || k === P.FIRN), c[1]); n++; } else if (n && at(x, v, z)) break; }
    if (k === T.GRASS || k === P.TAIGA || k === P.STEPPE || k === P.MOSS) { const cold = k === P.TAIGA, colors = cold ? C.taiga : k === P.STEPPE ? C.steppe : C.blade; grass(x, y + 1, z, k === P.STEPPE ? 20 : 15, .07, cold ? .24 : .20, colors); if (r() < (k === P.STEPPE ? .03 : .07)) flower(px, y + 1, pz); if (r() < .02) pebble(px, y + 1, pz, C.rock); if (cold && r() < .02) mushroom(px, y + 1, pz); }
    else if (k === P.TURF || k === P.PITCH) grass(x, y + 1, z, 9, .03, .06); else if (k === T.SNOW && r() < .05) clump(px, y + 1, pz, span(.16, .3), 14, C.snow, .42);
  }
  else for (let z = 0; z < BZ; z++) for (let y = 0; y < BY; y++) for (let x = 0; x < BX; x++) {
    const k = at(x, y, z); if (!k) continue; const open = !at(x, y + 1, z), play = inside.has(key(x, y, z)) && !free, rim = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => !at(x + a, y, z + b)), shade = [5, 6, 7].some(h => at(x, h, z)), px = x + span(.2, .8), pz = z + span(.2, .8);
    if (k === T.LEAF) foliage(x, y, z, C.leaf, false); if (k === T.SPRUCE) foliage(x, y, z, C.pine, true);
    if (k === T.GRASS) {
      if (open) { if (play) grass(x, y + 1, z, 13, .05, .13); else if (free && !rim.length) grass(x, y + 1, z, 24, .06, .17); else { grass(x, y + 1, z, 46, .12, shade ? .26 : .36); if (r() < .42) flower(px, y + 1, pz); if (r() < .3) flower(x + r(), y + 1, z + r()); if (!free && r() < .10) pebble(px, y + 1, pz, C.rock); if (!free && shade && r() < .3) mushroom(px, y + 1, pz); else if (!free && !shade && r() < .09) clump(px, y + 1, pz, span(.24, .4), 26, C.leaf); } }
      for (const [a, b] of rim) if (!at(x + a, y - 1, z + b) && (x < 2 || x > 13 || z < 4 || z > 11) && r() < .5) vine(x, y, z, a, b, C.leaf);
    }
    if (k === T.SNOW) { if (open && !play && r() < .34) clump(px, y + 1, pz, span(.16, .36), 20, C.snow, .42); if (open && !play && r() < .10) crystal(px, y + 1, pz, C.ice.map(c => c.map(v => v * .7))); for (const [a, b] of rim) if (r() < .6) icicle(x, y + .62, z, a, b); }
    if (k === T.FROST && open) for (const [a, b] of rim) if (r() < .5) icicle(x, y + .98, z, a, b);
    if (k === T.ASH && open && !play && y === 3) { if (r() < .16) crystal(px, y + 1, pz, r() < .7 ? C.fire : C.violet); else if (r() < .5) pebble(px, y + 1, pz, C.dark); }
  }

  if (!area) { // рейки стекла и островки вдали
  for (const [x0, y0, z0, x1, y1, z1] of glassOf(map, [BX, BY, BZ]).bars) put(still, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [0, 0, 0], [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], C.brass[0], { look: .8 }); // рейки стекла

  // Островки вдали: плавают вокруг и дают глубину
  const day = stage.theme === 0, top = day ? C.blade : stage.theme === 1 ? C.ash : C.snow, soil = stage.theme === 1 ? C.dark : C.dirt, core = stage.theme === 1 ? C.dark : C.stone;
  for (const [cx, cy, cz, R] of [[-9, -7, -9, 2.2], [27, -8, -10, 2.8], [-11, -12, 8, 1.8], [30, -14, 9, 2.4], [7, -13, -21, 3.1], [20, -19, 25, 2.2], [-4, -20, 23, 2]]) {
    const phase = r() * 6.3, o = { sway: -span(.25, .5), phase };
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const d = Math.hypot(i, j) + span(-.3, .3); if (d > R) continue; const depth = (R - d) * span(.7, 1.3) + .25; put(still, [cx, cy, cz], [i, 0, j], [.5, .22, .5], pick(top), { ...o, m: span(.85, 1.05) }); put(still, [cx, cy, cz], [i, -.22 - .3, j], [.5, .3, .5], pick(soil), { ...o, m: span(.8, 1) }); put(still, [cx, cy, cz], [i, -.8 - depth / 2, j], [.5, depth / 2 + .02, .5], pick(core), { ...o, m: span(.7, 1) }); }
    if (stage.theme === 1) put(still, [cx, cy, cz], [0, .24, 0], [.5, .06, .5], C.fire[0], { ...o, look: 2.2 }); else { put(still, [cx, cy, cz], [.3, .8, .2], [.14, .7, .14], C.bark[0], o); for (let i = 0; i < 16; i++) { const a = r() * 6.3, u = r(); put(still, [cx, cy, cz], [.3 + Math.cos(a) * .75 * (1 - u * .6), 1.3 + u * 1.2, .2 + Math.sin(a) * .75 * (1 - u * .6)], [.34, .3, .34], pick(day ? C.leaf : u > .6 ? C.snow : C.pine), { ...o, m: .75 + u * .4 }); } }
  }
  }
  const data = new Float32Array(still.length + blades.length); data.set(still); data.set(blades, still.length); return { data, still: still.length / 16, blades: blades.length / 16 };
}
