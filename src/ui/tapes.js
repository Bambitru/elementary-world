// Окно «Записи»: недавние попытки, сохранённые, чужие, лучшие и поле для строки другого игрока. Правил игры здесь нет, всё спрашиваем у game через ask:
// save() сохранение, stage() текущий этап, peek(строка) что в ней, tape(этап), guest(ключ) и take(ключ) сами записи, line(запись) строка,
// show(запись, чья: 'best', 'take' или 'guest') показать, play(этап) играть, drop(ключ) убрать чужую, keepTake(ключ) и dropTake(ключ) сохранить и убрать свою, running() какая идёт сейчас
import { STAGES } from '../stages.js';
import { isOpen, rating, stars, waysFound } from '../score.js';
import { starsOf } from '../skins.js';
import { copyText } from './copy.js';
import { lasting, many, num } from './screen.js';

const NO = { none: 'Это не похоже на запись. Скопируйте строку целиком, она начинается с EW1', torn: 'Строка пришла не целиком или испорчена. Попросите прислать её ещё раз', newer: 'Эта запись из более новой игры. Обновите свою', stage: 'Такого этапа в вашей игре нет. Обновите её', fake: 'Читер? Очки в этой записи не сходятся с тем, что в ней сделано' }; // почему строку не взять
export const about = g => [g.points ? `${many(g.points, 'очко', 'очка', 'очков')} ${'★'.repeat(stars(g.points))}`.trim() : 'Без финиша', g.n && lasting(g.n), g.kicks !== undefined && (g.kicks ? many(g.kicks, 'толчок', 'толчка', 'толчков') : 'без толчков'), g.lost && 'шар улетел' + (g.lost > 1 ? ` ${many(g.lost, 'раз', 'раза', 'раз')}` : '')].filter(Boolean).join(', '); // итог записи одной строкой. points: 0, если шар не дошёл
const MESSAGE = 4096, FIRST = 4; // столько знаков помещается в одно сообщение Telegram; столько недавних видно сразу
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
export function when(at, now = Date.now()) { // когда была попытка: сегодня только время, раньше с днём
  const a = new Date(at), b = new Date(now), day = d => Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5), ago = day(b) - day(a), time = `${a.getHours()}:${String(a.getMinutes()).padStart(2, '0')}`; return ago <= 0 ? time : ago === 1 ? `вчера, ${time}` : `${a.getDate()} ${MONTHS[a.getMonth()]}, ${time}`;
}

