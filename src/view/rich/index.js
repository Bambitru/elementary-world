// Красивая графика: тени от солнца, сглаженная вода с преломлением, светящаяся лава, облака, трава, сияние.
// Каждый проход пишет, какие картинки и буферы ему нужны (uses), привязки собираются сами
import { VIEW_FLOATS } from './wgsl/base.js';
import * as SCENE from './wgsl/scene.js';
import * as WATER from './wgsl/water.js';
import * as AIR from './wgsl/air.js';
import * as POST from './wgsl/post.js';
import { INDEX, MARKS } from '../simple.js';
import { PANE_BUF, paneMesh } from '../glass.js';
import { LAYERS, TILE, paintTiles } from './tiles.js';
import { NOISE, paintNoise } from './noise.js';
import { FACE_BUF, seer } from '../faces.js';
import { FIELD_BUF, FIELD_BYTES } from '../field.js';
import { decorOf } from './decor.js';
import { createMeadow } from './meadow.js';
import { T as LAND } from '../../stages/blocks.js';
import { LIGHTS, lightOf } from './lights.js';
import { cross, dot, norm3 } from '../../math.js';

const AIR_FAR = 380 /* на скольких блоках над страной сгущается дымка */, HDR = 'rgba16float', BITS = MARKS + 420, STEPS = 6, OVER = { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } }, ADD = { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'one', dstFactor: 'one' } };

// Глаза солнца. Без around видит весь остров, иначе круг R вокруг места; O: начало окна физики. Всё в клетках
export function sunMatrix(sun, { NX, NY, NZ, S }, around = null) {
  const z = norm3(sun), x = norm3(cross([0, 1, 0], z)), y = cross(z, x), axes = [x, y, z], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], O = around ? around.org.map(v => v * S) : [0, 0, 0];
  const span = around ? [[around.x - around.R - around.H, around.x + around.R + around.H], [-2, around.H], [around.z - around.R - around.H, around.z + around.R + around.H]].map(p => p.map(v => v * S)) : [[0, NX], [-S, NY], [0, NZ]];
  for (let i = 0; i < 8; i++) { const p = [0, 1, 2].map(a => span[a][i >> a & 1]); axes.forEach((a, k) => { const v = dot(a, p); lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); }); }
  if (around) { const R = around.R * S, step = 2 * R / around.dots, c = [around.x * S, around.y * S, around.z * S]; [x, y].forEach((a, k) => { const m = Math.round(dot(a, c) / step) * step; lo[k] = m - R; hi[k] = m + R; }); } // тень едет целыми точками и не рябит
  const k = [2 / (hi[0] - lo[0]), 2 / (hi[1] - lo[1]), 1 / (hi[2] - lo[2])], d = axes.map(a => dot(a, O)); return [x[0] * k[0], y[0] * k[1], -z[0] * k[2], 0, x[1] * k[0], y[1] * k[1], -z[1] * k[2], 0, x[2] * k[0], y[2] * k[1], -z[2] * k[2], 0, (d[0] - (lo[0] + hi[0]) / 2) * k[0], (d[1] - (lo[1] + hi[1]) / 2) * k[1], (hi[2] - d[2]) * k[2], 1];
}
export const shadeReach = dist => [34, 52, 80, 125].find(r => r > dist * .8 + 8) || 125; // чем дальше камера, тем шире круг чётких теней

