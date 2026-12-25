// Простая картинка: один проход, почти не нагружает видеокарту. Она же показывает тепло
import * as W from './wgsl.js';
import { groundMesh } from '../engine/ground.js';
import { PANE_BUF, paneMesh } from './glass.js';

export const MARKS = 160; // стрелка, курсор и провод механизма
const CUBE = [0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7, 8, 9, 10, 10, 9, 11], DISC = [0, 4, 8, 0, 2, 4, 4, 6, 8, 8, 10, 0, 0, 1, 2, 2, 3, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 0]; // три видимые грани и круглая капля
export const INDEX = new Uint16Array([...CUBE, ...DISC]);

export function createSimple(gpu, cfg, matter, { fmt, smooth }) {
  const { dev } = gpu, { S, VSLOT } = cfg, B = gpu.buffer, U = GPUBufferUsage, DF = 'depth24plus', MS = smooth ? 4 : 1;
  const cam = B(256, U.UNIFORM | U.COPY_DST), marks = B(MARKS * 32, U.STORAGE | U.COPY_DST), idx = B(96, U.INDEX | U.COPY_DST), samp = dev.createSampler({ magFilter: 'linear', minFilter: 'linear' }); dev.queue.writeBuffer(idx, 0, INDEX);
  const over = { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } };
  function pipe(code, label, list, { fs = 'fs', buffers = [], blend, mask = 15, write = true, test = 'less' } = {}) {
    const m = gpu.module(code(cfg), label), h = gpu.pipeline('render', { layout: 'auto', label, vertex: { module: m, entryPoint: 'vs', buffers }, fragment: { module: m, entryPoint: fs, targets: [{ format: fmt, blend, writeMask: mask }] }, primitive: { topology: 'triangle-list' }, multisample: { count: MS }, depthStencil: { format: DF, depthWriteEnabled: write, depthCompare: test } });
    let g = null; h.group = () => g ||= dev.createBindGroup({ layout: h.p.getBindGroupLayout(0), entries: list.map(([n, r]) => ({ binding: n, resource: r === samp || r === matter.lightView ? r : { buffer: r } })) }); return h;
  }
  const b = matter.buf, lit = [[4, matter.lightView], [5, samp]], cubes = [[0, cam], [1, b.dsp], [2, b.vel]];
  const R = {
    sky: pipe(W.SKY, 'небо', [[0, cam]], { write: false, test: 'always' }),
    land: pipe(W.TERR, 'земля', [[0, cam], ...lit], { buffers: [{ arrayStride: 28, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' }, { shaderLocation: 2, offset: 24, format: 'uint32' }] }] }),
    body: pipe(W.VOX, 'предметы', [[0, cam], [1, b.body], [2, b.vox], ...lit]), cube: pipe(W.PART, 'кубики', [...cubes, ...lit]),
    dropZ: pipe(W.DROP, 'капли: глубина', cubes, { fs: 'fz', mask: 0 }), drop: pipe(W.DROP, 'капли', [...cubes, ...lit], { write: false, test: 'equal', blend: over }),
    glass: pipe(W.GLASS, 'стекло', [[0, cam]], { buffers: PANE_BUF, write: false, blend: over }), mark: pipe(W.GIZ, 'значки', [[0, cam], [1, marks]], { write: false, blend: over })
  };
  let color = null, depth = null, land = null, landN = 0, panes = null, paneN = 0; const me = {};
  me.setGround = map => { const m = groundMesh(cfg, map); if (land) land.destroy(); land = B(m.data.byteLength, U.VERTEX | U.COPY_DST); dev.queue.writeBuffer(land, 0, m.data); landN = m.count; const g = paneMesh(map, [cfg.BX, cfg.BY, cfg.BZ]); if (panes) panes.destroy(); panes = B(Math.max(16, g.data.byteLength), U.VERTEX | U.COPY_DST); if (g.count) dev.queue.writeBuffer(panes, 0, g.data); paneN = g.count; };
  me.resize = (w, h) => {
    for (const t of [color, depth]) if (t) t.destroy(); const usage = GPUTextureUsage.RENDER_ATTACHMENT;
    color = MS > 1 ? dev.createTexture({ size: [w, h], sampleCount: MS, format: fmt, usage }) : null; depth = dev.createTexture({ size: [w, h], sampleCount: MS, format: DF, usage });
  };
  me.paint = (en, out, view, stamp) => {
    dev.queue.writeBuffer(cam, 0, view.uniform); const list = (view.marks || []).slice(0, MARKS);
    if (list.length) { const f = new Float32Array(list.length * 8); list.forEach(([x, y, z, k, c], i) => f.set([x * S, y * S, z * S, k * S, ...c], i * 8)); dev.queue.writeBuffer(marks, 0, f); }
    const r = en.beginRenderPass({ colorAttachments: [{ view: MS > 1 ? color.createView() : out, resolveTarget: MS > 1 ? out : undefined, loadOp: 'clear', storeOp: MS > 1 ? 'discard' : 'store', clearValue: [0, 0, 0, 1] }], depthStencilAttachment: { view: depth.createView(), depthLoadOp: 'clear', depthStoreOp: 'discard', depthClearValue: 1 }, ...stamp });
    const use = q => { r.setPipeline(q.p); r.setBindGroup(0, q.group()); };
    use(R.sky); r.draw(3); if (landN) { use(R.land); r.setVertexBuffer(0, land); r.draw(landN); } r.setIndexBuffer(idx, 'uint16');
    use(R.body); r.drawIndexed(18, view.bodies.nb * VSLOT); use(R.cube); r.drawIndexedIndirect(b.args, 16); use(R.dropZ); r.drawIndexedIndirect(b.args, 36); use(R.drop); r.drawIndexedIndirect(b.args, 36);
    if (paneN) { use(R.glass); r.setVertexBuffer(0, panes); r.draw(paneN); }
    if (list.length) { use(R.mark); r.drawIndexed(18, list.length); } r.end();
  };
  return me;
}
