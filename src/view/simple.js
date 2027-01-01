// Простая картинка: один проход, почти не нагружает видеокарту. Она же показывает тепло
import * as W from './wgsl.js';
import { glassOf } from '../engine/ground.js';
import { PANE_BUF, paneMesh } from './glass.js';
import { FACE_BUF, seer } from './faces.js';
import { FIELD_BUF, FIELD_BYTES } from './field.js';
import { T } from '../stages/blocks.js';

const DAY = [1, 1, 1, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0], TONE = { // время суток: оттенок неба, оттенок солнца, горизонт и ночь ли, зенит
  dusk: [.86, .70, .80, 0, 1.16, .70, .42, 0, .97, .62, .43, 0, .30, .27, .52, 1], dunes: [1.06, .96, .82, 0, 1.12, 1, .80, 0, .98, .84, .62, 0, .40, .62, .86, 1], swamp: [.72, .86, .70, 0, .70, .80, .56, 0, .52, .62, .44, 0, .20, .30, .26, 1], frost: [.92, 1.02, 1.18, 0, .90, .96, 1.06, 0, .80, .90, 1, 0, .38, .58, .86, 1], ember: [.92, .62, .58, 0, 1, .62, .42, 0, .56, .24, .16, 0, .12, .07, .11, 1], space: [.56, .60, .78, 0, .92, .94, 1.02, 0, .05, .06, .12, 0, .01, .01, .03, 1],
  dune: [.84, .84, .88, 0, .66, .64, .66, 0, .60, .60, .58, 0, .27, .37, .48, 1],
  midnight: [.46, .58, .92, 0, .32, .42, .68, 0, .24, .32, .58, 1, .03, .05, .16, 1]
};
export const MARKS = 224; // стрелка, курсор, место струи и провод механизма
const CUBE = [0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7, 8, 9, 10, 10, 9, 11], DISC = [0, 4, 8, 0, 2, 4, 4, 6, 8, 8, 10, 0, 0, 1, 2, 2, 3, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 0]; // три видимые грани и круглая капля
export const INDEX = new Uint16Array([...CUBE, ...DISC]);

// Старые видеокарты не читают буферы хранения в вершинах: те же данные идут вершинными буферами, по строке на кубик
const ROWS = { dsp: [32, ['float32x4', 'float32x4']], vel: [16, ['float32x4']], vox: [8, ['uint32x2']], G: [32, ['float32x4', 'float32x4']] };
export function oldRows(names) { let n = 0; return names.map(k => ({ arrayStride: ROWS[k][0], stepMode: 'instance', attributes: ROWS[k][1].map((format, i) => ({ shaderLocation: n++, offset: 16 * i, format })) })); }
export function oldCode(code, names) { // та же программа, но строки приходят аргументами вершины
  const swap = (a, b) => { if (!code.includes(a)) throw Error('старая видеокарта: в программе нет ' + a); code = code.replaceAll(a, b); }, args = []; let n = 0;
  for (const k of names) { code = code.replace(new RegExp('@group\\(0\\) @binding\\(\\d+\\) var<storage,read> ' + k + ':[^;]*;'), ''); const two = ROWS[k][1].length > 1, type = k === 'vox' ? 'vec2u' : 'vec4f'; args.push(`@location(${n++}) ${k}0:${type}`); if (two) { args.push(`@location(${n++}) ${k}1:${type}`); swap(k + '[ii*2u+1u]', k + '1'); swap(k + '[ii*2u]', k + '0'); } else swap(k + '[ii]', k + '0'); }
  if (names.includes('vox')) swap('var<storage,read> B:array<Body>', 'var<uniform> B:array<Body,MAXB>'); swap('@builtin(instance_index) ii:u32)', '@builtin(instance_index) ii:u32,' + args.join(',') + ')'); return code;
}

