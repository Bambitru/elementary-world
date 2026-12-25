// Карта блоков, по которой ездит окно физики. Остров этапа размером с само окно, большая песочница во много раз больше
export function landOf(map, size, more = {}) {
  const [W, H, D] = size, at = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D ? map[x + W * (y + H * z)] : 0;
  return { map, size, at, big: false, top(x, z) { for (let y = H - 1; y >= 0; y--) if (at(x, y, z)) return y; return -1; }, ...more };
}
