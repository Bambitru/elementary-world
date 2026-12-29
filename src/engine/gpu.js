// Доступ к видеокарте. Почему она не далась, говорит вид ошибки, слова для игрока в trouble.js
import '../lang.js';
import { cardOf } from '../blackbox.js';
import { fault, kindOf } from '../trouble.js';

const NAMES = { nvidia: 'NVIDIA', amd: 'AMD', intel: I18N.t('Intel, встроенная'), apple: 'Apple', qualcomm: 'Qualcomm Adreno', arm: 'ARM Mali' };
const WEAK = /intel|qualcomm|arm|img|imagination|samsung|google|mesa|microsoft/; // встроенные, телефонные и программные

export function gpuKind(info, agent) { // weak: сетка крупнее, без сглаживания; windowsBuiltIn: можно подсказать, как включить мощную
  const vendor = (info && info.vendor || '').toLowerCase(), arc = vendor === 'intel' && /hp/.test(info.architecture || ''), weak = !arc && WEAK.test(vendor);
  return { name: arc ? 'Intel Arc' : NAMES[vendor] || info && info.vendor || I18N.t('неизвестна'), weak, windowsBuiltIn: weak && vendor === 'intel' && /Windows/.test(agent) };
}

const ask = power => navigator.gpu.requestAdapter({ powerPreference: power }), CORE = 'core-features-and-limits', olds = new WeakSet(); let opened = '', aged = false; /* прошлую открыли в режиме совместимости: полную больше не ждём */ // какую видеокарту дали в прошлый раз
const askOld = async power => { const a = await navigator.gpu.requestAdapter({ powerPreference: power, featureLevel: 'compatibility' }).catch(() => null); if (a) olds.add(a); return a; }; // старая видеокарта: полного WebGPU не умеет, но в режиме совместимости считает
export async function secondGPU() { if (!navigator.gpu) return false; const a = await ask('low-power').catch(() => null); return !!a && cardOf(a) !== opened; } // есть ли в компьютере другая
const inTime = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(`не отвечает ${Math.round(ms / 1000)} с`)), ms); })]).finally(() => clearTimeout(t)); }; // видеокарта может и промолчать
const HARD = ['тепло: обмен', 'тепло: предметы']; // на них падал драйвер Intel 12-го поколения
const DEAF = { begin() { }, built() { }, failed() { }, lost() { } }; // никто не записывает

