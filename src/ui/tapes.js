// Окно «Записи»: недавние попытки, сохранённые, чужие, лучшие и поле для строки другого игрока. Правил игры здесь нет, всё спрашиваем у game через ask:
// save() сохранение, stage() текущий этап, fun() идёт ли он в FUN-режиме, peek(строка) что в ней, tape(этап, fun), guest(ключ) и take(ключ) сами записи, line(запись) строка,
// show(запись, чья: 'best', 'take' или 'guest') показать, play(этап, fun) играть, drop(ключ) убрать чужую, keepTake(ключ) и dropTake(ключ) сохранить и убрать свою, running() какая идёт сейчас
import '../lang.js';
import { STAGES } from '../stages.js';
import { isOpen, rating, recordsOf, stars, waysFound } from '../score.js';
import { starsOf } from '../skins.js';
import { copyText } from './copy.js';
import { lasting, many, num } from './screen.js';

const NO = { none: I18N.t('Это не похоже на запись. Скопируйте строку целиком, она начинается с EW1'), torn: I18N.t('Строка пришла не целиком или испорчена. Попросите прислать её ещё раз'), newer: I18N.t('Эта запись из более новой игры. Обновите свою'), stage: I18N.t('Такого этапа в вашей игре нет. Обновите её'), fake: I18N.t('Читер? Очки в этой записи не сходятся с тем, что в ней сделано') }; // почему строку не взять
export const about = g => [g.points ? `${many(g.points, I18N.t('очко'), I18N.t('очка'), I18N.t('очков'))} ${'★'.repeat(stars(g.points))}`.trim() : I18N.t('Без финиша'), g.n && lasting(g.n), g.kicks !== undefined && (g.kicks ? many(g.kicks, I18N.t('толчок'), I18N.t('толчка'), I18N.t('толчков')) : I18N.t('без толчков')), g.lost && I18N.t('шар улетел') + (g.lost > 1 ? ` ${many(g.lost, I18N.t('раз'), I18N.t('раза'), I18N.t('раз'))}` : '')].filter(Boolean).join(', '); // итог записи одной строкой. points: 0, если шар не дошёл
const MESSAGE = 4096, FIRST = 4; // столько знаков помещается в одно сообщение Telegram; столько недавних видно сразу
const MONTHS = [I18N.t('января'), I18N.t('февраля'), I18N.t('марта'), I18N.t('апреля'), I18N.t('мая'), I18N.t('июня'), I18N.t('июля'), I18N.t('августа'), I18N.t('сентября'), I18N.t('октября'), I18N.t('ноября'), I18N.t('декабря')];
export function when(at, now = Date.now()) { // когда была попытка: сегодня только время, раньше с днём
  const a = new Date(at), b = new Date(now), day = d => Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5), ago = day(b) - day(a), time = `${a.getHours()}:${String(a.getMinutes()).padStart(2, '0')}`; return ago <= 0 ? time : ago === 1 ? I18N.t('вчера, {0}', time) : I18N.date(a.getDate(), MONTHS[a.getMonth()], time);
}

