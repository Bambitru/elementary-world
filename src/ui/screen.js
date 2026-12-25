// Всё, что поверх острова: счёт, меню, инструменты, подсказки, экран победы. Правил игры здесь нет
import { drawIcon } from './icons.js';
import { STAGES, SANDBOX } from '../stages.js';
import { KICK, START, STAR2, STAR3, WAYS_TOTAL, isOpen, openTools, rating, stars, waysFound } from '../score.js';

export const TOOLS = { // название, подсказка, за что платят
  hand: ['Рука', 'Хватайте предметы и переносите', 'Каждый поднятый предмет стоит'], hammer: ['Молот', 'Крошит камень и лёд', 'Удар стоит'],
  fire: ['Огонь', 'Плавит камень, кипятит воду, жжёт дерево', 'Секунда огня стоит'], cold: ['Мороз', 'Вода станет льдом, лава камнем', 'Секунда мороза стоит'],
  water: ['Вода', 'Держите нажатым, чтобы лить', 'Блок воды стоит'], sand: ['Песок', 'Держите нажатым, чтобы сыпать', 'Блок песка стоит'], lava: ['Лава', 'Осторожно, горячо', 'Блок лавы стоит'], steam: ['Пар', 'Поднимается, остывает и капает водой', ''], oil: ['Масло', 'Плавает на воде и долго горит', 'Блок масла стоит'], powder: ['Порох', 'Горит дорожкой и поджигает бочки', 'Блок пороха стоит'],
  stone: ['Камень', 'Поставить каменный блок', ''], crate: ['Ящик', 'Поставить деревянный ящик: плавает и горит', ''], ice: ['Лёд', 'Поставить глыбу льда', ''], iron: ['Железо', 'Поставить железный блок: тяжёлый и не ломается', ''], domino: ['Домино', 'Поставить костяшку: толкните первую', ''], barrel: ['Бочка', 'Поставить бочку с порохом: огонь и удар взрывают', '']
};
const BY = { water: 'водой', sand: 'песком', hand: 'рукой', hammer: 'молотом', cold: 'морозом', fire: 'огнём', lava: 'лавой', oil: 'маслом', powder: 'порохом' };
const $ = id => document.getElementById(id), num = v => { v = Math.round(v); return v < 10000 ? String(v) : v.toLocaleString('ru-RU'); };
const icon = (id, cls = '') => { const c = document.createElement('canvas'); drawIcon(c, id); c.className = cls; return c; };
const starsText = n => n === 2 ? 'трёх' : 'двух';

