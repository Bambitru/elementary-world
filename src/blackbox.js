// Чёрный ящик: на чём запущена игра и что она делала. Если она не открылась или сломалась, отсюда берётся текст: игрок его копирует и присылает.
// В нём только ошибка, браузер и видеокарта. Ни имени, ни пути к файлу, ни сохранений
import './lang.js';
import { RELEASE } from './release.js';

const LINES = 40, MOST = 5200; // сколько строк журнала помнить; длиннее этого текст не бывает: он должен пройти в мессенджер
export const clean = (s, n = 500) => { s = String(s).replace(/(?:file|https?|blob|about):[^\s()"']*?((?::\d+){0,2})(?=[\s()"']|$)/g, (_, at) => 'игра' + at).replace(/[A-Za-z]:\\(?:Users|Documents and Settings)\\[^\\\s]+/g, '~').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }; // путь к файлу выдаёт имя пользователя, поэтому его вырезаем
const sec = ms => (ms / 1000).toFixed(1).replace('.', ','), MB = v => Math.round(v / 1048576) + ' МБ', soon = (p, ms, other) => Promise.race([Promise.resolve(p).catch(() => other), new Promise(r => setTimeout(r, ms, other))]);

export const cardOf = a => { // видеокарта словами браузера
  if (!a) return 'нет'; const i = a.info || {}, name = [i.vendor, i.architecture, i.device, i.description].filter(Boolean).join(', ') || 'без имени'; return clean(name, 200) + (i.isFallbackAdapter || a.isFallbackAdapter ? ', программная' : '');
};
const LIMITS = [['maxBufferSize', 'буфер', MB], ['maxStorageBufferBindingSize', 'в программу', MB], ['maxStorageBuffersPerShaderStage', 'буферов', String], ['maxComputeWorkgroupStorageSize', 'группа', v => v + ' Б'], ['maxComputeInvocationsPerWorkgroup', 'потоков', String], ['maxTextureDimension3D', 'объём', String]];
const ABLE = ['core-features-and-limits', 'timestamp-query', 'shader-f16', 'subgroups', 'float32-filterable', 'bgra8unorm-storage']; // остальное о причине не говорит
const limitsOf = a => a && a.limits ? LIMITS.filter(([k]) => a.limits[k] !== undefined).map(([k, name, say]) => `${name} ${say(a.limits[k])}`).join(', ') : '';

export function webglOf(power, doc = document) { // WebGL называет модель видеокарты, а WebGPU её скрывает
  try { const g = doc.createElement('canvas').getContext('webgl', { powerPreference: power }); if (!g) return 'нет'; const x = g.getExtension('WEBGL_debug_renderer_info'), name = clean(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER), 200), off = g.getExtension('WEBGL_lose_context'); if (off) off.loseContext(); return name; } catch (e) { return 'ошибка: ' + clean(e && e.message || e, 120); }
}
export const systemOf = (platform, version) => { const n = parseInt(version, 10); return platform === 'Windows' && n >= 0 ? `Windows ${n >= 13 ? '11' : n > 0 ? '10' : 'старее 10'} (${version})` : [platform, version].filter(Boolean).join(' '); }; // Windows 11 называет себя версией 13 и больше
async function computer(nav = navigator, win = window) {
  const d = nav.userAgentData, h = d && d.getHighEntropyValues ? await soon(d.getHighEntropyValues(['platformVersion', 'architecture', 'bitness', 'model', 'fullVersionList']), 800, {}) || {} : {}, list = (h.fullVersionList || d && d.brands || []).filter(b => !/not.?a.?brand/i.test(b.brand.replace(/[^a-z]/gi, ' '))).map(b => `${b.brand} ${b.version}`);
  return [`Браузер: ${list.join(', ') || '?'}`, `Полностью: ${clean(nav.userAgent, 260)}`, `Система: ${systemOf(h.platform || d && d.platform || nav.platform || '?', h.platformVersion || '')}${h.architecture ? `, ${h.architecture} ${h.bitness || ''}` : ''}${h.model ? ', ' + h.model : ''}`,
    `Процессор: ядер ${nav.hardwareConcurrency || '?'}, память ${nav.deviceMemory ? (nav.deviceMemory >= 8 ? 'от ' : '') + nav.deviceMemory + ' ГБ' : '?'}`, `Экран: ${win.screen.width}×${win.screen.height}, масштаб ${+(win.devicePixelRatio || 1).toFixed(2)}, окно ${win.innerWidth}×${win.innerHeight}, касаний ${nav.maxTouchPoints || 0}`, `Язык: ${nav.language}, в игре ${I18N.lang}. Открыта ${win.location.protocol === 'file:' ? 'из файла' : 'по ссылке'}${win.top !== win ? ', внутри другой страницы' : ''}`];
}

export function createBox({ now = () => performance.now(), date = () => new Date(), look = webglOf, about = computer } = {}) {
  const lines = [], tries = [], cards = []; let more = () => [];
  const me = {
    note(text) { text = clean(text, 320); const l = lines[lines.length - 1]; if (l && l.text === text) { l.n++; l.last = now(); return; } lines.push({ at: now(), text, n: 1 }); if (lines.length > LINES) lines.splice(8, 1); }, // начало помним всегда: сбой запуска виден там
    try(name) { // попытка запуска. Программы видеокарты: какие начали, какие готовы и за сколько
      const t = { name, at: now(), programs: new Map(), end: '', lost: '', took: 0 }; tries.push(t); me.note(`попытка ${tries.length}: ${name}`);
      return { begin: label => { t.programs.set(label, { at: now(), ms: -1 }); }, built: label => { const p = t.programs.get(label); if (p) p.ms = now() - p.at; }, failed: (label, why) => { const p = t.programs.get(label); if (p) p.bad = true; me.note(`программа «${label}» не собралась: ${clean(why, 110)}`); }, lost: i => { if (i.reason === 'destroyed') return; t.lost = `${i.reason || 'unknown'}: ${clean(i.message || 'без пояснений', 400)}`; me.note('связь с видеокартой потеряна, ' + t.lost); }, end: why => { if (t.end) return; t.end = clean(why, 600); t.took = now() - t.at; me.note(`попытка ${tries.indexOf(t) + 1} не удалась`); }, done: () => { t.took = now() - t.at; me.note('остров собран'); } };
    },
    card(a, how) { const text = cardOf(a); if (!cards.some(c => c.text === text)) cards.push({ text, how, limits: limitsOf(a), able: a && a.features ? ABLE.filter(f => a.features.has(f)).join(', ') : '' }); me.note(`видеокарта (${how}): ${text}`); },
    more(fn) { more = fn; }, // что добавит сама игра: этап, настройки, прошлые сбои
    get tries() { return tries; }
  };
  const some = (...list) => list.filter(s => typeof s === 'string' && s !== ''), attempt = (t, i) => {
    const all = [...t.programs], ready = all.filter(([, p]) => p.ms >= 0), wait = all.filter(([, p]) => p.ms < 0);
    return some(`${i + 1}. ${t.name}: ${sec(t.took || now() - t.at)} с, программ готово ${ready.length} из ${all.length}`, t.end && `   ошибка: ${t.end}`, t.lost && `   потеряна связь: ${t.lost}`,
      wait.length && `   не готовы: ${wait.map(([l, p]) => l + (p.bad ? ' (ошибка)' : '')).join(', ').slice(0, 500)}`, ready.length && `   готовы, мс: ${ready.map(([l, p]) => `${l} ${Math.round(p.ms)}`).join(', ').slice(0, 700)}`);
  };
  me.report = async (e, kind = '') => { // весь текст. Собираем быстро: что не ответило за секунду, того в нём нет
    const d = date(), zone = -d.getTimezoneOffset() / 60, two = n => String(n).padStart(2, '0'), stack = e && e.stack && !e.kind ? clean(String(e.stack).split('\n').slice(0, 7).join(' | '), 700) : ''; let pc = [], own = [];
    try { pc = await soon(about(), 1200, []); } catch { /* браузер не рассказал */ } try { own = more().filter(Boolean).map(s => clean(s, 420)); } catch (x) { own = ['о себе не рассказала: ' + clean(x && x.message || x, 120)]; } const strong = look('high-performance'), weak = look('low-power');
    const parts = [
      some('«Элементарный мир», данные об ошибке', `Выпуск ${RELEASE}. ${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}, пояс UTC${zone < 0 ? '−' : '+'}${Math.abs(zone)}, через ${sec(now())} с после открытия`),
      some(`ОШИБКА${kind && ` (${kind})`}: ${clean(e && e.message || e, 700)}`, stack && `Где: ${stack}`), tries.length ? ['ПОПЫТКИ ЗАПУСКА', ...tries.flatMap(attempt)] : [],
      ['ВИДЕОКАРТА', ...(cards.length ? cards.flatMap(c => some(`WebGPU (${c.how}): ${c.text}`, c.limits && `   пределы: ${c.limits}`, c.able && `   умеет: ${clean(c.able, 420)}`)) : ['WebGPU: нет']), ...some(`WebGL: ${strong}`, weak !== strong && `WebGL, слабая: ${weak}`, 'Драйвер: браузер его версию не говорит, она видна по адресу chrome://gpu в строке Driver version')], pc.length ? ['КОМПЬЮТЕР', ...pc] : [], own.length ? ['ИГРА', ...own] : []
    ], text = parts.filter(p => p.length).map(p => p.join('\n')).join('\n\n'), log = lines.map(l => `${sec(l.at)} ${l.text}${l.n > 1 ? ` ×${l.n}` : ''}`); while (log.length > 6 && text.length + log.join('\n').length > MOST) log.splice(3, 1);
    return `${text}\n\nЖУРНАЛ, секунды\n${log.join('\n')}`;
  };
  return me;
}
