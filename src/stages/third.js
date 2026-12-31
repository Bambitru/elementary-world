// Этапы 16–20: электричество. Ток идёт от жёлтой батареи по медному проводу к приёмнику. Проводят ещё железо и солёная вода, а чистая вода, лёд, сухая соль, камень и воздух нет
import '../lang.js';
import { CAM, KICK, T } from './blocks.js';
import { P } from '../world/paint.js';
import { BALL, GATE, PAD, lane } from './second.js';

const VIEW = { yaw: -.30, pitch: .74, dist: 20.5, tx: 7.9, ty: 4.0, tz: 6.9 };
const LINE = { b: P.WIRE, w: P.WIRE, c: P.WIRE, s: T.STONE, o: 0 }; // b батарея на проводе, w провод, o ямка, s камень вместо провода, c приёмник на проводе
export const line = (g, text, x0 = 2, z = 4) => { g.set(x0, x0 + text.length - 1, 3, 3, z - 1, z + 1, T.STONE); [...text].forEach((c, i) => { const x = x0 + i; g.set(x, x, 2, 2, z, z, T.STONE); g.set(x, x, 3, 3, z, z, LINE[c]); if (c === 'b') g.set(x, x, 4, 4, z, z, P.BATTERY); if (c === 'c') g.set(x, x, 4, 4, z, z, P.COIL); }); };
export const coil = (x, more = {}, z = 4) => ({ by: 'power', zone: [x, 4, z, x + 1, 5, z + 1], need: .3, lamp: [x + .5, 4.5, z + .5], ...more }); // приёмник стоит в клетке x, z
const wire = (x, to = 8.5) => [[x + .5, 5.06, 4.5], [x + .5, 5.06, 5.4], [x + .5, 5.06, 6.4], [to, 5.06, 6.4], [to, 6.06, 6.4], [to, 6.06, 6.9]];
export const HOME = { back: true }; // упавшее с острова железо возвращается: без него этап не пройти
export const pit = (x, what, top = 3.95, z = 4) => [[x, 3, z, x + 1, top, z + 1], what, 20]; // разрыв в проводе, до краёв полный

