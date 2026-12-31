// Этапы 21–30: магнит, ветер и насос. Магнит тянет железо даже за стеклом, но не поднимает. Ветер катит шар, сдувает песок и пар, крутит колесо. Насос качает воду вверх.
// Приборы этапа лежат в gear, см. play/gear.js. Медь у труб это P.LOCK1
import '../lang.js';
import { KICK, T } from './blocks.js';
import { P } from '../world/paint.js';
import { BALL, GATE, PAD, lane } from './second.js';
import { HOME, coil, line, pit } from './third.js';

const VIEW = { yaw: -.30, pitch: .74, dist: 20.5, tx: 7.9, ty: 4.0, tz: 6.9 }, PIPE = P.LOCK1, FLUSH = 4.13; // FLUSH: кнопка вровень с полом, железо по ней проезжает

export const FOURTH = [
  {
    id: 'magnet', n: 21, name: I18N.t('Стеклянный ход'), theme: 0, light: 'day', tools: ['magnet', 'sand'], price: { magnet: 80, sand: 90 }, gives: ['magnet'],
    hint: I18N.t('Железо лежит в стеклянном ходе, рукой его не достать. Нажмите рядом с ним магнитом и ведите к красной кнопке'),
    ball: BALL, pad: PAD, trap: null, cam: { ...VIEW, tz: 6.5 }, kick: KICK, pour: { y: 4, top: 7.2, r: .34, x: [10.5, 10.5], z: [3.5, 3.5] }, help: () => '',
    ground(g) {
      g.base(T.GRASS, T.DIRT); g.set(1, 12, 2, 3, 1, 4, T.STONE); lane(g, T.STONE); // дорожка с воротами, за ней каменная полка с ходом
      g.set(2, 10, 3, 3, 3, 3, T.METAL); g.set(10, 10, 3, 3, 3, 3, 0); g.set(1, 11, 4, 4, 2, 2, T.GLASS); g.set(1, 11, 4, 4, 4, 4, T.GLASS); g.set(1, 1, 4, 4, 3, 3, T.GLASS); g.set(11, 11, 4, 5, 2, 4, T.GLASS); g.set(1, 9, 5, 5, 2, 4, T.GLASS); g.tree(13, 3, 2, T.LEAF);
    },
    bodies: [['iron', 2.6, 4.5, 3.5]], fills: [],
    mech: { press: { by: 'weight', zone: [10, 3.9, 3, 11, 6.4, 4], need: 1.5, latch: true, at: [10.5, FLUSH, 3.5], face: 'up' }, moves: GATE, wire: [[10.5, 4.06, 5.2], [10.5, 4.06, 5.6], [9.6, 5.06, 6.4], [8.5, 6.06, 6.4], [8.5, 6.06, 6.9]] }
  },
  {
    id: 'dune', n: 22, name: I18N.t('Дюна'), theme: 0, light: 'dune', tools: ['wind', 'hammer'], price: { wind: 75, hammer: 42 }, gives: ['wind'],
    hint: I18N.t('Пока на кнопке лежит песок, ворота закрыты. Сдуйте его: нажмите ветром у кучи и ведите сквозь неё'),
    ball: BALL, pad: PAD, trap: null, cam: { ...VIEW, tz: 6.8 }, kick: KICK, help: () => '',
    ground(g) { g.base(T.DUNE, T.SANDSTONE); g.set(2, 9, 2, 3, 1, 2, T.SANDSTONE); lane(g, T.SANDSTONE); g.set(3, 8, 4, 4, 2, 4, T.SANDSTONE); g.set(3, 4, 4, 4, 2, 4, T.PLANK); g.set(7, 7, 4, 4, 3, 3, 0); }, // стол с кучей, слева дощатая ступенька для ветра
    bodies: [], fills: [[[6.1, 5, 2.1, 8.9, 5.95, 4.9], 'sand', 20, 'heap']], /* горка слежалась и сама не осыпается */
    mech: { press: { by: 'weight', zone: [6.9, 4.9, 2.9, 8.1, 8, 4.1], need: .6, tare: 1, off: true, latch: true, at: [7.5, FLUSH + 1, 3.5], face: 'up' }, moves: GATE, wire: [[7.5, 5.06, 5.06], [7.5, 4.06, 5.06], [7.5, 4.06, 5.9], [7.5, 5.06, 6.4], [8.5, 6.06, 6.4], [8.5, 6.06, 6.9]] }
  },
  {
    id: 'geyser', n: 23, name: I18N.t('Гейзер'), theme: 2, light: 'winter', tools: ['wind', 'hand'], price: { wind: 60, hand: 200 }, gives: [], sky: true,
    hint: I18N.t('Пар из гейзера улетает в небо, а кнопка под колпаком. Загоните его туда ветром или заткните гейзер валуном: пар пойдёт по медной трубе'),
    ball: BALL, pad: PAD, trap: null, cam: { yaw: -.30, pitch: .66, dist: 21.5, tx: 7.6, ty: 4.6, tz: 6.6 }, kick: KICK, help: () => '',
    ground(g) {
      g.base(T.SNOW, T.DIRT); g.set(1, 12, 2, 2, 1, 2, T.DIRT); g.set(1, 12, 3, 3, 1, 2, T.SNOW); g.set(2, 10, 2, 3, 1, 5, T.STONE); lane(g, T.FROST);
      g.set(2, 4, 3, 3, 2, 4, P.DARK); g.set(3, 3, 3, 3, 3, 3, 0); g.set(3, 3, 2, 2, 3, 3, P.VENT); g.set(5, 6, 3, 3, 3, 3, PIPE); g.set(7, 8, 3, 3, 3, 4, P.GRATE); // жерло, от него в полу медная труба к решётке под колпаком
      g.set(6, 9, 4, 7, 2, 5, T.GLASS); g.set(7, 8, 4, 7, 3, 4, 0); g.set(6, 6, 4, 5, 3, 4, 0); g.set(6, 9, 8, 8, 2, 5, T.GLASS); // колпак: слева вход в два блока, пар собирается под крышей
      g.set(1, 1, 3, 3, 3, 4, T.PLANK); g.set(5, 5, 3, 3, 1, 1, 0); g.tree(13, 11, 1, T.SPRUCE); // доски, откуда дуть, и ямка для валуна
    },
    bodies: [['boulder', 5.5, 4.4, 1.5, HOME]], fills: [], gear: [{ kind: 'vent', at: [3.5, 4.05, 3.5], r: .3, rate: 1, T: 480, other: [8, 4.15, 4] }],
    mech: { press: { by: 'steam', zone: [7, 6, 3, 9, 8, 5], need: .9, latch: true, at: [8, 7.5, 4], face: 'down' }, moves: GATE, wire: [[8.5, 9.06, 4], [8.5, 9.06, 6.06], [8.5, 7.4, 6.06], [8.5, 6.06, 6.5]] }
  },
  {
    id: 'pump', n: 24, name: I18N.t('Насос'), theme: 0, light: 'noon', power: true, tools: ['magnet', 'salt'], price: { magnet: 80, salt: 260 }, gives: [],
    hint: I18N.t('Насосу нужен ток, а в проводе разрыв с чистой водой. Подтяните к нему железо магнитом или посолите воду'),
    ball: [5, 4.76, 9], back: [5, 4.76, 9], pad: [10.7, 13, 7, 11], top: 6, trap: null, rise: 6, cam: { yaw: -.30, pitch: .64, dist: 22, tx: 7.6, ty: 4.6, tz: 8.6 }, kick: { max: 7.4, up: .12 }, pour: { y: 4, top: 5.8, r: .3, x: [5.5, 5.5], z: [13.5, 13.5] }, help: () => '',
    ground(g) {
      g.base(T.GRASS, T.DIRT); g.set(1, 14, 2, 2, 12, 14, T.DIRT); g.set(1, 14, 3, 3, 12, 14, T.GRASS); g.set(1, 7, 1, 4, 1, 5, T.STONE); g.set(2, 5, 3, 4, 3, 4, 0); // пруд, из которого берёт насос: воды в нём как раз на колодец
      g.set(2, 5, 4, 4, 5, 5, T.GLASS); g.set(1, 6, 4, 7, 7, 10, T.GLASS); g.set(1, 1, 4, 7, 7, 10, T.STONE); g.set(2, 2, 4, 7, 8, 9, 0); g.set(4, 5, 4, 7, 8, 9, 0); g.set(3, 3, 4, 4, 8, 9, 0); g.set(6, 6, 6, 7, 8, 9, 0); // слева труба, куда льёт насос, внизу проход, справа колодец с шаром: вода приходит к шару снизу
      g.set(7, 13, 5, 5, 6, 11, T.STONE); g.set(7, 13, 6, 6, 6, 6, T.STONE); g.set(7, 13, 6, 6, 11, 11, T.STONE); g.set(13, 13, 6, 7, 6, 11, T.STONE); g.set(11, 12, 5, 5, 8, 9, T.PAD); for (const x of [8, 13]) for (const z of [7, 10]) g.set(x, x, 4, 4, z, z, T.STONE); // второй этаж
      g.set(2, 3, 5, 6, 1, 1, P.SILVER); g.set(2, 3, 5, 5, 2, 2, P.SILVER); g.set(2, 2, 7, 8, 1, 1, PIPE); g.set(2, 2, 8, 8, 2, 7, PIPE); // насос и медная труба
      line(g, 'bwwowwwc', 2, 13); g.tree(12, 3, 2, T.LEAF);
    },
    bodies: [['iron', 11.4, 4.5, 12.4, HOME]], fills: [pit(5, 'water', 3.85, 13), [[2, 3, 3, 6, 4.9, 5], 'water', 20]], gear: [{ kind: 'pump', on: 'mech', from: [2, 3, 3, 6, 4.6, 5], to: [2.5, 7.9, 8.6], r: .42, v: 6, pipe: [[2.5, 6, 1.5], [2.5, 9.06, 1.5], [2.5, 9.06, 7.6]] }],
    mech: { press: coil(9, {}, 13), wire: [[9.5, 5.06, 12.4], [9.5, 4.06, 11.4], [.8, 4.06, 11.4], [.8, 4.06, 6.4], [1.2, 5.06, 5.4], [1.6, 5.3, 2.4]] }
  },
  {
    id: 'crane', n: 25, name: I18N.t('Кран'), theme: 0, light: 'sunset', power: true, tools: ['magnet', 'water'], price: { magnet: 70, water: 20 }, gives: [],
    hint: I18N.t('Железо висит на электромагните крана. Ворота откроются, когда оно ляжет на красную кнопку'),
    ball: BALL, pad: PAD, trap: null, cam: { ...VIEW, ty: 4.4 }, kick: KICK, pour: { y: 4, top: 5.8, r: .36, x: [4.5, 11.5], z: [4.5, 4.5] }, help: () => '',
    ground(g) {
      g.base(T.GRASS, T.DIRT); g.set(1, 14, 2, 3, 1, 2, T.STONE); lane(g, T.STONE); line(g, 'bwwowwc', 1, 4); g.set(9, 13, 3, 3, 2, 5, T.METAL); g.set(11, 11, 3, 3, 4, 4, 0); // железный пол у крана скользкий
      g.set(11, 11, 4, 8, 1, 1, P.ORANGE); g.set(11, 11, 8, 8, 1, 4, P.ORANGE); g.set(11, 11, 7, 7, 4, 4, P.RED); g.tree(2, 1, 2, T.LEAF);
    },
    bodies: [['iron', 11.5, 6.5, 4.5, HOME]], fills: [pit(4, 'brine')], gear: [{ kind: 'magnet', at: [11.5, 7, 4.5], r: 1.25, pull: 44, on: 'twin', born: true }],
    mech: { press: { by: 'weight', zone: [10.8, 3.9, 3.8, 12.2, 5.6, 5.2], need: 3, latch: true, at: [11.5, FLUSH, 4.5], face: 'up' }, moves: GATE, wire: [[11.5, 4.06, 5.4], [11.5, 4.06, 5.9], [11.5, 5.06, 6.4], [8.5, 6.06, 6.4], [8.5, 6.06, 6.9]] },
    twin: { press: coil(7), wire: [[7.5, 5.06, 3.6], [7.5, 5.06, 2.5], [10.6, 5.06, 2.2], [10.6, 8.6, 2.2], [11.5, 9.06, 3.2]] }
  },
  {
    id: 'gale', n: 26, name: I18N.t('Встречный ветер'), theme: 0, light: 'lagoon', power: true, tools: ['hand', 'magnet'], price: { hand: 150, magnet: 90 }, gives: [],
    hint: I18N.t('Вентилятор сдувает шар обратно. Поставьте перед ним камень или вытяните магнитом железо из его провода'),
    ball: [3.78, 4.76, 9], pad: [10.7, 13, 8, 10], trap: null, cam: { ...VIEW, tz: 7.2 }, kick: KICK, help: () => '',
    ground(g) {
      g.base(T.GRASS, T.DIRT); g.walls(7, 10, T.STONE); g.set(11, 12, 3, 3, 8, 9, T.PAD); g.set(13, 14, 4, 6, 7, 10, P.SILVER); g.set(13, 13, 4, 5, 8, 9, P.GRATE); g.set(3, 12, 4, 4, 10, 10, T.GLASS); // дорожка уже, в конце вентилятор; передняя стенка стеклянная: сквозь неё видно, куда ставить камень
      line(g, 'bwwswwwwc', 4, 4); g.set(5, 9, 2, 3, 1, 2, T.STONE); for (const x of [5, 9]) g.set(x, x, 4, 5, 1, 3, T.GLASS); g.set(5, 9, 4, 5, 1, 1, T.GLASS); g.set(5, 9, 6, 6, 1, 4, T.GLASS); // железо в проводе под стеклом, за ним есть куда его оттянуть
      g.tree(3, 3, 2, T.LEAF);
    },
    bodies: [['iron', 7.5, 4.5, 4.5, HOME], ['stone', 3.2, 4.5, 11.9, HOME], ['stone', 5, 4.5, 12.1, HOME]], fills: [], gear: [{ kind: 'fan', on: 'mech', born: true, at: [12.98, 4.6, 9], face: [12.98, 5, 9], size: .95, dir: [-1, 0, 0], r: .5, len: 9.5, v: 13 }],
    mech: { press: coil(12), wire: [[12.5, 5.06, 5.4], [12.5, 5.06, 6.4], [13.5, 6.4, 6.9]] }
  },
  {
    id: 'screen', n: 27, name: I18N.t('Заслон'), theme: 0, light: 'day', tools: ['hand', 'hammer'], price: { hand: 170, hammer: 60 }, gives: [],
    hint: I18N.t('Ветер из белой башни дует всё время, а колесо стоит. Раскрутите его: оно включит вентилятор под шаром'),
    ball: [4, 4.76, 9], pad: [10.7, 13, 7, 11], top: 6, trap: null, cam: { yaw: -.30, pitch: .64, dist: 22, tx: 7.6, ty: 5, tz: 7.2 }, kick: { max: 7.2, up: .10 }, pour: { y: 4, top: 9.7, r: .42, x: [9.6, 9.6], z: [3.5, 3.5] }, help: () => '',
    ground(g) {
      g.base(T.GRASS, T.DIRT); g.set(1, 12, 1, 3, 1, 2, T.STONE); g.set(7, 10, 0, 3, 3, 4, 0); g.set(6, 11, 3, 3, 5, 5, T.STONE); g.set(6, 6, 3, 3, 3, 4, T.STONE); g.set(11, 11, 3, 3, 3, 4, T.STONE); // под колесом сквозной колодец
      g.set(8, 8, 4, 7, 2, 2, T.PLANK); g.set(5, 5, 4, 5, 3, 3, T.PLANK); // стойка колеса и столбик, на нём два камня закрывают колесо от ветра
      g.set(1, 2, 4, 8, 2, 4, P.SILVER); g.set(2, 2, 6, 7, 3, 3, P.GRATE); // вентилятор, который дует всегда. Без камней он толкает верх и низ колеса поровну, и оно стоит
      g.set(3, 4, 3, 3, 8, 9, P.GRATE); g.set(2, 5, 4, 7, 7, 7, P.SILVER); g.set(2, 2, 4, 7, 7, 10, P.SILVER); g.set(3, 5, 4, 7, 10, 10, T.GLASS); // шахта с вентилятором
      g.set(5, 13, 5, 5, 6, 11, T.STONE); g.set(5, 5, 4, 4, 7, 10, T.GLASS); g.set(3, 4, 4, 7, 8, 9, 0); g.set(6, 13, 6, 6, 6, 6, T.STONE); g.set(6, 13, 6, 6, 11, 11, T.STONE); g.set(13, 13, 6, 7, 6, 11, T.STONE); g.set(11, 12, 5, 5, 8, 9, T.PAD); for (const x of [6, 9, 13]) for (const z of [7, 10]) g.set(x, x, 4, 4, z, z, T.STONE); g.tree(12, 3, 1, T.LEAF);
    },
    bodies: [['stone', 5.5, 6.5, 3.5], ['stone', 5.5, 7.5, 3.5]], fills: [], gear: [{ kind: 'fan', at: [3.02, 7, 3.5], size: .95, dir: [1, 0, 0], r: .95, len: 9, v: 13 }, { kind: 'fan', on: 'mech', at: [4, 4.02, 9], dir: [0, 1, 0], r: .95, len: 6.2, v: 11.6 }],
    mech: { wheel: { at: [8.5, 7, 3.5], r: 1.2, n: 6, turns: .85, dir: 0 }, wire: [[8.5, 5, 5.06], [7, 4.06, 5.06], [4, 4.06, 5.06], [4, 4.06, 6.9]] }
  },
  {
    id: 'lake', n: 28, name: I18N.t('Озеро'), theme: 0, light: 'lagoon', tools: ['wind', 'cold'], price: { wind: 60, cold: 32 }, gives: [],
    hint: I18N.t('Здесь шар толкается слабо, а вода его держит. Гоните его ветром, как парусник, или заморозьте озеро'),
    ball: [3.8, 4.76, 8.5], back: [3.8, 4.76, 8.5], pad: PAD, trap: null, cam: { ...VIEW, tz: 7.4 }, kick: { max: 4.4, up: .06, wet: .35, fun: 6 }, help: () => '',
    ground(g) { g.base(T.GRASS, T.DIRT); g.walls(6, 10, T.STONE); g.set(5, 9, 3, 3, 7, 9, 0); g.set(5, 9, 2, 2, 7, 9, T.SANDSTONE); g.set(11, 12, 3, 3, 7, 9, T.PAD); g.tree(3, 3, 2, T.LEAF); g.tree(11, 3, 1, T.LEAF); g.tree(6, 4, 1, T.LEAF); },
    bodies: [], fills: [[[5, 3, 7, 10, 3.94, 10], 'water', 14]]
  },
  {
    id: 'drain', n: 29, name: I18N.t('Осушение'), theme: 2, light: 'frost', power: true, tools: ['hand', 'fire'], price: { hand: 150, fire: 110 }, gives: [],
    hint: I18N.t('Шар всплыл под стенкой, а проход внизу. Включите насос, дайте ему ток, или растопите ледяную пробку: вода уйдёт'),
    ball: [4, 6, 9] /* возвращаем тоже наверх: со дна он успевал в проход под стенкой раньше, чем всплывёт */, pad: [10.7, 13, 8, 10], trap: null, cam: { yaw: -.30, pitch: .66, dist: 21, tx: 7.6, ty: 4.4, tz: 8 }, kick: KICK, help: () => '',
    ground(g) {
      g.base(T.SNOW, T.DIRT); g.set(1, 14, 2, 2, 12, 14, T.DIRT); g.set(1, 14, 3, 3, 12, 14, T.SNOW); g.set(2, 13, 4, 6, 7, 7, T.FROST); g.set(2, 2, 4, 6, 7, 10, T.FROST); g.set(3, 13, 4, 6, 10, 10, T.GLASS); g.set(13, 13, 4, 6, 7, 10, T.FROST); g.set(6, 6, 6, 7, 7, 10, T.FROST); g.set(11, 12, 3, 3, 8, 9, T.PAD); // затопленная дорожка, посередине стенка с проходом внизу
      g.set(8, 10, 4, 4, 10, 10, 0); g.set(8, 10, 1, 3, 10, 11, 0); g.set(3, 4, 4, 5, 5, 6, P.SILVER); g.set(1, 2, 5, 5, 5, 5, PIPE); // пробка, под ней сток вниз, и насос
      line(g, 'bwwowwwc', 2, 13); g.tree(12, 3, 1, T.SPRUCE);
    },
    bodies: [['ice', 8.5, 4.5, 10.5, { pinned: true, T: -1 }], ['ice', 9.5, 4.5, 10.5, { pinned: true, T: -1 }], ['ice', 10.5, 4.5, 10.5, { pinned: true, T: -1 }], ['iron', 12.2, 4.5, 12.4, HOME]], fills: [pit(5, 'water', 3.85, 13), [[3, 4, 8, 13, 5.55, 10], 'water', 5]], gear: [{ kind: 'pump', on: 'mech', from: [3, 4, 8, 9, 4.9, 9.95], to: [.9, 5.5, 5.5], dir: [-1, -.2, 0], r: .6, v: 6, pipe: [[2.6, 6.06, 5.5], [1, 6.06, 5.5]] }],
    mech: { press: coil(9, {}, 13), wire: [[9.5, 5.06, 12.4], [9.5, 4.06, 11.4], [1.5, 4.06, 11.4], [1.5, 4.06, 6.5], [3, 5.06, 6.5]] }
  },
  {
    id: 'factory', n: 30, name: I18N.t('Завод'), theme: 0, light: 'dusk', power: true, tools: ['magnet', 'hand'], price: { magnet: 45, hand: 75 }, gives: [],
    hint: I18N.t('Насос поднимет шар, но наверху дует вентилятор. Одно железо держит его ток, а насосу железа как раз не хватает'),
    ball: [5, 4.76, 9], back: [5, 4.76, 9], pad: [10.7, 13, 8, 10], top: 6, trap: null, rise: 6, cam: { yaw: -.30, pitch: .66, dist: 23.5, tx: 7.6, ty: 4.4, tz: 8.7 }, kick: { max: 7.4, up: .12 }, help: () => '',
    ground(g) {
      g.base(P.CONCRETE, P.DARK); g.set(1, 14, 2, 2, 12, 14, P.DARK); g.set(1, 14, 3, 3, 12, 14, P.CONCRETE); g.set(1, 7, 1, 4, 1, 5, P.DARK); g.set(2, 5, 3, 4, 3, 4, 0);
      g.set(2, 5, 4, 4, 5, 5, T.GLASS); g.set(1, 6, 4, 7, 7, 10, T.GLASS); g.set(1, 1, 4, 7, 7, 10, P.SILVER); g.set(2, 2, 4, 7, 8, 9, 0); g.set(4, 5, 4, 7, 8, 9, 0); g.set(3, 3, 4, 4, 8, 9, 0); g.set(6, 6, 6, 7, 8, 9, 0);
      g.set(7, 13, 5, 5, 7, 10, P.CONCRETE); g.set(7, 13, 6, 6, 7, 7, P.SILVER); g.set(7, 13, 6, 6, 10, 10, T.GLASS); g.set(11, 12, 5, 5, 8, 9, T.PAD); g.set(13, 14, 6, 8, 7, 10, P.SILVER); g.set(14, 14, 4, 5, 7, 10, P.SILVER); g.set(13, 13, 6, 7, 8, 9, P.GRATE); for (const x of [8, 11]) for (const z of [7, 10]) g.set(x, x, 4, 4, z, z, P.DARK);
      g.set(2, 3, 5, 6, 1, 1, P.SILVER); g.set(2, 3, 5, 5, 2, 2, P.SILVER); g.set(2, 2, 7, 8, 1, 1, PIPE); g.set(2, 2, 8, 8, 2, 7, PIPE); g.set(10, 10, 4, 7, 2, 3, P.BRICK); g.set(11, 12, 4, 5, 2, 3, P.BRICK); // труба завода
      line(g, 'cwowbwswwc', 2, 13);
    },
    bodies: [['iron', 8.5, 4.5, 13.5, HOME]], fills: [pit(4, 'water', 3.85, 13), [[2, 3, 3, 6, 4.9, 5], 'water', 20]],
    gear: [{ kind: 'pump', on: 'mech', from: [2, 3, 3, 6, 4.6, 5], to: [2.5, 7.9, 8.6], r: .42, v: 6, pipe: [[2.5, 6, 1.5], [2.5, 9.06, 1.5], [2.5, 9.06, 7.6]] }, { kind: 'fan', on: 'twin', born: true, at: [12.98, 7, 9], dir: [-1, 0, 0], r: .95, len: 8.5, v: 13 }],
    mech: { press: coil(2, {}, 13), wire: [[2.5, 5.06, 12.4], [2.5, 4.06, 11.4], [.8, 4.06, 11.4], [.8, 4.06, 6.4], [1.2, 5.06, 5.4], [1.6, 5.3, 2.4]] }, twin: { press: coil(11, {}, 13), wire: [[11.5, 5.06, 12.4], [13.5, 5.06, 11.6], [14.5, 7, 11.1]] }
  }
];
