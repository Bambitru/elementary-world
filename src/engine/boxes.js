// Собрать кубики в коробки: сначала тянем вдоль x, потом z, потом y. Из коробок сложены земля и обломки.
// Воксельные формы Rapier 0.21 брать нельзя: шар, скатившийся через край, роняет весь движок
export function boxesOf(n, m, k, has) {
  const used = new Uint8Array(n * m * k), id = (x, y, z) => x + n * (y + m * z), free = (x, y, z) => has(x, y, z) && !used[id(x, y, z)], out = [];
  for (let y = 0; y < m; y++) for (let z = 0; z < k; z++) for (let x = 0; x < n; x++) {
    if (!free(x, y, z)) continue; let X = x, Y = y, Z = z;
    const row = (b, c) => { for (let a = x; a <= X; a++) if (!free(a, b, c)) return false; return true; }, slab = b => { for (let c = z; c <= Z; c++) if (!row(b, c)) return false; return true; };
    while (X + 1 < n && free(X + 1, y, z)) X++; while (Z + 1 < k && row(y, Z + 1)) Z++; while (Y + 1 < m && slab(Y + 1)) Y++;
    for (let c = z; c <= Z; c++) for (let b = y; b <= Y; b++) for (let a = x; a <= X; a++) used[id(a, b, c)] = 1;
    out.push([x, y, z, X + 1, Y + 1, Z + 1]);
  }
  return out;
}
