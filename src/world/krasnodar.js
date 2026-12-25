// Парк Краснодар: стадион «Колизей» из светлого камня, круги дорожек вокруг него, спиральный холм, амфитеатр, водный лабиринт, Японский сад.
// По открытым описаниям архитекторов и путеводителей; масштаб игрушечный: блок примерно четыре метра
import { T } from '../stages/blocks.js';
import { P } from './paint.js';
import { hash } from './build.js';
import { circle, plant, rows } from './green.js';

const TAU = Math.PI * 2;
export function stadium(b, cx, cz, g) { // g: первый свободный блок над землёй. Поле на высоте цоколя
  const f = g + 2, ox = 1.07, N = 44;
  b.round(cx, cz, 35, g, g, P.PATH, ox); b.round(cx, cz, 33, g + 1, g + 1, P.TRAVERTINE, ox); b.round(cx, cz, 28, f, f + 17, 0, ox);
  const deep = (x, z) => { const u = Math.max(0, Math.abs(x - cx) - 13.5), v = Math.max(0, Math.abs(z - cz) - 8.5); return Math.hypot(u, v); }; // насколько далеко от поля
  b.round(cx, cz, 26.4, f, f + 14, (r, a, y, x, z) => { // чаша трибун
    const d = deep(x, z); if (d < 1.5) return; const h = d < 8 ? (d - 1.5) * .62 : 5.4 + (d - 8) * .95, top = f + Math.floor(h); if (y > top) return; const k = (a / TAU * 24 + 48) % 1;
    if (d >= 7.2 && d < 8.4) return y === top ? P.TRAVERTINE : P.CONCRETE; return y === top ? (k < .09 ? P.CONCRETE : (Math.floor(d) % 5 === 4 ? P.BLACK : P.SEAT)) : P.CONCRETE;
  }, ox);
  b.round(cx, cz, 28.4, f, f + 13, (r, a, y) => { // фасад в три яруса: цоколь, высокие пилястры, карниз
    if (r < 26.3) return; const k = ((a / TAU * N) % 1 + 1) % 1, i = y - f, pillar = k < .52; if (i <= 2) return pillar || i === 2 ? (r > 27.2 ? P.TRAVERTINE : P.CREAM) : r < 27.4 ? P.WINDOW : undefined; if (i === 3 || i >= 12) return P.TRAVERTINE; return pillar ? P.TRAVERTINE : r < 27.4 ? (i === 8 ? P.CREAM : P.DARK) : undefined;
  }, ox);
  b.round(cx, cz, 25.6, f + 10, f + 12, (r, a, y) => r >= 24.6 ? (Math.sin(a * 9 + (y - f) * 1.4) > .35 ? P.SKY : Math.sin(a * 5 - (y - f)) > .72 ? P.WHITE : P.SCREEN) : undefined, ox); // экран по всему кругу
  b.round(cx, cz, 29.2, f + 11, f + 16, (r, a, y) => { if (r < 12.6) return; const h = f + 15 - Math.round(Math.max(0, 28 - r) / 15.4 * 3.4), rib = ((a / TAU * 40) % 1 + 1) % 1 < .16; if (r < 13.7) return y === h || y === h + 1 ? P.SILVER : undefined; return y === h ? (rib ? P.SILVER : P.PLASTER) : undefined; }, ox); // лёгкая белая крыша с отверстием
  for (let x = cx - 13; x <= cx + 13; x++) for (let z = cz - 8; z <= cz + 8; z++) { const u = Math.abs(x - cx), v = Math.abs(z - cz), line = u === 13 || v === 8 || x === cx || Math.abs(Math.hypot(u, v) - 3) < .5 || (u === 9 && v <= 5) || (v === 5 && u >= 9); b.set(x, f - 1, z, line ? P.WHITE : (Math.floor((x - cx + 13) / 3) % 2 ? P.TURF : P.EMERALD)); }
  for (const s of [-1, 1]) { for (const z of [-3, 3]) b.box(cx + s * 13, cx + s * 13, f, f + 2, cz + z, cz + z, P.WHITE); b.box(cx + s * 13, cx + s * 13, f + 3, f + 3, cz - 3, cz + 3, P.WHITE); for (const x of [13, 14, 15]) b.box(cx + s * x, cx + s * x, f, f + 2, cz - 2, cz + 2, 0); b.box(cx + s * 15, cx + s * 15, f, f + 3, cz - 3, cz + 3, P.SILVER); for (const z of [-3, 3]) b.box(cx + s * 14, cx + s * 14, f, f + 3, cz + z, cz + z, P.SILVER); b.box(cx + s * 14, cx + s * 14, f + 3, f + 3, cz - 3, cz + 3, P.SILVER); }
  for (const [dx, dz] of [[0, 1], [0, -1]]) for (let i = 9; i < 36; i++) { b.box(cx - 2, cx + 2, f, f + 3, cz + dz * i, cz + dz * i, 0); b.box(cx - 2, cx + 2, f - 1, f - 1, cz + dz * i, cz + dz * i, P.TRAVERTINE); if (i > 15 && i < 27) b.box(cx - 3, cx + 3, f + 4, f + 4, cz + dz * i, cz + dz * i, P.TRAVERTINE); } // сквозной проход на поле с юга и севера
  for (const dz of [1, -1]) { b.box(cx - 3, cx + 3, g + 1, g + 1, cz + dz * 34, cz + dz * 36, 0); b.box(cx - 3, cx + 3, g, g, cz + dz * 34, cz + dz * 36, P.PATH); for (const x of [cx - 4, cx + 4]) b.box(x, x, f, f + 5, cz + dz * 28, cz + dz * 28, P.TRAVERTINE); }
  return { goals: [[cx - 14, f, cz - 2, cx - 12.8, f + 3, cz + 3], [cx + 13.8, f, cz - 2, cx + 15, f + 3, cz + 3]], field: [cx + .5, f, cz + .5] };
}