export function createSimple(gpu, cfg, matter, { fmt, smooth, faces, balls }) {
  const { dev } = gpu, { S, VSLOT } = cfg, B = gpu.buffer, U = GPUBufferUsage, DF = 'depth24plus', MS = smooth ? 4 : 1;
  const cam = B(304, U.UNIFORM | U.COPY_DST), marks = B(MARKS * 32, (gpu.old ? U.VERTEX : U.STORAGE) | U.COPY_DST), walls = B(FIELD_BYTES, U.VERTEX | U.COPY_DST), idx = B(96, U.INDEX | U.COPY_DST), samp = dev.createSampler({ magFilter: 'linear', minFilter: 'linear' }); dev.queue.writeBuffer(idx, 0, INDEX);
  const over = { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } };
  function pipe(code, label, list, { fs = 'fs', buffers = [], blend, mask = 15, write = true, test = 'less', rows = [] } = {}) { // rows: что старая видеокарта получит вершинными буферами
    if (!gpu.old) rows = []; if (rows.length) buffers = oldRows(rows); const m = gpu.module(rows.length ? oldCode(code(cfg), rows) : code(cfg), label), h = gpu.pipeline('render', { layout: 'auto', label, vertex: { module: m, entryPoint: 'vs', buffers }, fragment: { module: m, entryPoint: fs, targets: [{ format: fmt, blend, writeMask: mask }] }, primitive: { topology: 'triangle-list' }, multisample: { count: MS }, depthStencil: { format: DF, depthWriteEnabled: write, depthCompare: test } });
    let g = null; h.group = () => g ||= dev.createBindGroup({ layout: h.p.getBindGroupLayout(0), entries: list.map(([n, r]) => ({ binding: n, resource: r === samp || r === matter.lightView || r === balls.view || r === balls.smp ? r : { buffer: r } })) }); h.rows = rows; return h;
  }
  const b = matter.buf, lit = [[4, matter.lightView], [5, samp]], cubes = gpu.old ? [[0, cam]] : [[0, cam], [1, b.dsp], [2, b.vel]], DV = ['dsp', 'vel'], from = { dsp: b.dsp, vel: b.vel, vox: b.vox, G: marks };
  const R = {
    sky: pipe(W.SKY, 'небо', [[0, cam]], { write: false, test: 'always' }),
    land: pipe(W.TERR, 'земля', [[0, cam], ...lit, [6, b.elec]], { buffers: FACE_BUF }),
    bars: pipe(W.BARS, 'рейки', [[0, cam]], { buffers: [{ arrayStride: 24, stepMode: 'instance', attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' }] }] }),
    body: pipe(W.VOX, 'предметы', [[0, cam], [1, b.body], ...gpu.old ? [] : [[2, b.vox]], ...lit], { rows: ['vox'] }), cube: pipe(W.PART, 'кубики', [...cubes, ...lit], { rows: DV }), ...(gpu.old ? {} : { grit: pipe(W.GRITTY, 'мелкий песок', [...cubes, ...lit]) }),
    ball: pipe(c => W.BALL(c, gpu.old), 'круглые', [[0, cam], [1, b.body], ...lit, [6, balls.view], [7, balls.smp]]),
    dropZ: pipe(W.DROP, 'капли: глубина', cubes, { fs: 'fz', mask: 0, rows: DV }), drop: pipe(W.DROP, 'капли', [...cubes, ...lit], { write: false, test: 'equal', blend: over, rows: DV }),
    glass: pipe(W.GLASS, 'стекло', [[0, cam]], { buffers: PANE_BUF, write: false, blend: over }), field: pipe(W.FIELD, 'силовое поле', [[0, cam]], { buffers: FIELD_BUF, write: false, blend: over }), mark: pipe(W.GIZ, 'значки', gpu.old ? [[0, cam]] : [[0, cam], [1, marks]], { write: false, blend: over, rows: ['G'] })
  };
  let color = null, depth = null, bars = null, barN = 0, panes = null, paneN = 0, tone = DAY; const me = { setLight: name => { tone = TONE[name] || DAY; } };
  let ground = null; me.setGround = (land, stage) => { tone = stage?.light === 'dune' ? TONE.dune : DAY; ground = land; me.glass(); }; me.glass = () => { const land = ground, has = land.map.includes(T.GLASS), q = new Float32Array(has ? glassOf(land.map, land.size).bars.flat() : []); if (bars) bars.destroy(); bars = B(Math.max(48, q.byteLength), U.VERTEX | U.COPY_DST); if (q.length) dev.queue.writeBuffer(bars, 0, q); barN = q.length / 6; const g = has ? paneMesh(land.map, land.size) : { data: new Float32Array(4), count: 0 }; if (panes) panes.destroy(); panes = B(Math.max(16, g.data.byteLength), U.VERTEX | U.COPY_DST); if (g.count) dev.queue.writeBuffer(panes, 0, g.data); paneN = g.count; };
  me.resize = (w, h) => {
    for (const t of [color, depth]) if (t) t.destroy(); const usage = GPUTextureUsage.RENDER_ATTACHMENT;
    color = MS > 1 ? dev.createTexture({ size: [w, h], sampleCount: MS, format: fmt, usage }) : null; depth = dev.createTexture({ size: [w, h], sampleCount: MS, format: DF, usage });
  };
  me.paint = (en, out, view, stamp) => {
    const org = view.org || [0, 0, 0]; dev.queue.writeBuffer(cam, 0, view.uniform); dev.queue.writeBuffer(cam, 176, new Float32Array([...org, 0, ...tone, ...(view.cut ? [view.bodies.data[0], view.bodies.data[1], view.bodies.data[2], 1] : [0, 0, 0, 0]), matter.grit && !gpu.old ? 1 : 0, ...balls.blur, 0])); const list = (view.marks || []).slice(0, MARKS);
    if (list.length) { const f = new Float32Array(list.length * 8); list.forEach(([x, y, z, k, c], i) => f.set([(x - org[0]) * S, (y - org[1]) * S, (z - org[2]) * S, k * S, ...c], i * 8)); dev.queue.writeBuffer(marks, 0, f); }
    const r = en.beginRenderPass({ colorAttachments: [{ view: MS > 1 ? color.createView() : out, resolveTarget: MS > 1 ? out : undefined, loadOp: 'clear', storeOp: MS > 1 ? 'discard' : 'store', clearValue: [0, 0, 0, 1] }], depthStencilAttachment: { view: depth.createView(), depthLoadOp: 'clear', depthStoreOp: 'discard', depthClearValue: 1 }, ...stamp });
    const use = q => { r.setPipeline(q.p); r.setBindGroup(0, q.group()); q.rows.forEach((n, i) => r.setVertexBuffer(i, from[n])); };
    use(R.sky); r.draw(3); use(R.land); faces.draw(r, seer(view.uniform, S, org), view.eye); if (barN) { use(R.bars); r.setVertexBuffer(0, bars); r.draw(36, barN); } r.setIndexBuffer(idx, 'uint16');
    use(R.body); r.drawIndexed(18, view.bodies.nb * VSLOT); use(R.ball); balls.draw(r); use(R.cube); r.drawIndexedIndirect(b.args, 16); if (matter.grit && R.grit) { use(R.grit); r.drawIndirect(b.args, 64); } use(R.dropZ); r.drawIndexedIndirect(b.args, 36); use(R.drop); r.drawIndexedIndirect(b.args, 36);
    if (paneN) { use(R.glass); r.setVertexBuffer(0, panes); r.draw(paneN); }
    if (view.field) { dev.queue.writeBuffer(walls, 0, view.field.data); use(R.field); r.setVertexBuffer(0, walls); r.draw(view.field.count); }
    if (list.length) { use(R.mark); r.drawIndexed(18, list.length); } r.end();
  };
  return me;
}
