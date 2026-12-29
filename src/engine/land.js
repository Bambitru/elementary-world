// Карта блоков, по которой ездит окно физики. Остров этапа размером с само окно, большая песочница во много раз больше
export function landOf(map, size, more = {}) {
  const [W, H, D] = size, at = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D ? map[x + W * (y + H * z)] : 0;
  return { map, size, at, big: false, top(x, z) { for (let y = H - 1; y >= 0; y--) if (at(x, y, z)) return y; return -1; },
    floor(x, z, below = H) { // первый свободный блок над полом, который лежит не выше below: под крышей это пол, а не крыша; внутри горы выходим наверх
      let y = Math.max(0, Math.min(H - 1, Math.floor(below))); if (at(x, y, z)) { while (y < H && at(x, y, z)) y++; return y; } while (y >= 0 && !at(x, y, z)) y--; return y + 1;
    }, ...more };
}
