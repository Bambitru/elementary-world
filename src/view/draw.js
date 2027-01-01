// Рисование кадра. Два художника на выбор: красивый (rich) и простой; простой же показывает тепло
import { createSimple } from './simple.js';
import { createRich } from './rich/index.js';
import { createEffects } from './rich/effects.js';
import { createFaces } from './faces.js';
import { createBalls } from './balls.js';
import { lightOf } from './rich/lights.js';
import { createBeat, createTune } from './tune.js';

const BEST = { rich: 1, simple: 1, richWeak: .75, simpleWeak: .8 }, MOST = { rich: 3.4e6, simple: 8e6, richWeak: 1.3e6, simpleWeak: 2.2e6 }, GOAL = { rich: 60, simple: 60, richWeak: 40, simpleWeak: 55 }, LOW = .55, DRAFT = .25, EVERY = 6; // чёткость для начала, предел точек на экране, сколько кадров в секунду нужно; черновая картинка для проверок: чёткость и какой по счёту кадр рисуем
export async function createDraw(gpu, cfg, matter, canvas, { offscreen = false, smooth = !gpu.weak, rich = true, draft = false, bus } = {}) {
  const { dev } = gpu, fmt = navigator.gpu.getPreferredCanvasFormat(), ctx = canvas.getContext('webgpu'), made = {}, effects = createEffects(bus), faces = createFaces(dev, gpu.buffer), balls = createBalls(dev, { draft }); ctx.configure({ device: dev.real || dev, format: fmt, alphaMode: 'opaque' });
  let map = null, stage = null, off = null, w = 0, h = 0, turn = 0; const mode = () => (me.rich ? 'rich' : 'simple') + (gpu.weak ? 'Weak' : ''), ratio = () => Math.min(devicePixelRatio || 1, 1.5), top = () => Math.max(LOW, Math.min(BEST[mode()], Math.sqrt(MOST[mode()] / Math.max(1, canvas.clientWidth * canvas.clientHeight)) / ratio()));
  const beat = createBeat(), tune = createTune({ best: 1, low: LOW, goal: 60 });
  const me = { rich: false, refused: '', get aspect() { return w / h || 1; }, get size() { return [w, h]; }, get sharp() { return tune.sharp; }, get hz() { return beat.hz; }, beat: beat.tick };
  const dress = p => { if (me.light && p.setLight) p.setLight(me.light, offscreen); }; me.setLight = name => { me.light = name; for (const p of Object.values(made)) dress(p); }; // время суток
  const hiring = {}; // художник собирается один раз, даже если на кнопку нажали дважды
  const hire = name => hiring[name] ||= gpu.attempt(() => (name === 'rich' ? createRich : createSimple)(gpu, cfg, matter, { fmt, smooth, effects, faces, balls })).then(p => { if (map) p.setGround(map, stage); dress(p); if (w) p.resize(w, h); made[name] = p; });
  const plain = () => { if (!made.simple) hire('simple').catch(e => { console.warn('простая картинка не подошла:', e.message); gpu.error = ''; }); return made.simple; }; // простую собираем, только когда она понадобилась: показать тепло или нарисовать в крошечном окне
  me.setGround = (m, s) => { if (m.map) m.map.bare = s && s.bare; map = m; stage = s; me.light = ''; effects.clear(); faces.set(m, lightOf(s).sun); for (const p of Object.values(made)) p.setGround(map, stage); };
  me.dug = list => { for (const [x, , z] of list) faces.touch(x, z); faces.refresh(); for (const p of Object.values(made)) if (p.dug) p.dug(list); }; // блоки земли изменились
  let paned = false; me.tumble = (x, z) => { paned = faces.tumble(x, z); }; // кусок лабиринта отвалился: зовут, пока блоки ещё на месте
  me.bare = (x, z) => { const list = []; for (let a = x; a < x + 16; a++) for (let c = z; c < z + 16; c++) list.push([a, 0, c]); for (const p of Object.values(made)) { if (p.dug) p.dug(list); if (paned && p.glass) p.glass(); } paned = false; }; // блоков уже нет: трава и стёкла уходят вместе с ними
  me.choose = async on => { try { await hire(on ? 'rich' : 'simple'); } catch (e) { if (on) me.refused = e.message; else if (!made.rich) throw e; gpu.error = ''; return; } me.rich = on; tune.reset({ best: top(), low: LOW, goal: GOAL[mode()] }); }; // не подошла видеокарте: остаёмся с простой
  me.resize = () => {
    const k = draft ? DRAFT : Math.min(Math.max(.5, ratio() * (offscreen ? 1 : tune.sharp)), Math.sqrt(MOST[mode()] / Math.max(1, canvas.clientWidth * canvas.clientHeight))), a = Math.max(2, Math.round(canvas.clientWidth * k)), c = Math.max(2, Math.round(canvas.clientHeight * k)); if (a === w && c === h) return; w = a; h = c; canvas.width = w; canvas.height = h; if (off) off.destroy();
    off = offscreen ? dev.createTexture({ size: [w, h], format: fmt, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC }) : null; for (const p of Object.values(made)) p.resize(w, h);
  };
  me.tune = fps => { tune.tick({ fps, ms: matter.time.draw, hz: beat.hz, top: top() }); }; // чёткость подстраивается, чтобы хватало кадров. Даль не трогаем: вся страна это мало граней, а обрезанная видна сразу
  me.strained = () => me.rich && tune.sharp <= LOW + .01; // чёткость уже снижена до предела
  // view: { uniform, cam, time, seconds, mix, heat, bodies: { data, nb }, eye, dir, blend, marks: [[x, y, z, размер, [цвет]]], field: стенки силового поля, см. field.js, или null }; lite: только свет и ответ; shot: снять кадр
  me.frame = (view, { lite = false, shot = null } = {}) => {
    if (draft && !lite && !shot) lite = turn++ % EVERY > 0; const dim = draft && lite; // пропущенный кадр: на экране остаётся прошлый
    faces.step(view.seconds || 0); if (me.rich) effects.step(view.seconds || 0); else effects.clear();
    if (!lite) balls.step(view.bodies); matter.write(matter.buf.body, view.bodies.data); const en = dev.createCommandEncoder(); matter.light(en, { nb: view.bodies.nb, blend: draft ? 1 : view.blend, dim, eye: view.eye.map(v => v * cfg.S), dir: view.dir }); let grab = null;
    if (!lite) {
      const out = offscreen ? off : ctx.getCurrentTexture(), able = me.rich && made.rich.minimum(), p = able && !view.heat ? made.rich : plain() || (able ? made.rich : null); /* пока простая собирается, рисует красивая */ if (p) p.paint(en, out.createView(), view, matter.stamp(null, 3) || {});
      if (shot) { const row = Math.ceil(w * 4 / 256) * 256; grab = { b: gpu.buffer(row * h, GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST), row, w, h }; en.copyTextureToBuffer({ texture: out }, { buffer: grab.b, bytesPerRow: row }, [w, h]); }
    }
    const back = matter.readback(en); dev.queue.submit([en.finish()]); if (back) matter.collect(back);
    if (grab) grab.b.mapAsync(1).then(() => shot({ data: new Uint8Array(grab.b.getMappedRange()).slice(), bpr: grab.row, W: grab.w, H: grab.h, fmt }));
  };
  await me.choose(rich && !gpu.old); if (!me.rich) await hire('simple'); return me;
}