export function createTapes(root, ask) {
  const $ = id => root.getElementById(id), box = $('tapes'), field = $('letter'), say = $('letterSay'), go = $('letterShow'), news = $('tapesNews'), list = $('reels'), me = { get on() { return !box.hidden; } }; let found = null, told = '', turn = 0, all = false, visit = false; // told: какой этап только что открылся; all: видны все недавние; visit: только что смотрели чужую, она сверху
  const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; }, stageOf = id => STAGES.find(s => s.id === id), title = s => `Этап ${s.n} «${s.name}»`;
  const button = (text, cls, fn, label) => { const b = el('button', 'btn' + (cls ? ' ' + cls : ''), text); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.onclick = () => fn(b); return b; };

  function look() { // что в поле
    const text = field.value, got = ask.peek(text); found = got.guest ? got : null; go.disabled = !found; say.className = got.bad && got.bad !== 'empty' ? 'bad' : '';
    if (got.bad) { say.textContent = NO[got.bad] || ''; return; } const s = stageOf(got.guest.id); say.textContent = `${title(s)}: ${about(got.guest)}.${isOpen(ask.save(), s.id) ? '' : ' Досмотрите до конца, и этап откроется'}`;
  }
  field.addEventListener('input', look); field.addEventListener('focus', () => field.select()); field.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go.click(); } });
  go.onclick = () => { if (!found) return; const got = found; field.value = ''; look(); ask.keep(got); ask.show(got.rec, 'guest'); if (me.on) draw(); };
  document.addEventListener('paste', e => { if (!me.on || (e.composedPath()[0] || {}).tagName === 'TEXTAREA') return; const text = e.clipboardData && e.clipboardData.getData('text'); if (text) { e.preventDefault(); field.value = text; look(); } }); // Ctrl+V работает, где бы ни стоял курсор

  async function copy(t, b, small) { // строка в буфер, а если браузер не дал, то на экран: пусть скопируют сами
    if (b.back) b.back(); /* щёлкнули ещё раз: сначала вернуть прежние слова */ const line = ask.line(t); if (!line) { me.news('Эта попытка слишком длинная, строкой её не передать. Смотреть можно здесь'); return; } const was = small.textContent, name = b.textContent, ok = await copyText(line); small.textContent = ok ? `Скопировано, ${many(line.length, 'знак', 'знака', 'знаков')}. ${line.length > MESSAGE ? 'В одно сообщение не поместится, отправьте файлом' : 'Отправьте строку другому игроку'}` : 'Скопируйте выделенную строку сами'; b.textContent = ok ? 'Готово' : name;
    if (!ok) { const out = el('textarea', 'line'); out.readOnly = true; out.value = line; b.closest('.reel').append(out); out.select(); return; } const timer = setTimeout(() => b.back && b.back(), 6000); b.back = () => { clearTimeout(timer); b.back = null; small.textContent = was; b.textContent = name; };
  }
  function reel(s, head, text, buttons, cls = '') { const d = el('div', 'reel' + cls), words = el('div'), small = el('small', '', text), acts = el('div', 'acts'); words.append(el('b', '', head), small); d.append(el('i', '', String(s.n)), words, acts); acts.append(...buttons(small)); return d; }
  const sorry = text => { me.news(text); draw(); }, pick = async (get, then, text) => { const t = await get; if (t) then(t); else sorry(text); }; // запись нашлась или пропала
  function takeOf(t) { // своя попытка
    const s = stageOf(t.id), live = !t.keep && t.k === ask.running(), time = live ? 'сейчас' : when(t.at), of = `попытку этапа ${s.n}, ${time}`, get = then => pick(ask.take(t.k), then, 'Эта попытка не нашлась');
    return reel(s, `${s.name}, ${time}`, about(t), small => [button('Смотреть', '', () => get(r => ask.show(r, 'take')), 'Смотреть ' + of), ...(t.keep ? [] : [button('Сохранить', '', () => sorry(ask.keepTake(t.k) ? 'Сохранено. Попытка в «Сохранённых» и сама не пропадёт' : 'Сохранённых уже сорок. Уберите лишнюю, и место появится'), 'Сохранить ' + of)]), button('Скопировать', '', b => get(r => copy(r, b, small)), `Скопировать ${of}, строкой`), ...(t.keep ? [button('×', 'cross', () => { ask.dropTake(t.k); sorry('Попытка снова в «Недавних»'); }, 'Убрать из сохранённых ' + of)] : [])], live ? ' here' : '');
  }
  function guestOf(g, save) { // чужая запись
    const s = stageOf(g.id), open = isOpen(save, s.id); return reel(s, s.name, about(g) + (open ? '' : '. Этап откроется после просмотра'), () => [button('Смотреть', open ? '' : 'main', () => pick(ask.guest(g.k), t => ask.show(t, 'guest'), 'Эта запись не нашлась. Вставьте строку ещё раз'), `Смотреть чужую запись этапа ${s.n}`), ...(open ? [button('Играть', told === s.id ? 'main' : '', () => ask.play(s.id), `Играть в этап ${s.n}`)] : []), button('×', 'cross', () => { ask.drop(g.k); draw(); }, `Убрать чужую запись этапа ${s.n}`)]);
  }
  function bestOf(s, save, mark) { // лучшая попытка этапа
    const has = (save.tapes || {})[s.id]; return reel(s, s.name, has ? about({ points: has }) : `${about({ points: save.best[s.id] })}, записи нет`, small => { if (!has) return []; ask.tape(s.id).then(t => { if (t && mark === turn) small.textContent = about({ points: t.points, n: t.n, kicks: t.kicks }); }); return [button('Смотреть', '', () => pick(ask.tape(s.id), t => ask.show(t, 'best'), 'Запись не нашлась. Она появится, когда вы снова пройдёте этап'), `Смотреть лучшую запись этапа ${s.n}`), button('Скопировать', '', async b => { const t = await ask.tape(s.id); if (t) copy(t, b, small); }, `Скопировать лучшую запись этапа ${s.n} строкой`)]; }, s === ask.stage() ? ' here' : '');
  }
  function draw() {
    const save = ask.save(), mark = ++turn, now = ask.stage(), takes = save.takes || [], fresh = takes.filter(t => !t.keep), kept = takes.filter(t => t.keep), guests = save.guests || [], mine = STAGES.filter(s => save.best[s.id]).sort((a, b) => (b === now) - (a === now) || a.n - b.n);
    const part = (name, title, sum, rows) => { for (const r of rows) r.dataset.list = name; return [el('h3', '', title), ...(sum ? [el('p', 'sum', sum)] : []), ...rows]; }, more = !all && fresh.length > FIRST ? [button(`Показать ещё ${fresh.length - FIRST}`, 'more', () => { all = true; draw(); })] : [];
    const parts = {
      take: [...part('take', 'Недавние', fresh.length ? 'Каждая попытка на этапе попадает сюда сама, даже без финиша. Старые уходят, нужные сохраните' : 'Сыграйте на любом этапе, и попытка появится здесь сама, даже если шар не дошёл', fresh.slice(0, all ? fresh.length : FIRST).map(takeOf)), ...more], kept: kept.length ? part('kept', 'Сохранённые', '', kept.map(takeOf)) : [], guest: guests.length ? part('guest', 'Чужие', '', guests.map(g => guestOf(g, save))) : [],
      best: part('best', 'Лучшие', mine.length ? `Рейтинг ${num(rating(save))}, ${many(starsOf(save), 'звезда', 'звезды', 'звёзд')}, ${many(waysFound(save), 'способ', 'способа', 'способов')}.${mine.some(s => !(save.tapes || {})[s.id]) ? ' Где записи нет, она появится, когда пройдёте этап снова' : ''}` : 'Пройдите этап, и ваша лучшая попытка появится здесь', mine.map(s => bestOf(s, save, mark)))
    }; list.replaceChildren(...(visit ? ['guest', 'take', 'kept', 'best'] : ['take', 'kept', 'guest', 'best']).flatMap(k => parts[k]));
  }
  me.news = text => { news.textContent = text; news.hidden = !text; };
  me.after = (id, how) => { const s = stageOf(id); visit = true; told = how === 'open' ? id : ''; me.news(how === 'open' ? `${title(s)} открыт, в него можно играть` : how === 'more' ? `Досмотрите запись до конца, и этап ${s.n} откроется` : ''); if (me.on) { draw(); box.scrollTop = 0; } }; // показ кончился
  me.open = (on, touch = false) => { box.hidden = !on; if (!on) { turn++; return; } told = ''; all = visit = false; me.news(''); field.value = ''; look(); draw(); box.scrollTop = 0; (touch ? $('tapesClose') : field).focus({ preventScroll: true }); };
  return me;
}
