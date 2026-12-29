// Большая песочница: остров-страна. Карта условная: Москва и Кижи на северо-западе, Краснодар на юго-западе, Байкал и Камчатка на востоке.
// Всё строится кодом при первом входе, за доли секунды
import { T } from '../stages/blocks.js';
import { P } from './paint.js';
import { SIZE, clamp, createBuild, hash, hills, noise, step } from './build.js';
import { plant } from './green.js';
import { krasnodar } from './krasnodar.js';
import { ostankino, square } from './moscow.js';
import { baikal, elbrus, kamchatka, kizhi, windmill } from './north.js';

const [W, , D] = SIZE, G = 18; // первый свободный блок над ровной землёй
const FLAT = [[84, 232, 74, 66], [150, 240, 52, 44], [92, 112, 56, 44], [160, 72, 20, 20], [46, 46, 22, 22], [236, 176, 46, 30], [270, 96, 40, 40], [166, 146, 26, 20], [152, 290, 20, 16]]; // ровные места: центр и половины сторон
const flat = (x, z) => { let k = 0; for (const [cx, cz, a, c] of FLAT) k = Math.max(k, 1 - step(0, 14, Math.max(Math.abs(x - cx) - a, Math.abs(z - cz) - c))); return k; };
const edge = (x, z) => { const u = Math.max(Math.abs(x - W / 2) - W / 2 + 26, 0), v = Math.max(Math.abs(z - D / 2) - D / 2 + 26, 0); return 21 - Math.hypot(u, v) + (hills(x * .07, z * .07, 41) - .5) * 9; }; // сколько блоков до обрыва
const RIVER = z => 206 + Math.sin(z * .035) * 13 + Math.sin(z * .011 + 1) * 9; // Волга течёт с севера на юг
const lake = (x, z) => 33 - Math.hypot(x - 48, z - 48) + (noise(x * .12, z * .12, 51) - .5) * 9; // озеро вокруг Кижей

function izba(b, x, z, g, t = 0) { const roof = [P.TIMBER, P.ROOF, P.MAROON][t % 3], trim = [P.PLASTER, P.SKY, P.YELLOW][t % 3]; b.box(x - 4, x + 4, g, g + 4, z - 3, z + 3, P.LOG); b.box(x - 3, x + 3, g, g + 3, z - 2, z + 2, 0); b.box(x, x, g, g + 2, z + 3, z + 3, 0); for (const u of [-3, 2]) { b.box(x + u - 1, x + u + 1, g + 1, g + 3, z + 3, z + 3, trim); b.set(x + u, g + 2, z + 3, P.WINDOW); } for (let i = 0; i < 5; i++) b.box(x - 5, x + 5, g + 5 + i, g + 5 + i, z - 4 + i, z + 4 - i, roof); b.box(x + 3, x + 3, g + 7, g + 10, z - 1, z - 1, P.BRICK); return [x + 3, g + 11, z - 1]; }

// Полигон: каньон с горячим дном, пруд с бортиками и место для песка, всё помещается в одно окно физики
export const YARD = [144, 282]; // угол полигона, координаты внутри него как на старом острове-песочнице
function yard(b, x, y, z) {
  const set = (x0, x1, y0, y1, z0, z1, t) => b.box(x + x0, x + x1, y + y0, y + y1, z + z0, z + z1, t); set(-3, 18, 4, 30, -3, 18, 0); set(-2, 17, 3, 3, -2, 17, P.PAVING); set(-1, 16, 3, 3, -1, 16, P.CONCRETE); set(0, 15, 3, 3, 0, 15, T.GRASS); set(-1, 16, 0, 2, -1, 16, T.STONE);
  set(6, 9, 2, 3, 2, 13, 0); set(6, 9, 1, 1, 4, 11, T.MAGMA); set(6, 9, 2, 2, 3, 3, T.STONE); set(6, 9, 2, 2, 12, 12, T.STONE); set(1, 5, 4, 4, 1, 5, T.STONE); set(1, 1, 5, 6, 1, 5, T.STONE); set(1, 5, 5, 6, 1, 1, T.STONE); set(1, 5, 5, 6, 5, 5, T.STONE); set(1, 1, 4, 5, 10, 14, T.PLANK); set(1, 5, 4, 5, 14, 14, T.PLANK);
  for (const [u, v] of [[-2, -2], [17, -2], [-2, 17], [17, 17]]) { set(u, u, 4, 6, v, v, P.DARK); set(u, u, 7, 7, v, v, P.LAMP); }
}

