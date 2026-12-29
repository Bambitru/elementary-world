// Куда встанет ноша в руке: место, где предмет стоит на земле, а точка, за которую его держат, лежит ровно на луче курсора. Всё решают курсор и земля, поэтому ноша не дрожит
import { T } from '../stages/blocks.js';

const SKIN = .03, SLIDE = 1.6, EDGE = .35; // на столько подошва уже предмета: иначе она цепляла бы стенку, вдоль которой едет; на столько отступаем от стены к камере, если место занято; на столько края ямки могут быть дальше подошвы

// Все такие места на луче, от ближнего к камере до дальнего: [x, на какой высоте, z, стоит ли на предмете]. На стенке и за ней точка хвата видна в одном и том же месте экрана, поэтому мест бывает несколько
// land: карта блоков; eye, dir: луч; grip: место хвата от середины подошвы [x, вверх, z]; half: полширины предмета; boxes: предметы, на которые можно встать, [x, z, полширины, верх]
export function restingPlaces(land, eye, dir, grip, half, boxes = [], far = 140) {
  if (dir[1] >= -.02) return []; const r = half - SKIN, e = r + EDGE, m = half / 2 /* опора должна быть и под серединой, а не под одним краешком */, at = (x, y, z) => { const k = land.at(Math.floor(x), Math.floor(y), Math.floor(z)); return !!k && k !== T.GLASS; }, side = [[0, 0], [-r, -r], [-r, r], [r, -r], [r, r]], sole = t => [0, 1, 2].map(i => eye[i] + dir[i] * t - grip[i]), when = y => (y + grip[1] - eye[1]) / dir[1];
  const over = ([X, Z, w], x, z) => Math.abs(x - X) < r + w && Math.abs(z - Z) < r + w, hits = (x, z, y0, y1) => side.some(([i, j]) => at(x + i, y0, z + j) || at(x + i, y1, z + j)) || boxes.some(b => y0 < b[3] && y1 > b[3] - b[2] * 2 && over(b, x, z));
  const place = (x, y, z) => { if (hits(x, z, y + .02, y + half * 2 - .1)) return null; const u = y - .02; if (side.some(([i, j]) => at(x + Math.sign(i) * m, u, z + Math.sign(j) * m)) || at(x - e, u, z) && at(x + e, u, z) || at(x, u, z - e) && at(x, u, z + e)) return [x, y, z, false]; return boxes.some(b => Math.abs(b[3] - y) < .02 && over(b, x, z)) ? [x, y, z, true] : null; }; // ямка не шире предмета тоже опора: над ней он и встанет, а уж потом провалится
  let seen = Math.max(0, (land.size[1] - eye[1]) / dir[1]); while (seen < far && eye[1] + dir[1] * seen > 0 && !at(eye[0] + dir[0] * seen, eye[1] + dir[1] * seen, eye[2] + dir[2] * seen)) seen += .05; // дальше этого места курсор не видит
  const tops = [...new Set([...Array.from({ length: land.size[1] + 1 }, (_, i) => i), ...boxes.map(b => b[3])])].sort((a, b) => b - a), l = Math.hypot(dir[0], dir[2]) || 1, out = [];
  for (const y of tops) { const t = when(y); if (t < 0 || t > seen + .06) continue; const [x, , z] = sole(t), p = place(x, y, z); if (p) out.push(p); } if (out.length) return out;
  let best = null, least = 1e9; for (const y of tops) { const t = when(y); if (t < 0 || t > seen - SLIDE / dir[1]) continue; const [x, , z] = sole(t); for (let s = .02; s < Math.min(SLIDE, least); s += .04) { const p = place(x - dir[0] / l * s, y, z - dir[2] / l * s); if (p) { best = p; least = s; break; } } } return best ? [best] : []; // курсор на самой стене: ноша стоит перед ней
}

// Какое из них: лежала на предмете, там и остаётся; после взмаха ложится сверху; а так едет туда, куда смотрит курсор, то есть по дальнему
export const chosen = (list, [x, y, z], flies) => list.find(p => p[3] && Math.hypot(p[0] - x, p[2] - z) < .7 && Math.abs(p[1] - y) < .6) || list[flies ? 0 : list.length - 1] || null;
