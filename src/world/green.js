// Деревья, кусты и цветники для большого мира. g: высота земли под корнем (первый свободный блок)
import { T } from '../stages/blocks.js';
import { P } from './paint.js';
import { hash } from './build.js';

export function plant(b, kind, x, z, g, s = 1) {
  const r = hash(x, z, 5), trunk = (h, t) => b.box(x, x, g, g + h - 1, z, z, t), ball = (cy, R, t, sq = 1) => b.round(x, z, R, Math.round(cy - R * sq), Math.round(cy + R * sq), (d, a, y) => d * d + ((y - cy) / sq) ** 2 <= R * R + .3 && !b.get(x + 0, 999, z) ? t : undefined);
  if (kind === 'round') { const h = 3 + Math.round(r * 2 * s), R = 1.6 + r * .9 * s; trunk(h, T.TRUNK); ball(g + h + R * .55, R, r > .5 ? P.FOLIAGE : T.LEAF, .85); }
  if (kind === 'ball') { const R = 1.5 * s + r * .5; trunk(2, T.TRUNK); ball(g + 2 + R * .7, R, P.HEDGE); } // стриженый шар
  if (kind === 'spruce') { const h = 6 + Math.round(r * 5 * s); trunk(h, P.TIMBER); for (let i = 1; i < h + 1; i++) { const R = Math.max(.3, (h + 1 - i) * .34 + (i % 2 ? .55 : 0)); b.round(x, z, R, g + i, g + i, d => d > .4 || i >= h ? P.PINE : undefined); } }
  if (kind === 'pine') { const h = 7 + Math.round(r * 4 * s); trunk(h, P.CLAY); for (const [dx, dy, dz, R] of [[0, h, 0, 1.9], [1, h - 2, 1, 1.5], [-1, h - 3, 0, 1.4]]) b.round(x + dx, z + dz, R, g + dy, g + dy, P.PINE); b.round(x, z, 1, g + h + 1, g + h + 1, P.PINE); }
  if (kind === 'cloud') { trunk(2, P.TIMBER); b.set(x + 1, g + 2, z, P.TIMBER); b.set(x + 1, g + 3, z, P.TIMBER); for (const [dx, dy, dz, R] of [[1, 4, 0, 1.6], [-1, 3, 1, 1.2], [2, 3, -1, 1.1]]) b.round(x + dx, z + dz, R, g + dy, g + dy, P.PINE); } // японская сосна
  if (kind === 'cherry') { const h = 3; trunk(h, P.TIMBER); ball(g + h + 1.4, 2 + r * .8 * s, P.CHERRY, .8); }
  if (kind === 'birch') { const h = 5 + Math.round(r * 3 * s); trunk(h, P.BIRCH); ball(g + h, 1.9 + r * .5, P.FOLIAGE, 1.25); }
  if (kind === 'olive') { trunk(2, P.TIMBER); ball(g + 2.8, 1.5 + r * .5, P.MOSS, .8); }
}
export function rows(b, kind, points, g, s) { points.forEach(([x, z]) => plant(b, kind, Math.round(x), Math.round(z), typeof g === 'function' ? g(Math.round(x), Math.round(z)) : g, s)); }
export const circle = (cx, cz, r, n, a0 = 0, a1 = Math.PI * 2, ox = 1, oz = 1) => Array.from({ length: n }, (_, i) => { const a = a0 + (a1 - a0) * i / (Math.abs(a1 - a0 - Math.PI * 2) < 1e-6 ? n : Math.max(1, n - 1)); return [cx + Math.cos(a) * r * ox, cz + Math.sin(a) * r * oz]; });
