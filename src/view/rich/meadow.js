// Трава и листва большой страны. Живут только вокруг камеры: лоскутами 16×16, у каждого своё место в общем буфере.
// За кадр сажаем не больше одного-двух лоскутов, чтобы полёт не дёргался
import { decorOf } from './decor.js';

export const REACH = 30, PATCH = 16; // докуда растёт трава и сторона лоскута, в блоках
const SLOTS = 25, FULL = 7000, ITEM = 16;

export function createMeadow({ stage, land, rich, make, write }) {
  const buffer = make(SLOTS * FULL * ITEM * 4), slots = new Array(SLOTS).fill(null), me = { buffer, groups: slots }, [W, , D] = land.size;
  const far = (k, x, z) => Math.hypot(Math.max(k.x0 - x, x - k.x0 - PATCH, 0), Math.max(k.z0 - z, z - k.z0 - PATCH, 0));
  const plant = (i, x0, z0) => { const d = decorOf(stage, land, rich, [x0, Math.min(W, x0 + PATCH), z0, Math.min(D, z0 + PATCH)]), still = Math.min(d.still, FULL), blades = Math.min(d.blades, FULL - still); write(buffer, d.data.subarray(0, still * ITEM), i * FULL * ITEM * 4); if (blades) write(buffer, d.data.subarray(d.still * ITEM, (d.still + blades) * ITEM), (i * FULL + still) * ITEM * 4); slots[i] = { x0, z0, first: i * FULL, still, blades, box: [x0, 0, z0, x0 + PATCH, land.size[1], z0 + PATCH] }; };
  me.around = (x, z, most = 1) => { // сколько лоскутов посажено за этот раз
    const want = []; for (let c = Math.max(0, Math.floor((z - REACH) / PATCH)); c * PATCH < Math.min(D, z + REACH); c++) for (let a = Math.max(0, Math.floor((x - REACH) / PATCH)); a * PATCH < Math.min(W, x + REACH); a++) { const k = { x0: a * PATCH, z0: c * PATCH }, d = far(k, x, z); if (d < REACH && !slots.some(s => s && s.x0 === k.x0 && s.z0 === k.z0)) want.push([d, k]); }
    want.sort((p, q) => p[0] - q[0]); let n = 0; for (const [d, k] of want.slice(0, most)) { let i = slots.indexOf(null); if (i < 0) { let worst = d; slots.forEach((s, j) => { const e = far(s, x, z); if (e > worst) { worst = e; i = j; } }); } if (i < 0) break; plant(i, k.x0, k.z0); n++; } return n;
  };
  me.touch = list => slots.forEach((s, i) => { if (s && list.some(([x, , z]) => x >= s.x0 - 1 && x <= s.x0 + PATCH && z >= s.z0 - 1 && z <= s.z0 + PATCH)) plant(i, s.x0, s.z0); }); // блоки изменились: сколько бы их ни было, лоскут сажаем заново один раз
  return me;
}
