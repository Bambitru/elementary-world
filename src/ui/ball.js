// Шар в наряде на обычном холсте: для «Примерочной». Кубики те же, что в игре, смотрим чуть сверху, шар поворачивается
import { paintSkin } from '../skins.js';

const N = 12, made = new Map(), TILT = .42;
function cubes(skin) { // цвета кубиков, внутри шара
  let a = made.get(skin.id); if (a) return a; a = new Array(N ** 3).fill(null); for (let k = 0, z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, k++) if (Math.hypot(x + .5 - N / 2, y + .5 - N / 2, z + .5 - N / 2) <= N / 2) a[k] = paintSkin(skin, x, y, z, N); made.set(skin.id, a); return a;
}
export function drawBall(canvas, skin, yaw, { size = 52, shut = false } = {}) {
  if (canvas.width !== size) canvas.width = canvas.height = size; const g = canvas.getContext('2d'), img = g.createImageData(size, size), a = cubes(skin), cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(TILT), st = Math.sin(TILT);
  const f = [-sy * ct, -st, -cy * ct], r = [cy, 0, -sy], u = [-sy * st, ct, -cy * st], inv = f.map(v => Math.abs(1 / (v || 1e-9))), step = f.map(v => v > 0 ? 1 : -1), metal = skin.look.metal || 0, glow = skin.look.glow || 0; // смотрим вдоль f, r вправо, u вверх
  for (let j = 0, k = 0; j < size; j++) for (let i = 0; i < size; i++, k += 4) {
    const sx = (i + .5 - size / 2) / size * (N + 1.4), sw = (size / 2 - j - .5) / size * (N + 1.4); if (sx * sx + sw * sw > (N / 2 + .9) ** 2) continue; const o = [0, 1, 2].map(q => N / 2 + r[q] * sx + u[q] * sw - f[q] * (N * .9)), p = o.map(Math.floor), t = p.map((v, q) => (f[q] > 0 ? v + 1 - o[q] : o[q] - v) * inv[q]); let ax = 1, c = null;
    for (let n = 0; n < 64 && !c; n++) { if (p[0] >= 0 && p[1] >= 0 && p[2] >= 0 && p[0] < N && p[1] < N && p[2] < N) c = a[p[0] + N * (p[1] + N * p[2])]; if (c) break; ax = t[0] < t[1] && t[0] < t[2] ? 0 : t[1] < t[2] ? 1 : 2; t[ax] += inv[ax]; p[ax] += step[ax]; } if (!c) continue;
    const d = [p[0] + .5 - N / 2, p[1] + .5 - N / 2, p[2] + .5 - N / 2], l = Math.hypot(...d), side = ax === 1 ? 1.06 : ax === 0 ? .84 : .74, sun = (d[1] * .75 + (d[0] * r[0] + d[2] * r[2]) * -.45 - (d[0] * f[0] + d[1] * f[1] + d[2] * f[2]) * .35) / l, hot = glow && c[0] > 200 ? 1.15 : side * (.80 + .28 * sun) + (metal ? Math.max(0, sun - .72) * 1.6 : skin.look.gloss > .5 ? Math.max(0, sun - .86) * 1.4 : 0), grey = (c[0] + c[1] + c[2]) / 3;
    for (let q = 0; q < 3; q++) img.data[k + q] = shut ? 34 + grey * .16 + (q === 2 ? 14 : 0) : Math.min(255, c[q] * hot); img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}
