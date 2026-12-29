// Видимые грани блоков, по 12 байт на грань: место, сторона и далёкая тень; плитка, выпуклые рёбра, тень в углах, оттенок; вид блока.
// Сетка нарезана кусками 16×16, чтобы не рисовать то, чего не видно, и перестраивать только изменённое
import { T } from '../stages/blocks.js';
import { P as INK } from '../world/paint.js';
import { TILES } from './rich/tiles.js';
import { WIRES } from '../engine/wgsl/power.js';

export const CHUNK = 16;
export const FACE_BUF = [{ arrayStride: 12, stepMode: 'instance', attributes: [{ shaderLocation: 0, offset: 0, format: 'uint32' }, { shaderLocation: 1, offset: 4, format: 'uint32' }, { shaderLocation: 2, offset: 8, format: 'uint32' }] },
  { arrayStride: 0, stepMode: 'instance', attributes: [{ shaderLocation: 3, offset: 0, format: 'float32x4' }] }]; // второй буфер один на кусок: сколько секунд он уже падает, где его западный край и низ
const dice = (x, y, z, f) => { let h = Math.imul(x * 73856093 ^ y * 19349663 ^ z * 83492791 ^ f * 7129, 2246822519); h = Math.imul(h ^ h >>> 13, 3266489917); return (h ^ h >>> 16) >>> 0; };
function tileName(kind, axis, y, covered) {
  const top = axis === 1;
  switch (kind) {
    case T.GRASS: return top ? 'grassTop' : covered ? 'dirt' : 'grassSide'; case T.SNOW: return top ? 'snowTop' : covered ? 'dirt' : 'snowSide'; case T.DIRT: return 'dirt';
    case T.STONE: return y > 3 ? top ? 'brickTop' : 'brick' : 'stone'; case T.SANDSTONE: return top ? 'sandstoneTop' : 'sandstone'; case T.FROST: return top ? 'frostTop' : 'frost'; case T.ASH: return 'ash'; case T.MAGMA: return 'magma';
    case T.PAD: return top ? 'pad' : 'sandstone'; case T.TRUNK: return top ? 'rings' : 'bark'; case T.LEAF: return 'leaf'; case T.SPRUCE: return top ? 'snowTop' : 'spruce'; case T.METAL: return 'metal'; case T.DUNE: return 'dune'; case T.PLANK: return 'plank'; default: return TILES['paint' + kind] ? 'paint' + kind : 'stone';
  }
}
const tileCache = new Map(), tileOf = (kind, axis, y, covered) => { const key = kind * 16 + (axis === 1 ? 8 : 0) + (y > 3 ? 4 : 0) + (covered ? 2 : 0); let t = tileCache.get(key); if (!t) tileCache.set(key, t = TILES[tileName(kind, axis, y, covered)]); return t; };

