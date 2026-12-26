// Под дорожкой нельзя класть вид блока, из которого сделаны стены этой земли: над стеной стоит невидимая ограда, она не пустит шар.
// Аттракционы больших лабиринтов: от ключа к двери вдоль края острова. Здесь только то, из чего они построены, ход в rides.js.
// Координаты комнаты: пол на 4, клетка лабиринта 4 блока, проход 3. Полоса аттракциона занимает одну или две строки клеток у края.
// Возвращает: pads пружины { at, to, up, hold: ждёт, пока держат вперёд }, flow потоки { line, half, y0, y1, v, push }, chase погоня, bodies, gem место второго кристалла
import { T } from '../stages/blocks.js';
import { P } from '../world/paint.js';

const mid = k => k * 4 + 4.5, BALL = .76;
const span = m => { const a = m.lane.first * 4 + 3, b = (m.lane.first + m.lane.rows - 1) * 4 + 5; return [a, b, (a + b + 1) / 2]; }; // от какого до какого z свободно и середина
function gateway(g, m) { // от ключа к пружине: в стене между ними проход
  const z = m.lane.low ? m.lane.near * 4 + 6 : m.lane.near * 4 + 2; g.set(3, 5, 4, 5, z, z, 0); return m.lane.low ? mid(m.lane.near + 1) : mid(m.lane.near - 1);
}
const spring = (g, x, z) => g.set(Math.floor(x) - 1, Math.floor(x) + 1, 3, 3, Math.floor(z) - 1, Math.floor(z) + 1, P.SPRING);

