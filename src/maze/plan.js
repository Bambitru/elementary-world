// Мир «Лабиринт»: шесть земель одним миром. Каждая комната стоит в своей клетке 16×16, это же место окна физики и кусок сетки,
// поэтому пройденное можно уронить целиком. Отрезок (part) это комната, лабиринт из нескольких клеток или порт перелёта
import { createBuild, hash, noise, SIZE } from '../world/build.js';
import { T } from '../stages/blocks.js';
import { P } from '../world/paint.js';
import { LANDS } from './lands.js';
import { ROOMS, lane } from './rooms.js';
import { mazeOf } from './gen.js';

export const CELL = 16;
const ORDER = {
  garden: [['maze', 1, 1, 1, 1, 3], 'moat', 'bowl', 'mill', ['maze', 2, 2, 1, 5, 5]], desert: ['dune', 'ford', 'storm', 'pyramid', ['maze', 3, 2, 1, 5, 11]], swamp: ['mire', 'thorns', 'steam', 'geyser', ['maze', 3, 2, 5, 1, 21]],
  frost: ['rink', 'hole', 'dam', 'icicles', ['maze', 3, 2, 1, 5, 31]], volcano: ['crust', 'blast', 'escape', ['maze', 3, 3, 1, 9, 41], 'cannon'], moon: ['craters', 'cubes', 'jets', 'last']
};
const move3 = (p, o) => p.map((v, i) => v + o[i]), box6 = (b, o) => b.map((v, i) => v + o[i % 3]);

// Строитель одной комнаты в её координатах
function drafter(b, L, [ox, oy, oz], seed) {
  const g = { set: (x0, x1, y0, y1, z0, z1, t) => b.box(ox + x0, ox + x1, oy + y0, oy + y1, oz + z0, oz + z1, t), get: (x, y, z) => b.get(ox + x, oy + y, oz + z) };
  g.base = (x0, x1, z0, z1, y = 4) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { // парящий остров: ровный верх, рваный низ
    const e = Math.min(x - x0, x1 - x, z - z0, z1 - z), deep = 1 + Math.round(noise((ox + x) * .23, (oz + z) * .23, seed) * 3 + Math.min(e, 5) * .7); g.set(x, x, y - 1, y - 1, z, z, L.floor); g.set(x, x, y - 2, y - 2, z, z, L.soil); g.set(x, x, y - 2 - deep, y - 3, z, z, L.deep); } };
  g.rock = (cx, cz, r, y) => b.round(ox + cx, oz + cz, r, oy + y - 6, oy + y - 1, (d, a, h) => d <= r - (oy + y - 1 - h) * .5 ? h === oy + y - 1 ? L.floor : L.deep : undefined);
  g.dome = (x0, x1, z0, z1, y0, y1) => { g.set(x0, x1, y0, y1, z0, z0, T.GLASS); g.set(x0, x1, y0, y1, z1, z1, T.GLASS); g.set(x0, x0, y0, y1, z0, z1, T.GLASS); g.set(x1, x1, y0, y1, z0, z1, T.GLASS); g.set(x0, x1, y1, y1, z0, z1, T.GLASS); for (const x of [x0, x1]) g.set(x, x, y0, y0 + 1, 7, 9, 0); };
  return g;
}
function shrub(g, L, w, d, y) { // украшения на свободных местах по краям островов
  for (let i = 0; i < w * d * 9; i++) { const x = Math.floor(hash(i, w, 5 + d) * w * CELL), z = Math.floor(hash(i, d, 9 + w) * d * CELL); if (g.get(x, y - 1, z) !== L.floor || g.get(x, y, z)) continue; let free = true; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) if (g.get(x + a, y, z + c) || !g.get(x + a, y - 1, z + c)) free = false; if (!free || z % CELL > 5 && z % CELL < 11) continue; TREES[L.id](g, x, y, z, hash(x, z, 3)); }
}
const TREES = {
  garden(g, x, y, z, r) { const h = 2 + Math.floor(r * 2), leaf = r > .6 ? P.CHERRY : P.FOLIAGE; g.set(x, x, y, y + h - 1, z, z, T.TRUNK); g.set(x - 1, x + 1, y + h, y + h, z, z, leaf); g.set(x, x, y + h, y + h, z - 1, z + 1, leaf); g.set(x, x, y + h + 1, y + h + 1, z, z, leaf); },
  desert(g, x, y, z, r) { if (r > .5) { g.set(x, x, y, y + 2, z, z, P.GREEN); g.set(x + 1, x + 1, y + 1, y + 1, z, z, P.GREEN); } else g.set(x, x, y, y, z, z, P.CLAY); },
  swamp(g, x, y, z, r) { g.set(x, x, y, y + 2, z, z, P.BIRCH); g.set(x - 1, x + 1, y + 3, y + 3, z - 1, z + 1, P.SPORE); if (r > .5) g.set(x, x, y + 4, y + 4, z, z, P.SPORE); },
  frost(g, x, y, z, r) { g.set(x, x, y, y + 1 + Math.floor(r * 3), z, z, r > .5 ? P.LAKEICE : T.FROST); }, volcano(g, x, y, z, r) { g.set(x, x, y, y + Math.floor(r * 3), z, z, P.BASALT); if (r > .7) g.set(x, x, y + 1 + Math.floor(r * 3), y + 1 + Math.floor(r * 3), z, z, P.MAGMAROCK); }, moon(g, x, y, z, r) { g.set(x, x, y, y, z, z, P.LUNARROCK); if (r > .6) g.set(x + 1, x + 1, y, y, z, z, P.LUNARROCK); }
};

