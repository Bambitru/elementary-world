// Окно «Записи»: свои лучшие попытки, чужие и поле для строки другого игрока. Правил игры здесь нет, всё спрашиваем у game через ask:
// save() сохранение, stage() текущий этап, peek(строка) что в ней, tape(этап) и guest(ключ) сами записи, line(запись) строка,
// show(запись, чужая ли, строка) показать, play(этап) играть, drop(ключ) убрать чужую
import { STAGES } from '../stages.js';
import { isOpen, rating, stars, waysFound } from '../score.js';
import { starsOf } from '../skins.js';
import { copyText } from './copy.js';
import { lasting, many, num } from './screen.js';

const NO = { none: 'Это не похоже на запись. Скопируйте строку целиком, она начинается с EW1', torn: 'Строка пришла не целиком или испорчена. Попросите прислать её ещё раз', newer: 'Эта запись из более новой игры. Обновите свою', stage: 'Такого этапа в вашей игре нет. Обновите её', fake: 'Читер? Очки в этой записи не сходятся с тем, что в ней сделано' }; // почему строку не взять
export const about = g => [g.points ? `${many(g.points, 'очко', 'очка', 'очков')} ${'★'.repeat(stars(g.points))}`.trim() : 'Без финиша', g.n && lasting(g.n), g.kicks !== undefined && (g.kicks ? many(g.kicks, 'толчок', 'толчка', 'толчков') : 'без толчков'), g.lost && 'шар улетел' + (g.lost > 1 ? ` ${many(g.lost, 'раз', 'раза', 'раз')}` : '')].filter(Boolean).join(', '); // итог записи одной строкой. points: 0, если шар не дошёл
const MESSAGE = 4096; // столько знаков помещается в одно сообщение Telegram