export const THIRD = [
  {
    id: 'chain', n: 16, name: I18N.t('Цепь'), theme: 0, light: 'lagoon', power: true, tools: ['salt', 'hand'], price: { salt: 260, hand: 100 }, gives: ['salt'],
    hint: I18N.t('Ток не доходит до ворот: в двух разрывах чистая вода, она его не пускает. Посолите её или положите железо'),
    ball: BALL, pad: PAD, trap: null, cam: VIEW, kick: KICK, pour: { y: 4, top: 5.8, r: .3, x: [5.5, 7.5], z: [4.5, 4.5] }, help: () => '',
    ground(g) { g.base(T.GRASS, T.DIRT); lane(g, T.STONE); line(g, 'bwwowowwwc'); g.tree(13, 11, 1, T.LEAF); g.tree(2, 11, 2, T.LEAF); },
    bodies: [['iron', 5.2, 4.5, 11.8, HOME], ['iron', 7.6, 4.5, 12, HOME]], fills: [pit(5, 'water', 3.85), pit(7, 'water', 3.85)],
    mech: { press: coil(11, { latch: true }), moves: GATE, wire: wire(11) }
  },
  {
    id: 'gap', n: 17, name: I18N.t('Обрыв'), theme: 0, light: 'noon', power: true, tools: ['cold', 'hand'], price: { cold: 110, hand: 210 }, gives: [],
    hint: I18N.t('Эти ворота закрыты, пока по проводу идёт ток. Его пускают солёная вода и железо, а лёд нет. Разорвите цепь'),
    ball: BALL, pad: PAD, trap: null, cam: VIEW, kick: KICK, help: () => '',
    ground(g) { g.base(T.GRASS, T.DIRT); lane(g, T.SANDSTONE); line(g, 'bwwowswwwc'); g.tree(12, 11, 2, T.LEAF); },
    bodies: [['iron', 7.5, 4.5, 4.5, HOME]], fills: [pit(5, 'brine')],
    mech: { press: coil(11, { off: true, latch: true }), moves: GATE, wire: wire(11) }
  },
  {
    id: 'fuse', n: 18, name: I18N.t('Запал'), theme: 0, light: 'dune', power: true, tools: ['water', 'spark'], price: { water: 55, spark: 320 }, gives: ['spark'],
    hint: I18N.t('К бочке под стеной идёт провод, но в канаве сухая соль. Залейте её водой или ударьте током прямо в провод'),
    ball: [4, 4.76, 8.8], pad: PAD, trap: null, cam: { ...VIEW, ty: 3.8, tz: 7.2 }, kick: KICK, pour: { y: 4, top: 6.4, r: .36, x: [4.5, 6.5], z: [4.5, 4.5] }, help: () => '',
    ground(g) { g.base(T.DUNE, T.SANDSTONE); g.walls(6, 10, T.SANDSTONE); g.set(8, 8, 4, 6, 6, 6, T.SANDSTONE); g.set(8, 8, 4, 6, 10, 10, T.SANDSTONE); g.set(11, 12, 3, 3, 7, 9, T.PAD); line(g, 'bwooow'); g.set(7, 7, 3, 3, 4, 8, P.WIRE); g.set(8, 8, 3, 3, 8, 8, P.WIRE); g.set(7, 8, 2, 2, 5, 8, T.SANDSTONE); /* провод идёт по дорожке к бочке: его видно */ },
    bodies: [['barrel', 8.5, 4.5, 8.5], ['stone', 8.5, 4.5, 7.5], ['stone', 8.5, 4.5, 9.5], ['stone', 8.5, 5.5, 7.5], ['stone', 8.5, 5.5, 8.5], ['stone', 8.5, 5.5, 9.5]], fills: [[[4, 3, 4, 7, 3.3, 5], 'salt', 20]]
  },
  {
    id: 'thaw', n: 19, name: I18N.t('Оттепель'), theme: 2, light: 'winter', power: true, tools: ['fire', 'salt'], price: { fire: 90, salt: 230 }, gives: [],
    hint: I18N.t('Шар поднимет поршень, а поршню нужен ток. В проводе ямка, и в ней сухая соль: она ток не пускает'),
    ball: [4, 4.76, 9], back: [4, 4.76, 9], rides: true, pad: [10.7, 13, 7, 11], top: 7, trap: null, cam: { yaw: -.30, pitch: .62, dist: 22, tx: 7.4, ty: 4.2, tz: 10.9 }, kick: { max: 7.4, up: .10 }, pour: { y: 6, top: 7.8, r: .3, x: [5.5, 5.5], z: [13.5, 13.5] }, help: () => '',
    ground(g) {
      g.base(T.SNOW, T.DIRT); g.set(1, 14, 2, 2, 12, 14, T.DIRT); g.set(1, 14, 3, 3, 12, 14, T.SNOW); g.set(3, 4, 3, 3, 8, 9, 0); g.set(3, 4, 2, 2, 8, 9, T.STONE); g.set(2, 2, 4, 8, 7, 10, T.FROST); g.set(2, 5, 4, 8, 7, 7, T.FROST); g.set(3, 5, 4, 8, 10, 10, T.GLASS); g.set(5, 5, 4, 6, 8, 9, T.FROST); // шахта поршня
      g.set(5, 13, 6, 6, 6, 11, T.FROST); g.set(5, 13, 7, 7, 6, 6, T.FROST); g.set(5, 13, 7, 7, 11, 11, T.FROST); g.set(13, 13, 7, 8, 6, 11, T.FROST); g.set(11, 12, 6, 6, 8, 9, T.PAD); g.set(5, 5, 7, 8, 7, 7, T.FROST); g.set(5, 5, 7, 8, 10, 10, T.GLASS); for (const x of [9, 13]) for (const z of [6, 11]) g.set(x, x, 4, 5, z, z, T.FROST);
      line(g, 'bwwwoowc', 2, 13); g.set(4, 8, 4, 5, 12, 12, T.GLASS); g.set(4, 8, 4, 5, 14, 14, T.GLASS); g.set(4, 4, 4, 5, 13, 13, T.GLASS); g.set(8, 8, 4, 5, 13, 13, T.GLASS); g.set(5, 5, 4, 4, 13, 13, T.STONE); g.set(6, 7, 2, 2, 13, 13, 0); g.set(6, 7, 1, 1, 13, 13, T.STONE); /* глыба на ступеньке: талая вода стекает в ямку с солью, а рассол до льда не достаёт, иначе хватило бы одной капли */ g.tree(3, 4, 2, T.SPRUCE); g.tree(11, 3, 1, T.SPRUCE);
    },
    bodies: [['ice', 5.5, 5.5, 13.5, { pinned: true }]], fills: [[[6, 2, 13, 8, 3.1, 14], 'salt', 20]],
    mech: { press: coil(9, { latch: true }, 13), moves: { kind: 'lift', at: [3.5, 4.5].flatMap(x => [8.5, 9.5].map(z => [x, 3.5, z])), by: [0, 3, 0], sec: 2.4 }, wire: [[9.5, 5.06, 13.5], [9.5, 5.06, 12.2], [9.5, 7.06, 12.05], [5.6, 7.06, 12.05], [5.6, 8.06, 11.5], [5, 9.06, 10.5]] }
  },
  {
    id: 'lock', n: 20, name: I18N.t('Шлюз'), theme: 0, light: 'night', power: true, tools: ['hand', 'magnet'], price: { hand: 50, magnet: 60 }, gives: [],
    hint: I18N.t('Первые ворота ток открывает, вторые закрывает. Замкните цепь железом, закатите шар между воротами и снова разорвите цепь'),
    ball: [4.1, 4.76, 8.5], pad: [10.7, 13, 7, 10], top: 3, trap: null, cam: VIEW, kick: KICK, help: () => '',
    ground(g) {
      g.base(T.GRASS, T.DIRT); g.walls(6, 10, T.STONE); for (const z of [6, 10]) { g.set(5, 5, 4, 5, z, z, T.STONE); g.set(9, 9, 4, 5, z, z, T.STONE); } g.set(6, 12, 3, 3, 7, 9, 0); g.set(6, 12, 2, 2, 7, 9, T.STONE); g.set(11, 12, 2, 2, 7, 9, T.PAD); // за первыми воротами пол ниже: обратно шар не выкатится
      g.set(4, 9, 2, 3, 1, 2, T.STONE); line(g, 'bwwwswowwc'); g.tree(12, 11, 1, T.LEAF); // железо лежит на полке за проводом: его возьмёт рука и дотянет магнит
    },
    bodies: [['iron', 6.5, 4.5, 2.4, HOME]], fills: [pit(8, 'brine')],
    mech: { press: coil(11), moves: { ...GATE, at: GATE.at.map(([, y, z]) => [5.5, y, z]) }, wire: wire(11, 5.5) },
    twin: { press: coil(11, { off: true }), moves: { ...GATE, at: GATE.at.map(([, y, z]) => [9.5, y - 1, z]) }, wire: [[11.5, 5.06, 5.6], [9.5, 5.06, 6.4], [9.5, 6.06, 6.4], [9.5, 6.06, 6.9]] }
  }
];
