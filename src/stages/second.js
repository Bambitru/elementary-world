// Этапы 6–15: кнопки, ворота, пар, домино, порох и пушка
import '../lang.js';
import { CAM, KICK, T, row } from './blocks.js';

export const GATE = { kind: 'gate', at: [4.5, 5.5].flatMap(y => [7.5, 8.5, 9.5].map(z => [8.5, y, z])), by: [0, -2.06, 0], sec: .45 }, PAD = [10.7, 13, 7, 10], BALL = [4.2, 4.76, 8.5]; // ворота поперёк дорожки z 7..9
export const lane = (g, wall) => { g.walls(6, 10, wall); g.set(8, 8, 4, 5, 6, 6, wall); g.set(8, 8, 4, 5, 10, 10, wall); g.set(11, 12, 3, 3, 7, 9, T.PAD); }; // дорожка с воротами на середине

export const SECOND = [
  {
    id: 'plate', n: 6, name: I18N.t('Плита'), theme: 0, light: 'day', tools: ['hand', 'sand', 'water'], price: { hand: 120, sand: 100, water: 70 }, gives: [],
    hint: I18N.t('Ворота держит плита. Положите на неё что-нибудь тяжёлое: камень, песок или воду'),
    ball: BALL, pad: PAD, trap: null, cam: { ...CAM, ty: 3.5, tz: 7.6 }, kick: KICK, pour: { y: 4, top: 7.6, r: .55, x: [9.6, 10.4], z: [2.6, 3.4] }, help: () => '',
    ground(g) { g.base(T.GRASS, T.DIRT); g.set(6, 13, 2, 3, 1, 2, T.STONE); lane(g, T.STONE); g.set(8, 11, 4, 4, 1, 4, T.SANDSTONE); g.set(9, 10, 4, 4, 2, 3, 0); g.set(9, 10, 3, 3, 2, 3, T.STONE); g.tree(2, 3, 2, T.LEAF); },
    bodies: [['stone', 4.6, 4.5, 3.6], ['stone', 6.1, 4.5, 4.2]], fills: [],
    mech: { press: { by: 'weight', zone: [9, 4, 2, 11, 7, 4], need: 1.5, at: [10, 4.5, 3], face: 'up' }, moves: GATE, wire: [[10, 5.06, 4.5], [10, 5.06, 5.06], [10, 4.06, 5.06], [8.5, 4.06, 5.5], [8.5, 6.06, 6.02], [8.5, 6.06, 6.9]] }
  },
  {
    id: 'steam', n: 7, name: I18N.t('Пар'), theme: 0, light: 'noon', tools: ['fire', 'water'], price: { fire: 40, water: 45 }, gives: ['steam'],
    hint: I18N.t('Сделайте пар: он поднимется под колпак и нажмёт кнопку. Нагрейте воду или плесните её на раскалённые камни'),
    ball: BALL, pad: PAD, trap: null, cam: { yaw: -.30, pitch: .74, dist: 20.5, tx: 7.9, ty: 4.0, tz: 6.8 }, kick: KICK, pour: { y: 4, top: 6.7, r: .45, x: [7.5, 8.5], z: [2.5, 3.5] }, help: () => '',
    ground(g) {
      g.base(T.GRASS, T.DIRT); g.set(2, 10, 1, 3, 1, 2, T.STONE); g.set(2, 10, 2, 3, 1, 4, T.STONE); lane(g, T.STONE);
      g.set(3, 6, 4, 4, 1, 4, T.STONE); g.set(6, 9, 4, 4, 1, 4, T.MAGMA); g.set(4, 5, 4, 4, 2, 3, 0); g.set(7, 8, 4, 4, 2, 3, 0); g.set(7, 8, 3, 3, 2, 3, T.MAGMA); g.set(6, 6, 4, 4, 1, 4, T.STONE); // бассейн и раскалённые камни, между ними холодная стенка: иначе вода вскипит без игрока
      g.set(3, 9, 7, 8, 1, 4, T.GLASS); g.set(4, 8, 7, 7, 2, 3, 0); for (const x of [3, 9]) for (const z of [1, 4]) g.set(x, x, 4, 6, z, z, T.METAL); // стеклянный колпак на столбах
      g.tree(12, 3, 2, T.LEAF);
    },
    bodies: [], fills: [[[4, 4, 2, 6, 4.9, 4], 'water', 20]],
    mech: { press: { by: 'steam', zone: [4, 7, 2, 9, 8, 4], need: 1.1, latch: true, at: [6.5, 7.5, 3], face: 'down' }, moves: GATE, wire: [[6.5, 9.06, 3], [6.5, 9.06, 5.06], [6.5, 7, 5.06], [6.5, 5.06, 6.4], [8.5, 6.06, 6.4], [8.5, 6.06, 6.9]] }
  },
  {
    id: 'domino', n: 8, name: I18N.t('Домино'), theme: 0, light: 'sunset', tools: ['hand', 'hammer'], price: { hand: 85, hammer: 170 }, gives: ['domino'],
    hint: I18N.t('Уроните ряд костяшек на кнопку. В ряду пропуск: поставьте туда лишнюю или ударьте молотом за ним'),
    ball: BALL, pad: PAD, trap: null, cam: { ...CAM, pitch: .72, dist: 19, ty: 3.7, tz: 7.4 }, kick: KICK, help: () => '',
    ground(g) { g.base(T.GRASS, T.DIRT); g.set(1, 14, 2, 3, 1, 2, T.DIRT); g.set(1, 14, 3, 3, 1, 2, T.GRASS); lane(g, T.SANDSTONE); g.set(1, 14, 4, 4, 2, 3, T.PLANK); g.set(13, 14, 4, 4, 2, 4, T.PLANK); g.tree(12, 11, 1, T.LEAF); },
    bodies: [...[2, 2.75, 3.5, 4.25, 5, 6.6, 7.35, 8.1, 8.85, 9.6, 10.35, 11.1, 11.85].map(x => ['domino', x, 5.5, 3]), ['domino', 5.4, 4.5, 4.9]], fills: [],
    mech: { press: { by: 'weight', zone: [11.95, 5, 2, 14, 6, 4], need: .2, latch: true, at: [12.9, 5.5, 3], face: 'up' }, moves: GATE, wire: [[12.9, 5.06, 3.6], [12.9, 5.06, 4.06], [12.9, 4.06, 4.06], [12.9, 4.06, 5.5], [12.4, 5.06, 6.5], [8.9, 5.06, 6.5], [8.5, 6.06, 6.5]] }
  },
  {
    id: 'dam', n: 9, name: I18N.t('Плотина'), theme: 2, light: 'winter', tools: ['hammer', 'fire'], price: { hammer: 150, fire: 150 }, gives: [],
    hint: I18N.t('Шар на дне сухого канала. За ледяной плотиной целое озеро: разбейте или растопите лёд'),
    ball: [4.2, 3.76, 9], back: [4.2, 3.76, 9], pad: [10.7, 13, 7, 10], trap: [3, 9, 8, 10], cam: { ...CAM, dist: 19.5, ty: 3.5, tz: 7 }, kick: { max: 8.6, up: .10 },
    help: s => s.wet ? I18N.t('Шар всплыл. Тяните его к жёлтой площадке') : I18N.t('Из канала шар не выкатить. Нужна вода: ломайте лёд'),
    ground(g) {
      g.base(T.SNOW, T.DIRT); g.set(1, 10, 2, 3, 1, 2, T.STONE); g.walls(6, 10, T.FROST); g.set(3, 8, 3, 3, 8, 9, 0); g.set(11, 12, 3, 3, 7, 9, T.PAD);
      g.set(2, 9, 4, 5, 1, 6, T.FROST); g.set(3, 8, 4, 5, 2, 5, 0); g.set(5, 6, 4, 5, 6, 6, 0); g.tree(12, 3, 2, T.SPRUCE); // озеро и пролом для плотины
    },
    bodies: [4.5, 5.5].flatMap(y => [5.5, 6.5].map(x => ['ice', x, y, 6.5, { pinned: true, together: 'crack', T: -1 }])), fills: [[[3, 4, 2, 9, 5.75, 6], 'water', 4]]
  },
  {
    id: 'vessels', n: 10, name: I18N.t('Сосуды'), theme: 0, light: 'lagoon', tools: ['water', 'hand'], price: { water: 27, hand: 32 }, gives: [],
    hint: I18N.t('Трубы соединены внизу. Лейте воду в левую или бросайте в неё камни, и шар всплывёт в правой'),
    ball: [8, 4.86, 9], calm: true /* стоит в воде: без этого она выстрелила бы шаром вверх */, hop: 5.06, pad: [10.7, 13, 7, 10], top: 5, trap: [7, 9, 8, 10], trapTop: 6.2, cam: { yaw: -.24, pitch: .66, dist: 19, tx: 7.6, ty: 4.2, tz: 8.2 }, kick: { max: 8.2, up: .12 }, pour: { y: 4, top: 8.4, r: .5, x: [3.6, 4.4], z: [8.6, 9.4] },
    help: () => I18N.t('Шар ниже края. Поднимите воду: долейте её в левую трубу или бросьте туда камни'),
    ground(g) {
      g.base(T.GRASS, T.DIRT); g.set(3, 8, 1, 2, 7, 10, T.STONE); g.set(3, 4, 2, 3, 8, 9, 0); g.set(5, 8, 3, 3, 8, 9, 0);      // две трубы и ход между ними
      g.set(2, 5, 4, 5, 7, 10, T.GLASS); g.set(3, 4, 4, 5, 8, 9, 0); g.set(6, 8, 4, 6, 7, 10, T.GLASS); g.set(7, 8, 4, 6, 8, 9, 0);
      g.set(9, 13, 4, 4, 6, 11, T.STONE); g.set(9, 13, 5, 5, 6, 6, T.STONE); g.set(9, 13, 5, 5, 11, 11, T.STONE); g.set(13, 13, 5, 6, 6, 11, T.STONE); g.set(11, 12, 4, 4, 7, 9, T.PAD); g.set(9, 9, 5, 6, 7, 7, T.GLASS); g.set(9, 9, 5, 6, 10, 10, T.GLASS); g.tree(3, 3, 2, T.LEAF); g.tree(12, 3, 1, T.LEAF);
    },
    bodies: [[3, 11.7], [4.3, 12.2], [5.6, 11.8], [6.9, 12.2], [8.2, 11.7], [2.6, 5.5]].map(([x, z]) => ['stone', x, 4.5, z]), fills: [[[3, 2, 8, 5, 4.5, 10], 'water', 20], [[5, 3, 8, 7, 4, 10], 'water', 20], [[7, 3, 8, 9, 4.5, 10], 'water', 20]]
  },
  {
    id: 'lift', n: 11, name: I18N.t('Лифт'), theme: 1, light: 'volcano', tools: ['fire', 'lava'], price: { fire: 35, lava: 100 }, gives: [],
    hint: I18N.t('Шар стоит на поршне. Сделайте под ним пар, и поршень поднимет шар на второй этаж'),
    ball: [4, 6.46, 9], rides: true, pad: [10.7, 13, 7, 11], top: 7, trap: null, cam: { yaw: -.30, pitch: .60, dist: 20.5, tx: 7.6, ty: 4.9, tz: 8.2 }, kick: { max: 7.4, up: .10 }, pour: { y: 3, top: 4.9, r: .32, x: [3.5, 3.5], z: [8.7, 8.7] }, help: () => '',
    ground(g) {
      g.base(T.ASH, T.ASH); g.set(3, 4, 3, 3, 8, 9, 0); g.set(2, 5, 4, 8, 7, 7, T.METAL); g.set(2, 2, 4, 8, 7, 10, T.METAL); g.set(3, 5, 4, 8, 10, 10, T.GLASS); g.set(5, 5, 4, 6, 8, 9, T.GLASS); // шахта
      g.set(5, 13, 6, 6, 6, 11, T.STONE); g.set(3, 4, 4, 8, 8, 9, 0); g.set(5, 13, 7, 7, 6, 6, T.STONE); g.set(5, 13, 7, 7, 11, 11, T.STONE); g.set(13, 13, 7, 8, 6, 11, T.STONE); g.set(11, 12, 6, 6, 8, 9, T.PAD); g.set(5, 5, 7, 8, 7, 7, T.METAL); g.set(5, 5, 7, 8, 10, 10, T.GLASS);
      for (const x of [5, 9, 13]) for (const z of [6, 11]) g.set(x, x, 4, 5, z, z, T.STONE);
    },
    bodies: [], fills: [[[3, 3, 8, 5, 3.9, 10], 'water', 20]],
    mech: { press: { by: 'steam', zone: [3, 3.9, 8, 5, 7, 10], need: 1.5, latch: true }, moves: { kind: 'lift', at: [3.5, 4.5].flatMap(x => [8.5, 9.5].map(z => [x, 5.2, z])), by: [0, 1.3, 0], sec: 1.4, follow: true } }
  },
  {
    id: 'powder', n: 12, name: I18N.t('Порох'), theme: 0, light: 'dune', tools: ['powder', 'fire'], price: { powder: 260, fire: 260 }, gives: ['powder', 'barrel'],
    hint: I18N.t('Стену возьмёт только бочка с порохом. Насыпьте пороховую дорожку от горячего камня к бочке или подожгите её огнём'),
    ball: [4.2, 4.76, 8.8], pad: PAD, trap: null, cam: { ...CAM, ty: 3.5, tz: 8 }, kick: KICK, pour: { y: 4, top: 5.1, r: .3, x: [3.3, 7.9], z: [7.3, 9.7] }, help: () => '',
    ground(g) { g.base(T.DUNE, T.SANDSTONE); g.walls(6, 10, T.SANDSTONE); g.set(8, 9, 4, 6, 6, 6, T.SANDSTONE); g.set(8, 9, 4, 6, 10, 10, T.SANDSTONE); g.set(11, 12, 3, 3, 7, 9, T.PAD); g.set(3, 3, 3, 3, 7, 7, T.MAGMA); },
    bodies: [['barrel', 7.35, 4.5, 8.5], ...row('stone', 8.5, [7.5, 8.5, 9.5]), ...row('stone', 9.5, [7.5, 8.5, 9.5])], fills: []
  },
  {
    id: 'tower', n: 13, name: I18N.t('Песочная башня'), theme: 0, light: 'day', tools: ['hand', 'fire'], price: { hand: 110, fire: 260 }, gives: [],
    hint: I18N.t('Шар наверху башни, полной песка. Вытащите или подожгите ящик, и стенка рухнет, а песок скатит шар вниз'),
    ball: [4, 7.62, 9], pad: PAD, trap: null, cam: { yaw: -.34, pitch: .68, dist: 19.5, tx: 7.6, ty: 4.5, tz: 8.4 }, kick: { max: 8.4, up: .10 }, help: () => '',
    ground(g) {
      g.base(T.GRASS, T.DIRT); g.walls(6, 10, T.STONE); g.set(11, 12, 3, 3, 7, 9, T.PAD); g.set(2, 5, 4, 8, 7, 7, T.METAL); g.set(2, 2, 4, 8, 7, 10, T.METAL); g.set(3, 5, 5, 8, 10, 10, T.GLASS); g.set(3, 5, 4, 4, 8, 10, T.METAL); g.tree(12, 3, 2, T.LEAF); g.tree(4, 3, 1, T.LEAF);
    },
    bodies: [5.5, 6.5, 7.5].flatMap(y => [8.5, 9.5].map(z => ['crate', 5.5, y, z, { pinned: true, together: 'fall' }])), fills: [[[3, 5, 8, 5, 6.85, 10], 'sand', 20]]
  },
  {
    id: 'mill', n: 14, name: I18N.t('Мельница'), theme: 0, light: 'noon', tools: ['water', 'sand'], price: { water: 32, sand: 45 }, gives: [],
    hint: I18N.t('Колесо поднимает ворота. Лейте на лопасти воду или сыпьте песок, чтобы оно закрутилось'),
    ball: BALL, pad: PAD, trap: null, cam: { yaw: -.30, pitch: .70, dist: 20, tx: 7.6, ty: 4.4, tz: 7.2 }, kick: KICK, pour: { y: 4, top: 9.3, r: .42, x: [7.6, 7.6], z: [3.5, 3.5] }, help: () => '',
    ground(g) {
      g.base(T.GRASS, T.DIRT); g.set(4, 9, 1, 3, 1, 2, T.STONE); lane(g, T.STONE); g.set(5, 8, 0, 3, 3, 4, 0); g.set(4, 9, 3, 3, 5, 5, T.STONE); g.set(4, 4, 3, 3, 3, 4, T.STONE); g.set(9, 9, 3, 3, 3, 4, T.STONE); // под колесом сквозной колодец
      g.set(6, 6, 4, 6, 2, 2, T.PLANK); g.set(9, 9, 4, 8, 2, 2, T.PLANK); g.set(8, 9, 9, 9, 2, 2, T.PLANK); g.tree(12, 3, 2, T.LEAF); g.tree(2, 3, 1, T.LEAF);
    },
    bodies: [], fills: [],
    mech: { wheel: { at: [6.5, 6.6, 3.5], r: 1.2, n: 6, turns: .85, dir: -1 }, moves: { ...GATE, follow: true }, wire: [[6.5, 5, 5.06], [6.5, 4.06, 5.06], [6.5, 4.06, 5.9], [6.5, 5.06, 6.4], [8.5, 6.06, 6.4], [8.5, 6.06, 6.9]] }
  },
  {
    id: 'cannon', n: 15, name: I18N.t('Паровая пушка'), theme: 0, light: 'night', tools: ['fire', 'oil'], price: { fire: 36, oil: 110 }, gives: ['oil'],
    hint: I18N.t('Между островами пропасть. Накопите под колпаком пар, и пушка выстрелит. Масло плавает на воде, а от раскалённых камней загорается'),
    ball: [4, 5.76, 9], pad: [10.6, 14, 7, 10], trap: null, cam: { yaw: -.26, pitch: .70, dist: 21.5, tx: 7.6, ty: 4.2, tz: 7 }, kick: { max: 6, up: .10 }, pour: { y: 5, top: 6.6, r: .42, x: [3.7, 6.4], z: [2.7, 3.3] }, help: () => '',
    ground(g) {
      g.set(3, 4, 0, 0, 5, 8, T.STONE); g.set(2, 5, 1, 1, 3, 10, T.STONE); g.set(1, 6, 2, 2, 1, 12, T.DIRT); g.set(1, 6, 3, 3, 1, 12, T.GRASS); g.set(11, 13, 1, 1, 6, 11, T.STONE); g.set(10, 14, 2, 2, 5, 12, T.DIRT); g.set(10, 14, 3, 3, 5, 12, T.GRASS);
      g.set(10, 14, 4, 4, 6, 6, T.STONE); g.set(10, 14, 4, 4, 10, 10, T.STONE); g.set(10, 10, 4, 4, 7, 9, T.STONE); g.set(14, 14, 4, 5, 6, 10, T.STONE); g.set(11, 13, 3, 3, 7, 9, T.PAD); // дальний остров
      g.set(2, 5, 4, 5, 7, 10, T.METAL); g.set(3, 4, 5, 5, 8, 9, 0); g.set(2, 5, 4, 4, 1, 4, T.STONE); g.set(3, 4, 4, 4, 2, 3, 0); g.set(2, 5, 7, 8, 1, 4, T.GLASS); g.set(3, 4, 7, 7, 2, 3, 0); for (const x of [2, 5]) for (const z of [1, 4]) g.set(x, x, 5, 6, z, z, T.METAL); g.set(2, 2, 5, 5, 5, 6, T.METAL); g.set(6, 6, 4, 4, 2, 3, T.MAGMA); // пушка, котёл, колпак, труба. Справа от котла раскалённые камни: от них загорается масло, а воду отделяет каменный край
    },
    bodies: [], fills: [[[3, 4, 2, 5, 4.9, 4], 'water', 20]],
    mech: { press: { by: 'steam', zone: [3, 7, 2, 5, 8, 4], need: 1, at: [4, 7.5, 3], face: 'down' }, gun: { from: [4, 6.4, 9], to: [7.6, 9.6, -.5], wait: .45 }, wire: [[4, 9.06, 3], [4, 9.06, 5.06], [4, 7, 5.06], [4, 6.06, 6.8]] }
  }
];