// Большой лабиринт: клетки по 4 блока, пол 3, стена 1. Первая стена на 2, поэтому входы стоят на той же дорожке z 7..9
function bigMaze(g, L, [, w, d, a, c, seed], last) {
  const nx = 4 * w - 1, nz = 4 * d - 1, m = mazeOf(nx, nz, seed, a, c), at = (x, z) => [x * 4 + 4.5, z * 4 + 4.5], X = w * CELL, take = [], lift = {}, spot = (x, z) => { const [p, q] = at(x, z); return [p, 4.9 + (lift[x + ',' + z] || 0), q]; };
  g.base(0, X - 1, 1, d * CELL - 1); const wall = (x, z) => g.set(x, x, 4, 5, z, z, L.wall), row = r => 4 * r + 3, special = new Set(m.route.map(p => p.join())), rnd = (x, z, s) => hash(x + seed * 31, z, s), plain = (x, z) => !(x === m.key[0] && z === m.key[1]) && x > 0 && x < nx - 1;
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) wall(i * 4 + 2, j * 4 + 2);
  for (let z = 0; z < nz; z++) for (let x = 0; x <= nx; x++) if (!(x > 0 && x < nx && m.joined(x - 1, z, 0) || x === 0 && z === a || x === nx && z === c)) for (let k = 3; k <= 5; k++) wall(x * 4 + 2, z * 4 + k);
  for (let x = 0; x < nx; x++) for (let z = 0; z <= nz; z++) if (!(z > 0 && z < nz && m.joined(x, z - 1, 1))) for (let k = 3; k <= 5; k++) wall(x * 4 + k, z * 4 + 2);
  g.set(0, 1, 4, 5, row(a) - 1, row(a) - 1, L.wall); g.set(0, 1, 4, 5, row(a) + 3, row(a) + 3, L.wall); if (!last) { g.set(X - 1, X - 1, 4, 5, row(c) - 1, row(c) - 1, L.wall); g.set(X - 1, X - 1, 4, 5, row(c) + 3, row(c) + 3, L.wall); }
  const cellOf = (x, z) => [x * 4 + 3, x * 4 + 5, z * 4 + 3, z * 4 + 5];
  // помехи своей земли: стоят только там, где дорога идёт прямо
  const straight = m.route.filter(([x, z], i) => { const p = m.route[i - 1], q = m.route[i + 1]; return p && q && plain(x, z) && (p[0] === q[0] || p[1] === q[1]) && !(p[0] === q[0] && p[1] === q[1]); }), done = new Set(), pick = (every, fn) => straight.forEach((p, i) => { const k = p.join(); if (i % every || done.has(k)) return; done.add(k); fn(...p, joinedZ(p)); }), joinedZ = ([x, z]) => m.joined(x, z, 1) && m.joined(x, z, 3);
  if (L.id === 'desert') pick(3, (x, z, along) => { const [x0, x1, z0, z1] = cellOf(x, z); if (along) g.set(x0, x1, 4, 4, z0 + 1, z0 + 1, L.trim); else g.set(x0 + 1, x0 + 1, 4, 4, z0, z1, L.trim); });
  if (L.id === 'swamp') pick(3, (x, z, along) => { const [x0, x1, z0, z1] = cellOf(x, z); if ((x + z) % 2) { g.set(x0, x1, 1, 1, z0, z1, L.deep); g.set(x0, x1, 2, 3, z0, z1, P.MUD); } else if (along) g.set(x0, x1, 4, 5, z0 + 1, z0 + 1, P.BRAMBLE); else g.set(x0 + 1, x0 + 1, 4, 5, z0, z1, P.BRAMBLE); });
  if (L.id === 'frost') { for (let x = 0; x < nx; x++) for (let z = 0; z < nz; z++) { const [x0, x1, z0, z1] = cellOf(x, z); g.set(x0, x1, 3, 3, z0, z1, P.LAKEICE); } pick(4, (x, z, along) => { const [x0, x1, z0, z1] = cellOf(x, z); if (along) g.set(x0, x1, 4, 5, z0 + 1, z0 + 1, P.LAKEICE); else g.set(x0 + 1, x0 + 1, 4, 5, z0, z1, P.LAKEICE); }); }
  if (L.id === 'volcano') pick(4, (x, z, along) => { const [x0, x1, z0, z1] = cellOf(x, z); if (along) g.set(x0, x1, 3, 3, z0 + 1, z0 + 1, T.MAGMA); else g.set(x0 + 1, x0 + 1, 3, 3, z0, z1, T.MAGMA); });
  if (L.id !== 'garden' || w > 1) { take.push([L.key, spot(...m.key)]); g.set(m.key[0] * 4 + 4, m.key[0] * 4 + 4, 3, 3, m.key[1] * 4 + 4, m.key[1] * 4 + 4, L.trim); } for (const p of m.gems) take.push(['gem', spot(...p)]); if (w === 1) take.length = 0;
  const dx = X - 2, dz = row(c), door = w > 1 ? { key: L.key, box: [dx, dx, 4, 5, dz, dz + 2] } : null; if (door) { g.set(dx, dx, 4, 5, dz, dz + 2, L.lock); g.set(dx, dx, 6, 6, dz - 1, dz + 3, L.lock); }
  return { size: [w, d], enter: row(a) + 1.5, leave: row(c) + 1.5, take, door, maze: { ...m, seed }, path: m.route.map(([x, z]) => at(x, z)), hint: w > 1 ? 'Большой лабиринт. Где-то в нём лежит ключ от двери' : 'Катите шар клавишами WASD, а с зажатым Shift он разгоняется. Правая кнопка мыши поворачивает взгляд' };
}
function port(g, L, prize) { // площадка перелёта
  g.base(0, 13, 2, 14); lane(g, L, 0, 2); for (let x = 5; x <= 12; x++) for (let z = 4; z <= 12; z++) { const r = Math.hypot(x - 8.5, z - 8); if (r < 4.4) g.set(x, x, 3, 3, z, z, r > 3.3 ? L.trim : r < 1.7 ? P.PORT : L.stone); } g.set(13, 13, 4, 5, 2, 14, L.wall); g.set(3, 13, 4, 5, 2, 2, L.wall); g.set(3, 13, 4, 5, 14, 14, L.wall); g.set(2, 2, 4, 5, 3, 6, L.wall); g.set(2, 2, 4, 5, 10, 13, L.wall);
  return { port: { at: [9, 8.5], r: 1.3 }, take: prize ? [[prize, [4.6, 4.9, 8.5]]] : [], hint: prize ? 'Возьмите подарок и закатитесь на светящийся круг: дальше перелёт' : '' };
}

