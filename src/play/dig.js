// Раскопки в большой стране: молот и взрыв крошат землю, скалы, снег, лёд и деревья. Постройки прочные.
// Каждый вынутый блок записан в журнал, поэтому перемотка и «Заново» возвращают страну блок в блок
import { M } from '../materials.js';
import { T } from '../stages/blocks.js';
import { P } from '../world/paint.js';
import { jitter } from '../math.js';

const as = (m, ...kinds) => kinds.map(k => [k, m]);
export const SOFT = new Map([...as('soil', T.GRASS, T.DIRT, P.TAIGA, P.STEPPE, P.MOSS, P.CLAY), ...as('sand', T.DUNE), ...as('ice', T.SNOW, P.FIRN, P.LAKEICE), ...as('rock', T.STONE, P.ROCK, P.BASALT, P.GEYSERITE), ...as('chips', T.TRUNK, T.LEAF, P.FOLIAGE, P.PINE, P.BIRCH, P.CHERRY, P.HEDGE, P.LAVENDER, P.SUNFLOWER)]);
const DEEP = 8, HEAT = { ice: -12 }, KEEP = { chips: .12, ice: .4 }; // ниже не копаем; с какой температурой вылетает; какая доля блока остаётся крошкой

export function createDig({ cfg, matter, bodies, draw }) {
  const { S } = cfg, me = {}; let land = null, log = []; const id = (x, y, z) => x + land.size[0] * (y + land.size[1] * z), spot = i => { const [W, H] = land.size; return [i % W, Math.floor(i / W) % H, Math.floor(i / (W * H))]; };
  me.set = l => { land = l && l.big ? l : null; log = land ? land.log ||= [] : []; };
  function tell(list) { // рассказать всем, что земля изменилась
    const o = matter.origin; if (list.some(p => p.every((v, i) => v >= o[i] - 1 && v <= o[i] + [cfg.BX, cfg.BY, cfg.BZ][i]))) matter.redraw(); bodies.dug(list); draw.dug(list);
  }
  const take = (x, y, z) => { const i = id(x, y, z); log.push([i, land.map[i]]); land.map[i] = 0; };
  me.hit = ([x, y, z], R, keep = .3) => { // вынуть мягкие блоки в шаре; got: сколько, hard: попали в прочное
    if (!land) return { got: 0, hard: false }; const out = [], near = (a, r) => { const l = []; for (let k = Math.floor(a - r); k <= Math.floor(a + r); k++) l.push(k); return l; };
    for (const c of near(z, R)) for (const b of near(y, R)) for (const a of near(x, R)) { if (Math.hypot(a + .5 - x, b + .5 - y, c + .5 - z) > R || b < DEEP) continue; const m = SOFT.get(land.at(a, b, c)); if (m) out.push([a, b, c, m]); }
    if (!out.length) { const k = land.at(Math.floor(x), Math.floor(y), Math.floor(z)); return { got: 0, hard: k > 0 && k !== P.WATER }; } const list = out.map(p => p.slice(0, 3));
    for (const [a, b, c, m] of out) { take(a, b, c); const n = 8 * S ** 3 * (KEEP[m] ?? keep); for (let i = 0; i < n; i++) matter.add((a + Math.random()) * S, (b + Math.random()) * S, (c + Math.random()) * S, M[m], jitter(2.4) * S, (1 + Math.random() * 2.2) * S, jitter(2.4) * S, HEAT[m] ?? 20); }
    let wet = 0; for (const [a, b, c] of out) for (const [u, v, w] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]]) { const q = [a + u, b + v, c + w]; if (wet > 5 || land.at(...q) !== P.WATER) continue; take(...q); list.push(q); matter.fill([q[0], q[1], q[2], q[0] + 1, q[1] + .92, q[2] + 1], M.water, 15); wet++; } // берег прокопан: вода оттуда настоящая
    tell(list); return { got: out.length, hard: false };
  };
  me.at = (x, y, z) => land ? land.at(x, y, z) : 0; me.edit = list => { for (const [x, y, z, t] of list) { const i = id(x, y, z); log.push([i, land.map[i]]); land.map[i] = t; } tell(list.map(p => p.slice(0, 3))); }; me.forget = () => { log.length = 0; }; // двери, колючки, плиты моста
  me.meta = () => log.length; me.setMeta = n => { if (!land || log.length <= n) return; const list = []; while (log.length > n) { const [i, was] = log.pop(); land.map[i] = was; list.push(spot(i)); } tell(list); };
  me.reset = () => me.setMeta(0);
  return me;
}