export function createRich(gpu, cfg0, matter, { fmt, smooth, effects, faces, balls }) {
  const { dev, weak } = gpu, cfg = { ...cfg0, shadow: weak ? 1536 : 2048, motes: weak ? 70 : 150 }, { S, VSLOT } = cfg, B = gpu.buffer, U = GPUBufferUsage, TU = GPUTextureUsage, MS = smooth ? 4 : 1, b = matter.buf;
  const uni = B(VIEW_FLOATS * 4, U.UNIFORM | U.COPY_DST), bits = B(BITS * 48, U.STORAGE | U.COPY_DST), walls = B(FIELD_BYTES, U.VERTEX | U.COPY_DST), idx = B(96, U.INDEX | U.COPY_DST); dev.queue.writeBuffer(idx, 0, INDEX);
  const linear = { magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' }, smp = dev.createSampler(linear), rep = dev.createSampler({ ...linear, addressModeU: 'repeat', addressModeV: 'repeat' }), cmp = dev.createSampler({ ...linear, compare: 'less-equal' });

  // ---------- готовые картинки ----------
  const nz = dev.createTexture({ size: [NOISE, NOISE], format: 'rgba8unorm', usage: TU.TEXTURE_BINDING | TU.COPY_DST }); dev.queue.writeTexture({ texture: nz }, paintNoise(), { bytesPerRow: NOISE * 4 }, [NOISE, NOISE]);
  const levels = paintTiles(), sheet = (format, key) => { const t = dev.createTexture({ size: [TILE, TILE, LAYERS], mipLevelCount: levels.length, format, usage: TU.TEXTURE_BINDING | TU.COPY_DST }); levels.forEach((l, i) => dev.queue.writeTexture({ texture: t, mipLevel: i }, l[key], { bytesPerRow: l.size * 4, rowsPerImage: l.size }, [l.size, l.size, LAYERS])); return t.createView({ dimension: '2d-array' }); };
  const tiles = sheet('rgba8unorm-srgb', 'color'), tileN = sheet('rgba8unorm', 'detail'), shm = dev.createTexture({ size: [cfg.shadow, cfg.shadow], format: 'depth32float', usage: TU.TEXTURE_BINDING | TU.RENDER_ATTACHMENT }).createView();

  // ---------- что умеют подключать проходы ----------
  const T = {}, F2 = 'texture_2d<f32>', soft = { texture: { sampleType: 'float' } }, sharp = { texture: { sampleType: 'unfilterable-float' } }, read = { buffer: { type: 'read-only-storage' } }, BUF = (n, type, get) => [`var<storage,read> ${n}:array<${type}>;`, read, () => ({ buffer: get() })]; let items = null, panes = null, paneN = 0, plants = [], meadow = null, big = false, tall = 0, lush = true;
  const RES = {
    V: ['var<uniform> V:View;', { buffer: {} }, () => ({ buffer: uni })], dsp: BUF('dsp', 'vec4f', () => b.dsp), vel: BUF('vel', 'vec4f', () => b.vel), B: BUF('B', 'Body', () => b.body), vox: BUF('vox', 'vec2u', () => b.vox), elec: BUF('elec', 'u32', () => b.elec), items: BUF('items', 'Item', () => items), bits: BUF('bits', 'Bit', () => bits),
    skins: ['var skins:texture_2d_array<f32>;', { texture: { sampleType: 'float', viewDimension: '2d-array' } }, () => balls.view], ssmp: ['var ssmp:sampler;', { sampler: {} }, () => balls.smp],
    nz: [`var nz:${F2};`, soft, () => nz.createView()], tiles: ['var tiles:texture_2d_array<f32>;', { texture: { sampleType: 'float', viewDimension: '2d-array' } }, () => tiles], tileN: ['var tileN:texture_2d_array<f32>;', { texture: { sampleType: 'float', viewDimension: '2d-array' } }, () => tileN], vol: ['var vol:texture_3d<f32>;', { texture: { sampleType: 'float', viewDimension: '3d' } }, () => matter.lightView],
    shm: ['var shm:texture_depth_2d;', { texture: { sampleType: 'depth' } }, () => shm], depthM: ['var depthM:texture_depth_multisampled_2d;', { texture: { sampleType: 'depth', multisampled: true } }, () => T.depth.createView()], depth1: ['var depth1:texture_depth_2d;', { texture: { sampleType: 'depth' } }, () => T.depth.createView()],
    smp: ['var smp:sampler;', { sampler: {} }, () => smp], rep: ['var rep:sampler;', { sampler: {} }, () => rep], cmp: ['var cmp:sampler_comparison;', { sampler: { type: 'comparison' } }, () => cmp]
  };
  const TARGETS = { hdr: [HDR, 1], lin: ['r32float', 1], aoA: ['r8unorm', .5], aoB: ['r8unorm', .5], haze: [HDR, .25], back: [HDR, .25], wz: ['r32float', 1], wh: ['r32float', 1], ws: ['r32float', 1], wn: ['rgba8unorm', 1], wt: ['r16float', .5], mixed: [HDR, 1] };
  const resource = u => { const [name, from] = u.split('='), k = from || name; if (RES[k] && !from) return RES[k]; const base = k.split(':'), f = base[0] === 'glow' ? HDR : TARGETS[k][0]; return [`var ${name}:${F2};`, f === 'r32float' ? sharp : soft, () => base[0] === 'glow' ? T.glow.createView({ baseMipLevel: +base[1], mipLevelCount: 1 }) : T[k].createView()]; };

  let age = 0; // меняется, когда пересозданы картинки: привязки надо собрать заново
  function pass(label, code, uses, { targets = [{ format: HDR }], buffers = [], depth = null, samples = 1, fragment = true } = {}) {
    const list = uses.split(' ').map(resource), layout = dev.createBindGroupLayout({ label, entries: list.map((r, i) => ({ binding: i, visibility: GPUShaderStage.VERTEX | (fragment ? GPUShaderStage.FRAGMENT : 0), ...r[1] })) }), m = gpu.module(list.map((r, i) => `@group(0) @binding(${i}) ${r[0]}`).join('\n') + code(cfg), 'красота: ' + label);
    const h = gpu.pipeline('render', { label, layout: dev.createPipelineLayout({ bindGroupLayouts: [layout] }), vertex: { module: m, entryPoint: 'vs', buffers }, fragment: fragment ? { module: m, entryPoint: 'fs', targets } : undefined, primitive: { topology: 'triangle-list' }, multisample: { count: samples }, depthStencil: depth || undefined }); let g = null, made = -1;
    h.group = () => { if (made !== age) { g = dev.createBindGroup({ label, layout, entries: list.map((r, i) => ({ binding: i, resource: r[2]() })) }); made = age; } return g; }; return h;
  }
  const DEPTH = 'depth24plus', solid = { targets: [{ format: HDR }], samples: MS, depth: { format: DEPTH, depthWriteEnabled: true, depthCompare: 'less' } }, dark = { fragment: false, depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less', depthBias: 2, depthBiasSlopeScale: 2.2 } }, LIT = 'V vol smp nz rep shm cmp ', one = (format, blend) => ({ targets: [{ format, blend }] });
  const P = {
    landS: pass('земля в тени', c => SCENE.LAND(c, true), 'V', { ...dark, buffers: FACE_BUF }), itemS: pass('украшения в тени', c => SCENE.ITEM(c, true), 'V vol smp nz rep items', dark), cubeS: pass('кубики в тени', c => SCENE.CUBE(c, true), 'V dsp vel', dark), bodyS: pass('предметы в тени', c => SCENE.BODY(c, true), 'V B vox', dark), ballS: pass('круглые в тени', c => SCENE.BALL(c, true), 'V B', dark),
    sky: pass('облака', AIR.BACKDROP, 'V nz rep'), back: pass('фон', SCENE.BACK, 'V back smp', { ...solid, depth: { format: DEPTH, depthWriteEnabled: false, depthCompare: 'less-equal' } }),
    land: pass('земля', c => SCENE.LAND(c, false), LIT + 'tiles tileN elec', { ...solid, buffers: FACE_BUF }), item: pass('украшения', c => SCENE.ITEM(c, false), LIT + 'items', solid), cube: pass('кубики', c => SCENE.CUBE(c, false), LIT + 'dsp vel', solid), grit: pass('мелкий песок', SCENE.GRITTY, LIT + 'dsp vel', solid), body: pass('предметы', c => SCENE.BODY(c, false), LIT + 'B vox', solid), ball: pass('круглые', c => SCENE.BALL(c, false), LIT + 'B skins ssmp', solid),
    lin: pass('глубина', POST.LINEAR(MS > 1), MS > 1 ? 'V depthM' : 'V depth1', one('r32float')), ao: pass('тень в щелях', POST.AO, 'V lin', one('r8unorm')), aoBlur: pass('тень: размытие', POST.AOBLUR, 'V lin ao=aoA', one('r8unorm')), haze: pass('дымка', AIR.HAZE, 'V vol smp nz rep lin'),
    front: pass('вода: поверхность', WATER.FRONT, 'V dsp lin', { targets: [{ format: 'r32float' }, { format: 'rgba8unorm' }], depth: { format: DEPTH, depthWriteEnabled: true, depthCompare: 'less' } }), thick: pass('вода: толщина', WATER.THICK, 'V dsp lin', one('r16float', ADD)),
    flowX: pass('вода: вдоль', WATER.SMOOTH('1.0,0.0'), 'V wz=wz', one('r32float')), flowY: pass('вода: поперёк', WATER.SMOOTH('0.0,1.0'), 'V wz=wh', one('r32float')), compose: pass('сборка', WATER.COMPOSE, LIT + 'hdr=hdr ao=aoB haze=haze lin ws wn wt'),
    puff: pass('пар и пламя', AIR.PUFF, LIT + 'dsp vel lin', one(HDR, OVER)), glass: pass('стекло', AIR.GLASS, LIT + 'lin ws', { ...one(HDR, OVER), buffers: PANE_BUF }), field: pass('силовое поле', AIR.FIELD, 'V lin ws', { ...one(HDR, OVER), buffers: FIELD_BUF }), mote: pass('пылинки', AIR.MOTE, 'V lin', one(HDR, OVER)), bit: pass('значки', AIR.BITS, 'V bits lin', one(HDR, OVER)),
    last: pass('кадр', POST.LAST(MS === 1), 'V mixed=mixed bloom=glow:0 smp', one(fmt)), down: [], up: []
  };
  for (let i = 0; i < STEPS; i++) P.down.push(pass('сияние вниз ' + i, POST.DOWN(i === 0), i ? `V src=glow:${i - 1} smp` : 'V src=mixed smp'));
  for (let i = STEPS - 2; i >= 0; i--) P.up.push([i, pass('сияние вверх ' + i, POST.UP, `V src=glow:${i + 1} smp`, one(HDR, ADD))]);

  // ---------- размеры и остров ----------
  let w = 0, h = 0, light = null, pad = [0, 0, 0, 0], top = 4, tape = 0; const me = {}, V = new Float32Array(VIEW_FLOATS), bitF = new Float32Array(BITS * 12);
  me.minimum = () => w >= 64 && h >= 64; // в крошечном окне лесенка сияния не строится, там рисует простая
  me.resize = (a, c) => {
    w = a; h = c; if (!me.minimum()) return; age++; for (const t of Object.values(T)) t.destroy(); const make = (format, k, o = {}) => dev.createTexture({ size: [Math.max(1, Math.ceil(w * k)), Math.max(1, Math.ceil(h * k))], format, usage: TU.RENDER_ATTACHMENT | TU.TEXTURE_BINDING, ...o });
    for (const [k, [format, scale]] of Object.entries(TARGETS)) T[k] = make(format, scale); T.depth = make(DEPTH, 1, { sampleCount: MS }); T.wd = make(DEPTH, 1); if (MS > 1) T.color = make(HDR, 1, { sampleCount: MS, usage: TU.RENDER_ATTACHMENT }); else delete T.color; T.glow = make(HDR, .5, { mipLevelCount: STEPS });
  };
  me.setGround = (land, stage) => {
    big = !!land.big; tall = land.size[1]; ground = land; paneOf(land); goal = null; if (items) items.destroy(); const make = n => B(n, U.STORAGE | U.COPY_DST);
    if (big) { meadow = createMeadow({ stage, land, rich: weak ? .35 : .8, make, write: (b, a, off) => dev.queue.writeBuffer(b, off, a) }); items = meadow.buffer; plants = meadow.groups; }
    else { meadow = null; const d = decorOf(stage, land, weak ? .55 : 1); items = make(Math.max(64, d.data.byteLength)); dev.queue.writeBuffer(items, 0, d.data); plants = [{ first: 0, still: d.still, blades: d.blades }]; }
    light = lightOf(stage); pad = stage.pad || (stage.world === 'maze' || stage.world === 'trek' ? [-1, 0, 0, 0] : [0, 0, 0, 0]); top = stage.top ?? 4; V.set(sunMatrix(light.sun, cfg), 16); age++;
  };
  let from = null, goal = null, turnT = 1; const blend = (a, b, k) => Object.fromEntries(Object.keys(b).map(q => [q, Array.isArray(b[q]) ? b[q].map((v, i) => a[q][i] + (v - a[q][i]) * k) : (a[q] || 0) + ((b[q] || 0) - (a[q] || 0)) * k])); // свет меняется плавно
  me.setLight = (name, now) => { const l = LIGHTS[name]; if (!l) return; if (now || !light) { light = l; goal = null; } else { from = light; goal = l; turnT = 0; } };
  const paneOf = land => { const q = land.map.includes(LAND.GLASS) ? paneMesh(land.map, land.size) : { data: new Float32Array(4), count: 0 }; if (panes) panes.destroy(); panes = B(Math.max(16, q.data.byteLength), U.VERTEX | U.COPY_DST); if (q.count) dev.queue.writeBuffer(panes, 0, q.data); paneN = q.count; }; let ground = null; me.glass = () => paneOf(ground);
  me.dug = list => { if (meadow) meadow.touch(list); };

  // ---------- кадр ----------
  me.paint = (en, out, view, stamp) => {
    if (goal) { turnT = Math.min(1, turnT + (view.seconds || 0) / 2.5); light = turnT >= 1 ? goal : blend(from, goal, turnT * turnT * (3 - 2 * turnT)); if (turnT >= 1) goal = null; }
    const { cam, time, mix, bodies, org = [0, 0, 0] } = view, L = light, { near, far } = cam, t = time % 4096, at = cam.target; let soft = .16 * S / 4; tape += ((view.back ? 1 : 0) - tape) * (1 - Math.exp(-(view.seconds || 0) / .1));
    lush = !big || at.dist < 75; // с высоты травинок не видно
    if (big) { if (lush) meadow.around(at.tx, at.tz, view.seconds > .25 || !plants.some(Boolean) ? 25 : 1); const R = shadeReach(at.dist); V.set(sunMatrix(L.sun, cfg, { x: at.tx, y: at.ty, z: at.tz, R, H: tall, org, dots: cfg.shadow }), 16); soft = Math.max(soft, 2.6 * R * S / cfg.shadow); }
    V.set(view.uniform.subarray(0, 16), 0); V.set([...cam.eye.map((v, i) => (v - org[i]) * S), t, ...cam.r, cam.tan * cam.aspect, ...cam.u, cam.tan, ...cam.f, mix, ...L.sun, L.motes, ...L.sunC, L.expose || .80, ...L.zen, L.glow, ...L.hor, L.cover, ...L.gnd, big ? 0 : L.haze, ...L.deep, top, ...L.cloud, L.lava || 0, w, h, 1 / w, 1 / h, bodies.data[0], bodies.data[1], bodies.data[2], bodies.data[16], near, far, h / 2 / cam.tan, soft, ...pad, ...L.tone, tape, ...org, big ? 4.5 : 2.6, big ? AIR_FAR : 0, .94, at.tx, at.tz, matter.grit ? 1 : 0, ...balls.blur, 0], 32); dev.queue.writeBuffer(uni, 0, V);
    const list = (view.marks || []).slice(0, MARKS); list.forEach(([x, y, z, k, c], i) => bitF.set([(x - org[0]) * S, (y - org[1]) * S, (z - org[2]) * S, k * S, c[0] ** 2.2, c[1] ** 2.2, c[2] ** 2.2, c[3], 0, 0, 1.9, 1], i * 12)); const nBits = list.length + effects.write(bitF, list.length * 12, S, BITS - list.length, org); if (nBits) dev.queue.writeBuffer(bits, 0, bitF, 0, nBits * 12);

    const wall = view.field; if (wall) dev.queue.writeBuffer(walls, 0, wall.data);
    const draw = (label, colors, depth, fn, extra = {}) => { const r = en.beginRenderPass({ label, colorAttachments: colors.map(([v, clear, resolve]) => ({ view: v.createView ? v.createView() : v, loadOp: clear ? 'clear' : 'load', clearValue: clear || undefined, storeOp: resolve ? 'discard' : 'store', resolveTarget: resolve ? resolve.createView() : undefined })), depthStencilAttachment: depth || undefined, ...extra }), use = q => { r.setPipeline(q.p); r.setBindGroup(0, q.group()); }; r.setIndexBuffer(idx, 'uint16'); fn(r, use); r.end(); };
    const fill = (label, target, q, clear = [0, 0, 0, 0], extra) => draw(label, [[target, clear]], null, (r, use) => { use(q); r.draw(3); }, extra), zed = (v, store) => ({ view: v.createView ? v.createView() : v, depthLoadOp: 'clear', depthStoreOp: store ? 'store' : 'discard', depthClearValue: 1 });
    const solids = (r, use, [a, i, c, o, round], grass, sees, eye) => { use(a); faces.draw(r, sees, eye); use(i); if (lush) for (const g of plants) if (g && (!g.box || sees(g.box))) { const n = g.still + (grass ? g.blades : 0); if (n) r.drawIndexed(18, n, 0, 0, g.first); } use(o); r.drawIndexed(18, bodies.nb * VSLOT); use(round); balls.draw(r); use(c); r.drawIndexedIndirect(b.args, 16); };

    draw('карта теней', [], zed(shm, true), (r, use) => solids(r, use, [P.landS, P.itemS, P.cubeS, P.bodyS, P.ballS], false, seer(V.subarray(16, 32), S, org))); fill('облака', T.back, P.sky);
    draw('сцена', [MS > 1 ? [T.color, [0, 0, 0, 0], T.hdr] : [T.hdr, [0, 0, 0, 0]]], zed(T.depth, true), (r, use) => { solids(r, use, [P.land, P.item, P.cube, P.body, P.ball], true, seer(V, S, org), cam.eye); if (matter.grit) { use(P.grit); r.drawIndirect(b.args, 64); } use(P.back); r.draw(3); });
    fill('глубина', T.lin, P.lin); fill('тень в щелях', T.aoA, P.ao); fill('тень: размытие', T.aoB, P.aoBlur); fill('дымка', T.haze, P.haze);
    draw('вода', [[T.wz, [0, 0, 0, 0]], [T.wn, [0, 0, 0, 0]]], zed(T.wd), (r, use) => { use(P.front); r.drawIndexedIndirect(b.args, 36); }); draw('вода: толщина', [[T.wt, [0, 0, 0, 0]]], null, (r, use) => { use(P.thick); r.drawIndexedIndirect(b.args, 36); });
    fill('вода: вдоль', T.wh, P.flowX); fill('вода: поперёк', T.ws, P.flowY); fill('сборка', T.mixed, P.compose);
    draw('воздух', [[T.mixed, null]], null, (r, use) => { use(P.puff); r.drawIndexedIndirect(b.args, 36); if (paneN) { use(P.glass); r.setVertexBuffer(0, panes); r.draw(paneN); } if (wall) { use(P.field); r.setVertexBuffer(0, walls); r.draw(wall.count); } use(P.mote); r.drawIndexed(30, cfg.motes + 26, 18); if (nBits) { use(P.bit); r.drawIndexed(18, nBits); } });
    const step = i => T.glow.createView({ baseMipLevel: i, mipLevelCount: 1 }); P.down.forEach((q, i) => fill('сияние вниз', step(i), q)); for (const [i, q] of P.up) draw('сияние вверх', [[step(i), null]], null, (r, use) => { use(q); r.draw(3); });
    fill('кадр', out, P.last, [0, 0, 0, 1], stamp);
  };
  return me;
}