export function labyrinth() {
  const b = createBuild(), parts = [], scenery = [];
  for (const L of LANDS) {
    let [cx, cz] = L.at, y = L.y; const list = [...ORDER[L.id]]; if (!list.includes('cannon') && L.id !== 'moon') list.push('port');
    list.forEach((what, i) => {
      const inner = Array.isArray(what), name = inner ? 'maze' : what, seed = parts.length + 3, size0 = inner ? [what[1], what[2]] : [1, 1], up = inner ? Math.floor(what[3] / 4) : 0, o0 = [cx * CELL, y - 4, (cz - up) * CELL];
      const first = i === 0, probe = name === 'cannon' ? 5 : 4, o = [o0[0], y - probe, o0[2]], g = drafter(b, L, o, seed), r = inner ? bigMaze(g, L, what, false) : name === 'port' ? port(g, L, 'speed') : ROOMS[name](g, L), size = r.size || size0, enter = r.enter ?? 8.5, leave = r.leave ?? 8.5, into = r.in ?? 4, out = r.out ?? into;
      if (first) g.set(0, 0, into, into + 1, Math.floor(enter) - 1, Math.floor(enter) + 1, L.wall); if (!inner) shrub(g, L, size[0], size[1], 4);
      const m = r.mech, mech = m && { ...m, press: m.press && { ...m.press, zone: box6(m.press.zone, o), at: m.press.at && move3(m.press.at, o) }, wheel: m.wheel && { ...m.wheel, at: move3(m.wheel.at, o) }, moves: m.moves && { ...m.moves, at: m.moves.at.map(p => move3(p, o)), wait: m.moves.wait && [m.moves.wait[0] + o[0], m.moves.wait[1] + o[0], m.moves.wait[2] + o[2], m.moves.wait[3] + o[2]] }, gun: m.gun && { ...m.gun, from: move3(m.gun.from, o) }, wire: m.wire && m.wire.map(p => move3(p, o)) };
      parts.push({
        id: parts.length, land: L.id, L, room: name, first, org: o, size, cells: Array.from({ length: size[0] * size[1] }, (_, k) => [cx + k % size[0], cz - up + Math.floor(k / size[0])]), entry: [o[0] + 1.9, o[1] + into + .76, o[2] + enter], exit: [o[0] + size[0] * CELL, o[1] + out + .76, o[2] + leave], floor: o[1] + into, low: o[1] + Math.min(into, out) - 7,
        gate: [o[0], o[0], o[1] + into, o[1] + into + 1, o[2] + Math.floor(enter) - 1, o[2] + Math.floor(enter) + 1], hint: r.hint || '', bodies: (r.bodies || []).map(([k, x, h, z, more]) => [k, x + o[0], h + o[1], z + o[2], more]), fills: (r.fills || []).map(([q, m2, t]) => [box6(q, o), m2, t]), mech, gun: !!r.gun, cannon: r.gun ? move3(r.gun, o) : null,
        take: (r.take || []).map(([k, p], j) => ({ id: parts.length + ':' + j, what: k, at: move3(p, o) })), vents: (r.vents || []).map(v => ({ ...v, at: move3(v.at, o) })), wind: r.wind && { ...r.wind, safe: r.wind.safe.map(([p, q]) => [p + o[0], q + o[0]]) }, icicles: (r.icicles || []).map(x => [x + o[0], o[1] + 8.5, o[2] + 8.5]), door: r.door && { ...r.door, box: [r.door.box[0] + o[0], r.door.box[1] + o[0], r.door.box[2] + o[1], r.door.box[3] + o[1], r.door.box[4] + o[2], r.door.box[5] + o[2]] },
        port: r.port && { at: [r.port.at[0] + o[0], r.port.at[1] + o[2]], r: r.port.r }, path: r.path && r.path.map(([x, z]) => [x + o[0], z + o[2]]), maze: r.maze
      });
      cx += size[0]; y += out - into; cz = cz - up + Math.floor(leave / CELL);
    });
  }
  const seen = {}; for (const p of parts) for (const t of p.take) { t.before = seen[t.what] || 0; seen[t.what] = t.before + 1; } // сколько таких же подарков лежало раньше: по этому видно, взят ли он
  const sills = new Uint8Array(256); for (const L of LANDS) sills[L.floor] = 1;
  const inner = new Map(), walls = new Uint8Array(256); for (const L of LANDS) walls[L.wall] = walls[L.lock] = 1; for (const p of parts) if (p.maze) for (const [x, z] of p.cells) inner.set(x + 64 * z, p.floor);
  const ghost = (at, x, y, z) => { const f = inner.get((x >> 4) + 64 * (z >> 4)); return f !== undefined && y >= f + 2 && y < f + 7 && !!walls[at(x, f + 1, z)]; }; // стены большого лабиринта для шара выше, чем на вид: через них не перепрыгнуть и не перелезть по песку
  scenery.push(...landmarks(b)); return { map: b.map, size: SIZE, parts, lands: LANDS, scenery, sills, ghost, maze: true };
}
function landmarks(b) { // видно издалека: голубой шар Земли над Луной, конус вулкана, пирамида, ледяные шпили
  const out = [], R = 21; for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) for (let z = -R; z <= R; z++) { // Земля под Луной: моря, материки, снег на полюсах, облака
    const r = Math.hypot(x, y, z); if (r > R || r < R - 1.6) continue; const a = Math.atan2(z, x) * 2.6, h = Math.asin(y / r) * 3.4, k = noise(a + 20, h + 9, 77) * .7 + noise(a * 2.7 + 5, h * 2.7, 78) * .3, c = noise(a * 1.4 + 40, h * 3.2 + 3, 79); b.set(276 + x, 34 + y, 296 + z, Math.abs(y) > R * .9 || c > .74 ? P.WHITE : k > .56 ? k > .7 ? P.STEPPE : P.FOLIAGE : P.BLUE); } out.push('земля');
  b.round(40, 268, 22, 2, 20, (r, a, y) => r < 22 - (y - 2) * 1.02 && r > 14 - (y - 2) * 1.02 ? (y > 14 || noise(a * 5, y * .3, 3) > .78 ? P.MAGMAROCK : P.BASALT) : r < 5 && y === 14 ? T.MAGMA : undefined); out.push('вулкан');
  for (let i = 0; i < 14; i++) b.box(252 + i, 280 - i, 14 + i, 14 + i, 60 + i, 88 - i, i % 3 ? T.SANDSTONE : P.CREAM); out.push('пирамида');
  for (let i = 0; i < 7; i++) { const x = 22 + i * 15, z = 170 + (i % 3) * 8, h = 12 + (i * 5) % 9; b.round(x, z, 4, 16, 16 + h, (r, a, y) => r < 4 - (y - 16) * 4 / h ? (y % 4 ? P.LAKEICE : P.FIRN) : undefined); } out.push('шпили'); return out;
}