const ORDER = [2, 1, 3, 0, 4, 5]; // порядок сторон в куске: −y −x +x +y +z −z, так соседние чаще видны вместе
export function facing({ runs, box: [x0, y0, z0, x1, y1, z1] }, [x, y, z]) { // какие подряд лежащие грани могут смотреть на глаз: [[первая, сколько]]
  const on = [y < y1, x < x1, x > x0, y > y0, z > z0, z < z1], out = []; for (let k = 0; k < 6; k++) { const a = runs[k], b = runs[k + 1]; if (!on[k] || a === b) continue; const last = out[out.length - 1]; if (last && a - last[1] < 48) last[1] = b; else out.push([a, b]); } return out.map(([a, b]) => [a, b - a]);
}
// Стороны: +x −x +y −y +z −z; вдоль плитки идут оси: вправо и вверх
const N = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], A = [[0, 0, 1], [0, 0, 1], [1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0]], B = [[0, 1, 0], [0, 1, 0], [0, 0, 1], [0, 0, 1], [0, 1, 0], [0, 1, 0]];
// Тень от солнца для всей страны разом: для каждого столбца высота, выше которой светло. Идём от солнца, тень спускается по лучу
export function sunHeights({ map, size: [W, H, D] }, sun) {
  const high = new Float32Array(W * D), out = new Float32Array(W * D); for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { let y = H - 1; while (y >= 0 && !map[x + W * (y + H * z)]) y--; high[x + W * z] = y + 1; }
  const [a, y, c] = sun, alongX = Math.abs(a) >= Math.abs(c), main = alongX ? a : c, side = alongX ? c / Math.abs(a) : a / Math.abs(c), dir = main > 0 ? 1 : -1, drop = y / Math.abs(main), M = alongX ? W : D, N = alongX ? D : W, id = (m, n) => alongX ? m + W * n : n + W * m;
  for (let i = 1; i < M; i++) { const m = dir > 0 ? M - 1 - i : i, q = m + dir; for (let n = 0; n < N; n++) { const p = n + side, k = Math.floor(p), f = p - k, v = j => { if (j < 0 || j >= N) return 0; const e = id(q, j); return Math.max(high[e], out[e]); }; out[id(m, n)] = v(k) * (1 - f) + v(k + 1) * f - drop; } }
  return { high, low: out };
}
export function facesOf({ map, size: [W, H, D], sills = null }, [x0, x1, z0, z1] = [0, W, 0, D], shade = null, all = false) { // sills: блоки, у которых верх виден и под стеной: в лабиринте стены перед шаром тают. all: у каждого блока все шесть сторон, кусок сейчас рассыплется
  const lit = (x, y, z, f) => { if (!shade) return 15; if (f === 3) return 0; const u = x + N[f][0], v = z + N[f][2]; if (u < 0 || v < 0 || u >= W || v >= D) return 15; const e = u + W * v; if (shade.high[e] > y + 1.01) return 0; return Math.round(15 * Math.max(0, Math.min(1, (y + (f === 2 ? 1 : .5) - shade.low[e]) / 1.4 + .5))); };
  const clear = new Uint8Array(256); clear[0] = clear[T.GLASS] = 1; clear[INK.WATER] = 2; // 1 не рисуем, 2 рисуем, но сквозь неё видно соседей
  const arms = (x, y, z) => { const on = (a, c) => a >= 0 && c >= 0 && a < W && c < D && (!map[a + W * (y + H * c)] || WIRES.includes(map[a + W * (y + H * c)])); return (on(x - 1, z) ? 1 : 0) | (on(x + 1, z) ? 2 : 0) | (on(x, z - 1) ? 4 : 0) | (on(x, z + 1) ? 8 : 0); }; // к каким соседям тянется провод: к тем, что проводят, и до края ямы
  const X = W, Y = W * H, solid = (x, y, z) => !all && x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D && !clear[map[x + X * y + Y * z]]; let out = new Uint32Array(6000), n = 0, lo = H, hi = 0;
  for (let z = z0; z < z1; z++) for (let y = 0; y < H; y++) for (let x = x0, i = x0 + X * y + Y * z; x < x1; x++, i++) {
    const kind = map[i], lake = kind === INK.WATER; if (clear[kind] === 1) continue;
    for (let f = 0; f < 6; f++) {
      const [a, b, c] = N[f], ux = x + a, uy = y + b, uz = z + c; if (solid(ux, uy, uz) && !(f === 2 && sills && sills[kind]) || lake && ux >= 0 && uz >= 0 && ux < W && uz < D && uy < H && map[ux + X * uy + Y * uz] === INK.WATER) continue; const p = A[f], q = B[f], [first, many] = tileOf(kind, f >> 1, y, solid(x, y + 1, z)), h = dice(x, y, z, f);
      const l = solid(ux - p[0], uy - p[1], uz - p[2]), r = solid(ux + p[0], uy + p[1], uz + p[2]), d = solid(ux - q[0], uy - q[1], uz - q[2]), u = solid(ux + q[0], uy + q[1], uz + q[2]); let word = first + (kind === INK.WIRE ? f === 2 ? arms(x, y, z) : 0 : h % many);
      if (!l && !solid(x - p[0], y - p[1], z - p[2])) word |= 256; if (!r && !solid(x + p[0], y + p[1], z + p[2])) word |= 512; if (!d && !solid(x - q[0], y - q[1], z - q[2])) word |= 1024; if (!u && !solid(x + q[0], y + q[1], z + q[2])) word |= 2048;
      const corner = (s, t, i, j) => s && t ? 0 : 3 - s - t - solid(ux + p[0] * i + q[0] * j, uy + p[1] * i + q[1] * j, uz + p[2] * i + q[2] * j); word |= corner(l, d, -1, -1) << 12 | corner(r, d, 1, -1) << 14 | corner(l, u, -1, 1) << 16 | corner(r, u, 1, 1) << 18;
      if (n + 3 > out.length) { const big = new Uint32Array(out.length * 2); big.set(out); out = big; } out[n++] = (x | y << 9 | z << 16 | f << 25 | lit(x, y, z, f) << 28) >>> 0; out[n++] = (word | (h >>> 8 & 255) << 20) >>> 0; out[n++] = kind; if (y < lo) lo = y; if (y + 1 > hi) hi = y + 1;
    }
  }
  const runs = [0, 0, 0, 0, 0, 0, 0], data = new Uint32Array(n), side = i => ORDER[out[i] >>> 25 & 7]; for (let i = 0; i < n; i += 3) runs[side(i) + 1]++; for (let k = 0; k < 6; k++) runs[k + 1] += runs[k]; const next = runs.slice(); // грани одной стороны лежат подряд, чтобы не рисовать те, что смотрят от нас
  for (let i = 0; i < n; i += 3) { const j = next[side(i)]++ * 3; data[j] = out[i]; data[j + 1] = out[i + 1]; data[j + 2] = out[i + 2]; }
  return { data, count: n / 3, runs, box: [x0, Math.min(lo, hi), z0, x1, hi, z1] };
}