export function createTapes(root, ask) {
  const $ = id => root.getElementById(id), box = $('tapes'), field = $('letter'), say = $('letterSay'), go = $('letterShow'), news = $('tapesNews'), list = $('reels'), me = { get on() { return !box.hidden; } }; let found = null, told = '', turn = 0;
  const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; }, stageOf = id => STAGES.find(s => s.id === id), title = s => `Этап ${s.n} «${s.name}»`;
  const button = (text, cls, fn, label) => { const b = el('button', 'btn' + (cls ? ' ' + cls : ''), text); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.onclick = () => fn(b); return b; };

  function look() { // что в поле
    const text = field.value, got = ask.peek(text); found = got.guest ? got : null; go.disabled = !found; say.className = got.bad && got.bad !== 'empty' ? 'bad' : '';
    if (got.bad) { say.textContent = NO[got.bad] || ''; return; } const s = stageOf(got.guest.id); say.textContent = `${title(s)}: ${about(got.guest)}.${isOpen(ask.save(), s.id) ? '' : ' Досмотрите до конца, и этап откроется'}`;
  }
  field.addEventListener('input', look); field.addEventListener('focus', () => field.select()); field.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go.click(); } });
  go.onclick = () => { if (!found) return; const got = found; field.value = ''; look(); ask.keep(got); ask.show(got.rec, true); if (me.on) draw(); };
  document.addEventListener('paste', e => { if (!me.on || (e.composedPath()[0] || {}).tagName === 'TEXTAREA') return; const text = e.clipboardData && e.clipboardData.getData('text'); if (text) { e.preventDefault(); field.value = text; look(); } }); // Ctrl+V работает, где бы ни стоял курсор

  async function copy(t, b, small) { // строка в буфер, а если браузер не дал, то на экран: пусть скопируют сами
    if (b.back) b.back(); /* щёлкнули ещё раз: сначала вернуть прежние слова */ const line = ask.line(t), was = small.textContent, name = b.textContent, ok = await copyText(line); small.textContent = ok ? `Скопировано, ${many(line.length, 'знак', 'знака', 'знаков')}. ${line.length > MESSAGE ? 'В одно сообщение не поместится, отправьте файлом' : 'Отправьте строку другому игроку'}` : 'Скопируйте выделенную строку сами'; b.textContent = ok ? 'Готово' : name;
    if (!ok) { const out = el('textarea', 'line'); out.readOnly = true; out.value = line; b.closest('.reel').append(out); out.select(); return; } const timer = setTimeout(() => b.back && b.back(), 6000); b.back = () => { clearTimeout(timer); b.back = null; small.textContent = was; b.textContent = name; };
  }
  function reel(s, head, text, buttons, cls = '') { const d = el('div', 'reel' + cls), words = el('div'), small = el('small', '', text), acts = el('div', 'acts'); words.append(el('b', '', head), small); d.append(el('i', '', String(s.n)), words, acts); acts.append(...buttons(small)); return d; }
  function draw() {
    const save = ask.save(), now = ask.stage(), mark = ++turn, guests = save.guests || [], mine = STAGES.filter(s => save.best[s.id]).sort((a, b) => (b === now) - (a === now) || a.n - b.n), out = [];
    if (guests.length) out.push(el('h3', '', 'Чужие')); for (const g of guests) { const s = stageOf(g.id), open = isOpen(save, s.id); out.push(reel(s, s.name, about(g) + (open ? '' : '. Этап откроется после просмотра'), () => [button('Смотреть', open ? '' : 'main', async () => { const t = await ask.guest(g.k); if (t) ask.show(t, true); else { me.news('Эта запись не нашлась. Вставьте строку ещё раз'); draw(); } }, `Смотреть чужую запись этапа ${s.n}`), ...(open ? [button('Играть', told === s.id ? 'main' : '', () => ask.play(s.id), `Играть в этап ${s.n}`)] : []), button('×', 'cross', () => { ask.drop(g.k); draw(); }, `Убрать чужую запись этапа ${s.n}`)])); }
    out.push(el('h3', '', 'Мои')); if (mine.length) out.push(el('p', 'sum', `Рейтинг ${num(rating(save))}, ${many(starsOf(save), 'звезда', 'звезды', 'звёзд')}, ${many(waysFound(save), 'способ', 'способа', 'способов')}.${mine.some(s => !(save.tapes || {})[s.id]) ? ' Где записи нет, она появится, когда пройдёте этап снова' : ''}`)); else out.push(el('p', 'sum', 'Пройдите этап, и ваша лучшая попытка появится здесь'));
    for (const s of mine) { const has = (save.tapes || {})[s.id]; out.push(reel(s, s.name, has ? about({ points: has }) : `${about({ points: save.best[s.id] })}, записи нет`, small => { if (!has) return []; const watch = button('Смотреть', '', async () => { const t = await ask.tape(s.id); if (t) ask.show(t, false); else { me.news('Запись не нашлась. Она появится, когда вы снова пройдёте этап'); draw(); } }, `Смотреть свою запись этапа ${s.n}`), take = button('Скопировать', '', async b => { const t = await ask.tape(s.id); if (t) copy(t, b, small); }, `Скопировать запись этапа ${s.n} строкой`); ask.tape(s.id).then(t => { if (t && mark === turn) small.textContent = about({ points: t.points, n: t.n, kicks: t.kicks }); }); return [watch, take]; }, s === now ? ' here' : '')); }
    list.replaceChildren(...out);
  }
  me.news = text => { news.textContent = text; news.hidden = !text; };
  me.after = (id, how) => { const s = stageOf(id); told = how === 'open' ? id : ''; me.news(how === 'open' ? `${title(s)} открыт, в него можно играть` : how === 'more' ? `Досмотрите запись до конца, и этап ${s.n} откроется` : ''); if (me.on) { draw(); box.scrollTop = 0; } }; // показ кончился
  me.open = (on, touch = false) => { box.hidden = !on; if (!on) { turn++; return; } told = ''; me.news(''); field.value = ''; look(); draw(); box.scrollTop = 0; (touch ? $('tapesClose') : field).focus({ preventScroll: true }); };
  return me;
}