// gentle: программы собираем по одной и ничего лишнего не просим, так драйверу легче; hard: на каких программах он уже падал, их бережно собираем последними, и отчёт расскажет обо всех остальных; other: та видеокарта, что слабее; patient: сколько раз подождать видеокарту, если её пока нет или она ещё не открывается после сброса; watch и box записывают, что происходит
export async function openGPU({ gentle = false, other = false, patient = 0, hard = [], watch = DEAF, box = null, wait = ms => new Promise(r => setTimeout(r, ms)), limit = 15000 } = {}) {
  if (!navigator.gpu) throw globalThis.isSecureContext === false ? fault('insecure', 'страница открыта не по https, видеокарту браузер не даёт') : fault('none', 'браузер не умеет WebGPU'); const power = other ? 'low-power' : 'high-performance'; let adapter = null, dev = null, old = false, timing = false, why = null;
  for (let k = 0; !dev; k++) { // после сброса видеокарта приходит в себя не сразу: ждём всё дольше и каждый раз просим её заново, одну и ту же второй раз не открыть
    adapter = await ask(power) || (aged || !opened || k >= patient ? await askOld(power) : null); /* полную ждём, только если она уже открывалась: у старого телефона её и не было */ const late = !!adapter && olds.has(adapter), whole = late && adapter.features.has(CORE); old = late && !whole; /* old: режим совместимости. whole: спросили как старую, а она умеет всё */ timing = !gentle && !old && !!adapter && adapter.features.has('timestamp-query'); if (adapter) { opened = cardOf(adapter); aged = old; }
    if (box && (adapter || k >= patient)) box.card(adapter, (other ? 'слабая' : 'мощная') + (old ? ', режим совместимости' : ''));
    if (adapter) try { const d = await inTime(adapter.requestDevice({ requiredFeatures: [...timing ? ['timestamp-query'] : [], ...whole ? [CORE] : []] }), limit), dead = await Promise.race([d.lost, new Promise(r => setTimeout(r, 20))]); if (dead) throw new Error(dead.message || 'сразу отключилась'); dev = d; } catch (e) { why = fault(kindOf(e, true), 'видеокарта не открылась: ' + (e && e.message || e)); }
    if (dev) break; if (k >= patient && !adapter && box) box.note('режим совместимости: тоже нет'); if (k >= patient) throw why || fault('hidden', 'браузер не дал видеокарту'); if (box) box.note(`видеокарта ещё не готова, ждём ${k + 1} с`); await wait(1000 * (k + 1));
  }
  if (old) gentle = true;
  const modules = new Map(), programs = new Map(), gpu = { dev, timing, old, gentle, error: '', lost: false, ...gpuKind(adapter.info, navigator.userAgent) }; if (old) gpu.weak = true; // программы собираются один раз: второму игроку достаются готовые
  const gone = new Promise((_, no) => { dev.lost.then(i => { gpu.lost = true; watch.lost(i); no(fault('lost', i.message || 'видеокарта сбросилась')); }); }); gone.catch(() => { }); // связь пропала: ответов можно ждать вечно
  gpu.module = (code, label) => {
    if (old) code = code.replaceAll('@interpolate(flat)', '@interpolate(flat, either)'); let m = modules.get(code); if (m) return m; m = dev.createShaderModule({ code, label }); m.key = modules.size; modules.set(code, m);
    m.getCompilationInfo().then(i => { for (const x of i.messages) if (x.type === 'error') { console.error(`WGSL ${label} ${x.lineNum}:${x.linePos} ${x.message} | ${code.split('\n')[x.lineNum - 1]}`); gpu.error ||= `${label}: ${x.message}`; } });
    return m;
  };
  // Программы видеокарты собираются все сразу и параллельно. attempt ждёт их и бросает ошибку, если хоть одна не подошла
  const waiting = []; let done = 0, all = 0, line = Promise.resolve(), broke = null; /* на какой программе пропала связь */ const plain = (k, v) => v instanceof GPUShaderModule ? v.key : v instanceof GPUPipelineLayout ? 'свой' : v;
  gpu.pipeline = (kind, desc) => {
    const key = kind + JSON.stringify(desc, plain); let h = programs.get(key); if (!h) { h = { p: null }; programs.set(key, h); const make = () => { if (gpu.lost) throw fault('lost', 'видеокарта сбросилась'); watch.begin(desc.label); return dev[kind === 'compute' ? 'createComputePipelineAsync' : 'createRenderPipelineAsync'](desc); }; const last = gentle && [...HARD, ...hard].includes(desc.label); h.ready = (last ? Promise.resolve().then(() => { const p = line.then(make); line = p.catch(() => { }); return p; }) /* когда остальные уже встали в очередь */ : gentle ? line.then(make) : (async () => make())()).then(p => { h.p ||= p; watch.built(desc.label); }, e => { programs.delete(key); if (!e.kind) { const text = `${desc.label}: ${e && e.message || e}`; watch.failed(desc.label, e && e.message || e); e = fault(kindOf(e, gpu.lost), text); if (e.kind === 'lost') { e.program = desc.label; gpu.lost = true; broke ||= e; } } throw e; }); if (!last) line = h.ready.catch(() => { }); }
    all++; waiting.push(h.ready.then(() => { done++; if (gpu.progress) gpu.progress(done / all); })); return { get p() { return h.p ||= dev[kind === 'compute' ? 'createComputePipeline' : 'createRenderPipeline'](desc); /* понадобилась раньше, чем собралась: собираем на месте */ } }; // у каждого своя обёртка: на неё вешают свои буферы
  };
  gpu.attempt = async build => {
    dev.pushErrorScope('out-of-memory'); dev.pushErrorScope('validation'); const pop = () => Promise.race([dev.popErrorScope().catch(() => null), gone.catch(() => null)]); let made = null, bad = null, wrong, little; try { try { made = build(); } finally { wrong = pop(); little = pop(); } /* ловушки снимаем сразу: пока программы собираются, игра уже может рисовать, её ошибки сюда не относятся */ const all = waiting.splice(0); for (const w of all) w.catch(() => { }); await Promise.race([Promise.all(all), gone]); } catch (e) { bad = e; for (const w of waiting.splice(0)) w.catch(() => { }); }
    wrong = await wrong; little = await little; if (bad && bad.kind === 'lost') { await Promise.race([dev.lost, new Promise(r => setTimeout(r, 400))]); await new Promise(r => setTimeout(r, 30)); throw broke || bad; } /* причину браузер говорит чуть позже */ if (little) throw fault('memory', little.message); const e = wrong || bad; if (e) throw e.kind ? e : fault(kindOf(e, gpu.lost), e.message || String(e)); return made;
  };
  gpu.lend = () => { // та же видеокарта для одного игрока. Что он завёл, помним, чтобы вернуть память, когда он уйдёт
    const own = new Map(), keep = make => (...a) => { const o = make.apply(dev, a), gone = o.destroy.bind(o); o.destroy = () => { own.delete(o); gone(); }; own.set(o, a[0].size > 0 ? +a[0].size : 0); return o; }, extra = { createBuffer: keep(dev.createBuffer), createTexture: keep(dev.createTexture), createQuerySet: keep(dev.createQuerySet), real: dev };
    const mine = new Proxy(dev, { get: (o, k) => { if (k in extra) return extra[k]; const v = o[k]; return typeof v === 'function' ? v.bind(o) : v; } }); done = all = 0;
    return { get error() { return gpu.error; }, set error(e) { gpu.error = e; }, get progress() { return gpu.progress; }, set progress(f) { gpu.progress = f; }, dev: mine, timing, old: gpu.old, gentle: gpu.gentle, name: gpu.name, weak: gpu.weak, windowsBuiltIn: gpu.windowsBuiltIn, module: gpu.module, pipeline: gpu.pipeline, attempt: gpu.attempt, buffer: (size, usage) => mine.createBuffer({ size: Math.ceil(size / 16) * 16, usage }), free: () => { for (const o of [...own.keys()]) o.destroy(); }, get taken() { let s = 0; for (const v of own.values()) s += v; return s; } /* сколько памяти заняли буферы */ };
  };
  dev.addEventListener('uncapturederror', e => { if (box) box.note('ошибка видеокарты: ' + e.error.message); if (!gpu.error) { gpu.error = e.error.message; console.error('GPU', gpu.error); } });
  return gpu;
}
