// Векторы массивами [x, y, z], положения и повороты объектами { x, y, z, w }, как у Rapier
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const norm3 = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const jitter = k => (Math.random() - .5) * k;

export const qconj = q => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
export function qmul(q, v) { // повернуть вектор
  const [x, y, z] = v, ix = q.w * x + q.y * z - q.z * y, iy = q.w * y + q.z * x - q.x * z, iz = q.w * z + q.x * y - q.y * x, iw = -q.x * x - q.y * y - q.z * z;
  return [ix * q.w + iw * -q.x + iy * -q.z - iz * -q.y, iy * q.w + iw * -q.y + iz * -q.x - ix * -q.z, iz * q.w + iw * -q.z + ix * -q.y - iy * -q.x];
}
// Положение между двумя: k = 0 первое, k = 1 второе
export function mixPose(a, b, k) {
  const s = a.q.x * b.q.x + a.q.y * b.q.y + a.q.z * b.q.z + a.q.w * b.q.w < 0 ? -1 : 1, m = (x, y) => x + (y - x) * k;
  const q = { x: m(a.q.x * s, b.q.x), y: m(a.q.y * s, b.q.y), z: m(a.q.z * s, b.q.z), w: m(a.q.w * s, b.q.w) }, l = Math.hypot(q.x, q.y, q.z, q.w) || 1;
  return { t: { x: m(a.t.x, b.t.x), y: m(a.t.y, b.t.y), z: m(a.t.z, b.t.z) }, q: { x: q.x / l, y: q.y / l, z: q.z / l, w: q.w / l } };
}
// Постоянная «случайность» для раскраски: одно и то же место всегда одного оттенка
const ease = v => v * v * (3 - 2 * v), lerp = (a, b, t) => a + (b - a) * t;
export const soft = (a, b, x) => ease(Math.max(0, Math.min(1, (x - a) / (b - a)))); // плавно от 0 до 1, пока x идёт от a к b
export function noise3(x, y, z) { // гладкий шум от 0 до 1, одна волна на единицу
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = ease(x - X), v = ease(y - Y), w = ease(z - Z), row = (b, c) => lerp(hash3(X, b, c), hash3(X + 1, b, c), u);
  return lerp(lerp(row(Y, Z), row(Y + 1, Z), v), lerp(row(Y, Z + 1), row(Y + 1, Z + 1), v), w);
}
export function hash3(x, y, z) {
  let n = Math.imul(x + 11, 73856093) ^ Math.imul(y + 7, 19349663) ^ Math.imul(z + 3, 83492791);
  n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296;
}
export const heapIn = ([x0, y0, z0, x1, y1, z1]) => (x, y, z) => Math.hypot((2 * x - x0 - x1) / (x1 - x0), (2 * z - z0 - z1) / (z1 - z0)) <= 1 - .72 * (y - y0) / (y1 - y0); // горка в этой коробке: внизу на всю ширину, вверху площадка поуже
