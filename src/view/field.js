// Силовое поле: светящиеся стенки вокруг места, внутри которого можно лить и сыпать. Тут форма и краска, рисуют её оба художника
import { T } from '../stages/blocks.js';

export const FIELD_BUF = [{ arrayStride: 48, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x4' }, { shaderLocation: 2, offset: 28, format: 'float32x4' }, { shaderLocation: 3, offset: 44, format: 'float32' }] }];
const FLOATS = 12, SIDES = 72, LOW = 1.5; export const FIELD_BYTES = SIDES * 6 * FLOATS * 4; // LOW: насколько поле уходит вниз там, где под ним пропасть

// P: откуда разрешено лить (stage.pour), wide: половина ширины струи, at: какой блок земли в этом месте.
// Возвращает коробку и её стенки, порезанные по блокам: у каждого куска своя высота земли
export function fieldOf(P, wide, at) {
  const r = P.r || wide, x0 = P.x[0] - r, x1 = P.x[1] + r, z0 = P.z[0] - r, z1 = P.z[1] + r, top = P.top || P.y + 2.5, tall = !!P.top, sides = [];
  const ground = (x, z) => { for (let y = Math.ceil(top) - 1; y >= 0; y--) { const t = at(x, y, z); if (t && t !== T.GLASS) return y + 1; } return null; };
  for (const [a, b, line, alongX] of [[x0, x1, z0, true], [z0, z1, x1, false], [x0, x1, z1, true], [z0, z1, x0, false]]) for (let p = a; p < b - 1e-6;) {
    const q = Math.min(b, Math.floor(p + 1e-6) + 1), cell = Math.floor(p + 1e-6), over = Math.floor(line), y = alongX ? ground(cell, over) : ground(over, cell), foot = y === null ? P.y - LOW : y;
    if (foot < top - .05) sides.push({ from: alongX ? [p, line] : [line, p], to: alongX ? [q, line] : [line, q], along: p - a, left: b - p, foot, solid: y !== null }); p = q;
  }
  return { x0, x1, z0, z1, top, tall, sides: sides.slice(0, SIDES) };
}

// Вершины для видеокарты: место; вдоль стенки, до её конца, над землёй, до верха; цвет и сила; столб ли это
export function fieldMesh(f, color, power, out = new Float32Array(FIELD_BYTES / 4)) { // out: место под вершины, одно на все кадры
  let k = 0; for (const { from, to, along, left, foot, solid } of f.sides) { const l = Math.abs(to[0] - from[0]) + Math.abs(to[1] - from[1]), high = f.top - foot; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) { const p = i ? to : from; out.set([p[0], foot + j * high, p[1], along + i * l, left - i * l, (solid ? 0 : 2) + j * high, (1 - j) * high, ...color, power, f.tall ? 1 : 0], k); k += FLOATS; } }
  return { data: out.subarray(0, k), count: k / FLOATS };
}

// Краска: черта у земли, клетки, по которым бежит волна, светлые углы, а у столба ещё и ободок наверху, откуда льётся
export const fieldInk = `
fn fieldInk(a:vec4f,tall:f32,t:f32)->f32{
  let c=vec2f(a.x,a.z)*4.0+0.001; let id=vec2u(floor(c)); let q=abs(fract(c)-0.5); let tile=smoothstep(0.46,0.34,max(q.x,q.y)); let h=hash(id.x*131u+id.y*17u+5u);
  let wave=pow(0.5+0.5*sin(a.z*mix(3.0,2.4,tall)+t*mix(-1.6,3.2,tall)+h*1.4),6.0); let fade=mix(exp(-a.z*1.25),0.72+0.28*exp(-a.z*0.8),tall);
  let foot=exp(-a.z*11.0); let rim=exp(-a.w*13.0)*tall; let edge=exp(-min(a.x,a.y)*mix(14.0,11.0,tall))*mix(exp(-a.z*1.3),1.0,tall);
  return min(1.0,(mix(0.15,0.24,tall)+tile*(0.13+0.17*h+0.45*wave))*fade+0.95*foot+0.95*rim+0.9*edge);
}`;
