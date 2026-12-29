// Всё, что поверх острова: счёт, меню, инструменты, подсказки, экран победы. Правил игры здесь нет
import '../lang.js';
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
import { FUN_TOTAL, KICK, START, STAR2, STAR3, WAYS_TOTAL, funFound, funOn, funOpen, ghostsOpen, hasGhost, isOpen, openTools, rating, stars, waysFound } from '../score.js';

export const TOOLS = { // название, подсказка, за что платят
  hand: [I18N.t('Рука'), I18N.t('Тащите предмет: он толкает всё на пути, а резкий взмах несёт его поверху. Ещё рука гребёт песок и воду'), I18N.t('Предмет или секунда стоит')], hammer: [I18N.t('Молот'), I18N.t('Крошит камень и лёд'), I18N.t('Удар стоит')],
  fire: [I18N.t('Огонь'), I18N.t('Плавит камень, кипятит воду, жжёт дерево'), I18N.t('Секунда огня стоит')], cold: [I18N.t('Мороз'), I18N.t('Вода станет льдом, лава камнем'), I18N.t('Секунда мороза стоит')],
  water: [I18N.t('Вода'), I18N.t('Держите нажатым, чтобы лить'), I18N.t('Блок воды стоит')], sand: [I18N.t('Песок'), I18N.t('Держите нажатым, чтобы сыпать'), I18N.t('Блок песка стоит')], salt: [I18N.t('Соль'), I18N.t('Растворяется в воде, и та проводит ток. Топит лёд'), I18N.t('Блок соли стоит')], lava: [I18N.t('Лава'), I18N.t('Осторожно, горячо'), I18N.t('Блок лавы стоит')], steam: [I18N.t('Пар'), I18N.t('Поднимается, остывает и капает водой'), I18N.t('Блок пара стоит')], oil: [I18N.t('Масло'), I18N.t('Плавает на воде и долго горит'), I18N.t('Блок масла стоит')], powder: [I18N.t('Порох'), I18N.t('Горит дорожкой и поджигает бочки'), I18N.t('Блок пороха стоит')], spark: [I18N.t('Ток'), I18N.t('Бежит по железу и солёной воде, зажигает порох'), I18N.t('Секунда тока стоит')], magnet: [I18N.t('Магнит'), I18N.t('Нажмите у железа и ведите: оно поедет следом, даже за стеклом'), I18N.t('Секунда магнита стоит')], wind: [I18N.t('Ветер'), I18N.t('Нажмите и ведите в ту сторону, куда дуть'), I18N.t('Секунда ветра стоит')],
  stone: [I18N.t('Камень'), I18N.t('Поставить каменный блок'), I18N.t('Блок стоит')], crate: [I18N.t('Ящик'), I18N.t('Поставить деревянный ящик: плавает и горит'), I18N.t('Ящик стоит')], ice: [I18N.t('Лёд'), I18N.t('Поставить глыбу льда'), I18N.t('Глыба стоит')], iron: [I18N.t('Железо'), I18N.t('Поставить железный блок: тяжёлый и не ломается'), I18N.t('Блок стоит')], domino: [I18N.t('Домино'), I18N.t('Поставить костяшку: толкните первую'), I18N.t('Костяшка стоит')], barrel: [I18N.t('Бочка'), I18N.t('Поставить бочку с порохом: огонь и удар взрывают'), I18N.t('Бочка стоит')]
};
const SOLID = ['stone', 'crate', 'ice', 'iron', 'domino', 'barrel']; // их ставят по одному
const listed = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + I18N.t(' и ') + a[a.length - 1]; // «водой, песком и рукой»
const BY = { water: I18N.t('водой'), sand: I18N.t('песком'), hand: I18N.t('рукой'), hammer: I18N.t('молотом'), cold: I18N.t('морозом'), fire: I18N.t('огнём'), lava: I18N.t('лавой'), oil: I18N.t('маслом'), powder: I18N.t('порохом'), spark: I18N.t('током'), iron: I18N.t('железом'), salt: I18N.t('солью'), magnet: I18N.t('магнитом'), wind: I18N.t('ветром'), steam: I18N.t('паром'), stone: I18N.t('камнем'), crate: I18N.t('ящиком'), ice: I18N.t('льдом'), domino: I18N.t('костяшкой'), barrel: I18N.t('бочкой') };
export const num = I18N.num;
const icon = (id, cls = '') => { const c = document.createElement('canvas'); drawIcon(c, id); c.className = cls; return c; };
export const mmss = n => { const s = Math.floor(n / 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }; // шаги записи минутами и секундами
const tenths = n => I18N.dec((n / 60).toFixed(1)), QUICK = 1200; // короткая запись, меньше двадцати секунд: время в ней показываем с десятыми
export const lasting = n => n < QUICK ? tenths(n) + I18N.t(' с') : mmss(n);
const starsText = n => n === 2 ? I18N.t('трёх') : I18N.t('двух'); export const many = I18N.many;
export const deed = s => { // действие из записи словами: [что, подробность]
  const k = s.force ? ' ' + sign(s.force) : '', secs = I18N.dec(Math.max(.1, s.secs).toFixed(1)) + I18N.t(' с') + k; if (s.id === 'kick') return [I18N.t('Толчок'), Math.round((s.power || 0) * 100) + '%']; if (s.id === 'return') return [I18N.t('Вернул шар'), '']; if (s.id === 'lost') return [I18N.t('Шар улетел'), '']; if (s.id === 'burn') return [I18N.t('Шар сгорел'), '']; if (SOLID.includes(s.id)) return [TOOLS[s.id][0], many(Math.max(1, s.times), I18N.t('штука'), I18N.t('штуки'), I18N.t('штук'))]; if (s.id === 'hammer') return [I18N.t('Молот'), many(s.times, I18N.t('удар'), I18N.t('удара'), I18N.t('ударов')) + k]; if (s.id === 'hand') return [I18N.t('Рука'), s.what === 'sweep' ? I18N.t('сгрёб') : KINDS[s.what] ? KINDS[s.what].name : secs]; return [TOOLS[s.id] ? TOOLS[s.id][0] : s.id, secs];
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
  let chip = -1; const when = a => { const n = momentOf(a); return me.total < QUICK ? tenths(n) + I18N.t(' с') : mmss(n); };
  me.copied = (ok, line) => { const b = $('tapeCopy'); if (!line) { b.lastChild.textContent = I18N.t('Слишком длинная'); setTimeout(() => { b.lastChild.textContent = I18N.t('Скопировать'); }, 3000); return; } if (!ok) { $('tapeLine').hidden = false; $('tapeLine').value = line; $('tapeLine').select(); return; } b.classList.add('done'); drawIcon(b.firstChild, 'tick'); b.lastChild.textContent = I18N.t('Скопировано'); setTimeout(() => { b.classList.remove('done'); drawIcon(b.firstChild, 'copy'); b.lastChild.textContent = I18N.t('Скопировать'); }, 3000); };
  me.replay = s => { // { points: 0 без финиша, list, total, whose: чья, см. replay.js, stage: номер этапа, если это не тот, где стоит игрок } или null
    $('tapeLine').hidden = true; me.tapeEnd = ''; knob = '';
    $('tape').hidden = !s; $('game').classList.toggle('showing', !!s); $('game').classList.toggle('taping', !!s); if (!s) return; chip = -2; me.total = s.total; /* раньше ленты: по длине решаем, как писать время */ me.reel = s.stage ? I18N.t('Этап {0}, ', s.stage) : ''; $('tapeName').textContent = { guest: I18N.t('Чужая запись'), take: I18N.t('Попытка'), best: I18N.t('Лучшая попытка') }[s.whose] + (s.points ? `: ${num(s.points)}` : I18N.t(' без финиша')); $('noSteps').hidden = !!s.list.length;
    $('steps').replaceChildren(...s.list.map((a, n) => { // действие это кнопка: показ переходит к нему
      const [what, more] = deed(a), hand = HAND[a.force], how = a.key ? I18N.t('клавиша C') : hand ? hand[a.touch ? 2 : 1] : '', el = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e; }, li = document.createElement('li'), go = document.createElement('button'), art = document.createElement('i'); go.type = 'button'; art.append(icon({ return: 'back', burn: 'fire' }[a.id] || a.id)); if (a.key) art.append(el('kbd', 'C')); else if (hand && !a.touch) art.append(icon(hand[0], 'mouse'));
      go.append(el('small', when(a)), art, el('b', what), el('span', more)); go.setAttribute('aria-label', [`${when(a)}, ${what} ${more}`.trim(), how].filter(Boolean).join(', ')); go.dataset.tip = I18N.t('Показать с этого места') + (how ? I18N.t('. Тут {0}', how) : ''); go.onclick = () => { if (me.onSeek) me.onSeek(n); }; li.append(go); return li;
    })); $('steps').scrollLeft = 0; me.replayAt({ n: 0, i: -1, busy: false });
  };
  let knob = '', held = false; const turnKnob = over => { const id = over ? 'again' : held ? 'play' : 'pause'; if (id === knob) return; knob = id; drawIcon($('tapePause').firstChild, id); $('tapePause').setAttribute('aria-label', { again: I18N.t('Сначала'), play: I18N.t('Дальше|~play'), pause: I18N.t('Пауза') }[id]); }; // одна кнопка: пауза, дальше, а в конце сначала
  me.replayAt = q => { // какое действие идёт: оно подсвечено и видно
    if (!q) return; turnKnob(q.over && !q.seeking); $('tapeTime').textContent = q.seeking ? I18N.t('Перематываю…') : q.over ? I18N.t('{0}конец{1}', me.reel, me.tapeEnd) : me.reel + (me.total < QUICK ? I18N.t('{0} из {1} с', tenths(q.n), tenths(me.total)) : I18N.t('{0} из {1}', mmss(q.n), mmss(me.total))); const key = q.i * 2 + (q.busy ? 1 : 0); if (key === chip) return; chip = key; const list = [...$('steps').children]; list.forEach((li, k) => { li.className = k < q.i || k === q.i && !q.busy ? 'was' : k === q.i ? 'now' : ''; }); const li = list[Math.max(0, q.i)], box = $('steps'); if (li) box.scrollTo({ left: li.offsetLeft - box.clientWidth / 2 + li.offsetWidth / 2, behavior: 'smooth' });
  };
  me.undo = sec => { $('undo').hidden = !sec; if (sec) $('undoLeft').textContent = sec; };
  let lulled = false; me.lull = on => { if (on === lulled) return; lulled = on; $('game').classList.toggle('slowed', on); $('lull').setAttribute('aria-pressed', on); }; // время идёт медленно
  me.pulse = on => $('return').classList.toggle('pulse', on);
  me.pop = (text, at, look = '') => { const s = document.createElement('span'); s.textContent = text; s.className = look; /* cap: клавиша */ s.style.left = (at.x + 1) * 50 + '%'; s.style.top = (1 - at.y) * 50 + '%'; $('fx').append(s); setTimeout(() => s.remove(), 1100); };
  const HOW = { right: I18N.t('Правой кнопкой'), touch: I18N.t('Коснитесь ещё раз'), click: I18N.t('Щёлкните ещё раз') };
  me.toolPrice = (id, price, how, fenced) => TOOLS[id][1] + (id === 'hand' && how && how !== 'touch' ? I18N.t('. Колёсико поднимает ношу выше') : '') + (fenced ? I18N.t('. Действует только внутри светящегося поля') : '') + (price ? `. ${TOOLS[id][2]} ${price}` : '') + (FORCE[id] && HOW[how] ? `. ${HOW[how]}: ${wordsOf(id, .5)}${how === 'right' ? I18N.t(', обеими: {0}', wordsOf(id, 3)) : ''}` : ''); // how: чем меняют силу
  let taps = false, force = 1; const badge = () => { $('bar').classList.toggle('taps', taps); $('bar').classList.toggle('forced', force !== 1); for (const b of $('bar').querySelectorAll('.thin')) b.textContent = sign(force) || '½'; }; me.byTaps = on => { if (taps !== on) { taps = on; badge(); } }; me.force = k => { if (force !== k) { force = k; badge(); } }; // taps: силу меняют касанием, поэтому значок виден всегда; force: какая сейчас

  me.names = list => listed(list.map(t => I18N.lower(TOOLS[t][0]))); // «лава и камень»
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
      const has = caught.includes(s.id); b.setAttribute('aria-label', I18N.t('Этап {0}, {1}, {2}{3}', s.n, s.name, open ? I18N.t('звёзд ') + n : I18N.t('ещё закрыт'), has ? I18N.t(', фантомная звезда') : '')); b.append(big, small); if (has || ghosts && s.ghost) { b.append(icon('star', 'ghost')); if (has) { b.classList.add('caught'); b.dataset.tip += I18N.t('. Фантомная звезда: пройден без толчков'); } else boo.push(b); } b.onclick = () => onPick(s.id); box.append(b);
    }
    const free = stage === SANDBOX, tools = openTools(save); $('sandbox').disabled = !tools.length; $('sandbox').textContent = tools.length ? I18N.t('Песочница') : I18N.t('Песочница после 1 этапа'); $('sandbox').setAttribute('aria-pressed', free); $('openAll').setAttribute('aria-pressed', save.all); const party = funOpen(save), lively = funOn(save); $('fun').disabled = !party; $('fun').setAttribute('aria-pressed', lively); $('fun').textContent = party ? I18N.t('FUN-режим: {0}', lively ? I18N.t('включён') : I18N.t('выключен')) : I18N.t('FUN-режим после всех этапов');
    $('rating').textContent = I18N.t('Рейтинг {0} из {1}\nНайдено способов: {2} из {3}{4}{5}{6}', num(rating(save)), num((STAGES.length + 1) * START), waysFound(save), WAYS_TOTAL, party && funFound(save) ? I18N.t('\nFUN-способов: {0} из {1}', funFound(save), FUN_TOTAL) : '', caught.length ? I18N.t('\nФантомных звёзд: {0}', caught.length) : '', save.doubt ? I18N.t('\nЧитер? Снимет честная победа') : ''); seal('rating'); $('score').hidden = free || stage === MAZE; $('maze').setAttribute('aria-pressed', stage === MAZE); const run = save.maze && save.maze.run, top = save.maze && save.maze.best; $('maze').textContent = I18N.t('Лабиринт') + (run && run.part ? I18N.t(': продолжить') : top ? ` ${'★'.repeat(stars(top.points))}` : '');
    const w = $('ways'), got = save.ways[stage.id] || []; w.textContent = ''; if (!free && stage !== MAZE) for (const t of stage.tools) { const c = icon(t, got.includes(t) ? 'got' : ''); c.setAttribute('role', 'img'); c.setAttribute('aria-label', I18N.t('Способ {0}: {1}', BY[t], got.includes(t) ? I18N.t('найден') : I18N.t('не найден'))); w.append(c); }
    if (!free && stage !== MAZE && lively) for (const t of Object.keys(stage.fun || {})) { const has = ((save.fun.ways || {})[stage.id] || []).includes(t), c = icon(t, has ? 'fun got' : 'fun'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', I18N.t('FUN-способ {0}: {1}', BY[t], has ? I18N.t('найден') : I18N.t('не найден'))); w.append(c); } $('game').classList.toggle('crowded', w.children.length > 3);
  };

  const gift = list => { const text = list.filter(Boolean).join('\n'); $('gift').hidden = !text; $('gift').textContent = text; }, dress = list => !list || !list.length ? '' : I18N.t('{0} для шара: {1}. Надеть: меню «Ещё», «Примерочная».', list.length > 1 ? I18N.t('Новые наряды') : I18N.t('Новый наряд'), list.map(s => s.name).map(I18N.lower).join(', '));
  me.won = (r, { stage, spent, kicks, tape = 0 }) => { // r: итог из правил счёта; tape: сколько очков у записи, 0: записи нет
    const mine = tape === r.points && !r.fun, see = $('tapeWon'), best = document.createElement('i'); see.hidden = !tape; best.textContent = I18N.t('Лучшая: '); see.lastElementChild.replaceChildren(mine ? I18N.t('Запись') : best, mine ? '' : num(tape)); drawIcon(see.firstElementChild, 'play'); see.dataset.tip = mine ? I18N.t('Посмотреть, как вы это прошли') : I18N.t('Посмотреть лучшее прохождение: {0}', num(tape)); // на узком экране слово «Лучшая» прячется, остаётся значок и число
    [...$('stars').children].forEach((c, i) => { drawIcon(c, 'star'); c.className = i > 2 ? 'ghost' : i < r.stars ? 'got' : ''; }); $('ghostStar').hidden = kicks > 0 || !hasGhost(stage.id); // четвёртая, фантомная: прошли без толчков
    const fresh = r.before && r.points > r.before;
    $('sum').replaceChildren(row(I18N.t('Ресурсы'), spent >= .5 ? '−' + num(spent) : '0'), row(I18N.t('Толчки: ') + kicks, kicks ? '−' + Math.round((1 - KICK ** kicks) * 100) + '%' : '0%'), row(I18N.t('Очки'), num(r.points), 'big'), row(fresh ? I18N.t('Новый рекорд, было') : I18N.t('Рекорд'), num(fresh ? r.before : Math.max(r.before, r.points))));
    const own = r.fun ? Object.keys(stage.fun) : stage.tools, all = own.length, got = ((r.fun ? r.save.fun.ways : r.save.ways)[stage.id] || []).length, both = r.used && r.used.length > 1, text = [r.way ? I18N.t('Пройдено {0}.', BY[r.way]) : both ? I18N.t('Пройдено вместе: {0}. Значок способа даёт только один ресурс.', listed(r.used.map(t => BY[t]))) : I18N.t('Пройдено без инструментов!'), r.fun ? I18N.t('FUN-режим: рекорды у него свои, рейтинг прежний. FUN-способов на этапе: {0} из {1}.', got, all) : got < all ? I18N.t('Найдено способов: {0} из {1}.', got, all) : I18N.t('Все способы найдены.')];
    if (r.stars < 3) text.push(I18N.t('До {0} звёзд не хватило {1}.', starsText(r.stars), num((r.stars === 2 ? STAR3 : STAR2) - r.points))); if (!r.fun) text.push(I18N.t('Рейтинг за все этапы: {0}.', num(rating(r.save)))); if (r.ghost) text.unshift(I18N.t('Фантомная звезда! Ни одного толчка.'));
    gift([r.opened ? I18N.t('Все этапы пройдены! В «Ещё» открылся FUN-режим: лишние материалы почти на каждом этапе. И загляните в список этапов: там что-то мерцает.') : '', r.rewards.length ? I18N.t('В песочнице появилось: ') + r.rewards.map(t => I18N.lower(TOOLS[t][0])).join(', ') + '.' : '', dress(r.skins)]);
    if (r.cleared) text.unshift(I18N.t('Честная победа, штраф снят!')); $('wonText').textContent = text.join(' '); seal('sum', 'wonText', 'tapeWon'); $('next').textContent = stage.n < STAGES.length ? I18N.t('Дальше') : I18N.t('В лабиринт'); $('won').hidden = false; $('next').focus({ preventScroll: true });
  };
  // ---------- гонка вдвоём ----------
  let raceOn = '', goUntil = 0; const secs = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  me.race = s => { // null: гонки нет; { count } отсчёт; { me, other, lead, time } на ходу; { end, time, score } итог
    $('game').classList.toggle('racing', !!s); $('race').hidden = !s; $('raceEnd').hidden = !(s && s.end); if (!s) { $('raceCount').hidden = true; raceOn = ''; return; }
    if (s.count) { $('raceCount').hidden = false; $('raceCount').textContent = s.count; raceOn = 'count'; $('raceText').textContent = I18N.t('Гонка: ') + (s.goal.kind === 'land' ? I18N.t('земля ') : I18N.t('этап ')) + I18N.quote(s.goal.name); s = { me: 0, other: 0 }; }
    else if (raceOn === 'count') { raceOn = 'run'; $('raceCount').textContent = I18N.t('Вперёд!'); goUntil = performance.now() + 900; } if (goUntil && performance.now() > goUntil) { goUntil = 0; $('raceCount').hidden = true; }
    $('raceMe').style.setProperty('--at', s.me.toFixed(3)); $('raceOther').style.setProperty('--at', s.other.toFixed(3)); if (s.time !== undefined && !s.end) $('raceText').textContent = `${secs(s.time)}  ${s.lead > 0 ? I18N.t('Вы впереди') : s.lead < 0 ? I18N.t('Соперник впереди') : I18N.t('Вровень')}`;
    if (s.end) { goUntil = 0; $('raceCount').hidden = true; $('raceTitle').textContent = { win: I18N.t('Победа!'), lose: I18N.t('Соперник быстрее'), draw: I18N.t('Ничья!') }[s.end]; $('raceSum').replaceChildren(row(I18N.t('Время'), secs(s.time)), row(I18N.t('Счёт'), `${s.score[0]} : ${s.score[1]}`, 'big')); $('raceText').textContent = $('raceTitle').textContent; }
  };
  // ---------- книга открытий ----------
  me.pages = list => { // открытые страницы с пояснением, закрытые с загадкой
    $('bookOpen').textContent = I18N.t('Книга: {0} из {1}', list.length, PAGES.length); $('bookCount').textContent = list.length < PAGES.length ? I18N.t('Открыто {0} из {1}. Чтобы открыть страницу, сделайте это сами.', list.length, PAGES.length) : I18N.t('Открыты все страницы!'); const box = $('pages'); box.textContent = '';
    for (const p of [...PAGES].sort((a, b) => list.includes(b.id) - list.includes(a.id))) { const got = list.includes(p.id), d = document.createElement('div'), way = document.createElement('div'), name = document.createElement('b'), text = document.createElement('p'), sign = t => { const s = document.createElement('i'); s.textContent = t; return s; }; d.className = 'page' + (got ? '' : ' shut'); way.append(icon(p.from), sign('+'), icon(p.by), sign('='), icon(p.to)); name.textContent = got ? p.name : I18N.t('Ещё не открыто'); text.textContent = got ? p.text : p.riddle; d.append(way, name, text); box.append(d); }
  };
  let opens = 'book'; me.foundOpens = () => opens; /* что откроет щелчок по находке */ me.found = (p, n) => { opens = 'book'; $('found').dataset.tip = I18N.t('Открыть книгу'); drawIcon($('found').firstElementChild, p.to); $('foundName').textContent = p.name; $('foundCount').textContent = I18N.t('Новое открытие! {0} из {1}', n, PAGES.length); $('found').hidden = false; foundUntil = performance.now() + 6000; };
  me.openBook = on => { $('book').hidden = !on; $('found').hidden = true; foundUntil = 0; if (on) { $('book').scrollTop = 0; $('bookClose').focus({ preventScroll: true }); } }; me.reading = () => !$('book').hidden;
  // ---------- примерочная ----------
  const MANY = { stars: [I18N.t('звезда'), I18N.t('звезды'), I18N.t('звёзд')], gems: [I18N.t('кристалл'), I18N.t('кристалла'), I18N.t('кристаллов')] }, price = s => s.need.stars ? 'stars' : 'gems', quiet = matchMedia('(prefers-reduced-motion:reduce)').matches; let wardrobe = null, seen = null, eyed = null, spun = .5; // что надето, что в зеркале, на что навели
  const cards = SKINS.map(s => { const b = document.createElement('button'), c = document.createElement('canvas'), name = document.createElement('b'), i = document.createElement('i'); b.type = 'button'; b.className = 'skin'; b.dataset.skin = s.id; name.textContent = s.name; b.append(c, name, i); b.onclick = () => { me.look(s); if (me.onWear) me.onWear(s.id); }; b.onpointerenter = () => { eyed = s; }; b.onpointerleave = () => { if (eyed === s) { eyed = null; drawBall(c, s, .5, { size: 60, shut: b.classList.contains('shut') }); } }; return b; }); $('rack').append(...cards);
  me.skins = save => { wardrobe = save; $('skinsOpen').dataset.tip = I18N.t('Переодеть шар. Сейчас: {0}', I18N.lower(skinOf(save).name)); if (me.fitting()) rack(); };
  function rack() { // вешалка: свои наряды цветные, остальные тенью и с ценой
    const on = skinOf(wardrobe); cards.forEach((b, i) => { const s = SKINS[i], mine = isMine(wardrobe, s.id), k = price(s); b.classList.toggle('shut', !mine); b.setAttribute('aria-pressed', s === on); drawBall(b.firstChild, s, .5, { size: 60, shut: !mine }); b.lastChild.textContent = mine ? s === on ? I18N.t('Надет') : '' : I18N.t('Ещё {0} {1}', lack(wardrobe, s), k === 'stars' ? '★' : '◆'); b.setAttribute('aria-label', `${s.name}, ${mine ? s === on ? I18N.t('надет') : I18N.t('можно надеть') : I18N.t('ещё ') + many(lack(wardrobe, s), ...MANY[k])}`); });
    $('skinsCount').textContent = wardrobe.all ? I18N.t('Открыто всё, выбирайте любой') : I18N.t('У вас {0} и {1}. Они не тратятся', many(starsOf(wardrobe), ...MANY.stars), many(gemsOf(wardrobe), ...MANY.gems)); me.look(seen || on);
  }
  me.look = s => { seen = s; const mine = isMine(wardrobe, s.id), k = price(s), [name, about, more] = $('mirror').lastElementChild.children; name.textContent = s.name; about.textContent = s.about; more.textContent = mine ? '' : I18N.t('Откроется, когда будет {0}{1}. Не хватает {2}', many(s.need[k], ...MANY[k]), k === 'gems' ? I18N.t(' из лабиринта') : '', lack(wardrobe, s)); $('mirror').classList.toggle('shut', !mine); drawBall($('mirror').firstElementChild, s, spun, { size: 132 }); };
  me.openSkins = on => { $('skins').hidden = !on; $('found').hidden = true; foundUntil = 0; if (on) { seen = null; rack(); $('skins').scrollTop = 0; $('skinsClose').focus({ preventScroll: true }); } }; me.fitting = () => !$('skins').hidden;
  let spunAt = 0; me.spin = now => { if (!me.fitting() || !seen || quiet || now - spunAt < 33) return; spun += Math.min(.1, (now - spunAt) / 1000) * .9; spunAt = now; drawBall($('mirror').firstElementChild, seen, spun, { size: 132 }); if (eyed) { const b = cards[SKINS.indexOf(eyed)]; drawBall(b.firstChild, eyed, spun, { size: 60, shut: b.classList.contains('shut') }); } }; // шар в зеркале поворачивается
  me.newSkins = list => { opens = 'skins'; $('found').dataset.tip = I18N.t('Открыть примерочную'); drawBall($('found').firstElementChild, list[0], .5, { size: 60 }); $('foundName').textContent = list.map(s => s.name).join(', '); $('foundCount').textContent = I18N.t('Новый наряд для шара! Он в примерочной'); $('found').hidden = false; foundUntil = performance.now() + 7000; };
  me.place = p => me.hint(p.full + '. ' + p.note, 7000);
  me.scold = text => { if (me.isWon()) { $('wonText').textContent = text; seal('wonText'); } else me.hint(text, 12000); }; // поймали на правке цифр: говорим там, куда смотрят
  me.closeWon = () => { $('won').hidden = true; }; me.isWon = () => !$('won').hidden;
  me.world = (on, maze = false) => { $('places').hidden = !on; $('howFly').hidden = !on; $('how').hidden = on || maze; $('howRoll').hidden = !maze; $('time').hidden = !on; $('return').textContent = on ? I18N.t('Шар сюда') : I18N.t('Вернуть шар'); $('return').dataset.tip = on ? I18N.t('Шар прилетит туда, куда вы смотрите') : I18N.t('Шар вернётся на старт'); if (maze) $('slow').dataset.tip = I18N.t('Время впятеро медленнее'); else delete $('slow').dataset.tip; /* Shift там разгоняет */ $('again').dataset.tip = on ? I18N.t('Убрать всё, что вы построили') : maze ? I18N.t('Начать комнату заново') : I18N.t('Начать этап заново'); $('return').hidden = maze; $('tip').hidden = on || maze; $('quest').hidden = !maze; $('news').hidden = true; $('oops').hidden = true; $('won').classList.remove('maze'); $('game').classList.toggle('maze', maze); };
  // ---------- лабиринт ----------
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; let newsUntil = 0;
  me.land = name => { $('landName').textContent = name; };
  me.quest = q => { // дорога, сумка, запас элементов
    $('roadBar').firstChild.style.width = Math.round(q.part / (q.parts - 1) * 100) + '%'; $('roadText').textContent = I18N.t('{0}, откатов {1}, кристаллов {2} из {3}', clock(q.time), q.backs, q.gems, q.all); $('landName').textContent = q.land;
    const skills = Object.entries(q.skills).filter(([, n]) => n > 0), key = q.keys.join() + skills.join(); if (key !== bagShown) { bagShown = key; const box = $('bag'); box.textContent = ''; for (const k of KEYS) box.append(icon(k, q.keys.includes(k) ? '' : 'none')); for (const [k, n] of skills) { const c = icon(k), w = document.createElement('span'); w.append(c); if (n > 1) { const b = document.createElement('i'); b.textContent = n; w.append(b); } box.append(w); } $('howMore').innerHTML = words(I18N.t('Shift: держать, чтобы разогнаться<br>') + (q.skills.dash ? I18N.t('Shift коротко: рывок<br>') : '') + (q.skills.jump ? I18N.t('Пробел: прыжок') + (q.skills.hover ? I18N.t(', держать: лететь') : '') + '<br>' : ''), me.touch, me.who); }
    $('boost').hidden = !(q.boost > .004); if (q.boost > .004) { $('boost').firstChild.textContent = I18N.t('Скорость {0}%', 100 + Math.round(q.boost * 100)); $('boost').lastChild.firstChild.style.width = Math.round(q.boost * 100) + '%'; }
    for (const b of $('bar').children) { const v = q.charge[b.dataset.tool]; if (v !== undefined) b.style.setProperty('--left', Math.round(v * 100) + '%'); } if (newsUntil && performance.now() > newsUntil) { newsUntil = 0; $('news').hidden = true; }
  };
  me.news = (id, { name, kind }, about) => { drawIcon($('news').firstElementChild, id); $('newsName').textContent = (kind === 'element' ? I18N.t('Новый элемент: ') : kind === 'skill' ? I18N.t('Новое умение: ') : '') + name; $('newsText').textContent = words(about, me.touch, me.who); $('news').hidden = false; newsUntil = performance.now() + 6500; };
  me.oops = why => { $('oops').hidden = !why; $('oopsText').textContent = why; };
  me.mazeWon = (r, was, save, fresh = []) => {
    const n = stars(r.points); [...$('stars').children].forEach((c, i) => { drawIcon(c, 'star'); c.className = i < n ? 'got' : ''; }); $('ghostStar').hidden = true;
    $('sum').replaceChildren(row(I18N.t('Время'), clock(r.time)), row(I18N.t('Откатов времени'), r.backs), row(I18N.t('Кристаллы'), I18N.t('{0} из {1}', r.gems, r.all)), row(I18N.t('Очки'), num(r.points), 'big'), row(was && r.points > was.points ? I18N.t('Новый рекорд, было') : I18N.t('Рекорд'), num(was ? r.points > was.points ? was.points : was.points : r.points))); gift([dress(fresh)]);
    $('tapeWon').hidden = true; $('wonText').textContent = I18N.t('Лабиринт пройден! Каждый откат отнимает полтора процента, кристаллы дают до трети очков. Рейтинг за все этапы: {0}.', num(rating(save))); $('next').textContent = I18N.t('В песочницу'); seal('sum', 'wonText'); $('won').hidden = false; $('next').focus({ preventScroll: true });
  };
  me.time = name => { $('time').textContent = I18N.t('Время: ') + name; };
  me.wait = text => { $('load').lastElementChild.textContent = text; $('load').hidden = false; };
  me.panel = open => { const v = open ?? $('panel').hidden; $('panel').hidden = !v; $('more').setAttribute('aria-expanded', v); };
  me.pressed = (id, on) => { $(id).setAttribute('aria-pressed', on); if (id === 'pause') { held = on; turnKnob(false); } };
  me.rewind = sec => { $('rewind').hidden = sec === null; if (sec !== null) $('rewindTime').textContent = I18N.dec(sec.toFixed(1)) + I18N.t(' с'); };
  me.canRewind = on => { $('back').disabled = !on; };
  me.fps = v => { $('fps').textContent = Math.round(v); }; me.info = t => { $('info').textContent = t; }; me.gpuTip = on => { $('gpuTip').hidden = !on; };
  let words_ = I18N.t('Собираю остров…'); me.building = text => { words_ = text; me.loading(0); }; me.loading = part => { $('load').lastElementChild.textContent = `${words_} ${Math.round(part * 100)}%`; };
  me.clearFx = () => { $('fx').textContent = ''; }; me.ready = () => { $('load').hidden = true; };
  me.fail = (text, title = I18N.t('Не получилось'), { tips = [], report = null, again = null } = {}) => { // report: обещание текста, который игрок скопирует и пришлёт
    $('load').hidden = true; $('stop').hidden = false; $('stopTitle').textContent = title; $('stopText').textContent = text; $('stopTips').hidden = !tips.length; $('stopTips').replaceChildren(...tips.map(t => { const li = document.createElement('li'); li.textContent = t; return li; })); $('fault').hidden = !report; if (!report) return;
    const area = $('faultText'), copy = $('faultCopy'); area.value = I18N.t('Собираю данные…'); copy.disabled = true; report.then(t => t, e => I18N.t('Данные собрать не вышло: ') + (e && e.message || e)).then(t => { area.value = t; copy.disabled = false; }); $('faultAgain').onclick = again;
    copy.onclick = async () => { const ok = await copyText(area.value); if (!ok) { area.focus(); area.select(); } copy.textContent = ok ? I18N.t('Скопировано') : I18N.t('Текст выделен'); copy.classList.toggle('done', ok); setTimeout(() => { copy.textContent = I18N.t('Скопировать данные'); copy.classList.remove('done'); }, 3000); };
  };
  me.on = (id, fn) => { $(id).onclick = fn; }; me.el = $;
  return me;
}