export function createScreen() {
  const me = {}; let shown = '', hintUntil = 0;
  drawIcon($('back').firstChild, 'back'); drawIcon($('rewind').firstElementChild, 'back');

  me.score = (points, kicks) => { const k = points + '/' + kicks; if (k === shown) return; shown = k; $('points').textContent = num(points); $('kicks').textContent = kicks; };
  me.hint = (text, ms = 5200) => { $('hint').textContent = text; hintUntil = performance.now() + ms; $('hint').classList.toggle('on', !!text); };
  me.tick = now => { if (hintUntil && now > hintUntil) { $('hint').classList.remove('on'); hintUntil = 0; } };
  me.hinting = () => hintUntil > 0;
  me.pulse = on => $('return').classList.toggle('pulse', on);
  me.pop = (text, at) => { const s = document.createElement('span'); s.textContent = text; s.style.left = (at.x + 1) * 50 + '%'; s.style.top = (1 - at.y) * 50 + '%'; $('fx').append(s); setTimeout(() => s.remove(), 1100); };
  me.toolPrice = (id, price) => TOOLS[id][1] + (price ? `. ${TOOLS[id][2]} ${price}` : '');

  me.toolbar = (tools, price, onPick) => {
    const bar = $('bar'); bar.textContent = ''; bar.className = 'box' + (tools.length <= 3 ? ' big' : tools.length > 11 ? ' many' : ''); bar.hidden = !tools.length;
    tools.forEach((id, i) => {
      const b = document.createElement('button'), name = document.createElement('span'), key = document.createElement('kbd'), cost = document.createElement('em'); b.type = 'button'; b.dataset.tool = id; name.textContent = TOOLS[id][0]; key.textContent = i < 9 ? i + 1 : ''; cost.textContent = price[id] ? '-' + price[id] : '';
      if (price[id]) b.title = `${TOOLS[id][2]} ${price[id]}`; b.append(icon(id), name, key, cost); b.onclick = () => onPick(id); bar.append(b);
    });
  };
  me.picked = id => { for (const b of $('bar').children) b.setAttribute('aria-pressed', b.dataset.tool === id); };

  // Меню и значки способов под текущий этап и сохранение
  me.stages = (save, stage, onPick) => {
    const box = $('stages'); box.textContent = '';
    for (const s of STAGES) {
      const b = document.createElement('button'), n = stars(save.best[s.id]), open = isOpen(save, s.id), big = document.createElement('b'), small = document.createElement('i'); b.type = 'button'; b.className = 'st'; b.disabled = !open; b.setAttribute('aria-pressed', s === stage); b.title = s.name; big.textContent = s.n; small.textContent = '★'.repeat(n) + '·'.repeat(3 - n);
      b.setAttribute('aria-label', `Этап ${s.n}, ${s.name}, ${open ? 'звёзд ' + n : 'ещё закрыт'}`); b.append(big, small); b.onclick = () => onPick(s.id); box.append(b);
    }
    const free = stage === SANDBOX, tools = openTools(save); $('sandbox').disabled = !tools.length; $('sandbox').textContent = tools.length ? 'Песочница' : 'Песочница после 1 этапа'; $('sandbox').setAttribute('aria-pressed', free); $('openAll').setAttribute('aria-pressed', save.all);
    $('rating').textContent = `Рейтинг ${num(rating(save))} из ${num(STAGES.length * START)}\nНайдено способов: ${waysFound(save)} из ${WAYS_TOTAL}`; $('score').hidden = free;
    const w = $('ways'), got = save.ways[stage.id] || []; w.textContent = ''; if (!free) for (const t of stage.tools) { const c = icon(t, got.includes(t) ? 'got' : ''); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Способ ${BY[t]}: ${got.includes(t) ? 'найден' : 'не найден'}`); w.append(c); }
  };

  me.won = (r, { stage, spent, kicks }) => { // r: итог из правил счёта
    [...$('stars').children].forEach((c, i) => { drawIcon(c, 'star'); c.className = i < r.stars ? 'got' : ''; });
    const row = (a, b) => { const d = document.createElement('div'), x = document.createElement('span'), y = document.createElement('b'); x.textContent = a; y.textContent = b; d.append(x, y); return d; }, fresh = r.before && r.points > r.before;
    $('sum').replaceChildren(row('Ресурсы', spent >= .5 ? '−' + num(spent) : '0'), row('Толчки: ' + kicks, kicks ? '−' + Math.round((1 - KICK ** kicks) * 100) + '%' : '0%'), row('Очки', num(r.points)), row(fresh ? 'Новый рекорд, было' : 'Рекорд', num(fresh ? r.before : Math.max(r.before, r.points))));
    const all = stage.tools.length, got = (r.save.ways[stage.id] || []).length, text = [r.way ? `Пройдено ${BY[r.way]}.` : 'Пройдено без инструментов!', got < all ? `Найдено способов: ${got} из ${all}.` : 'Все способы найдены.'];
    if (r.stars < 3) text.push(`До ${starsText(r.stars)} звёзд не хватило ${num((r.stars === 2 ? STAR3 : STAR2) - r.points)}.`); text.push(`Рейтинг за все этапы: ${num(rating(r.save))}.`);
    $('gift').hidden = !r.rewards.length; $('gift').textContent = r.rewards.length ? 'В песочнице появилось: ' + r.rewards.map(t => TOOLS[t][0].toLowerCase()).join(', ') + '.' : '';
    $('wonText').textContent = text.join(' '); $('next').textContent = stage.n < STAGES.length ? 'Дальше' : 'В песочницу'; $('won').hidden = false; $('next').focus({ preventScroll: true });
  };
  me.place = p => me.hint(p.full + '. ' + p.note, 7000);
  me.closeWon = () => { $('won').hidden = true; }; me.isWon = () => !$('won').hidden;
  me.world = on => { $('places').hidden = !on; $('howFly').hidden = !on; $('how').hidden = on; $('time').hidden = !on; $('return').textContent = on ? 'Шар сюда' : 'Вернуть шар'; };
  me.time = name => { $('time').textContent = 'Время суток: ' + name; };
  me.wait = text => { $('load').lastElementChild.textContent = text; $('load').hidden = false; };
  me.panel = open => { const v = open ?? $('panel').hidden; $('panel').hidden = !v; $('more').setAttribute('aria-expanded', v); };
  me.pressed = (id, on) => $(id).setAttribute('aria-pressed', on);
  me.rewind = sec => { $('rewind').hidden = sec === null; if (sec !== null) $('rewindTime').textContent = sec.toFixed(1).replace('.', ',') + ' с'; };
  me.canRewind = on => { $('back').disabled = !on; };
  me.fps = v => { $('fps').textContent = Math.round(v); }; me.info = t => { $('info').textContent = t; }; me.gpuTip = on => { $('gpuTip').hidden = !on; };
  me.loading = part => { $('load').lastElementChild.textContent = `Собираю остров… ${Math.round(part * 100)}%`; };
  me.clearFx = () => { $('fx').textContent = ''; }; me.ready = () => { $('load').hidden = true; };
  me.fail = (text, title = 'Не получилось') => { $('load').hidden = true; $('stop').hidden = false; $('stop').firstElementChild.textContent = title; $('stopText').textContent = text; };
  me.on = (id, fn) => { $(id).onclick = fn; }; me.el = $;
  return me;
}
