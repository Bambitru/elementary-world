// Круглые тела: шар в наряде и валун. Это гладкие сферы с развёрткой на поверхности, а не кубики. Столкновения и раньше считались по точному шару
import { BOULDER, PENALTY, SKINS, paintSkin } from '../skins.js';
import { ROCK } from '../objects.js';
import { MAXB } from '../config.js';

const W = 1024, H = 512, LEVELS = 6, QUICK = 3, RINGS = 32, SEGS = 64, FLOATS = 44, LOOK = 19; // развёртка и её уменьшенные копии; QUICK: какую копию рисуем сразу, пока готовится полная; сетка сферы; место номера наряда в данных предмета
export const BALL_VERTS = RINGS * SEGS * 6;

export function paintRows(skin, w, h, out, from, to) { // строки развёртки: цвет и высота рельефа
  for (let y = from, i = from * w * 4; y < to; y++) { const lat = (.5 - (y + .5) / h) * Math.PI, r = Math.cos(lat), up = Math.sin(lat); for (let x = 0; x < w; x++, i += 4) { const a = ((x + .5) / w - .5) * 2 * Math.PI, c = paintSkin(skin, [Math.cos(a) * r, up, Math.sin(a) * r]); out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2]; out[i + 3] = c[3]; } }
  return out;
}
export const paintMap = (skin, w, h) => paintRows(skin, w, h, new Uint8Array(w * h * 4), 0, h);
export function halve(a, w, h) { const W2 = w >> 1, out = new Uint8Array(W2 * (h >> 1) * 4); for (let y = 0, o = 0; y < h >> 1; y++) for (let x = 0; x < W2; x++) { const i = (x + y * 2 * W2) * 8, j = i + w * 4; for (let k = 0; k < 4; k++) out[o++] = a[i + k] + a[i + 4 + k] + a[j + k] + a[j + 4 + k] + 2 >> 2; } return out; }

// Два слоя: в первом шар, во втором валун. Полная развёртка рисуется понемногу, чтобы игра не замирала
export function createBalls(dev, { draft = false, budget = 4 } = {}) {
  const tex = dev.createTexture({ size: [W, H, 2], mipLevelCount: LEVELS, format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST }), jobs = [null, null];
  const me = { view: tex.createView({ dimension: '2d-array' }), smp: dev.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', addressModeU: 'repeat' }), blur: [QUICK, QUICK], slots: [], get ready() { return jobs.every(j => !j || !j.out); } }; // blur: самая чёткая готовая копия каждого слоя
  const put = (layer, level, data) => dev.queue.writeTexture({ texture: tex, mipLevel: level, origin: [0, 0, layer] }, data, { bytesPerRow: (W >> level) * 4, rowsPerImage: H >> level }, [W >> level, H >> level, 1]);
  const stairs = (layer, level, data) => { for (; ; level++) { put(layer, level, data); if (level === LEVELS - 1) return; data = halve(data, W >> level, H >> level); } };
  function dress(layer, skin) { if (jobs[layer] && jobs[layer].skin === skin) return; stairs(layer, QUICK, paintMap(skin, W >> QUICK, H >> QUICK)); me.blur[layer] = QUICK; jobs[layer] = { skin, row: 0, out: draft ? null : new Uint8Array(W * H * 4) }; }
  me.step = ({ data, nb }) => {
    me.slots.length = 0; for (let b = 0; b < nb; b++) { const look = data[b * FLOATS + LOOK]; if (data[b * FLOATS + 3] <= 0 || look < .5) continue; me.slots.push(b); if (look === ROCK) dress(1, BOULDER); else dress(0, SKINS[look - 1] || PENALTY); }
    const end = performance.now() + budget; jobs.forEach((j, layer) => { while (j && j.out && performance.now() < end) { paintRows(j.skin, W, H, j.out, j.row, j.row + 4); j.row += 4; if (j.row >= H) { stairs(layer, 0, j.out); me.blur[layer] = 0; j.out = null; } } });
  };
  me.draw = r => { for (const b of me.slots) r.draw(BALL_VERTS, 1, 0, b); };
  return me;
}

// Вершины сферы и чтение развёртки. r: середина ячейки развёртки в долях радиуса
export const sphereWGSL = `
fn globe(vi:u32)->vec3f{ let k=vi%6u; let q=vi/6u; let x=f32(q%${SEGS}u+u32(k==1u||k==2u||k==4u)); let y=f32(q/${SEGS}u+u32(k==2u||k==4u||k==5u)); let a=x/${SEGS}.0*6.2831853; let b=y/${RINGS}.0*3.14159265; return vec3f(cos(a)*sin(b),cos(b),sin(a)*sin(b)); }`;
export const skinWGSL = `
fn sheet(d:vec3f,layer:u32,lod:f32)->vec4f{ return textureSampleLevel(skins,ssmp,vec2f(atan2(d.z,d.x)*0.15915494+0.5,0.5-asin(clamp(d.y,-1.0,1.0))*0.31830989),layer,lod); }
fn fineness(d:vec3f,blur:f32)->f32{ let f=max(length(dpdx(d)),length(dpdy(d))); return max(log2(max(f*${W}.0*0.15915494,0.0001)),blur); } // какая копия развёртки подходит для такого размера на экране
fn bumped(d:vec3f,h:f32,layer:u32,lod:f32,deep:f32)->vec3f{ let e=0.0061*exp2(lod); let s=normalize(cross(select(vec3f(0.0,1.0,0.0),vec3f(1.0,0.0,0.0),abs(d.y)>0.9),d)); let t=cross(d,s); return normalize(d-(s*(sheet(normalize(d+s*e),layer,lod).a-h)+t*(sheet(normalize(d+t*e),layer,lod).a-h))*deep/e); } // рельеф наклоняет поверхность
`;
export const LAYERED = `let layer=u32(bd.e.w>${ROCK}.0-0.5);`, BODIES = old => old ? `var<uniform> B:array<Body,${MAXB}>` : 'var<storage,read> B:array<Body>'; // старая видеокарта не читает буферы хранения в вершинах
