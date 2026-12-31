// Этапы 31–35: губка, жидкий металл, весы, бочка на уступе и паром
import '../lang.js';
import { CAM, KICK, T } from './blocks.js';
import { P } from '../world/paint.js';
import { BALL, GATE, PAD, lane } from './second.js';
import { HOME, coil, line } from './third.js';

const VIEW = { yaw: -.30, pitch: .74, dist: 20.5, tx: 7.9, ty: 4.0, tz: 6.9 }, LOW = { yaw: -.30, pitch: .80, dist: 20, tx: 7.6, ty: 3.8, tz: 6.6 };
const flat = (xs, y, zs) => xs.flatMap(x => zs.map(z => [x, y, z]));

export const FIFTH = [
  {
    id: 'sponge', n: 31, name: I18N.t('Губка'), theme: 0, light: 'day', tools: ['hand', 'water'], price: { hand: 100, water: 40 }, gives: ['sponge'],
    hint: I18N.t('Плита чувствует только предметы, вода сквозь неё уходит. Сухая губка слишком лёгкая, намочите её, и плита сработает'),
    ball: BALL, pad: PAD, trap: null, cam: { ...CAM, ty: 3.5, tz: 7.2, dist: 19 }, kick: KICK, pour: { y: 4, top: 7.6, r: .4, x: [9.6, 10.4], z: [2.6, 3.4] }, help: () => '',
    ground(g) { g.base(T.GRASS, T.DIRT); g.set(2, 13, 2, 3, 1, 2, T.STONE); lane(g, T.STONE); g.set(3, 6, 3, 3, 2, 4, 0); g.set(3, 6, 2, 2, 2, 4, T.SANDSTONE); g.set(9, 10, 3, 3, 2, 3, T.STONE); g.set(8, 11, 4, 4, 1, 1, T.SANDSTONE); g.set(11, 11, 4, 4, 2, 3, T.SANDSTONE); /* бортики сзади и справа: губка не съедет, а вода стекает вперёд и влево */ g.tree(13, 11, 1, T.LEAF); g.tree(13, 4, 1, T.LEAF); },
    bodies: [['sponge', 10, 5.2, 3, { back: true }]], fills: [[[3, 3, 2, 7, 3.9, 5], 'water', 20]],
    mech: { press: { by: 'weight', grate: true, zone: [8.6, 4, 1.6, 11.4, 7, 4.5], need: 2.3, at: [10, 4.5, 3], face: 'up' }, moves: GATE, wire: [[10, 4.06, 4.2], [10, 4.06, 5.06], [8.5, 4.06, 5.5], [8.5, 6.06, 6.02], [8.5, 6.06, 6.9]] }
  },
  {
    id: 'quick', n: 32, name: I18N.t('Живой провод'), theme: 0, light: 'lagoon', power: true, tools: ['metal', 'magnet'], price: { metal: 150, magnet: 35 }, gives: ['metal'],
    hint: I18N.t('В проводе длинный разрыв с чистой водой. Жидкий металл тонет в ней и проводит ток. Налейте его или подтяните лужу магнитом'),
    ball: BALL, pad: PAD, trap: null, cam: LOW, kick: KICK, pour: { y: 4, top: 5.8, r: .3, x: [4.5, 6.5], z: [4.5, 4.5] }, help: () => '',
    ground(g) { g.base(T.GRASS, T.DIRT); g.set(4, 7, 2, 3, 1, 2, T.STONE); lane(g, T.STONE); line(g, 'bwooowwwwc'); g.set(5, 6, 3, 3, 2, 2, 0); g.tree(13, 11, 1, T.LEAF); g.tree(13, 4, 1, T.LEAF); },
    bodies: [], fills: [[[4, 3, 4, 7, 3.8, 5], 'water', 20], [[5, 3, 2, 7, 3.85, 3], 'metal', 20]],
    mech: { press: coil(11, { latch: true }), moves: GATE, wire: [[11.5, 5.06, 4.5], [11.5, 5.06, 5.4], [11.5, 5.06, 6.4], [8.5, 5.06, 6.4], [8.5, 6.06, 6.4], [8.5, 6.06, 6.9]] }
  },
  {
    id: 'scales', n: 33, name: I18N.t('Весы'), theme: 0, light: 'day', tools: ['fire', 'hand'], price: { fire: 100, hand: 170 }, gives: [],
    hint: I18N.t('Это весы: одна чаша идёт вниз, другая вверх. Чаша с шаром тяжелее, поэтому она внизу. Поднимите её'),
    ball: [7.05, 4.76, 8], rides: true, pad: [10.7, 13, 7, 9], top: 6, bare: [[1.5, 3.5, 6.5, 9.5, 7.5, 10.5]], trap: null, cam: { yaw: -.16, pitch: .92, dist: 19.5, tx: 7.2, ty: 5.0, tz: 7.9 }, kick: { max: 7.2, up: .10 }, pour: { y: 6, top: 8.6, r: .5, x: [2.6, 3.4], z: [8.4, 9.2] }, help: () => '',
    ground(g) {
      g.base(T.GRASS, T.DIRT); g.set(1, 8, 2, 3, 6, 10, T.STONE); g.set(2, 3, 3, 3, 7, 9, 0); g.set(5, 7, 3, 3, 7, 9, 0); // ямки под чаши
      g.set(1, 8, 4, 6, 6, 10, T.GLASS); g.set(2, 3, 4, 6, 7, 9, 0); g.set(5, 7, 4, 6, 7, 9, 0); g.set(8, 8, 6, 6, 7, 8, 0); // две шахты: слева лёгкая чаша, справа чаша с шаром
      g.set(8, 13, 5, 5, 6, 9, T.STONE); g.set(8, 13, 6, 6, 6, 6, T.STONE); g.set(8, 12, 6, 6, 9, 9, T.GLASS); g.set(13, 13, 6, 7, 6, 9, T.STONE); g.set(11, 12, 5, 5, 7, 8, T.PAD); for (const x of [10, 13]) for (const z of [6, 9]) g.set(x, x, 4, 4, z, z, T.STONE); // второй этаж, спереди стекло, чтобы видеть площадку
      g.set(4, 4, 4, 8, 6, 6, P.ORANGE); g.set(2, 7, 9, 9, 6, 6, P.ORANGE); g.tree(12, 3, 1, T.LEAF); // стойка и балка, через неё перекинут трос
    },
    bodies: [['ice', 5.55, 4.5, 7.5], ['ice', 5.55, 4.5, 8.5], ['ice', 5.55, 4.5, 9.5], ['stone', 2.55, 6.5, 9.4]], fills: [],
    mech: { press: { by: 'weight', zone: [2, 3.9, 7, 4, 8, 10], against: [5, 3.9, 7, 8, 7.6, 10], need: 1 }, moves: { kind: 'lift', at: flat([5.5, 6.5, 7.5], 3.5, [7.5, 8.5, 9.5]), by: [0, 2, 0], sec: 2, follow: true, counter: flat([2.5, 3.5], 5.5, [7.5, 8.5, 9.5]) }, ropes: [[3, 7.1, 6, -1], [6.5, 7.1, 4, 1]] }
  },
  {
    id: 'ledge', n: 34, name: I18N.t('Уступ'), theme: 2, light: 'frost', tools: ['wind', 'magnet'], price: { wind: 80, magnet: 60 }, gives: [],
    hint: I18N.t('Ледяную стену возьмёт только взрыв. Бочка взорвётся, если упадёт на твёрдое, а под уступом вода'),
    ball: [4, 4.76, 8.8], pad: PAD, trap: [6, 8, 5, 7], cam: { ...VIEW, pitch: .78, ty: 4.7, tz: 6.6 }, kick: KICK, help: () => '',
    ground(g) {
      g.base(T.SNOW, T.DIRT); g.set(4, 9, 2, 3, 1, 2, T.STONE); g.walls(6, 10, T.STONE); g.set(8, 8, 4, 6, 10, 10, T.STONE); g.set(8, 8, 4, 6, 6, 6, T.STONE); g.set(11, 12, 3, 3, 7, 9, T.PAD);
      g.set(5, 8, 4, 6, 1, 4, T.STONE); g.set(6, 7, 6, 6, 2, 4, P.LAKEICE); g.set(5, 5, 7, 7, 1, 4, T.GLASS); g.set(8, 8, 7, 7, 1, 4, T.GLASS); g.set(6, 7, 7, 7, 1, 1, T.METAL); // уступ: по льду бочка скользит, сзади вентилятор
      g.set(4, 5, 4, 4, 5, 5, T.STONE); g.set(8, 8, 4, 4, 5, 5, T.STONE); g.set(4, 7, 4, 4, 6, 6, 0); g.set(6, 7, 3, 3, 5, 6, 0); g.set(6, 7, 2, 2, 5, 6, T.STONE); g.set(10, 13, 4, 4, 3, 4, T.STONE); g.set(11, 11, 4, 4, 3, 3, 0); g.tree(3, 3, 1, T.SPRUCE); // под уступом лужа: в ней бочка не взрывается, а на железе взорвётся. Железо стоит прямо против неё
    },
    bodies: [['iron', 4.5, 4.5, 6.5, HOME], ['iron', 13.4, 5.5, 3.5, HOME], ['barrel', 7, 7.5, 4.45], ...[4.5, 5.5].flatMap(y => [7.5, 8.5, 9.5].map(z => ['ice', 8.5, y, z, { T: -4 }]))], fills: [[[6, 3, 5, 8, 3.95, 7], 'water', 4]],
    gear: [{ kind: 'fan', at: [7, 7.5, 2.05], dir: [0, 0, 1], r: .45, len: 4, v: 8.5, on: 'mech' }],
    mech: { press: { by: 'weight', zone: [11, 4, 3, 12, 6.5, 4], need: 3, at: [11.5, 5.13, 3.5], face: 'up', latch: true }, wire: [[11, 5.06, 3.5], [9.9, 5.06, 3.5], [9.06, 5.06, 3.5], [9.06, 7.06, 3.5], [9.06, 7.06, 2], [8.5, 8.06, 1.5], [7, 8.06, 1.5]] }
  },
  {
    id: 'ferry', n: 35, name: I18N.t('Паром'), theme: 0, light: 'lagoon', tools: ['hand', 'water'], price: { hand: 75, water: 16 }, gives: [],
    hint: I18N.t('Паром приходит за шаром, пока чаша тяжёлая, и уходит обратно, когда она пустеет. Переправьте шар на другой остров'),
    ball: [3.5, 4.76, 8], pad: [10, 13, 7, 10], trap: null, cam: { yaw: -.26, pitch: .90, dist: 22.8, tx: 7.2, ty: 3.8, tz: 8.6 }, kick: KICK, pour: { y: 4, top: 7.6, r: .5, x: [3, 3], z: [11, 11] }, help: () => '',
    ground(g) {
      g.set(1, 5, 3, 3, 6, 12, T.GRASS); g.set(1, 5, 2, 2, 6, 12, T.DIRT); g.set(2, 4, 1, 1, 7, 11, T.STONE); g.set(9, 13, 3, 3, 6, 11, T.GRASS); g.set(9, 13, 2, 2, 6, 11, T.DIRT); g.set(10, 12, 1, 1, 7, 10, T.STONE); // два острова, между ними пропасть
      g.set(1, 1, 4, 4, 6, 8, T.STONE); g.set(5, 5, 4, 4, 6, 9, T.STONE); g.set(9, 9, 4, 4, 6, 11, T.STONE); g.set(13, 13, 4, 5, 6, 11, T.STONE); g.set(9, 13, 4, 4, 11, 11, T.STONE); g.set(10, 12, 3, 3, 7, 9, T.PAD);
      g.set(1, 4, 4, 5, 9, 12, T.GLASS); g.set(2, 3, 4, 5, 10, 11, 0); g.set(2, 3, 3, 3, 10, 11, P.GRATE); g.set(1, 1, 4, 4, 10, 10, 0); // чаша с дыркой у дна: вода из неё вытекает с острова
    },
    bodies: [['iron', 5.5, 4.5, 11.2, HOME]], fills: [],
    mech: { press: { by: 'weight', zone: [2, 3.9, 10, 4, 7, 12], need: 3 }, moves: { kind: 'gate', at: [...flat([10.5, 11.5, 12.5], 3.3 /* ниже берега: шар не скатится обратно */, [3.5, 4.5, 5.5]), ...flat([10.5, 11.5, 12.5], 4.3, [2.5]), ...flat([9.5, 13.5], 4.3, [2.5, 3.5, 4.5, 5.5])], by: [-8, 0, 0], sec: 2.4 }, wire: [[4.5, 4.06, 9], [5.5, 5.06, 8.5], [5.5, 5.06, 6.1], [13.4, 5.06, 6.1]] }
  }
];
