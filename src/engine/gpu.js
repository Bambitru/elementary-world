// Доступ к видеокарте. Ошибки понятными словами: игрок увидит этот текст
const NAMES = { nvidia: 'NVIDIA', amd: 'AMD', intel: 'Intel, встроенная', apple: 'Apple', qualcomm: 'Qualcomm Adreno', arm: 'ARM Mali' };
const WEAK = /intel|qualcomm|arm|img|imagination|samsung|google|mesa|microsoft/; // встроенные, телефонные и программные

export function gpuKind(info, agent) { // weak: сетка крупнее, без сглаживания; windowsBuiltIn: можно подсказать, как включить мощную
  const vendor = (info && info.vendor || '').toLowerCase(), arc = vendor === 'intel' && /hp/.test(info.architecture || ''), weak = !arc && WEAK.test(vendor);
  return { name: arc ? 'Intel Arc' : NAMES[vendor] || info && info.vendor || 'неизвестна', weak, windowsBuiltIn: weak && vendor === 'intel' && /Windows/.test(agent) };
}

export async function openGPU() {
  if (!navigator.gpu) throw new Error('Этот браузер не умеет WebGPU, а воду и песок считает именно он. Нужен свежий Chrome или Edge, на Mac подойдёт Safari 26 и новее, на iPad система iPadOS 26 и новее.');
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new Error('Браузер не дал доступ к видеокарте. Проверьте, что в настройках браузера включено аппаратное ускорение.');
  const timing = adapter.features.has('timestamp-query');
  const dev = await adapter.requestDevice({ requiredFeatures: timing ? ['timestamp-query'] : [] });
  const modules = new Map(), programs = new Map(), gpu = { dev, timing, error: '', ...gpuKind(adapter.info, navigator.userAgent) }; // программы собираются один раз: второму игроку достаются готовые
  gpu.module = (code, label) => {
    let m = modules.get(code); if (m) return m; m = dev.createShaderModule({ code, label }); m.key = modules.size; modules.set(code, m);
    m.getCompilationInfo().then(i => { for (const x of i.messages) if (x.type === 'error') { console.error(`WGSL ${label} ${x.lineNum}:${x.linePos} ${x.message} | ${code.split('\n')[x.lineNum - 1]}`); gpu.error ||= `${label}: ${x.message}`; } });
    return m;
  };
  // Программы видеокарты собираются все сразу и параллельно. attempt ждёт их и бросает ошибку, если хоть одна не подошла
  const waiting = []; let done = 0, all = 0; const plain = (k, v) => v instanceof GPUShaderModule ? v.key : v instanceof GPUPipelineLayout ? 'свой' : v;
  gpu.pipeline = (kind, desc) => {
    const key = kind + JSON.stringify(desc, plain); let h = programs.get(key); if (!h) { h = { p: null }; programs.set(key, h); h.ready = dev[kind === 'compute' ? 'createComputePipelineAsync' : 'createRenderPipelineAsync'](desc).then(p => { h.p = p; }, e => { programs.delete(key); throw e; }); }
    all++; waiting.push(h.ready.then(() => { done++; if (gpu.progress) gpu.progress(done / all); })); return { get p() { return h.p; } }; // у каждого своя обёртка: на неё вешают свои буферы
  };
  gpu.attempt = async build => {
    dev.pushErrorScope('validation'); let made = null, bad = null; try { made = build(); await Promise.all(waiting.splice(0)); } catch (e) { bad = e; for (const w of waiting.splice(0)) w.catch(() => { }); }
    const e = await dev.popErrorScope(); if (bad || e) throw new Error((e || bad).message || String(bad)); return made;
  };
  gpu.lend = () => { // та же видеокарта для одного игрока. Что он завёл, помним, чтобы вернуть память, когда он уйдёт
    const own = new Set(), keep = make => (...a) => { const o = make.apply(dev, a), gone = o.destroy.bind(o); o.destroy = () => { own.delete(o); gone(); }; own.add(o); return o; }, extra = { createBuffer: keep(dev.createBuffer), createTexture: keep(dev.createTexture), createQuerySet: keep(dev.createQuerySet), real: dev };
    const mine = new Proxy(dev, { get: (o, k) => { if (k in extra) return extra[k]; const v = o[k]; return typeof v === 'function' ? v.bind(o) : v; } }); done = all = 0;
    return { get error() { return gpu.error; }, set error(e) { gpu.error = e; }, get progress() { return gpu.progress; }, set progress(f) { gpu.progress = f; }, dev: mine, timing, name: gpu.name, weak: gpu.weak, windowsBuiltIn: gpu.windowsBuiltIn, module: gpu.module, pipeline: gpu.pipeline, attempt: gpu.attempt, buffer: (size, usage) => mine.createBuffer({ size: Math.ceil(size / 16) * 16, usage }), free: () => { for (const o of [...own]) o.destroy(); } };
  };
  dev.addEventListener('uncapturederror', e => { if (!gpu.error) { gpu.error = e.error.message; console.error('GPU', gpu.error); } });
  return gpu;
}