export function russia() {
  const b = createBuild(), smoke = [];
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { // земля: обрывистый остров, рощи и поля
    const e = edge(x, z); if (e <= 0) continue; const f = flat(x, z), up = (hills(x * .028, z * .028, 7) - .36) * 17, h = Math.round(G - 1 + Math.max(-2, up) * (1 - f) * step(0, 16, e)), rag = (noise(x * .45, z * .45, 61) - .5) * .05 + (hash(x, z, 62) - .5) * .035, cold = z / D + (noise(x * .03, z * .03, 60) - .5) * .22 + rag, east = x / W + rag; // rag: края полей и тайги рваные, а не по линейке
    const top = cold < .13 ? T.SNOW : cold < .52 && east > .3 || cold < .30 ? P.TAIGA : cold > .72 && east < .16 ? P.STEPPE : T.GRASS, thick = Math.round(4 + Math.min(e, 24) * .55 + hills(x * .09, z * .09, 12) * 6), low = Math.max(0, h - thick);
    b.box(x, x, low, h - 3, z, z, P.ROCK); b.box(x, x, Math.max(low, h - 2), h - 1, z, z, T.DIRT); b.set(x, h, z, top);
  }
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { // вода: озеро и река, вровень с землёй
    const l = lake(x, z), r = 3.2 - Math.abs(x - RIVER(z)) * .8 + (z > 160 ? .6 : 0), y = b.top(x, z); if (y < 0) continue; if (l > 0 || r > 0) { b.box(x, x, G - 1, Math.max(y, G), z, z, 0); b.set(x, G - 1, z, P.WATER); b.set(x, G - 2, z, P.ROCK); } else if (l > -2 || r > -1.2) { b.box(x, x, G, Math.max(y, G), z, z, 0); b.set(x, G - 1, z, l > -2 ? P.MOSS : T.DUNE); }
  }
  b.round(48, 48, 25, G - 1, G - 1, (r, a, y, x, z) => r < 21 + noise(x * .2, z * .2, 3) * 4 ? P.MOSS : undefined); kizhi(b, 50, 46, G); windmill(b, 34, 60, G); for (let i = 0; i < 9; i++) b.box(66 + i, 66 + i, G, G, 52, 54, P.WOOD); // остров Кижи и пристань
  square(b, 92, 108, G); ostankino(b, 160, 72, G); const park = krasnodar(b, 84, 232, G); elbrus(b, 256, 262, G); baikal(b, 236, 176, G); const fire = kamchatka(b, 270, 78, G);
  [[150, 136, 0], [166, 134, 1], [182, 138, 2], [156, 154, 2], [174, 156, 0]].forEach(([x, z, t]) => smoke.push(izba(b, x, z, G, t))); for (let x = 140; x < 194; x++) for (let w = -1; w <= 1; w++) b.set(x, G - 1, 145 + w, P.CLAY); windmill(b, 192, 156, G); // деревня
  { const rail = x => Math.round(154 + step(100, 140, x) * 11 - step(182, 226, x) * 16 + Math.sin(x * .05) * 1.4); for (let x = 22; x < 300; x++) { const z = rail(x); if (edge(x, z) < 6) continue; const y = G; for (let w = -2; w <= 2; w++) { const t = b.top(x, z + w); if (t < 0) continue; b.box(x, x, y, Math.max(t, y), z + w, z + w, 0); if (b.get(x, y - 1, z + w) === 0 || b.get(x, y - 1, z + w) === P.WATER) b.set(x, y - 1, z + w, P.TIMBER); else b.set(x, y - 1, z + w, x % 2 ? P.ROAD : P.TIMBER); } b.set(x, y, z - 1, P.SILVER); b.set(x, y, z + 1, P.SILVER); } // железная дорога и поезд
    for (let c = 0; c < 4; c++) for (let i = 0; i < 11; i++) { const x = 52 + c * 12 + i, z = rail(x), y = G + 1; for (let w = -1; w <= 1; w++) b.box(x, x, y, y + 3, z + w, z + w, c === 3 && i > 8 ? P.WINDOW : P.RED); for (const w of [-1, 1]) b.set(x, y + 2, z + w, i % 3 === 1 ? P.WINDOW : P.CREAM); b.box(x, x, y + 4, y + 4, z - 1, z + 1, P.CONCRETE); } }
  yard(b, YARD[0], G - 4, YARD[1]);
  for (let z = 246; z < 296; z++) for (let x = 14; x < 34; x++) if (edge(x, z) > 4 && b.get(x, b.top(x, z), z) !== P.PATH && x % 2 && b.top(x, z) === G - 1) { b.set(x, G, z, P.HEDGE); if (hash(x, z, 2) > .25) b.set(x, G + 1, z, P.SUNFLOWER); } // подсолнухи
  for (let i = 0; i < 5200; i++) { // леса
    const x = Math.floor(hash(i, 1, 70) * W), z = Math.floor(hash(i, 2, 71) * D), y = b.top(x, z), k = b.get(x, y, z); if (y < G - 3 || y > G + 16 || edge(x, z) < 3 || flat(x, z) > .35 && !(x > 196 && z > 100 && z < 140 && (z > 131 || x < 242))) continue; if (k !== T.GRASS && k !== P.TAIGA && k !== T.SNOW) continue; if (noise(x * .06, z * .06, 90) < (k === P.TAIGA ? .40 : .56)) continue;
    let near = false; for (let u = -2; u <= 2 && !near; u++) for (let v = -2; v <= 2; v++) if (b.top(x + u, z + v) > y + 2) near = true; if (near) continue; const r = hash(x, z, 80); if (k === T.SNOW) { plant(b, 'spruce', x, z, y + 1, .7); const t = b.top(x, z); for (let q = y + 2; q <= t; q++) for (let u = -3; u <= 3; u++) for (let v = -3; v <= 3; v++) if (b.get(x + u, q, z + v) === P.PINE && !b.get(x + u, q + 1, z + v)) b.set(x + u, q, z + v, T.SNOW); } else plant(b, k === P.TAIGA ? (r < .72 ? 'spruce' : r < .86 ? 'birch' : 'pine') : r < .45 ? 'round' : r < .75 ? 'birch' : 'spruce', x, z, y + 1);
  }
  return { map: b.map, size: SIZE, build: b, park, smoke, vents: fire.vents, crater: fire.crater, G, yard: [YARD[0], G - 4, YARD[1]] };
}
export default b => { const r = russia(); b.map.set(r.map); return r; };