export function spiral(b, cx, cz, g, R = 13, tall = 9) { // холм со спиральным подъёмом на смотровую
  const turns = 1.75, high = (r, a) => { const slope = tall * Math.max(0, 1 - (r - 3) / (R - 3)); return Math.min(tall, slope); };
  b.round(cx, cz, R, g, g + tall, (r, a, y) => y < g + high(r, a) ? (y + 1 >= g + high(r, a) ? T.GRASS : T.DIRT) : undefined);
  for (let i = 0; i <= 420; i++) { const t = i / 420, a = t * turns * TAU + Math.PI, r = R - 1.2 - t * (R - 4.2), y = g + Math.round(t * tall), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const X = Math.round(x + u), Z = Math.round(z + v); b.box(X, X, y, y + 3, Z, Z, 0); b.box(X, X, g, y - 1, Z, Z, T.DIRT); b.set(X, y - 1, Z, P.PATH); } }
  b.round(cx, cz, 3.2, g + tall, g + tall + 4, 0); b.round(cx, cz, 3.2, g + tall - 1, g + tall - 1, P.TRAVERTINE); b.ring(cx, cz, 3, 3.4, g + tall, g + tall, P.TRAVERTINE); b.set(Math.round(cx + Math.cos(turns * TAU + Math.PI) * 3), g + tall, Math.round(cz + Math.sin(turns * TAU + Math.PI) * 3), 0);
}
export function amphitheatre(b, cx, cz, g, open = Math.PI / 2) { // чаша со ступенями-скамьями, сцена с открытой стороны
  for (let i = 0; i < 6; i++) { const r = 13 - i * 1.5; b.round(cx, cz, r, g - i, g + 2, 0); b.ring(cx, cz, r - 1.6, r, g - i - 1, g - i - 1, (i % 2 ? P.TRAVERTINE : P.PATH)); } b.round(cx, cz, 4.4, g - 6, g - 6, P.WOOD);
  const x = cx + Math.cos(open) * 9, z = cz + Math.sin(open) * 9; b.box(Math.round(x - 5), Math.round(x + 5), g - 6, g - 4, Math.round(z - 2), Math.round(z + 2), P.TRAVERTINE); b.box(Math.round(x - 5), Math.round(x + 5), g - 3, g + 1, Math.round(z + 2), Math.round(z + 2), P.DARK); b.box(Math.round(x - 4), Math.round(x + 4), g - 2, g, Math.round(z + 1), Math.round(z + 1), P.SCREEN);
}
export function waterMaze(b, cx, cz, g) { // мелкая вода, деревянные брусья рядами и стена-водопад
  b.box(cx - 11, cx + 11, g - 1, g - 1, cz - 8, cz + 8, P.WATER); b.shell(cx - 12, cx + 12, g - 1, g - 1, cz - 9, cz + 9, P.TRAVERTINE);
  for (let x = cx - 10; x <= cx + 10; x += 2) for (let z = cz - 6; z <= cz + 7; z += 2) { const k = hash(x, z, 3); if (k < .55 && Math.abs(x - cx) > 1) b.box(x, x, g, g + 1 + Math.round(k * 5), z, z, P.WOOD); else if (k > .86) b.set(x, g - 1, z, P.TRAVERTINE); }
  b.box(cx - 9, cx + 9, g, g + 4, cz - 11, cz - 10, P.DARK); b.box(cx - 8, cx + 8, g, g + 3, cz - 9, cz - 9, P.WATER); b.box(cx - 9, cx + 9, g + 5, g + 5, cz - 11, cz - 9, P.TRAVERTINE);
}
export function mirrors(b, cx, cz, g) { // зеркальный лабиринт
  b.box(cx - 8, cx + 8, g - 1, g - 1, cz - 8, cz + 8, P.PATH); for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) { const e = Math.max(Math.abs(i), Math.abs(j)), gate = (e === 8 && i === 0) || (e === 6 && j === 0) || (e === 4 && i === 0) || (e === 2 && j === 0); if (e % 2 === 0 && e > 0 && !gate && !(e < 8 && Math.abs(i) === Math.abs(j))) b.box(cx + i, cx + i, g, g + 2, cz + j, cz + j, P.SILVER); }
}
export function crater(b, cx, cz, g) { // круглый пруд со ступенями к воде
  for (let i = 0; i < 4; i++) { b.round(cx, cz, 10 - i * 1.5, g - 1 - i, g, 0); b.ring(cx, cz, 8.4 - i * 1.5, 10 - i * 1.5, g - 2 - i, g - 2 - i, i % 2 ? P.TRAVERTINE : P.PATH); } b.round(cx, cz, 5.4, g - 5, g - 5, P.WATER); b.round(cx, cz, 1, g - 5, g - 4, P.TRAVERTINE);
}
export function pagoda(b, cx, cz, g, floors = 3) {
  b.box(cx - 5, cx + 5, g, g, cz - 5, cz + 5, P.TRAVERTINE); let y = g + 1; for (let i = 0; i < floors; i++) { const w = 3 - Math.min(i, 2) * .5 | 0, e = w + 2; b.box(cx - w, cx + w, y, y + 2, cz - w, cz + w, P.PLASTER); for (const [u, v] of [[-w, -w], [w, -w], [-w, w], [w, w]]) b.box(cx + u, cx + u, y, y + 2, cz + v, cz + v, P.VERMILION); b.box(cx - 1, cx + 1, y, y + 1, cz + w, cz + w, i ? P.WINDOW : P.TIMBER); y += 3;
    b.box(cx - e, cx + e, y, y, cz - e, cz + e, P.TILEBLUE); for (const [u, v] of [[-e, -e], [e, -e], [-e, e], [e, e]]) b.set(cx + u, y + 1, cz + v, P.TILEBLUE); b.box(cx - e + 1, cx + e - 1, y + 1, y + 1, cz - e + 1, cz + e - 1, P.TILEBLUE); y += 2; }
  b.box(cx, cx, y, y + 3, cz, cz, P.GOLD); b.box(cx - 1, cx + 1, y, y, cz - 1, cz + 1, P.TILEBLUE);
}
export function japan(b, cx, cz, g) { // Японский сад: озеро с островом, мост, пагода, ворота, гравий с камнями
  const shore = (x, z) => Math.hypot((x - cx) / 1.35, z - cz) + Math.sin(x * .5) * 1.1 + Math.cos(z * .6 + x * .2) * 1.2; for (let x = cx - 22; x <= cx + 22; x++) for (let z = cz - 17; z <= cz + 17; z++) { const d = shore(x, z); if (d < 9) { b.box(x, x, g - 1, g, z, z, 0); b.set(x, g - 1, z, P.WATER); } else if (d < 10.3) b.set(x, g - 1, z, hash(x, z, 9) > .5 ? P.ROCK : P.MOSS); else b.set(x, g - 1, z, P.MOSS); }
  b.round(cx - 4, cz + 1, 3, g - 1, g, (r, a, y) => y < g || r < 2 ? P.MOSS : undefined); plant(b, 'cloud', cx - 4, cz + 1, g + 1); for (let i = 0; i <= 12; i++) { const y = g + Math.round(Math.sin(i / 12 * Math.PI) * 2.2), x = cx + 3 + i; b.box(x, x, y, y, cz - 1, cz + 1, P.VERMILION); if (i % 3 === 0) for (const z of [cz - 2, cz + 2]) b.box(x, x, y, y + 1, z, z, P.VERMILION); } // мост
  pagoda(b, cx - 15, cz - 11, g); b.box(cx + 11, cx + 21, g - 1, g - 1, cz + 8, cz + 16, P.GRAVEL); for (const [x, z, r] of [[13, 10, 1.2], [18, 13, 1.6], [15, 15, .8]]) b.round(cx + x, cz + z, r, g, g + Math.round(r * .7), P.ROCK);
  { const x = cx, z = cz + 17; for (const u of [-3, 3]) b.box(x + u, x + u, g, g + 4, z, z, P.TIMBER); b.box(x - 5, x + 5, g + 5, g + 5, z - 1, z + 1, P.TILEBLUE); b.box(x - 3, x + 3, g + 6, g + 6, z, z, P.TILEBLUE); b.box(x - 1, x + 1, g + 6, g + 7, z, z, P.TILEBLUE); b.box(x - 2, x + 2, g + 4, g + 4, z, z, P.GOLD); } // ворота
  { const x = cx + 14, z = cz - 11; b.box(x - 5, x + 5, g, g, z - 4, z + 4, P.WOOD); b.box(x - 4, x + 4, g + 1, g + 3, z - 3, z + 3, P.PLASTER); b.box(x - 3, x + 3, g + 1, g + 2, z + 3, z + 3, P.CREAM); for (const u of [-4, 0, 4]) b.box(x + u, x + u, g + 1, g + 3, z + 3, z + 3, P.TIMBER); b.box(x - 6, x + 6, g + 4, g + 4, z - 5, z + 5, P.TILEBLUE); b.box(x - 5, x + 5, g + 5, g + 5, z - 3, z + 3, P.TILEBLUE); b.box(x - 4, x + 4, g + 6, g + 6, z - 1, z + 1, P.TILEBLUE); } // чайный домик
  for (const [x, z, k] of [[-20, 3, 'cherry'], [-18, 9, 'cloud'], [-9, 13, 'cherry'], [9, 12, 'cloud'], [21, -2, 'cherry'], [6, -14, 'pine'], [-6, -14, 'cherry'], [20, 5, 'pine'], [-21, -4, 'pine'], [3, 14, 'cloud']]) plant(b, k, cx + x, cz + z, g); for (const [x, z] of [[-12, 4], [8, -8], [4, 11]]) { b.box(cx + x, cx + x, g, g + 1, cz + z, cz + z, P.ROCK); b.set(cx + x, g + 2, cz + z, P.LAMP); b.set(cx + x, g + 3, cz + z, P.ROCK); }
}

