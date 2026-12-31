// Дорога шара: узлы стоят на углах блоков, вокруг узла свободны четыре блока, поэтому шар в полтора блока проходит и стен не задевает.
// kind(x, z): 0 можно, 1 нельзя (стена, пропасть), 2 опасно (лава, яма), пока там не сделали дорогу
export function routeTo({ kind, from, to, brave = false, box }) { // → { path: [[x, z]…], short: насколько не доехали, risk: дорога дальше есть, но через опасное }
  const [x0, x1, z0, z1] = box, W = x1 - x0 + 1, D = z1 - z0 + 1, id = (x, z) => x - x0 + W * (z - z0), seen = new Map(), cell = (x, z) => { const k = x * 1000 + z; if (!seen.has(k)) seen.set(k, kind(x, z)); return seen.get(k); };
  const node = (x, z) => { let m = 0; for (const a of [-1, 0]) for (const c of [-1, 0]) { const k = cell(x + a, z + c); if (k === 1) return 1; if (k === 2) m = 2; } return m; };
  const inside = (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1, state = new Int8Array(W * D).fill(-1), st = (x, z) => { const i = id(x, z); return state[i] < 0 ? state[i] = node(x, z) : state[i]; };
  let s = null, near = 9; for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) { const x = Math.round(from[0]) + a, z = Math.round(from[1]) + c, d = Math.hypot(x - from[0], z - from[1]); if (inside(x, z) && st(x, z) !== 1 && d < near) { near = d; s = [x, z]; } }
  if (!s) return { path: [to], short: 0, risk: false, lost: true };
  const run = risky => { // обход в ширину с ценой: опасное очень дорого, поэтому объезд выгоднее
    const cost = new Float32Array(W * D).fill(1e9), back = new Int32Array(W * D).fill(-1), heap = [[0, ...s]]; cost[id(...s)] = 0;
    while (heap.length) { let b = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[b][0]) b = i; const [c, x, z] = heap[b]; heap[b] = heap[heap.length - 1]; heap.pop(); if (c > cost[id(x, z)]) continue; for (let a = -1; a <= 1; a++) for (let q = -1; q <= 1; q++) { if (!a && !q) continue; const X = x + a, Z = z + q; if (!inside(X, Z)) continue; const k = st(X, Z); if (k === 1 || k === 2 && !risky && st(x, z) !== 2 || a && q && (st(X, z) === 1 || st(x, Z) === 1)) continue; const n = c + Math.hypot(a, q) * (k === 2 ? 12 : 1); if (n < cost[id(X, Z)] - 1e-4) { cost[id(X, Z)] = n; back[id(X, Z)] = id(x, z); heap.push([n, X, Z]); } } }
    let best = id(...s), d = 1e9; for (let i = 0; i < W * D; i++) if (cost[i] < 1e9 && st(i % W + x0, Math.floor(i / W) + z0) !== 2) { const l = Math.hypot(i % W + x0 - to[0], Math.floor(i / W) + z0 - to[1]) + cost[i] * 1e-4; if (l < d) { d = l; best = i; } } const path = []; for (let i = best; i >= 0; i = back[i]) path.unshift([i % W + x0, Math.floor(i / W) + z0]); return { path, short: d };
  };
  const safe = run(false); if (safe.short < 1.3) return finish(safe, false); const far = run(true); if (far.short > safe.short - 1.2) return finish(safe, false); return brave ? finish(far, false) : finish(safe, true);
  function finish(r, risk) { // лишние углы убираем: едем прямо, пока видно следующий узел
    const see = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 3), k0 = st(Math.round(a[0]), Math.round(a[1])); for (let i = 1; i < n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n; for (const u of [-.72, .72]) for (const v of [-.72, .72]) { const k = cell(Math.floor(x + u), Math.floor(z + v)); if (k === 1 || k === 2 && k0 !== 2 && st(Math.round(b[0]), Math.round(b[1])) !== 2) return false; } } return true; };
    const p = r.path, out = [p[0]]; for (let i = 0; i < p.length - 1;) { let j = p.length - 1; while (j > i + 1 && !see(p[i], p[j])) j--; out.push(p[j]); i = j; } const last = out[out.length - 1]; if (r.short < .9 && see(last, to)) out.push(to); return { path: out, short: r.short, risk };
  }
}
