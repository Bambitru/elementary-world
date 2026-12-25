// Карта страны сверху: цвет верхнего блока и лёгкая тень от рельефа. Рисуется из самих блоков, поэтому всегда верна
import { PAINT } from './paint.js';
import { T } from '../stages/blocks.js';

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), COLOR = { [T.GRASS]: '#63b247', [T.DIRT]: '#7c5639', [T.STONE]: '#868a95', [T.MAGMA]: '#ff7a1a', [T.SANDSTONE]: '#e0bc7d', [T.SNOW]: '#eef6fd', [T.LEAF]: '#469c37', [T.TRUNK]: '#62432b', [T.SPRUCE]: '#2b7455', [T.DUNE]: '#e8c98a', [T.PLANK]: '#b98a55', [T.METAL]: '#646c7c' };
export function chartOf({ map, size: [W, H, D] }, sky = [74, 134, 178]) { // RGBA, один блок это одна точка
  const color = []; for (const [k, v] of Object.entries(COLOR)) color[k] = rgb(v); for (const p of PAINT) color[p.id] = rgb(p.color); const high = new Int16Array(W * D).fill(-1), out = new Uint8ClampedArray(W * D * 4);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { let y = H - 1; while (y >= 0 && !map[x + W * (y + H * z)]) y--; high[x + W * z] = y; }
  const h = (x, z) => high[Math.max(0, Math.min(W - 1, x)) + W * Math.max(0, Math.min(D - 1, z))];
  for (let z = 0, i = 0; z < D; z++) for (let x = 0; x < W; x++, i += 4) { const y = high[x + W * z]; if (y < 0) { out.set([...sky, 0], i); continue; } const c = color[map[x + W * (y + H * z)]] || [150, 150, 150], slope = h(x, z) * 2 - h(x - 1, z) - h(x, z - 1), k = Math.max(.55, Math.min(1.35, 1 + slope * .07 + (y - 18) * .003)); out.set([c[0] * k, c[1] * k, c[2] * k, 255], i); }
  return { data: out, w: W, h: D };
}