export function krasnodar(b, cx, cz, g) { // центр стадиона; парк раскрывается на восток и юг
  const lawn = (x, z) => b.get(x, g - 1, z); for (const [r, w] of [[41, 1], [50, 1.4], [61, 1]]) b.round(cx, cz, r + w, g - 1, g - 1, (q, a, y, x, z) => q > r - w && lawn(x, z) ? P.PATH : undefined, 1.07); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + .26; b.line(cx + Math.cos(a) * 36, cz + Math.sin(a) * 34, cx + Math.cos(a) * 63, cz + Math.sin(a) * 60, 2.2, (x, z) => { if (lawn(x, z)) b.set(x, g - 1, z, P.PATH); }); }
  b.round(cx, cz, 60, g - 1, g - 1, (r, a, y, x, z) => r > 36 && lawn(x, z) === T.GRASS ? (Math.floor(r / 3) % 2 ? P.TURF : T.GRASS) : undefined, 1.07); const info = stadium(b, cx, cz, g);
  spiral(b, cx + 54, cz + 4, g); amphitheatre(b, cx + 40, cz + 36, g); waterMaze(b, cx + 48, cz - 26, g); mirrors(b, cx + 76, cz - 14, g); crater(b, cx + 66, cz + 28, g); japan(b, cx + 92, cz + 18, g);
  for (let i = 0; i < 5; i++) b.box(cx + 22 + i * 3, cx + 23 + i * 3, g, g, cz + 47, cz + 58, i % 2 ? P.LAVENDER : P.HEDGE); // лаванда
  b.round(cx - 34, cz + 46, 8, g - 3, g + 1, (r, a, y) => y >= g - 3 + Math.max(0, r - 4) * .8 ? 0 : P.CONCRETE); b.round(cx - 34, cz + 46, 9, g - 4, g - 4, P.CONCRETE); b.ring(cx - 34, cz + 46, 8, 9.4, g - 1, g - 1, P.CONCRETE); // скейт-парк
  rows(b, 'round', circle(cx, cz, 45.5, 30, .1, TAU + .1, 1.07), g); rows(b, 'ball', circle(cx, cz, 38.5, 40, 0, TAU, 1.07), g, .7); rows(b, 'pine', circle(cx, cz, 56, 22, 2.2, 5.6, 1.07), g); rows(b, 'cherry', circle(cx + 54, cz + 4, 16.5, 10), g); return info;
}
