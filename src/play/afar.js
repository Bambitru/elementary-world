// Вещества, от которых окно физики уехало. Видеокарта держит только ближние, дальние ждут здесь и возвращаются вместе с окном.
// Список частей неизменный: лента перемотки помнит, каким он был. Часть появляется сразу при переезде, а кубики в неё приходят на кадр позже
import { GRAIN, GRAINS, bulkOf } from '../config.js';
const N = 5, FINE = 32, SHIFT = 256, WARM = 300; // чисел на кубик: место в долях клетки мира, номер вещества с размером, температура. Сдвиг, чтобы не было чисел меньше нуля

export const pack = list => { const a = new Uint16Array(list.length * N); list.forEach(([x, y, z, code, T], i) => a.set([(x + SHIFT) * FINE + .5, (y + SHIFT) * FINE + .5, (z + SHIFT) * FINE + .5, code, T + WARM + .5], i * N)); return a; };
export const unpack = a => Array.from({ length: a.length / N }, (_, i) => [a[i * N] / FINE - SHIFT, a[i * N + 1] / FINE - SHIFT, a[i * N + 2] / FINE - SHIFT, a[i * N + 3], a[i * N + 4] - WARM]);
export function rescale(a, from, to) { // сетка стала крупнее или мельче: то же вещество на том же месте, но другим числом кубиков
  if (from === to) return a; const k = to / from, out = []; for (const [x, y, z, code, T] of unpack(a)) { const size = bulkOf(code), j = () => (Math.random() - .5) * Math.cbrt(size) * .5 * k; if (size % 1) { for (let n = Math.floor(size * GRAINS * k ** 3 + Math.random()); n > 0; n--) out.push([x * k + j(), y * k + j(), z * k + j(), (code & 15) + GRAIN, T]); continue; } let n = Math.floor(size * k ** 3 + Math.random()); while (n > 0) { const m = Math.min(8, n); n -= m; out.push([x * k + j(), y * k + j(), z * k + j(), (code & 15) + 16 * (m - 1), T]); } } return pack(out);
}

export function join(parts) { // все части одной записью, чтобы положить на диск
  const list = parts.filter(p => p.cubes && p.cubes.length).map(p => p.cubes), all = new Uint16Array(list.reduce((a, b) => a + b.length, 0)); let k = 0; for (const b of list) { all.set(b, k); k += b.length; } return all;
}

export function createAfar({ near = 60, most = 150000 } = {}) { // near: ближе скольких блоков от середины окна кубики возвращаются
  const me = { parts: [], get count() { return me.parts.reduce((a, p) => a + (p.cubes ? p.cubes.length / N : 0), 0); } };
  me.leave = () => { const p = { cubes: null }; me.parts = [...me.parts, p]; return cubes => { p.cubes = cubes; }; }; // окно уезжает: место для кубиков, которые сейчас пришлёт видеокарта
  me.take = ([x, , z], S) => { // окно приехало: что теперь рядом
    const out = [], list = []; for (const p of me.parts) {
      if (!p.cubes) { list.push(p); continue; } const a = p.cubes, close = i => Math.max(Math.abs((a[i] / FINE - SHIFT) / S - x), Math.abs((a[i + 2] / FINE - SHIFT) / S - z)) < near, back = [], rest = []; for (let i = 0; i < a.length; i += N) (close(i) ? back : rest).push(i); if (!back.length) { if (a.length) list.push(p); continue; }
      const part = l => { const b = new Uint16Array(l.length * N); l.forEach((i, k) => b.set(a.subarray(i, i + N), k * N)); return b; }; out.push(part(back)); if (rest.length) list.push({ cubes: part(rest) });
    }
    if (!out.length) { if (list.length < me.parts.length) me.parts = list; return new Uint16Array(0); } me.parts = list; const all = new Uint16Array(out.reduce((a, b) => a + b.length, 0)); let k = 0; for (const b of out) { all.set(b, k); k += b.length; } return all;
  };
  me.trim = () => { let n = 0; me.parts = me.parts.toReversed().filter(p => !p.cubes || (n += p.cubes.length / N) <= most).toReversed(); }; // слишком много: забываем то, что оставили раньше всего
  me.load = (all, from, to) => { me.parts = all && all.length ? [{ cubes: rescale(all, from, to) }] : []; };
  return me;
}
