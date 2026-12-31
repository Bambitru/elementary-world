// Подсказка у кнопки: навели мышь, и видно, что кнопка делает и какая у неё клавиша. Одна на экран, без задержки браузера. Пальцам не показывается.
// Слова: из таблицы по id кнопки или из её data-tip и data-key, если они меняются на ходу
import '../lang.js';
import { clamp } from '../math.js';
import { capOf } from '../play/keys.js';
import { words } from './words.js';

export const TIPS = { // кнопка: [что делает, клавиша]
  back: [I18N.t('Держите, и время пойдёт назад'), 'Z'], return: [I18N.t('Шар вернётся на старт'), 'B'], again: [I18N.t('Начать этап заново'), 'V'], tip: [I18N.t('Робот покажет, что делать'), 'H'], places: [I18N.t('Карта страны'), 'M'], more: [I18N.t('Этапы, записи и настройки'), ''],
  maze: [I18N.t('Долгий путь через шесть земель'), ''], sandbox: [I18N.t('Большая страна, где можно всё'), ''], usual: [I18N.t('Этапы со своими материалами'), 'J'], fun: [I18N.t('Те же этапы, но с другими материалами. Рекорды и звёзды свои'), 'J'], skinsOpen: [I18N.t('Переодеть шар'), 'O'], tapesOpen: [I18N.t('Пересмотреть любую свою попытку или чужую'), 'L'], bookOpen: [I18N.t('Что вы уже открыли'), ''], two: [I18N.t('Экран пополам, у каждого своя игра'), ''], raceOpen: [I18N.t('Кто первым докатит шар'), ''], turn: [I18N.t('Вторая половина повернётся к игроку напротив'), ''],
  rich: [I18N.t('Свет, тени и блики. Слабой видеокарте тяжело'), 'G'], sound: [I18N.t('Громко, тихо или выключен'), 'U'], time: [I18N.t('День, закат или ночь'), 'N'], openAll: [I18N.t('Все этапы сразу, без прохождения'), ''], pause: [I18N.t('Мир замрёт'), I18N.t('Пробел')], slow: [I18N.t('Время впятеро медленнее. То же, пока держите F или Shift'), 'F'], heat: [I18N.t('Видно, где горячо, а где холодно'), 'T'],
  next: [I18N.t('Играть дальше'), 'Enter'], better: [I18N.t('Пройти этот этап ещё раз'), 'V'], tapeWon: [I18N.t('Как вы это прошли'), 'P'], tapeThis: [I18N.t('Посмотреть и скопировать эту попытку'), ''], undo: [I18N.t('Вернёт всё, что стёрло «Заново»'), 'Z'],
  showStop: [I18N.t('Вернуться к своей игре'), 'Esc'], tapeStop: [I18N.t('Вернуться к своей игре'), 'Esc'], tapePause: [I18N.t('Пауза, дальше, а в конце сначала'), I18N.t('Пробел')], tapeClip: [I18N.t('Сохранить эту запись видеофайлом'), ''], tapeCopy: [I18N.t('Строка для другого игрока: он вставит её в «Ещё», «Записи»'), ''], bookClose: [I18N.t('Вернуться в игру'), 'Esc'], skinsClose: [I18N.t('Вернуться в игру'), 'Esc'], tapesClose: [I18N.t('Вернуться в игру'), 'Esc']
};
const GAP = 10, EDGE = 8, FIRST = 110, SOON = 350; // от кнопки; от края; через сколько появляется первая, в миллисекундах; после недавней следующая сразу

// Где стоять: под кнопкой, а если там край экрана, то над ней, у меню справа сбоку от него, чтобы не закрывать соседние кнопки. Всё в точках внутри своей игры
export function spot({ w, h }, b, game, menu = null) {
  const mid = b.top + b.height / 2, side = menu && menu.left - game.left >= w + GAP + EDGE, x = side ? menu.left - game.left - w - GAP : b.left + b.width / 2 - game.left - w / 2, under = b.bottom - game.top + GAP, y = side ? mid - game.top - h / 2 : under + h + EDGE <= game.height ? under : b.top - game.top - h - GAP;
  return { x: clamp(x, EDGE, Math.max(EDGE, game.width - w - EDGE)), y: clamp(y, EDGE, Math.max(EDGE, game.height - h - EDGE)) };
}

export function createBubble(root, who) { // who(): каким по счёту сидит игрок, пусто: играет один
  const $ = id => root.getElementById(id), box = $('bubble'), game = $('game'), [text, cap] = box.children, me = { flip: false }; let on = null, timer = 0, gone = -1e9;
  for (const [id, [, key]] of Object.entries(TIPS)) if (key) $(id).setAttribute('aria-keyshortcuts', { [I18N.t('Пробел')]: 'Space', Esc: 'Escape' }[key] || key); // для программ чтения с экрана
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
