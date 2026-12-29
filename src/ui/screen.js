// Всё, что поверх острова: счёт, меню, инструменты, подсказки, экран победы. Правил игры здесь нет
import { drawIcon } from './icons.js';
import { words } from './words.js';
import { copyText } from './copy.js';
import { createGuard } from './guard.js';
import { MAZE, STAGES, SANDBOX } from '../stages.js';
import { KEYS } from '../maze/lands.js';
import { PAGES } from '../book.js';
import { KINDS } from '../objects.js';
import { FORCE, HAND, sign, wordsOf } from '../play/force.js';
import { SKINS, gemsOf, isMine, lack, skinOf, starsOf } from '../skins.js';
import { drawBall } from './ball.js';
import { momentOf } from '../play/recorder.js';
import { createBubble } from './bubble.js';
import { FUN_TOTAL, KICK, START, STAR2, STAR3, WAYS_TOTAL, funFound, funOn, funOpen, ghostsOpen, isOpen, openTools, rating, stars, waysFound } from '../score.js';

export const TOOLS = { // название, подсказка, за что платят
  hand: ['Рука', 'Тащите предмет: он толкает всё на пути, а резкий взмах несёт его поверху. Ещё рука гребёт песок и воду', 'Предмет или секунда стоит'], hammer: ['Молот', 'Крошит камень и лёд', 'Удар стоит'],
  fire: ['Огонь', 'Плавит камень, кипятит воду, жжёт дерево', 'Секунда огня стоит'], cold: ['Мороз', 'Вода станет льдом, лава камнем', 'Секунда мороза стоит'],
  water: ['Вода', 'Держите нажатым, чтобы лить', 'Блок воды стоит'], sand: ['Песок', 'Держите нажатым, чтобы сыпать', 'Блок песка стоит'], salt: ['Соль', 'Растворяется в воде, и та проводит ток. Топит лёд', 'Блок соли стоит'], lava: ['Лава', 'Осторожно, горячо', 'Блок лавы стоит'], steam: ['Пар', 'Поднимается, остывает и капает водой', 'Блок пара стоит'], oil: ['Масло', 'Плавает на воде и долго горит', 'Блок масла стоит'], powder: ['Порох', 'Горит дорожкой и поджигает бочки', 'Блок пороха стоит'], spark: ['Ток', 'Бежит по железу и солёной воде, зажигает порох', 'Секунда тока стоит'], magnet: ['Магнит', 'Нажмите у железа и ведите: оно поедет следом, даже за стеклом', 'Секунда магнита стоит'], wind: ['Ветер', 'Нажмите и ведите в ту сторону, куда дуть', 'Секунда ветра стоит'],
  stone: ['Камень', 'Поставить каменный блок', 'Блок стоит'], crate: ['Ящик', 'Поставить деревянный ящик: плавает и горит', 'Ящик стоит'], ice: ['Лёд', 'Поставить глыбу льда', 'Глыба стоит'], iron: ['Железо', 'Поставить железный блок: тяжёлый и не ломается', 'Блок стоит'], domino: ['Домино', 'Поставить костяшку: толкните первую', 'Костяшка стоит'], barrel: ['Бочка', 'Поставить бочку с порохом: огонь и удар взрывают', 'Бочка стоит']
};
const SOLID = ['stone', 'crate', 'ice', 'iron', 'domino', 'barrel']; // их ставят по одному
const listed = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' и ' + a[a.length - 1]; // «водой, песком и рукой»
const BY = { water: 'водой', sand: 'песком', hand: 'рукой', hammer: 'молотом', cold: 'морозом', fire: 'огнём', lava: 'лавой', oil: 'маслом', powder: 'порохом', spark: 'током', iron: 'железом', salt: 'солью', magnet: 'магнитом', wind: 'ветром', steam: 'паром', stone: 'камнем', crate: 'ящиком', ice: 'льдом', domino: 'костяшкой', barrel: 'бочкой' };
export const num = v => { v = Math.round(v); return v < 10000 ? String(v) : v.toLocaleString('ru-RU'); };
const icon = (id, cls = '') => { const c = document.createElement('canvas'); drawIcon(c, id); c.className = cls; return c; };
export const mmss = n => { const s = Math.floor(n / 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }; // шаги записи минутами и секундами
const tenths = n => (n / 60).toFixed(1).replace('.', ','), QUICK = 1200; // короткая запись, меньше двадцати секунд: время в ней показываем с десятыми
export const lasting = n => n < QUICK ? tenths(n) + ' с' : mmss(n);
const starsText = n => n === 2 ? 'трёх' : 'двух'; export const many = (n, one, few, lots) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? few : lots}`;
export const deed = s => { // действие из записи словами: [что, подробность]
  const k = s.force ? ' ' + sign(s.force) : '', secs = Math.max(.1, s.secs).toFixed(1).replace('.', ',') + ' с' + k; if (s.id === 'kick') return ['Толчок', Math.round((s.power || 0) * 100) + '%']; if (s.id === 'return') return ['Вернул шар', '']; if (s.id === 'lost') return ['Шар улетел', '']; if (s.id === 'burn') return ['Шар сгорел', '']; if (SOLID.includes(s.id)) return [TOOLS[s.id][0], many(Math.max(1, s.times), 'штука', 'штуки', 'штук')]; if (s.id === 'hammer') return ['Молот', many(s.times, 'удар', 'удара', 'ударов') + k]; if (s.id === 'hand') return ['Рука', s.what === 'sweep' ? 'сгрёб' : KINDS[s.what] ? KINDS[s.what].name : secs]; return [TOOLS[s.id] ? TOOLS[s.id][0] : s.id, secs];
};

const row = (a, b, look = '') => { const d = document.createElement('div'), x = document.createElement('span'), y = document.createElement('b'); x.textContent = a; y.textContent = b; d.append(x, y); d.className = look; return d; }; // строка итога
export function createScreen(root) { // root: страница или теневое дерево второго игрока
  const me = {}, $ = id => root.getElementById(id); let shown = '', hintUntil = 0, bagShown = null, doubted = false;
  const guard = createGuard({ find: $, watch: globalThis.MutationObserver && (f => new MutationObserver(f).observe($('game'), { subtree: true, childList: true, characterData: true })), caught: () => { if (me.onTamper) me.onTamper(); } }), seal = (...ids) => ids.forEach(guard.seal); // важные цифры под присмотром
  drawIcon($('back').firstChild, 'back'); drawIcon($('tip').firstChild, 'bulb'); drawIcon($('ghost'), 'hand'); drawIcon($('press').firstElementChild, 'mouse'); drawIcon($('rewind').firstElementChild, 'back'); drawIcon($('tapePause').firstChild, 'pause'); drawIcon($('tapeCopy').firstChild, 'copy'); for (const id of ['lull', 'lulled']) drawIcon($(id).firstElementChild, 'snail');

  me.bubble = createBubble(root, () => me.who); // подсказка у кнопки под мышью

  me.score = (points, kicks) => { const k = points + '/' + kicks; if (k === shown) return; shown = k; $('points').textContent = num(points); $('kicks').textContent = kicks; seal('points', 'kicks'); };
  let said = ''; me.touch = false; me.who = undefined; me.hint = (text, ms = 5200) => { said = text; $('hint').textContent = words(text, me.touch, me.who); hintUntil = performance.now() + ms; $('hint').classList.toggle('on', !!text); };
  const help = ['how', 'howFly', 'howRoll', 'mapHelp'].map(id => [id, $(id).innerHTML]), retell = () => { for (const [id, text] of help) $(id).innerHTML = words(text, me.touch, me.who); bagShown = null; if (hintUntil) $('hint').textContent = words(said, me.touch, me.who); }; // чем играют, тем и подсказываем
  me.fingers = on => { me.touch = on; retell(); }; me.seat = who => { if (me.who === who) return; me.who = who; retell(); };
  me.doubt = on => { doubted = on; }; // знак «Читер?»: стоит, пока игрок не победит честно
  let foundUntil = 0; me.tick = now => { haunt(now); if ($('game').classList.contains('doubt') !== doubted) $('game').classList.toggle('doubt', doubted); if (hintUntil && now > hintUntil) { $('hint').classList.remove('on'); hintUntil = 0; } if (foundUntil && now > foundUntil) { foundUntil = 0; $('found').hidden = true; } };
  me.hinting = () => hintUntil > 0;
  me.point = id => { for (const b of $('bar').children) { b.classList.remove('point'); if (b.dataset.tool === id) { void b.offsetWidth; b.classList.add('point'); } } }; // вот этот инструмент
  me.show = on => { $('show').hidden = !on; $('game').classList.toggle('showing', on); };
  let pressed = ''; me.ghost = (at, down, how = null) => { // рука робота. how: { force, touch } у записи: рядом с рукой мышь, и видно, какая кнопка нажата
    const c = $('ghost'), p = $('press'), go = q => { q.style.left = (at.x + 1) * 50 + '%'; q.style.top = (1 - at.y) * 50 + '%'; }; c.hidden = !at; if (at) { go(c); c.classList.toggle('down', down); } const force = down && how ? how.force : 0, icon = !at || !how || how.touch ? '' : HAND[force] ? HAND[force][0] : force ? 'mouseL' : 'mouse', key = icon + force; p.hidden = !at || !how || !icon && !sign(force); if (p.hidden) { pressed = ''; return; } go(p); if (key === pressed) return; pressed = key; p.firstElementChild.hidden = !icon; if (icon) drawIcon(p.firstElementChild, icon); p.lastElementChild.textContent = sign(force); p.classList.toggle('lit', !!sign(force));
  };
  // ---------- показ записи: лента действий ----------
  let chip = -1; const when = a => { const n = momentOf(a); return me.total < QUICK ? tenths(n) + ' с' : mmss(n); };
  me.copied = (ok, line) => { const b = $('tapeCopy'); if (!line) { b.lastChild.textContent = 'Слишком длинная'; setTimeout(() => { b.lastChild.textContent = 'Скопировать'; }, 3000); return; } if (!ok) { $('tapeLine').hidden = false; $('tapeLine').value = line; $('tapeLine').select(); return; } b.classList.add('done'); drawIcon(b.firstChild, 'tick'); b.lastChild.textContent = 'Скопировано'; setTimeout(() => { b.classList.remove('done'); drawIcon(b.firstChild, 'copy'); b.lastChild.textContent = 'Скопировать'; }, 3000); };
  me.replay = s => { // { points: 0 без финиша, list, total, whose: чья, см. replay.js, stage: номер этапа, если это не тот, где стоит игрок } или null
    $('tapeLine').hidden = true; me.tapeEnd = ''; knob = '';
    $('tape').hidden = !s; $('game').classList.toggle('showing', !!s); $('game').classList.toggle('taping', !!s); if (!s) return; chip = -2; me.total = s.total; /* раньше ленты: по длине решаем, как писать время */ me.reel = s.stage ? `Этап ${s.stage}, ` : ''; $('tapeName').textContent = { guest: 'Чужая запись', take: 'Попытка', best: 'Лучшая попытка' }[s.whose] + (s.points ? `: ${num(s.points)}` : ' без финиша'); $('noSteps').hidden = !!s.list.length;
    $('steps').replaceChildren(...s.list.map((a, n) => { // действие это кнопка: показ переходит к нему
      const [what, more] = deed(a), hand = HAND[a.force], how = a.key ? 'клавиша C' : hand ? hand[a.touch ? 2 : 1] : '', el = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e; }, li = document.createElement('li'), go = document.createElement('button'), art = document.createElement('i'); go.type = 'button'; art.append(icon({ return: 'back', burn: 'fire' }[a.id] || a.id)); if (a.key) art.append(el('kbd', 'C')); else if (hand && !a.touch) art.append(icon(hand[0], 'mouse'));
      go.append(el('small', when(a)), art, el('b', what), el('span', more)); go.setAttribute('aria-label', [`${when(a)}, ${what} ${more}`.trim(), how].filter(Boolean).join(', ')); go.dataset.tip = 'Показать с этого места' + (how ? `. Тут ${how}` : ''); go.onclick = () => { if (me.onSeek) me.onSeek(n); }; li.append(go); return li;
    })); $('steps').scrollLeft = 0; me.replayAt({ n: 0, i: -1, busy: false });
  };
  let knob = '', held = false; const turnKnob = over => { const id = over ? 'again' : held ? 'play' : 'pause'; if (id === knob) return; knob = id; drawIcon($('tapePause').firstChild, id); $('tapePause').setAttribute('aria-label', { again: 'Сначала', play: 'Дальше', pause: 'Пауза' }[id]); }; // одна кнопка: пауза, дальше, а в конце сначала
  me.replayAt = q => { // какое действие идёт: оно подсвечено и видно
    if (!q) return; turnKnob(q.over && !q.seeking); $('tapeTime').textContent = q.seeking ? 'Перематываю…' : q.over ? `${me.reel}конец${me.tapeEnd}` : me.reel + (me.total < QUICK ? `${tenths(q.n)} из ${tenths(me.total)} с` : `${mmss(q.n)} из ${mmss(me.total)}`); const key = q.i * 2 + (q.busy ? 1 : 0); if (key === chip) return; chip = key; const list = [...$('steps').children]; list.forEach((li, k) => { li.className = k < q.i || k === q.i && !q.busy ? 'was' : k === q.i ? 'now' : ''; }); const li = list[Math.max(0, q.i)], box = $('steps'); if (li) box.scrollTo({ left: li.offsetLeft - box.clientWidth / 2 + li.offsetWidth / 2, behavior: 'smooth' });
  };
  me.undo = sec => { $('undo').hidden = !sec; if (sec) $('undoLeft').textContent = sec; };
  let lulled = false; me.lull = on => { if (on === lulled) return; lulled = on; $('game').classList.toggle('slowed', on); $('lull').setAttribute('aria-pressed', on); }; // время идёт медленно
  me.pulse = on => $('return').classList.toggle('pulse', on);
  me.pop = (text, at, look = '') => { const s = document.createElement('span'); s.textContent = text; s.className = look; /* cap: клавиша */ s.style.left = (at.x + 1) * 50 + '%'; s.style.top = (1 - at.y) * 50 + '%'; $('fx').append(s); setTimeout(() => s.remove(), 1100); };
  const HOW = { right: 'Правой кнопкой', touch: 'Коснитесь ещё раз', click: 'Щёлкните ещё раз' };
  me.toolPrice = (id, price, how, fenced) => TOOLS[id][1] + (id === 'hand' && how && how !== 'touch' ? '. Колёсико поднимает ношу выше' : '') + (fenced ? '. Действует только внутри светящегося поля' : '') + (price ? `. ${TOOLS[id][2]} ${price}` : '') + (FORCE[id] && HOW[how] ? `. ${HOW[how]}: ${wordsOf(id, .5)}${how === 'right' ? `, обеими: ${wordsOf(id, 3)}` : ''}` : ''); // how: чем меняют силу
  let taps = false, force = 1; const badge = () => { $('bar').classList.toggle('taps', taps); $('bar').classList.toggle('forced', force !== 1); for (const b of $('bar').querySelectorAll('.thin')) b.textContent = sign(force) || '½'; }; me.byTaps = on => { if (taps !== on) { taps = on; badge(); } }; me.force = k => { if (force !== k) { force = k; badge(); } }; // taps: силу меняют касанием, поэтому значок виден всегда; force: какая сейчас

  me.names = list => listed(list.map(t => TOOLS[t][0].toLowerCase())); // «лава и камень»
  me.toolbar = (tools, price, onPick, own = tools) => { // own: инструменты самого этапа, остальные из FUN-режима
    const bar = $('bar'); bar.textContent = ''; bar.className = 'box' + (tools.length <= 3 ? ' big' : tools.length > 11 ? ' many' : ''); bar.hidden = !tools.length; bar.style.setProperty('--n', tools.length > 11 ? Math.max(8, Math.ceil(tools.length / 2)) : Math.min(8, tools.length));
    tools.forEach((id, i) => {
      const b = document.createElement('button'), name = document.createElement('span'), key = document.createElement('kbd'), cost = document.createElement('em'); b.type = 'button'; b.dataset.tool = id; name.textContent = TOOLS[id][0]; if (own.length && !own.includes(id)) b.classList.add('fun'); key.textContent = i < 9 ? i + 1 : ''; cost.textContent = price[id] ? '-' + price[id] : '';
      b.dataset.tip = TOOLS[id][1] + (price[id] ? `. ${TOOLS[id][2]} ${price[id]}` : ''); if (i < 9) b.dataset.key = i + 1; b.append(icon(id), name, key, cost); if (FORCE[id]) { const k = document.createElement('i'); k.className = 'thin'; k.textContent = '½'; b.append(k); } b.onclick = () => onPick(id); bar.append(b);
    }); badge();
  };
  me.picked = id => { for (const b of $('bar').children) b.setAttribute('aria-pressed', b.dataset.tool === id); };

  // Меню и значки способов под текущий этап и сохранение. Фантомные звёзды: пойманная горит сразу, а непойманные прячутся и мерцают по одной, когда пройдена вся игра
  let boo = [], booAt = 0; const haunt = now => { if ($('panel').hidden || !boo.length || now < booAt) return; booAt = now + 2600 + Math.random() * 5200; const b = boo[Math.floor(Math.random() * boo.length)]; b.classList.remove('boo'); void b.offsetWidth; b.classList.add('boo'); };
  me.stages = (save, stage, onPick) => {
    const box = $('stages'), ghosts = ghostsOpen(save), caught = save.ghosts || []; box.textContent = ''; boo = [];
    for (const s of STAGES) {
      const b = document.createElement('button'), n = stars(save.best[s.id]), open = isOpen(save, s.id), big = document.createElement('b'), small = document.createElement('i'); b.type = 'button'; b.className = 'st'; b.disabled = !open; b.setAttribute('aria-pressed', s === stage); b.dataset.tip = s.name; big.textContent = s.n; small.textContent = '★'.repeat(n) + '·'.repeat(3 - n);
      const has = caught.includes(s.id); b.setAttribute('aria-label', `Этап ${s.n}, ${s.name}, ${open ? 'звёзд ' + n : 'ещё закрыт'}${has ? ', фантомная звезда' : ''}`); b.append(big, small); if (has || ghosts && s.ghost) { b.append(icon('star', 'ghost')); if (has) { b.classList.add('caught'); b.dataset.tip += '. Фантомная звезда: пройден без толчков'; } else boo.push(b); } b.onclick = () => onPick(s.id); box.append(b);
    }
    const free = stage === SANDBOX, tools = openTools(save); $('sandbox').disabled = !tools.length; $('sandbox').textContent = tools.length ? 'Песочница' : 'Песочница после 1 этапа'; $('sandbox').setAttribute('aria-pressed', free); $('openAll').setAttribute('aria-pressed', save.all); const party = funOpen(save), lively = funOn(save); $('fun').disabled = !party; $('fun').setAttribute('aria-pressed', lively); $('fun').textContent = party ? `FUN-режим: ${lively ? 'включён' : 'выключен'}` : 'FUN-режим после всех этапов';
    $('rating').textContent = `Рейтинг ${num(rating(save))} из ${num((STAGES.length + 1) * START)}\nНайдено способов: ${waysFound(save)} из ${WAYS_TOTAL}${party && funFound(save) ? `\nFUN-способов: ${funFound(save)} из ${FUN_TOTAL}` : ''}${caught.length ? `\nФантомных звёзд: ${caught.length}` : ''}${save.doubt ? '\nЧитер? Снимет честная победа' : ''}`; seal('rating'); $('score').hidden = free || stage === MAZE; $('maze').setAttribute('aria-pressed', stage === MAZE); const run = save.maze && save.maze.run, top = save.maze && save.maze.best; $('maze').textContent = 'Лабиринт' + (run && run.part ? ': продолжить' : top ? ` ${'★'.repeat(stars(top.points))}` : '');
    const w = $('ways'), got = save.ways[stage.id] || []; w.textContent = ''; if (!free && stage !== MAZE) for (const t of stage.tools) { const c = icon(t, got.includes(t) ? 'got' : ''); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Способ ${BY[t]}: ${got.includes(t) ? 'найден' : 'не найден'}`); w.append(c); }
    if (!free && stage !== MAZE && lively) for (const t of Object.keys(stage.fun || {})) { const has = ((save.fun.ways || {})[stage.id] || []).includes(t), c = icon(t, has ? 'fun got' : 'fun'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `FUN-способ ${BY[t]}: ${has ? 'найден' : 'не найден'}`); w.append(c); } $('game').classList.toggle('crowded', w.children.length > 3);
  };

  const gift = list => { const text = list.filter(Boolean).join('\n'); $('gift').hidden = !text; $('gift').textContent = text; }, dress = list => !list || !list.length ? '' : `${list.length > 1 ? 'Новые наряды' : 'Новый наряд'} для шара: ${list.map(s => s.name.toLowerCase()).join(', ')}. Надеть: меню «Ещё», «Примерочная».`;
  me.won = (r, { stage, spent, kicks, tape = 0 }) => { // r: итог из правил счёта; tape: сколько очков у записи, 0: записи нет
    const mine = tape === r.points && !r.fun, see = $('tapeWon'), best = document.createElement('i'); see.hidden = !tape; best.textContent = 'Лучшая: '; see.lastElementChild.replaceChildren(mine ? 'Запись' : best, mine ? '' : num(tape)); drawIcon(see.firstElementChild, 'play'); see.dataset.tip = mine ? 'Посмотреть, как вы это прошли' : `Посмотреть лучшее прохождение: ${num(tape)}`; // на узком экране слово «Лучшая» прячется, остаётся значок и число
    [...$('stars').children].forEach((c, i) => { drawIcon(c, 'star'); c.className = i > 2 ? 'ghost' : i < r.stars ? 'got' : ''; }); $('ghostStar').hidden = kicks > 0; // четвёртая, фантомная: прошли без толчков
    const fresh = r.before && r.points > r.before;
    $('sum').replaceChildren(row('Ресурсы', spent >= .5 ? '−' + num(spent) : '0'), row('Толчки: ' + kicks, kicks ? '−' + Math.round((1 - KICK ** kicks) * 100) + '%' : '0%'), row('Очки', num(r.points), 'big'), row(fresh ? 'Новый рекорд, было' : 'Рекорд', num(fresh ? r.before : Math.max(r.before, r.points))));
    const own = r.fun ? Object.keys(stage.fun) : stage.tools, all = own.length, got = ((r.fun ? r.save.fun.ways : r.save.ways)[stage.id] || []).length, both = r.used && r.used.length > 1, text = [r.way ? `Пройдено ${BY[r.way]}.` : both ? `Пройдено вместе: ${listed(r.used.map(t => BY[t]))}. Значок способа даёт только один ресурс.` : 'Пройдено без инструментов!', r.fun ? `FUN-режим: рекорды у него свои, рейтинг прежний. FUN-способов на этапе: ${got} из ${all}.` : got < all ? `Найдено способов: ${got} из ${all}.` : 'Все способы найдены.'];
    if (r.stars < 3) text.push(`До ${starsText(r.stars)} звёзд не хватило ${num((r.stars === 2 ? STAR3 : STAR2) - r.points)}.`); if (!r.fun) text.push(`Рейтинг за все этапы: ${num(rating(r.save))}.`); if (r.ghost) text.unshift('Фантомная звезда! Ни одного толчка.');
    gift([r.opened ? 'Все этапы пройдены! В «Ещё» открылся FUN-режим: лишние материалы почти на каждом этапе. И загляните в список этапов: там что-то мерцает.' : '', r.rewards.length ? 'В песочнице появилось: ' + r.rewards.map(t => TOOLS[t][0].toLowerCase()).join(', ') + '.' : '', dress(r.skins)]);
    if (r.cleared) text.unshift('Честная победа, штраф снят!'); $('wonText').textContent = text.join(' '); seal('sum', 'wonText', 'tapeWon'); $('next').textContent = stage.n < STAGES.length ? 'Дальше' : 'В лабиринт'; $('won').hidden = false; $('next').focus({ preventScroll: true });
  };
  // ---------- гонка вдвоём ----------
  let raceOn = '', goUntil = 0; const secs = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  me.race = s => { // null: гонки нет; { count } отсчёт; { me, other, lead, time } на ходу; { end, time, score } итог
    $('game').classList.toggle('racing', !!s); $('race').hidden = !s; $('raceEnd').hidden = !(s && s.end); if (!s) { $('raceCount').hidden = true; raceOn = ''; return; }
    if (s.count) { $('raceCount').hidden = false; $('raceCount').textContent = s.count; raceOn = 'count'; $('raceText').textContent = 'Гонка: ' + (s.goal.kind === 'land' ? 'земля ' : 'этап ') + `«${s.goal.name}»`; s = { me: 0, other: 0 }; }
    else if (raceOn === 'count') { raceOn = 'run'; $('raceCount').textContent = 'Вперёд!'; goUntil = performance.now() + 900; } if (goUntil && performance.now() > goUntil) { goUntil = 0; $('raceCount').hidden = true; }
    $('raceMe').style.setProperty('--at', s.me.toFixed(3)); $('raceOther').style.setProperty('--at', s.other.toFixed(3)); if (s.time !== undefined && !s.end) $('raceText').textContent = `${secs(s.time)}  ${s.lead > 0 ? 'Вы впереди' : s.lead < 0 ? 'Соперник впереди' : 'Вровень'}`;
    if (s.end) { goUntil = 0; $('raceCount').hidden = true; $('raceTitle').textContent = { win: 'Победа!', lose: 'Соперник быстрее', draw: 'Ничья!' }[s.end]; $('raceSum').replaceChildren(row('Время', secs(s.time)), row('Счёт', `${s.score[0]} : ${s.score[1]}`, 'big')); $('raceText').textContent = $('raceTitle').textContent; }
  };
  // ---------- книга открытий ----------
  me.pages = list => { // открытые страницы с пояснением, закрытые с загадкой
    $('bookOpen').textContent = `Книга: ${list.length} из ${PAGES.length}`; $('bookCount').textContent = list.length < PAGES.length ? `Открыто ${list.length} из ${PAGES.length}. Чтобы открыть страницу, сделайте это сами.` : 'Открыты все страницы!'; const box = $('pages'); box.textContent = '';
    for (const p of [...PAGES].sort((a, b) => list.includes(b.id) - list.includes(a.id))) { const got = list.includes(p.id), d = document.createElement('div'), way = document.createElement('div'), name = document.createElement('b'), text = document.createElement('p'), sign = t => { const s = document.createElement('i'); s.textContent = t; return s; }; d.className = 'page' + (got ? '' : ' shut'); way.append(icon(p.from), sign('+'), icon(p.by), sign('='), icon(p.to)); name.textContent = got ? p.name : 'Ещё не открыто'; text.textContent = got ? p.text : p.riddle; d.append(way, name, text); box.append(d); }
  };
  let opens = 'book'; me.foundOpens = () => opens; /* что откроет щелчок по находке */ me.found = (p, n) => { opens = 'book'; $('found').dataset.tip = 'Открыть книгу'; drawIcon($('found').firstElementChild, p.to); $('foundName').textContent = p.name; $('foundCount').textContent = `Новое открытие! ${n} из ${PAGES.length}`; $('found').hidden = false; foundUntil = performance.now() + 6000; };
  me.openBook = on => { $('book').hidden = !on; $('found').hidden = true; foundUntil = 0; if (on) { $('book').scrollTop = 0; $('bookClose').focus({ preventScroll: true }); } }; me.reading = () => !$('book').hidden;
  // ---------- примерочная ----------
  const MANY = { stars: ['звезда', 'звезды', 'звёзд'], gems: ['кристалл', 'кристалла', 'кристаллов'] }, price = s => s.need.stars ? 'stars' : 'gems', quiet = matchMedia('(prefers-reduced-motion:reduce)').matches; let wardrobe = null, seen = null, eyed = null, spun = .5; // что надето, что в зеркале, на что навели
  const cards = SKINS.map(s => { const b = document.createElement('button'), c = document.createElement('canvas'), name = document.createElement('b'), i = document.createElement('i'); b.type = 'button'; b.className = 'skin'; b.dataset.skin = s.id; name.textContent = s.name; b.append(c, name, i); b.onclick = () => { me.look(s); if (me.onWear) me.onWear(s.id); }; b.onpointerenter = () => { eyed = s; }; b.onpointerleave = () => { if (eyed === s) { eyed = null; drawBall(c, s, .5, { size: 60, shut: b.classList.contains('shut') }); } }; return b; }); $('rack').append(...cards);
  me.skins = save => { wardrobe = save; $('skinsOpen').dataset.tip = `Переодеть шар. Сейчас: ${skinOf(save).name.toLowerCase()}`; if (me.fitting()) rack(); };
  function rack() { // вешалка: свои наряды цветные, остальные тенью и с ценой
    const on = skinOf(wardrobe); cards.forEach((b, i) => { const s = SKINS[i], mine = isMine(wardrobe, s.id), k = price(s); b.classList.toggle('shut', !mine); b.setAttribute('aria-pressed', s === on); drawBall(b.firstChild, s, .5, { size: 60, shut: !mine }); b.lastChild.textContent = mine ? s === on ? 'Надет' : '' : `Ещё ${lack(wardrobe, s)} ${k === 'stars' ? '★' : '◆'}`; b.setAttribute('aria-label', `${s.name}, ${mine ? s === on ? 'надет' : 'можно надеть' : 'ещё ' + many(lack(wardrobe, s), ...MANY[k])}`); });
    $('skinsCount').textContent = wardrobe.all ? 'Открыто всё, выбирайте любой' : `У вас ${many(starsOf(wardrobe), ...MANY.stars)} и ${many(gemsOf(wardrobe), ...MANY.gems)}. Они не тратятся`; me.look(seen || on);
  }
  me.look = s => { seen = s; const mine = isMine(wardrobe, s.id), k = price(s), [name, about, more] = $('mirror').lastElementChild.children; name.textContent = s.name; about.textContent = s.about; more.textContent = mine ? '' : `Откроется, когда будет ${many(s.need[k], ...MANY[k])}${k === 'gems' ? ' из лабиринта' : ''}. Не хватает ${lack(wardrobe, s)}`; $('mirror').classList.toggle('shut', !mine); drawBall($('mirror').firstElementChild, s, spun, { size: 132 }); };
  me.openSkins = on => { $('skins').hidden = !on; $('found').hidden = true; foundUntil = 0; if (on) { seen = null; rack(); $('skins').scrollTop = 0; $('skinsClose').focus({ preventScroll: true }); } }; me.fitting = () => !$('skins').hidden;
  let spunAt = 0; me.spin = now => { if (!me.fitting() || !seen || quiet || now - spunAt < 33) return; spun += Math.min(.1, (now - spunAt) / 1000) * .9; spunAt = now; drawBall($('mirror').firstElementChild, seen, spun, { size: 132 }); if (eyed) { const b = cards[SKINS.indexOf(eyed)]; drawBall(b.firstChild, eyed, spun, { size: 60, shut: b.classList.contains('shut') }); } }; // шар в зеркале поворачивается
  me.newSkins = list => { opens = 'skins'; $('found').dataset.tip = 'Открыть примерочную'; drawBall($('found').firstElementChild, list[0], .5, { size: 60 }); $('foundName').textContent = list.map(s => s.name).join(', '); $('foundCount').textContent = 'Новый наряд для шара! Он в примерочной'; $('found').hidden = false; foundUntil = performance.now() + 7000; };
  me.place = p => me.hint(p.full + '. ' + p.note, 7000);
  me.scold = text => { if (me.isWon()) { $('wonText').textContent = text; seal('wonText'); } else me.hint(text, 12000); }; // поймали на правке цифр: говорим там, куда смотрят
  me.closeWon = () => { $('won').hidden = true; }; me.isWon = () => !$('won').hidden;
  me.world = (on, maze = false) => { $('places').hidden = !on; $('howFly').hidden = !on; $('how').hidden = on || maze; $('howRoll').hidden = !maze; $('time').hidden = !on; $('return').textContent = on ? 'Шар сюда' : 'Вернуть шар'; $('return').dataset.tip = on ? 'Шар прилетит туда, куда вы смотрите' : 'Шар вернётся на старт'; if (maze) $('slow').dataset.tip = 'Время впятеро медленнее'; else delete $('slow').dataset.tip; /* Shift там разгоняет */ $('again').dataset.tip = on ? 'Убрать всё, что вы построили' : maze ? 'Начать комнату заново' : 'Начать этап заново'; $('return').hidden = maze; $('tip').hidden = on || maze; $('quest').hidden = !maze; $('news').hidden = true; $('oops').hidden = true; $('won').classList.remove('maze'); $('game').classList.toggle('maze', maze); };
  // ---------- лабиринт ----------
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; let newsUntil = 0;
  me.land = name => { $('landName').textContent = name; };
  me.quest = q => { // дорога, сумка, запас элементов
    $('roadBar').firstChild.style.width = Math.round(q.part / (q.parts - 1) * 100) + '%'; $('roadText').textContent = `${clock(q.time)}, откатов ${q.backs}, кристаллов ${q.gems} из ${q.all}`; $('landName').textContent = q.land;
    const skills = Object.entries(q.skills).filter(([, n]) => n > 0), key = q.keys.join() + skills.join(); if (key !== bagShown) { bagShown = key; const box = $('bag'); box.textContent = ''; for (const k of KEYS) box.append(icon(k, q.keys.includes(k) ? '' : 'none')); for (const [k, n] of skills) { const c = icon(k), w = document.createElement('span'); w.append(c); if (n > 1) { const b = document.createElement('i'); b.textContent = n; w.append(b); } box.append(w); } $('howMore').innerHTML = words('Shift: держать, чтобы разогнаться<br>' + (q.skills.dash ? 'Shift коротко: рывок<br>' : '') + (q.skills.jump ? 'Пробел: прыжок' + (q.skills.hover ? ', держать: лететь' : '') + '<br>' : ''), me.touch, me.who); }
    $('boost').hidden = !(q.boost > .004); if (q.boost > .004) { $('boost').firstChild.textContent = `Скорость ${100 + Math.round(q.boost * 100)}%`; $('boost').lastChild.firstChild.style.width = Math.round(q.boost * 100) + '%'; }
    for (const b of $('bar').children) { const v = q.charge[b.dataset.tool]; if (v !== undefined) b.style.setProperty('--left', Math.round(v * 100) + '%'); } if (newsUntil && performance.now() > newsUntil) { newsUntil = 0; $('news').hidden = true; }
  };
  me.news = (id, { name, kind }, about) => { drawIcon($('news').firstElementChild, id); $('newsName').textContent = (kind === 'element' ? 'Новый элемент: ' : kind === 'skill' ? 'Новое умение: ' : '') + name; $('newsText').textContent = words(about, me.touch, me.who); $('news').hidden = false; newsUntil = performance.now() + 6500; };
  me.oops = why => { $('oops').hidden = !why; $('oopsText').textContent = why; };
  me.mazeWon = (r, was, save, fresh = []) => {
    const n = stars(r.points); [...$('stars').children].forEach((c, i) => { drawIcon(c, 'star'); c.className = i < n ? 'got' : ''; }); $('ghostStar').hidden = true;
    $('sum').replaceChildren(row('Время', clock(r.time)), row('Откатов времени', r.backs), row('Кристаллы', `${r.gems} из ${r.all}`), row('Очки', num(r.points), 'big'), row(was && r.points > was.points ? 'Новый рекорд, было' : 'Рекорд', num(was ? r.points > was.points ? was.points : was.points : r.points))); gift([dress(fresh)]);
    $('tapeWon').hidden = true; $('wonText').textContent = `Лабиринт пройден! Каждый откат отнимает полтора процента, кристаллы дают до трети очков. Рейтинг за все этапы: ${num(rating(save))}.`; $('next').textContent = 'В песочницу'; seal('sum', 'wonText'); $('won').hidden = false; $('next').focus({ preventScroll: true });
  };
  me.time = name => { $('time').textContent = 'Время: ' + name; };
  me.wait = text => { $('load').lastElementChild.textContent = text; $('load').hidden = false; };
  me.panel = open => { const v = open ?? $('panel').hidden; $('panel').hidden = !v; $('more').setAttribute('aria-expanded', v); };
  me.pressed = (id, on) => { $(id).setAttribute('aria-pressed', on); if (id === 'pause') { held = on; turnKnob(false); } };
  me.rewind = sec => { $('rewind').hidden = sec === null; if (sec !== null) $('rewindTime').textContent = sec.toFixed(1).replace('.', ',') + ' с'; };
  me.canRewind = on => { $('back').disabled = !on; };
  me.fps = v => { $('fps').textContent = Math.round(v); }; me.info = t => { $('info').textContent = t; }; me.gpuTip = on => { $('gpuTip').hidden = !on; };
  let words_ = 'Собираю остров…'; me.building = text => { words_ = text; me.loading(0); }; me.loading = part => { $('load').lastElementChild.textContent = `${words_} ${Math.round(part * 100)}%`; };
  me.clearFx = () => { $('fx').textContent = ''; }; me.ready = () => { $('load').hidden = true; };
  me.fail = (text, title = 'Не получилось', { tips = [], report = null, again = null } = {}) => { // report: обещание текста, который игрок скопирует и пришлёт
    $('load').hidden = true; $('stop').hidden = false; $('stopTitle').textContent = title; $('stopText').textContent = text; $('stopTips').hidden = !tips.length; $('stopTips').replaceChildren(...tips.map(t => { const li = document.createElement('li'); li.textContent = t; return li; })); $('fault').hidden = !report; if (!report) return;
    const area = $('faultText'), copy = $('faultCopy'); area.value = 'Собираю данные…'; copy.disabled = true; report.then(t => t, e => 'Данные собрать не вышло: ' + (e && e.message || e)).then(t => { area.value = t; copy.disabled = false; }); $('faultAgain').onclick = again;
    copy.onclick = async () => { const ok = await copyText(area.value); if (!ok) { area.focus(); area.select(); } copy.textContent = ok ? 'Скопировано' : 'Текст выделен'; copy.classList.toggle('done', ok); setTimeout(() => { copy.textContent = 'Скопировать данные'; copy.classList.remove('done'); }, 3000); };
  };
  me.on = (id, fn) => { $(id).onclick = fn; }; me.el = $;
  return me;
}
