// Рисование кадра: небо, земля, предметы, кубики, капли, служебные значки
import * as W from './wgsl.js';
import { groundMesh } from '../engine/ground.js';

export const MARKS = 64;
const CUBE = [0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7, 8, 9, 10, 10, 9, 11], DISC = [0, 4, 8, 0, 2, 4, 4, 6, 8, 8, 10, 0, 0, 1, 2, 2, 3, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 0]; // три видимые грани и круглая капля

export function createDraw(gpu, cfg, matter, canvas, { offscreen = false, smooth = true } = {}) {
  const { dev } = gpu, { S, VSLOT } = cfg, B = gpu.buffer, U = GPUBufferUsage, ctx = canvas.getContext('webgpu'), fmt = navigator.gpu.getPreferredCanvasFormat(), DF = 'depth24plus', MS = smooth && !gpu.weak ? 4 : 1;
  ctx.configure({ device: dev, format: fmt, alphaMode: 'opaque' });
  const cam = B(256, U.UNIFORM | U.COPY_DST), marks = B(MARKS * 32, U.STORAGE | U.COPY_DST), idx = B(96, U.INDEX | U.COPY_DST), samp = dev.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  dev.queue.writeBuffer(idx, 0, new Uint16Array([...CUBE, ...DISC]));
  const over = { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } };
  function pipe(code, label, list, { fs = 'fs', buffers = [], blend, mask = 15, write = true, test = 'less' } = {}) {
    const m = gpu.module(code(cfg), label), p = dev.createRenderPipeline({ layout: 'auto', label, vertex: { module: m, entryPoint: 'vs', buffers }, fragment: { module: m, entryPoint: fs, targets: [{ format: fmt, blend, writeMask: mask }] }, primitive: { topology: 'triangle-list' }, multisample: { count: MS }, depthStencil: { format: DF, depthWriteEnabled: write, depthCompare: test } });
    return { p, g: dev.createBindGroup({ layout: p.getBindGroupLayout(0), entries: list.map(([n, r]) => ({ binding: n, resource: r === samp || r === matter.lightView ? r : { buffer: r } })) }) };
  }
  const b = matter.buf, lit = [[4, matter.lightView], [5, samp]], cubes = [[0, cam], [1, b.dsp], [2, b.vel]];
  const R = {
    sky: pipe(W.SKY, 'небо', [[0, cam]], { write: false, test: 'always' }),
    land: pipe(W.TERR, 'земля', [[0, cam], ...lit], { buffers: [{ arrayStride: 28, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' }, { shaderLocation: 2, offset: 24, format: 'uint32' }] }] }),
    body: pipe(W.VOX, 'предметы', [[0, cam], [1, b.body], [2, b.vox], ...lit]), cube: pipe(W.PART, 'кубики', [...cubes, ...lit]),
    dropZ: pipe(W.DROP, 'капли: глубина', cubes, { fs: 'fz', mask: 0 }), drop: pipe(W.DROP, 'капли', [...cubes, ...lit], { write: false, test: 'equal', blend: over }),
    mark: pipe(W.GIZ, 'значки', [[0, cam], [1, marks]], { write: false, blend: over })
  };
  let color = null, depth = null, off = null, land = null, landN = 0, w = 0, h = 0, sharp = gpu.weak ? .8 : 1, tuned = 0;
  const me = { get aspect() { return w / h || 1; }, get size() { return [w, h]; } };
  me.setGround = map => { const m = groundMesh(cfg, map); if (land) land.destroy(); land = B(m.data.byteLength, U.VERTEX | U.COPY_DST); dev.queue.writeBuffer(land, 0, m.data); landN = m.count; };
  me.resize = () => {
    const k = Math.max(.6, Math.min(devicePixelRatio || 1, 1.5) * (offscreen ? 1 : sharp)), a = Math.max(2, Math.round(canvas.clientWidth * k)), c = Math.max(2, Math.round(canvas.clientHeight * k)); if (a === w && c === h) return;
    w = a; h = c; canvas.width = w; canvas.height = h; for (const t of [color, depth, off]) if (t) t.destroy(); const T = GPUTextureUsage;
    color = MS > 1 ? dev.createTexture({ size: [w, h], sampleCount: MS, format: fmt, usage: T.RENDER_ATTACHMENT }) : null; depth = dev.createTexture({ size: [w, h], sampleCount: MS, format: DF, usage: T.RENDER_ATTACHMENT });
    off = offscreen ? dev.createTexture({ size: [w, h], format: fmt, usage: T.RENDER_ATTACHMENT | T.COPY_SRC }) : null;
  };
  me.tune = (now, fps) => { // чёткость подстраивается, чтобы картинка не отбирала время у физики
    if (now - tuned < 1200) return; tuned = now; const d = matter.time.draw; if ((d ? d > 7 : fps < 50) && sharp > .5) sharp = Math.max(.5, sharp * .85); else if ((d ? d < 3.2 : fps > 58 && sharp < .8) && sharp < 1) sharp = Math.min(1, sharp * 1.12);
  };
  // view: { uniform, bodies: { data, nb }, eye, dir, blend, marks: [[x, y, z, размер, [цвет]]] }, lite: только свет и ответ, shot: снять кадр
  me.frame = (view, { lite = false, shot = null } = {}) => {
    dev.queue.writeBuffer(cam, 0, view.uniform); matter.write(b.body, view.bodies.data); const list = (view.marks || []).slice(0, MARKS);
    if (list.length) { const f = new Float32Array(list.length * 8); list.forEach(([x, y, z, k, c], i) => f.set([x * S, y * S, z * S, k, ...c], i * 8)); dev.queue.writeBuffer(marks, 0, f); }
    const en = dev.createCommandEncoder(); matter.light(en, { nb: view.bodies.nb, blend: view.blend, eye: view.eye.map(v => v * S), dir: view.dir });
    let grab = null; if (!lite) {
      const out = offscreen ? off : ctx.getCurrentTexture(), ov = out.createView(), stamp = matter.stamp(null, 3) || {};
      const r = en.beginRenderPass({ colorAttachments: [{ view: MS > 1 ? color.createView() : ov, resolveTarget: MS > 1 ? ov : undefined, loadOp: 'clear', storeOp: MS > 1 ? 'discard' : 'store', clearValue: [0, 0, 0, 1] }], depthStencilAttachment: { view: depth.createView(), depthLoadOp: 'clear', depthStoreOp: 'discard', depthClearValue: 1 }, ...stamp });
      const use = q => { r.setPipeline(q.p); r.setBindGroup(0, q.g); };
      use(R.sky); r.draw(3); if (landN) { use(R.land); r.setVertexBuffer(0, land); r.draw(landN); } r.setIndexBuffer(idx, 'uint16');
      use(R.body); r.drawIndexed(18, view.bodies.nb * VSLOT); use(R.cube); r.drawIndexedIndirect(b.args, 16); use(R.dropZ); r.drawIndexedIndirect(b.args, 36); use(R.drop); r.drawIndexedIndirect(b.args, 36);
      if (list.length) { use(R.mark); r.drawIndexed(18, list.length); } r.end();
      if (shot) { const row = Math.ceil(w * 4 / 256) * 256; grab = { b: B(row * h, U.MAP_READ | U.COPY_DST), row, w, h }; en.copyTextureToBuffer({ texture: out }, { buffer: grab.b, bytesPerRow: row }, [w, h]); }
    }
    const back = matter.readback(en); dev.queue.submit([en.finish()]); if (back) matter.collect(back);
    if (grab) grab.b.mapAsync(1).then(() => shot({ data: new Uint8Array(grab.b.getMappedRange()).slice(), bpr: grab.row, W: grab.w, H: grab.h, fmt }));
  };
  return me;
}
