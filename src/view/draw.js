// Рисование кадра. Два художника на выбор: красивый (rich) и простой; простой же показывает тепло
import { createSimple } from './simple.js';
import { createRich } from './rich/index.js';
import { createEffects } from './rich/effects.js';
import { createFaces } from './faces.js';
import { lightOf } from './rich/lights.js';

const BEST = { rich: 1, simple: 1, richWeak: .75, simpleWeak: .8 }, MOST = { rich: 3.4e6, simple: 8e6, richWeak: 1.3e6, simpleWeak: 2.2e6 }; // чёткость для начала и предел точек на экране
export async function createDraw(gpu, cfg, matter, canvas, { offscreen = false, smooth = !gpu.weak, rich = true, bus } = {}) {
  const { dev } = gpu, fmt = navigator.gpu.getPreferredCanvasFormat(), ctx = canvas.getContext('webgpu'), made = {}, effects = createEffects(bus), faces = createFaces(dev, gpu.buffer); ctx.configure({ device: dev, format: fmt, alphaMode: 'opaque' });
  let cam = null, map = null, stage = null, off = null, w = 0, h = 0, sharp = 1, tuned = 0; const mode = () => (me.rich ? 'rich' : 'simple') + (gpu.weak ? 'Weak' : ''), best = () => BEST[mode()];
  const me = { rich: false, refused: '', get aspect() { return w / h || 1; }, get size() { return [w, h]; }, get sharp() { return sharp; } };
  const dress = p => { if (me.light && p.setLight) p.setLight(me.light); }; me.setLight = name => { me.light = name; for (const p of Object.values(made)) dress(p); }; // время суток
  const hiring = {}; // художник собирается один раз, даже если на кнопку нажали дважды
  const hire = name => hiring[name] ||= gpu.attempt(() => (name === 'rich' ? createRich : createSimple)(gpu, cfg, matter, { fmt, smooth, effects, faces })).then(p => { if (map) p.setGround(map, stage); dress(p); if (w) p.resize(w, h); made[name] = p; });
  me.setGround = (m, s) => { map = m; stage = s; me.light = ''; effects.clear(); faces.set(m, lightOf(s).sun); for (const p of Object.values(made)) p.setGround(map, stage); };
  me.dug = list => { for (const [x, , z] of list) faces.touch(x, z); faces.refresh(); for (const p of Object.values(made)) if (p.dug) p.dug(list); }; // блоки земли изменились
  me.choose = async on => { if (on) try { await hire('rich'); } catch (e) { me.refused = e.message; gpu.error = ''; return; } me.rich = on; sharp = best(); }; // не подошла видеокарте: остаёмся с простой
  me.resize = () => {
    const k = Math.min(Math.max(.5, Math.min(devicePixelRatio || 1, 1.5) * (offscreen ? 1 : sharp)), Math.sqrt(MOST[mode()] / Math.max(1, canvas.clientWidth * canvas.clientHeight))), a = Math.max(2, Math.round(canvas.clientWidth * k)), c = Math.max(2, Math.round(canvas.clientHeight * k)); if (a === w && c === h) return; w = a; h = c; canvas.width = w; canvas.height = h; if (off) off.destroy();
    off = offscreen ? dev.createTexture({ size: [w, h], format: fmt, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC }) : null; for (const p of Object.values(made)) p.resize(w, h);
  };
  me.tune = (now, fps) => { // чёткость подстраивается, чтобы картинка не отбирала время у физики. Красивой отдаём больше. Над страной, если чёткости мало, придвигаем горизонт
    if (now - tuned < 1200) return; tuned = now; const d = matter.time.draw, most = me.rich ? gpu.weak ? 15 : 9 : 7, low = me.rich ? .55 : .5, slow = d ? d > most : fps < (me.rich && gpu.weak ? 30 : 50), easy = d ? d < most * .5 : fps > 58;
    if (slow && sharp > low) sharp = Math.max(low, sharp * .87); else if (slow && cam && cam.free) cam.see = Math.max(150, cam.see * .86); else if (easy && cam && cam.free && cam.see < 460) cam.see = Math.min(460, cam.see * 1.12); else if (easy && sharp < best()) sharp = Math.min(best(), sharp * 1.1);
  };
  me.strained = () => me.rich && sharp <= .56; // чёткость уже снижена до предела
  // view: { uniform, cam, time, seconds, mix, heat, bodies: { data, nb }, eye, dir, blend, marks: [[x, y, z, размер, [цвет]]] }; lite: только свет и ответ; shot: снять кадр
  me.frame = (view, { lite = false, shot = null } = {}) => {
    cam = view.cam;    if (me.rich) effects.step(view.seconds || 0); else effects.clear();
    matter.write(matter.buf.body, view.bodies.data); const en = dev.createCommandEncoder(); matter.light(en, { nb: view.bodies.nb, blend: view.blend, eye: view.eye.map(v => v * cfg.S), dir: view.dir }); let grab = null;
    if (!lite) {
      const out = offscreen ? off : ctx.getCurrentTexture(), p = me.rich && !view.heat && made.rich.minimum() ? made.rich : made.simple; p.paint(en, out.createView(), view, matter.stamp(null, 3) || {});
      if (shot) { const row = Math.ceil(w * 4 / 256) * 256; grab = { b: gpu.buffer(row * h, GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST), row, w, h }; en.copyTextureToBuffer({ texture: out }, { buffer: grab.b, bytesPerRow: row }, [w, h]); }
    }
    const back = matter.readback(en); dev.queue.submit([en.finish()]); if (back) matter.collect(back);
    if (grab) grab.b.mapAsync(1).then(() => shot({ data: new Uint8Array(grab.b.getMappedRange()).slice(), bpr: grab.row, W: grab.w, H: grab.h, fmt }));
  };
  await hire('simple'); await me.choose(rich); return me;
}