export const faceWGSL = `const LAKE=${INK.WATER}u;
fn tumble(p:vec3f,a:u32,fall:vec4f)->vec3f{ // пройденный кусок рассыпается: каждый блок падает в свой черёд, с запада на восток, и тает
  if(fall.x<=0.0){return p;} let q=vec3f(f32(a&511u),f32((a>>9u)&127u),f32((a>>16u)&511u)); let h=fract(sin(dot(q,vec3f(12.9898,78.233,37.719)))*43758.5453); let d=max(0.0,fall.x-h*0.8-(q.x-fall.y)*0.055-max(0.0,q.y-fall.z)*0.05);
  return q+0.5+(p-q-0.5)*max(0.0,1.0-d*0.42)+vec3f(h-0.5,0.0,fract(h*7.0)-0.5)*d*2.0-vec3f(0.0,10.0*d*d,0.0);
}
fn sink(p:vec3f,a:u32,kind:u32)->vec3f{ return select(p,p-vec3f(0.0,0.14,0.0),kind==LAKE&&p.y>f32((a>>9u)&127u)+0.5); } // вода чуть ниже берегов
fn facePos(vi:u32,a:u32,uv:ptr<function,vec2f>,n:ptr<function,vec3f>)->vec3f{ // угол грани в блоках
  let k=vi%6u; let c=vec2f(f32(k==1u||k==4u||k==5u),f32(k==2u||k==3u||k==5u)); let f=(a>>25u)&7u; let ax=f>>1u; var p=vec3f(f32(a&511u),f32((a>>9u)&127u),f32((a>>16u)&511u)); *uv=c;
  var m=vec3f(0.0); m[ax]=select(1.0,-1.0,(f&1u)==1u); *n=m; if((f&1u)==0u){ p[ax]+=1.0; } if(ax==0u){ p+=vec3f(0.0,c.y,c.x); } else if(ax==1u){ p+=vec3f(c.x,0.0,c.y); } else { p+=vec3f(c.x,c.y,0.0); } return p;
}
`;