export function createTapes(root, ask) {
  const $ = id => root.getElementById(id), box = $('tapes'), field = $('letter'), say = $('letterSay'), go = $('letterShow'), news = $('tapesNews'), list = $('reels'), me = { get on() { return !box.hidden; } }; let found = null, told = '', turn = 0, all = false, visit = false; // told: какой этап только что открылся; all: видны все недавние; visit: только что смотрели чужую, она сверху
  const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; }, stageOf = id => STAGES.find(s => s.id === id), title = s => I18N.t('Этап {0} «{1}»', s.n, s.name), named = (s, fun) => (fun ? 'FUN, ' : '') + s.name; // записи двух режимов не спутать
  const button = (text, cls, fn, label) => { const b = el('button', 'btn' + (cls ? ' ' + cls : ''), text); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.onclick = () => fn(b); return b; };

  function look() { // что в поле
    const text = field.value, got = ask.peek(text); found = got.guest ? got : null; go.disabled = !found; say.className = got.bad && got.bad !== 'empty' ? 'bad' : '';
    if (got.bad) { say.textContent = NO[got.bad] || ''; return; } const s = stageOf(got.guest.id); say.textContent = `${got.guest.fun ? 'FUN, ' : ''}${title(s)}: ${about(got.guest)}.${isOpen(ask.save(), s.id) ? '' : I18N.t(' Досмотрите до конца, и этап откроется')}`;
  }
  field.addEventListener('input', look); field.addEventListener('focus', () => field.select()); field.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go.click(); } });
  go.onclick = () => { if (!found) return; const got = found; field.value = ''; look(); ask.keep(got); ask.show(got.rec, 'guest'); if (me.on) draw(); };
  document.addEventListener('paste', e => { if (!me.on || (e.composedPath()[0] || {}).tagName === 'TEXTAREA') return; const text = e.clipboardData && e.clipboardData.getData('text'); if (text) { e.preventDefault(); field.value = text; look(); } }); // Ctrl+V работает, где бы ни стоял курсор

  async function copy(t, b, small) { // строка в буфер, а если браузер не дал, то на экран: пусть скопируют сами
    if (b.back) b.back(); /* щёлкнули ещё раз: сначала вернуть прежние слова */ const line = ask.line(t); if (!line) { me.news(I18N.t('Эта попытка слишком длинная, строкой её не передать. Смотреть можно здесь')); return; } const was = small.textContent, name = b.textContent, ok = await copyText(line); small.textContent = ok ? I18N.t('Скопировано, {0}. {1}', many(line.length, I18N.t('знак'), I18N.t('знака'), I18N.t('знаков')), line.length > MESSAGE ? I18N.t('В одно сообщение не поместится, отправьте файлом') : I18N.t('Отправьте строку другому игроку')) : I18N.t('Скопируйте выделенную строку сами'); b.textContent = ok ? I18N.t('Готово') : name;
    if (!ok) { const out = el('textarea', 'line'); out.readOnly = true; out.value = line; b.closest('.reel').append(out); out.select(); return; } const timer = setTimeout(() => b.back && b.back(), 6000); b.back = () => { clearTimeout(timer); b.back = null; small.textContent = was; b.textContent = name; };
  }
  function reel(s, head, text, buttons, cls = '') { const d = el('div', 'reel' + cls), words = el('div'), small = el('small', '', text), acts = el('div', 'acts'); words.append(el('b', '', head), small); d.append(el('i', '', String(s.n)), words, acts); acts.append(...buttons(small)); return d; }
  const sorry = text => { me.news(text); draw(); }, pick = async (get, then, text) => { const t = await get; if (t) then(t); else sorry(text); }; // запись нашлась или пропала
  function takeOf(t) { // своя попытка
    const s = stageOf(t.id), live = !t.keep && t.k === ask.running(), time = live ? I18N.t('сейчас') : when(t.at), of = I18N.t('попытку этапа {0}, {1}', s.n, time), get = then => pick(ask.take(t.k), then, I18N.t('Эта попытка не нашлась'));
    return reel(s, `${named(s, t.fun)}, ${time}`, about(t), small => [button(I18N.t('Смотреть'), '', () => get(r => ask.show(r, 'take')), I18N.t('Смотреть ') + of), ...(t.keep ? [] : [button(I18N.t('Сохранить'), '', () => sorry(ask.keepTake(t.k) ? I18N.t('Сохранено. Попытка в «Сохранённых» и сама не пропадёт') : I18N.t('Сохранённых уже сорок. Уберите лишнюю, и место появится')), I18N.t('Сохранить ') + of)]), button(I18N.t('Скопировать'), '', b => get(r => copy(r, b, small)), I18N.t('Скопировать {0}, строкой', of)), ...(t.keep ? [button('×', 'cross', () => { ask.dropTake(t.k); sorry(I18N.t('Попытка снова в «Недавних»')); }, I18N.t('Убрать из сохранённых ') + of)] : [])], live ? ' here' : '');
  }
  function guestOf(g, save) { // чужая запись
    const s = stageOf(g.id), open = isOpen(save, s.id); return reel(s, named(s, g.fun), about(g) + (open ? '' : I18N.t('. Этап откроется после просмотра')), () => [button(I18N.t('Смотреть'), open ? '' : 'main', () => pick(ask.guest(g.k), t => ask.show(t, 'guest'), I18N.t('Эта запись не нашлась. Вставьте строку ещё раз')), I18N.t('Смотреть чужую запись этапа {0}', s.n)), ...(open ? [button(I18N.t('Играть'), told === s.id ? 'main' : '', () => ask.play(s.id, g.fun), I18N.t('Играть в этап {0}', s.n))] : []), button('×', 'cross', () => { ask.drop(g.k); draw(); }, I18N.t('Убрать чужую запись этапа {0}', s.n))]);
  }
  function bestOf(s, save, mark, fun = false) { // лучшая попытка этапа
    const own = recordsOf(save, fun), has = (own.tapes || {})[s.id]; return reel(s, named(s, fun), has ? about({ points: has }) : I18N.t('{0}, записи нет', about({ points: own.best[s.id] })), small => { if (!has) return []; ask.tape(s.id, fun).then(t => { if (t && mark === turn) small.textContent = about({ points: t.points, n: t.n, kicks: t.kicks }); }); return [button(I18N.t('Смотреть'), '', () => pick(ask.tape(s.id, fun), t => ask.show(t, 'best'), I18N.t('Запись не нашлась. Она появится, когда вы снова пройдёте этап')), I18N.t('Смотреть лучшую запись этапа {0}', s.n)), button(I18N.t('Скопировать'), '', async b => { const t = await ask.tape(s.id, fun); if (t) copy(t, b, small); }, I18N.t('Скопировать лучшую запись этапа {0} строкой', s.n))]; }, s === ask.stage() && fun === ask.fun() ? ' here' : '');
  }
  function draw() {
    const save = ask.save(), mark = ++turn, now = ask.stage(), takes = save.takes || [], fresh = takes.filter(t => !t.keep), kept = takes.filter(t => t.keep), guests = save.guests || [], bests = fun => STAGES.filter(s => recordsOf(save, fun).best[s.id]).sort((a, b) => (b === now) - (a === now) || a.n - b.n), mine = bests(false), party = bests(true);
    const part = (name, title, sum, rows) => { for (const r of rows) r.dataset.list = name; return [el('h3', '', title), ...(sum ? [el('p', 'sum', sum)] : []), ...rows]; }, more = !all && fresh.length > FIRST ? [button(I18N.t('Показать ещё {0}', fresh.length - FIRST), 'more', () => { all = true; draw(); })] : [];
    const parts = {
      take: [...part('take', I18N.t('Недавние'), fresh.length ? I18N.t('Каждая попытка на этапе попадает сюда сама, даже без финиша. Старые уходят, нужные сохраните') : I18N.t('Сыграйте на любом этапе, и попытка появится здесь сама, даже если шар не дошёл'), fresh.slice(0, all ? fresh.length : FIRST).map(takeOf)), ...more], kept: kept.length ? part('kept', I18N.t('Сохранённые'), '', kept.map(takeOf)) : [], guest: guests.length ? part('guest', I18N.t('Чужие'), '', guests.map(g => guestOf(g, save))) : [],
      best: part('best', I18N.t('Лучшие'), mine.length ? I18N.t('Рейтинг {0}, {1}, {2}.{3}', num(rating(save)), many(starsOf(save), I18N.t('звезда'), I18N.t('звезды'), I18N.t('звёзд')), many(waysFound(save), I18N.t('способ'), I18N.t('способа'), I18N.t('способов')), mine.some(s => !(save.tapes || {})[s.id]) ? I18N.t(' Где записи нет, она появится, когда пройдёте этап снова') : '') : I18N.t('Пройдите этап, и ваша лучшая попытка появится здесь'), mine.map(s => bestOf(s, save, mark))),
      fun: party.length ? part('fun', I18N.t('Лучшие в FUN-режиме'), '', party.map(s => bestOf(s, save, mark, true))) : []
    }; list.replaceChildren(...(visit ? ['guest', 'take', 'kept', 'best', 'fun'] : ['take', 'kept', 'guest', 'best', 'fun']).flatMap(k => parts[k]));
  }
  let heard = ''; me.news = text => { heard = text; news.textContent = text; news.hidden = !text; }; me.retongue = () => { me.news(heard); if (!me.on) return; look(); draw(); }; // сменили язык
  me.after = (id, how) => { const s = stageOf(id); visit = true; told = how === 'open' ? id : ''; me.news(how === 'open' ? I18N.t('{0} открыт, в него можно играть', title(s)) : how === 'more' ? I18N.t('Досмотрите запись до конца, и этап {0} откроется', s.n) : ''); if (me.on) { draw(); box.scrollTop = 0; } }; // показ кончился
  me.open = (on, touch = false) => { box.hidden = !on; if (!on) { turn++; return; } told = ''; all = visit = false; me.news(''); field.value = ''; look(); draw(); box.scrollTop = 0; (touch ? $('tapesClose') : field).focus({ preventScroll: true }); };
  return me;
}
