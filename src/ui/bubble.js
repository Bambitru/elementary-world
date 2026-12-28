// Подсказка у кнопки: навели мышь, и видно, что кнопка делает и какая у неё клавиша. Одна на экран, без задержки браузера. Пальцам не показывается.
// Слова: из таблицы по id кнопки или из её data-tip и data-key, если они меняются на ходу
import { clamp } from '../math.js';
import { capOf } from '../play/keys.js';
import { words } from './words.js';

export const TIPS = { // кнопка: [что делает, клавиша]
  back: ['Держите, и время пойдёт назад', 'Z'], return: ['Шар вернётся на старт', 'B'], again: ['Начать этап заново', 'V'], tip: ['Робот покажет, что делать', 'H'], places: ['Карта страны', 'M'], more: ['Этапы, записи и настройки', ''],
  maze: ['Долгий путь через шесть земель', ''], sandbox: ['Большая страна, где можно всё', ''], fun: ['Лишние материалы на пройденных этапах: лава в яме и не только', 'J'], skinsOpen: ['Переодеть шар', 'O'], tapesOpen: ['Пересмотреть любую свою попытку или чужую', 'L'], bookOpen: ['Что вы уже открыли', ''], two: ['Экран пополам, у каждого своя игра', ''], raceOpen: ['Кто первым докатит шар', ''], turn: ['Вторая половина повернётся к игроку напротив', ''],
  rich: ['Свет, тени и блики. Слабой видеокарте тяжело', 'G'], sound: ['Громко, тихо или выключен', 'U'], time: ['День, закат или ночь', 'N'], openAll: ['Все этапы сразу, без прохождения', ''], pause: ['Мир замрёт', 'Пробел'], slow: ['Время впятеро медленнее. То же, пока держите Shift', 'F'], heat: ['Видно, где горячо, а где холодно', 'T'],
  next: ['Играть дальше', 'Enter'], better: ['Пройти этот этап ещё раз', 'V'], tapeWon: ['Как вы это прошли', 'P'], undo: ['Вернёт всё, что стёрло «Заново»', 'Z'],
  showStop: ['Вернуться к своей игре', 'Esc'], tapeStop: ['Вернуться к своей игре', 'Esc'], tapePause: ['Пауза, дальше, а в конце сначала', 'Пробел'], tapeCopy: ['Строка для другого игрока: он вставит её в «Ещё», «Записи»', ''], bookClose: ['Вернуться в игру', 'Esc'], skinsClose: ['Вернуться в игру', 'Esc'], tapesClose: ['Вернуться в игру', 'Esc']
};
const GAP = 10, EDGE = 8, FIRST = 110, SOON = 350; // от кнопки; от края; через сколько появляется первая, в миллисекундах; после недавней следующая сразу

// Где стоять: под кнопкой, а если там край экрана, то над ней, у меню справа сбоку от него, чтобы не закрывать соседние кнопки. Всё в точках внутри своей игры
export function spot({ w, h }, b, game, menu = null) {
  const mid = b.top + b.height / 2, side = menu && menu.left - game.left >= w + GAP + EDGE, x = side ? menu.left - game.left - w - GAP : b.left + b.width / 2 - game.left - w / 2, under = b.bottom - game.top + GAP, y = side ? mid - game.top - h / 2 : under + h + EDGE <= game.height ? under : b.top - game.top - h - GAP;
  return { x: clamp(x, EDGE, Math.max(EDGE, game.width - w - EDGE)), y: clamp(y, EDGE, Math.max(EDGE, game.height - h - EDGE)) };
}

export function createBubble(root, who) { // who(): каким по счёту сидит игрок, пусто: играет один
  const $ = id => root.getElementById(id), box = $('bubble'), game = $('game'), [text, cap] = box.children, me = { flip: false }; let on = null, timer = 0, gone = -1e9;
  for (const [id, [, key]] of Object.entries(TIPS)) if (key) $(id).setAttribute('aria-keyshortcuts', { Пробел: 'Space', Esc: 'Escape' }[key] || key); // для программ чтения с экрана
  me.hide = () => { clearTimeout(timer); if (!box.hidden) { gone = performance.now(); box.hidden = true; } };
  function show(b) {
    const [about = '', key = ''] = TIPS[b.id] || [], say = words(b.dataset.tip ?? about, false, who()), press = capOf(b.dataset.key ?? key, who()); if (!say && !press || !b.isConnected || !b.getClientRects().length) return;
    text.textContent = say; text.hidden = !say; cap.textContent = press; cap.hidden = !press; box.style.left = box.style.top = '0'; box.hidden = false; const g = game.getBoundingClientRect(), panel = b.closest('#panel'), w = box.offsetWidth, h = box.offsetHeight, { x, y } = spot({ w, h }, b.getBoundingClientRect(), g, panel && panel.getBoundingClientRect());
    box.style.left = (me.flip ? g.width - x - w : x) + 'px'; box.style.top = (me.flip ? g.height - y - h : y) + 'px';
  }
  game.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') { me.hide(); on = null; return; } const b = e.target.closest('button,[data-tip]'); if (b === on) return; me.hide(); on = b; if (b) timer = setTimeout(show, performance.now() - gone < SOON ? 0 : FIRST, b); });
  game.addEventListener('pointerleave', () => { me.hide(); on = null; }); for (const t of ['pointerdown', 'wheel']) game.addEventListener(t, me.hide, { capture: true, passive: true });
  return me;
}