// Земля на видеокарте: куски со своими буферами. ask(кусок) говорит, виден ли он
export function createFaces(dev, buffer) {
  let chunks = [], land = null, sun = null, shade = null; const U = GPUBufferUsage, still = buffer(16, U.VERTEX | U.COPY_DST), me = { get count() { return chunks.reduce((a, c) => a + c.count, 0); } };
  const span = k => [k * CHUNK, Math.min((k + 1) * CHUNK, 1e9)], build = (c, all) => { if (c.fall && !all) return; const f = facesOf(land, c.area, shade, all); c.count = f.count; c.box = f.box; c.runs = f.runs; if (!c.buf || c.buf.size < f.data.byteLength) { if (c.buf) c.buf.destroy(); c.buf = buffer(Math.max(48, Math.ceil(f.data.byteLength * (land.big ? 1.15 : 1))), U.VERTEX | U.COPY_DST); } if (f.count) dev.queue.writeBuffer(c.buf, 0, f.data); };
  me.set = (l, to) => { if (l === land && me.count) return; for (const c of chunks) { c.buf.destroy(); if (c.fall) c.fall.buf.destroy(); } land = l; sun = to; shade = land.big && sun ? sunHeights(land, sun) : null; chunks = []; const [W, , D] = l.size; for (let z = 0; z < D; z += CHUNK) for (let x = 0; x < W; x += CHUNK) { const c = { area: [x, Math.min(W, x + CHUNK), z, Math.min(D, z + CHUNK)], buf: null, count: 0 }; build(c); chunks.push(c); } };
  me.touch = (x, z) => { if (shade) { const [W, H] = land.size; let y = H - 1; while (y >= 0 && !land.map[x + W * (y + H * z)]) y--; shade.high[x + W * z] = y + 1; } for (const c of chunks) if (x >= c.area[0] - 1 && x <= c.area[1] && z >= c.area[2] - 1 && z <= c.area[3]) c.stale = true; }; me.refresh = () => { for (const c of chunks) if (c.stale) { c.stale = false; build(c); } }; // после раскопок
  me.tumble = (x, z) => { const c = chunks.find(q => q.area[0] === x && q.area[2] === z); if (!c || c.fall) return false; build(c, true); c.open = false; let low = 1e9, glass = false; for (let y = 0; y < land.size[1]; y++) for (let a = x; a < x + CHUNK; a++) for (let b = z; b < z + CHUNK; b++) { const k = land.map[a + land.size[0] * (y + land.size[1] * b)]; if (k && low > 1e8) low = y; if (k === T.GLASS) glass = true; } c.fall = { t: 0, low, buf: buffer(16, U.VERTEX | U.COPY_DST) }; c.box = [c.box[0], -80, c.box[2], c.box[3], c.box[4], c.box[5]]; return glass; }; // ответ: были ли там стёкла
  me.step = dt => { for (const c of chunks) { const f = c.fall; if (!f) continue; if (!f.t) { for (const n of chunks) if (n !== c && !n.fall && n.area[1] >= c.area[0] && n.area[0] <= c.area[1] && n.area[3] >= c.area[2] && n.area[2] <= c.area[3]) n.open = true; } f.t += dt; if (f.t > 4.4) { f.buf.destroy(); c.fall = null; build(c); } else dev.queue.writeBuffer(f.buf, 0, new Float32Array([f.t, c.area[0], f.low, 0])); } const n = chunks.find(c => c.open && !c.fall); if (n) { n.open = false; build(n); } }; // соседям открываются бока, по одному за кадр, чтобы полёт не дёргался; упавшее исчезает
  me.draw = (r, ask, eye) => { for (const c of chunks) if (c.count && (!ask || ask(c.box))) { r.setVertexBuffer(0, c.buf); r.setVertexBuffer(1, c.fall ? c.fall.buf : still); if (eye && !c.fall) for (const [a, n] of facing(c, eye)) r.draw(6, n, 0, a); else r.draw(6, c.count); } }; // eye: глаз в блоках, для тени от солнца его нет
  return me;
}
// Виден ли ящик из блоков через матрицу вида (матрица в клетках окна, org начало окна в блоках)
export function seer(M, S, org) {
  return ([x0, y0, z0, x1, y1, z1]) => { let out = 63; for (let i = 0; i < 8 && out; i++) { const x = ((i & 1 ? x1 : x0) - org[0]) * S, y = ((i & 2 ? y1 : y0) - org[1]) * S, z = ((i & 4 ? z1 : z0) - org[2]) * S, X = M[0] * x + M[4] * y + M[8] * z + M[12], Y = M[1] * x + M[5] * y + M[9] * z + M[13], Z = M[2] * x + M[6] * y + M[10] * z + M[14], w = M[3] * x + M[7] * y + M[11] * z + M[15]; out &= (X < -w ? 1 : 0) | (X > w ? 2 : 0) | (Y < -w ? 4 : 0) | (Y > w ? 8 : 0) | (Z < 0 ? 16 : 0) | (Z > w ? 32 : 0); } return !out; };
}