export const TRACKS = {
  garden(g, L, m) { // водяная горка: струя подбрасывает шар, дальше три порога
    const [a, b, c] = span(m), sz = gateway(g, m); spring(g, 4.5, sz);
    for (const [x0, x1, top] of [[7, 12, 8], [13, 18, 7], [19, 24, 6]]) { g.set(x0, x1, 4, top - 2, a, b, T.STONE); g.set(x0, x1, top - 1, top - 1, a, b, P.WATER); for (const z of [a - 1, b + 1]) g.set(x0, x1, 4, top, z, z, x0 % 2 ? L.wall : L.trim); for (const z of [a - 1, b + 1]) g.set(x0, x1, 4, top - 1, z, z, L.wall); }
    const top = m.lane.low ? a - 1 : b + 1; g.set(27, 29, 4, 5, top, top, 0);
    return { pads: [{ at: [4.5, 4, sz], to: [9.5, 8 + BALL, c], up: 1.6, camp: true }], flow: [{ line: [[7.5, c], [26, c]], half: 1.9, y0: 5.2, y1: 12, v: 9.5, push: 26, wet: true }], gem: [16, 7.9, c] };
  },
  desert(g, L, m) { // валун за спиной: пороги перепрыгнуть, на плитах оторваться, в конце он падает в яму
    const [a, b, c] = span(m), sz = gateway(g, m); spring(g, 4.5, sz); g.set(7, 37, 4, 4, a, b, L.soil); g.set(7, 37, 5, 5, a, b, P.CLAY); for (const z of [a - 1, b + 1]) g.set(7, 41, 4, 6, z, z, L.wall);
    for (const x of [21, 29]) g.set(x, x, 6, 6, a, b, L.trim); g.set(38, 41, -9, 3, a, b, 0); g.set(35, 37, 5, 5, a, b, P.SPRING); const top = m.lane.low ? a - 1 : b + 1; g.set(43, 45, 4, 5, top, top, 0);
    return { pads: [{ at: [4.5, 4, sz], to: [15.5, 6 + BALL, c], up: 3, camp: true }, { at: [36.5, 6, c], to: [44.5, 4 + BALL, c], up: 1.7 }], plates: [{ at: [23.6, 6, c], dir: [1, 0], len: 4 }, { at: [31, 6, c], dir: [1, 0], len: 4 }], bodies: [['boulder', 8.5, 6.76, c, { pinned: true }]], chase: { kind: 'boulder', from: 8.5, start: 13, end: 37.6, z: c, gap: 4.4, smash: L.trim }, gem: [29.5, 8.6, c] };
  },
  swamp(g, L, m) { // грибы: с шляпки на шляпку, внизу трясина. Пробел на грибе подбрасывает выше
    const [a, b, c] = span(m), sz = gateway(g, m), CAPS = [[10.5, 6], [16.5, 7], [22.5, 6], [28.5, 8], [34.5, 7], [40, 6]]; spring(g, 4.5, sz); g.set(7, 41, 3, 3, a, b, 0); g.set(7, 41, 1, 2, a, b, P.MUD); g.set(7, 41, 0, 0, a, b, L.deep);
    for (const [x, top] of CAPS) { const q = Math.floor(x); g.set(q, q, 0, top - 2, Math.floor(c), Math.floor(c), P.BIRCH); g.set(q - 1, q + 1, top - 1, top - 1, a, b, P.SPORE); } const pads = CAPS.map(([x, top], i) => ({ at: [x, top, c], to: i + 1 < CAPS.length ? [CAPS[i + 1][0], CAPS[i + 1][1] + BALL, c] : [44.5, 4 + BALL, c], up: 1.7, hold: true }));
    const line = m.lane.low ? a - 1 : b + 1; g.set(43, 45, 4, 5, line, line, 0); return { pads: [{ at: [4.5, 4, sz], to: [CAPS[0][0], CAPS[0][1] + BALL, c], up: 1.8, camp: true }, ...pads], gem: [25.8, 12.6, c] };
  },
  frost(g, L, m) { // ледяной жёлоб с двумя виражами
    const [a, b] = span(m), sz = gateway(g, m), n = m.lane.low ? 1 : -1, z0 = mid(m.lane.low ? m.lane.first : m.lane.first + m.lane.rows - 1), z1 = z0 + 4 * n, LINE = [[9.5, z0], [14, z0], [19, z1], [25.5, z1], [30.5, z0], [38, z0]], deck = x => x < 14 ? 9 : x < 20 ? 8 : x < 28 ? 7 : 6; spring(g, 4.5, sz);
    const near = (x, z) => { let d = 9; for (let i = 1; i < LINE.length; i++) { const [p, q] = LINE[i - 1], [r, s] = LINE[i], u = r - p, v = s - q, k = Math.max(0, Math.min(1, ((x - p) * u + (z - q) * v) / (u * u + v * v))); d = Math.min(d, Math.hypot(x - p - u * k, z - q - v * k)); } return d; };
    for (let x = 8; x <= 37; x++) { const top = deck(x + .5); for (let z = a; z <= b; z++) { const ok = near(x + .5, z + .5) <= 1.75; g.set(x, x, 4, ok ? top - 2 : top + 1, z, z, ok ? P.FIRN : L.wall); if (ok) g.set(x, x, top - 1, top - 1, z, z, P.LAKEICE); } for (const z of [a - 1, b + 1]) g.set(x, x, 4, top + 1, z, z, L.wall); }
    return { pads: [{ at: [4.5, 4, sz], to: [11, 9 + BALL, z0], up: 2.2, camp: true }], flow: [{ line: [[37.5, z0], [45, z0]], half: 2.4, y0: 4.2, y1: 13, v: 6, push: 42 }, { line: [...LINE, [42, z0]], half: 2.4, y0: 5.3, y1: 13, v: 13.5, push: 30, ice: true }], gem: [22.5, 10.2, z1] };
  },
  volcano(g, L, m) { // пол позади превращается в лаву, впереди стены змейкой
    const [a, b] = span(m), sz = gateway(g, m), low = m.lane.low; spring(g, 4.5, sz); g.set(7, 38, 4, 4, a, b, L.soil); g.set(7, 38, 5, 5, a, b, P.PAVING); for (const z of [a - 1, b + 1]) g.set(7, 38, 4, 7, z, z, L.wall);
    [13, 20, 27, 34].forEach((x, i) => { const far = (i % 2 === 0) === low; g.set(x, x, 4, 7, far ? a : a + 3, far ? a + 3 : b, L.wall); }); const rows = Array.from({ length: 32 }, (_, i) => ({ x: 7 + i, z0: a, z1: b, y: 5 }));
    return { pads: [{ at: [4.5, 4, sz], to: [9.5, 6 + BALL, low ? a + 2.5 : b - 1.5], up: 1.9, camp: true }], chase: { kind: 'lava', rows, start: 14.6, gap: 6 }, gem: [18.4, 6.9, low ? b - .5 : a + 1.5] };
  }
};
