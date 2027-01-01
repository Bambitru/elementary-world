// Шар в наряде на обычном холсте: для «Примерочной». Раскраска та же, что в игре, смотрим чуть сверху, шар поворачивается
import { paintMap } from '../view/balls.js';

const made = new Map(), TILT = .42, PAD = .94;
const sheet = (skin, W) => { const k = skin.id + W; let a = made.get(k); if (!a) made.set(k, a = paintMap(skin, W, W / 2)); return a; }; // развёртка наряда: на карточках мельче, чтобы примерочная открывалась сразу
function look(a, W, x, y, z, out) { // цвет и рельеф по направлению из середины, между точками развёртки плавно
  const H = W / 2, u = (Math.atan2(z, x) / Math.PI / 2 + .5) * W - .5, v = Math.max(0, Math.min(H - 1.001, (.5 - Math.asin(Math.max(-1, Math.min(1, y))) / Math.PI) * H - .5)), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, l = (i + W) % W, r = (l + 1) % W, p = (l + j * W) * 4, q = (r + j * W) * 4, d = W * 4;
  for (let k = 0; k < 4; k++) out[k] = (a[p + k] * (1 - s) + a[q + k] * s) * (1 - t) + (a[p + d + k] * (1 - s) + a[q + d + k] * s) * t; return out;
}
export function drawBall(canvas, skin, yaw, { size = 52, shut = false } = {}) {
  if (canvas.width !== size) canvas.width = canvas.height = size; const g = canvas.getContext('2d'), img = g.createImageData(size, size), W = size > 80 ? 192 : 96, a = sheet(skin, W), cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(TILT), st = Math.sin(TILT), R = size / 2 * PAD, c = [0, 0, 0, 0], near = [0, 0, 0, 0];
  const f = [-sy * ct, -st, -cy * ct], r = [cy, 0, -sy], u = [-sy * st, ct, -cy * st], { metal = 0, glow = 0, gloss = .2, bump = 0 } = skin.look; // смотрим вдоль f, r вправо, u вверх
  for (let j = 0, k = 0; j < size; j++) for (let i = 0; i < size; i++, k += 4) {
    const X = (i + .5 - size / 2) / R, Y = (size / 2 - j - .5) / R, far = Math.hypot(X, Y), edge = Math.min(1, (1 - far) * R + .5); if (edge <= 0) continue; const Z = Math.sqrt(Math.max(0, 1 - X * X - Y * Y)), at = (x, y) => [0, 1, 2].map(q => r[q] * x + u[q] * y - f[q] * Z), d = at(X, Y); look(a, W, ...d, c); // край сглажен
    if (shut) { const grey = (c[0] + c[1] + c[2]) / 3; for (let q = 0; q < 3; q++) img.data[k + q] = (34 + grey * .16 + (q === 2 ? 14 : 0)) * (.7 + .3 * Z); img.data[k + 3] = 255 * edge; continue; }
    const e = .04, l = at(X - e * .6, Y + e * .8), n = Math.hypot(...l), dent = bump ? (c[3] - look(a, W, l[0] / n, l[1] / n, l[2] / n, near)[3]) / 255 * Math.min(1, bump * 20) : 0; // свет слева сверху: склон, обращённый к нему, светлее
    const sun = X * -.42 + Y * .72 + Z * .55 + dent * .5, hot = glow && c[0] > 200 ? 1.15 : .48 + .62 * Math.max(0, sun) + metal * .5 * Math.max(0, Math.sin(Y * 5 + 1)) * .5, shine = Math.max(0, X * -.24 + Y * .41 + Z * .88 + dent * .2) ** (10 + 70 * gloss) * gloss * 190;
    for (let q = 0; q < 3; q++) img.data[k + q] = Math.min(255, c[q] * hot + shine); img.data[k + 3] = 255 * edge;
  }
  g.putImageData(img, 0, 0);
}
