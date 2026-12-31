// Дорога похода: острова 16×16 подряд с запада на восток. Пять земель по пять загадок, между землями привалы. Клетка острова это и место окна физики
// Комната в своих координатах: пол на высоте 4, свободно z 1..14. Возвращает fills, bodies, mech как у этапов, guards: сторожевые валуны, ways: какими веществами проходится
// cells: блоки, которые вещество превращает: { at: [[x, y, z]…], by: { вещество: сколько нужно }, to: { вещество: чем станет } } (0: исчезнет)
// keys: что нужно сделать, чтобы сработало open: { kind: 'fire' зажечь, 'bowl' нагрузить чашу, 'wet' полить, 'cold' заморозить, 'gift' дать вещество what, 'fuse' поджечь дорожку, at }. open: коробки блоков, которые меняются
import { hash, noise } from '../world/build.js';
import { T } from '../stages/blocks.js';
import { P } from '../world/paint.js';
import { LANDS } from '../maze/lands.js';

export const CELL = 16, LANDS_IN = 5, EACH = 5, NEED = LANDS_IN * EACH, TREK_SIZE = [CELL * (NEED + LANDS_IN + 1 /* начало, четыре привала, маяк */ + 2), 40, 48], FLOOR = 20;
export const SHUT = new Map([[P.MAGMAROCK, 'hot'], [P.VENT, 'hot'], [P.WATER, 'cool']]); // на такой пол шар не пускает силовое поле, пока его не переделали
const land = id => LANDS.find(l => l.id === id), edge = (g, L) => { for (const [x, z] of [[1, 1], [14, 1], [1, 14], [14, 14]]) g.set(x, x, 4, 4, z, z, L.trim); };
const span = (x0, x1, y0, y1, z0, z1) => { const out = []; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) out.push([x, y, z]); return out; };
const door = (g, L, x) => { g.set(x, x, 4, 6, 1, 14, L.wall); g.set(x, x, 6, 6, 7, 9, 0); g.set(x, x, 4, 5, 7, 9, P.LOCK2); return [[x, x, 4, 5, 7, 9, 0]]; }; // стена с решёткой, решётка пропадает
const bowl = (g, L, x, z) => { g.set(x - 1, x + 2, 4, 4, z - 1, z + 2, L.stone); g.set(x, x + 1, 4, 4, z, z + 1, 0); g.set(x, x + 1, 3, 3, z, z + 1, P.GRATE); return { kind: 'bowl', at: [x + 1, 4.2, z + 1], zone: [x, 4, z, x + 2, 7, z + 2], need: 1.5 }; };
const chasm = (g, a, b) => g.set(a, b, -9, 3, 1, 14, 0), brazier = (g, x, z) => { g.set(x, x, 4, 4, z, z, P.GRATE); return { kind: 'fire', at: [x + .5, 5.1, z + .5] }; };

export const ROOMS = {
  river: { lands: ['volcano', 'desert'], name: I18N.t('Лавовая река'), ways: ['water', 'sand', 'cold'], hint: I18N.t('Лава сожжёт шар. Остудите её там, где хотите проехать'),
    make(g, L) { g.base(0, 15, 1, 14); g.set(5, 9, 1, 2, 1, 14, L.stone); g.set(6, 8, 3, 3, 2, 13, 0); g.set(6, 8, 2, 2, 2, 13, T.MAGMA); for (const z of [1, 14]) g.set(6, 8, 3, 4, z, z, L.wall); edge(g, L); return { fills: [[[6, 3, 2, 9, 3.92, 14], 'lava', 1230, true]] }; } },
  moat: { lands: ['garden', 'swamp', 'desert'], name: I18N.t('Глубокий ров'), ways: ['water', 'sand'], hint: I18N.t('Через ров не перепрыгнуть. Наполните яму, и шар переберётся. Ямы разной глубины'),
    make(g, L, r) { g.base(0, 15, 1, 14); g.set(5, 9, 0, 1, 1, 14, L.deep); const deep = Math.floor(r * 3); [[2, 4], [6, 8], [10, 12]].forEach(([a, b], i) => { g.set(6, 8, i === deep ? 3 : 2, 3, a, b, 0); }); for (const z of [1, 5, 9, 13, 14]) g.set(6, 8, 3, 5, z, z, L.wall); edge(g, L); return {}; } },
  thorns: { lands: ['garden', 'swamp'], name: I18N.t('Терновник'), ways: ['fire', 'barrel'], hint: I18N.t('Колючки не пускают. Расчистите дорогу'),
    make(g, L) { g.base(0, 15, 1, 14); g.set(7, 8, 4, 5, 1, 14, P.BRAMBLE); for (const [x, z] of [[4, 2], [11, 12], [12, 3], [3, 12]]) g.set(x, x, 4, 4 + (x % 2), z, z, P.BRAMBLE); return {}; } },
  gate: { lands: ['desert', 'garden', 'moon'], name: I18N.t('Ворота с чашей'), ways: ['water', 'sand', 'stone'], hint: I18N.t('Ворота держит плита в чаше. Она ждёт груза'),
    make(g, L) { g.base(0, 15, 1, 14); g.set(10, 10, 4, 6, 1, 14, L.wall); g.set(10, 10, 4, 5, 7, 9, 0); g.set(4, 7, 4, 4, 2, 5, L.stone); g.set(5, 6, 4, 4, 3, 4, 0); g.set(5, 6, 3, 3, 3, 4, T.STONE);
      return { mech: { press: { by: 'weight', zone: [5, 4, 3, 7, 7, 5], need: 1.5, latch: true, at: [6, 4.5, 4], face: 'up' }, moves: { kind: 'gate', at: [0, 1].flatMap(k => [7.5, 8.5, 9.5].map(z => [10.5, 4.5 + k, z])), by: [0, -2.06, 0], sec: .6 }, wire: [[8.1, 4.06, 4], [9.94, 4.06, 4], [9.94, 4.06, 6.9]] } }; } },
  guards: { lands: ['frost', 'moon', 'desert'], name: I18N.t('Сторожа'), ways: ['stone', 'sand', 'barrel'], hint: I18N.t('Сторож следит за шаром и не пускает. Отманите его в сторону и заприте или разбейте'),
    make(g, L) { g.base(0, 15, 1, 14); for (const x of [4, 14]) { g.set(x, x, 4, 5, 1, 14, L.wall); g.set(x, x, 4, 5, 5, 10, 0); } for (const x of [5, 6, 7, 11, 12, 13]) { g.set(x, x, 3, 3, 1, 14, P.PAVING); for (const z of [1, 14]) g.set(x, x, 4, 4, z, z, L.wall); } return { bodies: [['boulder', 6.5, 4.8, 3], ['boulder', 12.5, 4.8, 12]], guards: [6.5, 12.5] /* между полосами шесть блоков: есть где остановиться и подумать */ }; } },
  icewall: { lands: ['frost'], name: I18N.t('Ледяная стена'), ways: ['fire', 'barrel'], hint: I18N.t('Проход замёрз. Лёд боится жара и взрыва'),
    make(g, L) { g.base(0, 15, 1, 14); g.set(7, 7, 4, 6, 1, 14, L.wall); g.set(7, 7, 4, 5, 7, 9, 0); edge(g, L); return { bodies: [4.5, 5.5].flatMap(y => [7.5, 8.5, 9.5].map(z => ['ice', 7.5, y, z, { pinned: true, together: 'crack', T: -6 }])) }; } },
  cable: { lands: ['moon', 'garden'], name: I18N.t('Ворота под током'), ways: ['cold', 'fire'], hint: I18N.t('Ворота закрыты, пока по рассолу в канавке идёт ток. Уберите рассол или превратите его в лёд: ток прервётся'), power: true,
    make(g, L) { g.base(0, 15, 1, 14); g.set(10, 10, 4, 6, 1, 14, T.STONE); g.set(10, 10, 6, 6, 1, 6, 0); g.set(10, 10, 4, 5, 7, 9, 0); g.set(11, 15, 2, 3, 4, 6, T.STONE); g.set(11, 15, 3, 3, 5, 5, P.WIRE); g.set(13, 13, 3, 3, 5, 5, 0); g.set(11, 11, 4, 4, 5, 5, P.BATTERY); g.set(15, 15, 4, 4, 5, 5, P.COIL); // цепь за стеной: иначе её пережигала лава, и ворота открывались сами
     
      return { fills: [[[13, 3, 5, 14, 3.95, 6], 'brine', 20]], mech: { press: { by: 'power', zone: [15, 4, 5, 16, 5, 6], need: .3, lamp: [15.5, 4.5, 5.5], off: true, latch: true }, moves: GATE(), wire: [[14.9, 4.06, 6.5], [11.1, 4.06, 6.5], [11.1, 4.06, 6.95]] } }; } },
  mill: { lands: ['swamp', 'garden', 'desert'], name: I18N.t('Колесо'), ways: ['water', 'sand'], hint: I18N.t('Раскрутите колесо: сыпьте или лейте туда, где стрелка, и ворота поднимутся'),
    make(g, L) { g.base(0, 15, 1, 14); g.set(10, 10, 4, 6, 1, 14, L.wall); g.set(10, 10, 4, 5, 7, 9, 0); g.set(4, 9, 1, 3, 1, 2, T.STONE); g.set(5, 8, -9, 3, 3, 4, 0); for (const [x0, x1, z0, z1] of [[4, 9, 5, 5], [4, 9, 2, 2], [4, 4, 3, 4], [9, 9, 3, 4]]) g.set(x0, x1, 3, 3, z0, z1, T.STONE); g.set(6, 6, 4, 6, 2, 2, T.PLANK);
      return { aim: [7.6, 8.1, 3.5], mech: { wheel: { at: [6.5, 6.6, 3.5], r: 1.2, n: 6, turns: .5, dir: 0 /* в любую сторону: угадывать нечего */ }, moves: { ...GATE(), follow: true }, wire: [[6.5, 4.06, 5.1], [6.5, 4.06, 6], [9.94, 4.06, 6], [9.94, 4.06, 6.9]] } }; } },
  flames: { lands: ['volcano', 'desert', 'moon'], name: I18N.t('Огненные щели'), ways: ['water', 'sand', 'cold', 'stone'], hint: I18N.t('Из щелей бьёт пламя. Заткните или погасите их, и поле пропустит шар'),
    make(g, L) { g.base(0, 15, 1, 14); g.set(6, 8, 4, 5, 1, 14, L.wall); g.set(6, 8, 4, 5, 6, 9, 0); g.set(6, 8, 3, 3, 6, 9, P.VENT); edge(g, L); return { cells: { at: span(6, 8, 3, 3, 6, 9), by: { water: 1.3, sand: 1.3, cold: .35, stone: 1 }, to: { water: T.STONE, sand: T.DUNE, cold: T.FROST, stone: T.STONE }, fire: true } }; } },
  coals: { lands: ['volcano', 'desert'], name: I18N.t('Раскалённое поле'), ways: ['water', 'cold', 'sand'], hint: I18N.t('Камни раскалены, но между ними есть холодные островки. Остудите дорогу от островка к островку'),
    make(g, L, r) { g.base(0, 15, 1, 14); const at = []; for (let x = 4; x <= 10; x++) for (let z = 1; z <= 14; z++) if (!(x > 5 && x < 9 && hash(Math.floor((x + 1) / 2), Math.floor(z / 2), Math.floor(r * 99)) > .62)) { g.set(x, x, 3, 3, z, z, P.MAGMAROCK); at.push([x, 3, z]); } return { cells: { at, by: { water: 1.1, sand: 1.1, cold: .3 }, to: { water: P.BASALT, sand: T.DUNE, cold: P.LAKEICE } } }; } },
  whirl: { lands: ['swamp', 'frost', 'garden'], name: I18N.t('Водоворот'), ways: ['cold', 'sand', 'stone'], hint: I18N.t('Вода крутит так, что шар не выплывет. Сделайте её твёрдой или засыпьте'),
    make(g, L) { g.base(0, 15, 1, 14); g.set(6, 9, 3, 3, 1, 14, P.WATER); g.set(6, 9, 2, 2, 1, 14, L.deep); edge(g, L); return { cells: { at: span(6, 9, 3, 3, 1, 14), by: { sand: 1.3, cold: .35, stone: 1 }, to: { sand: T.DUNE, cold: P.LAKEICE, stone: T.STONE }, swirl: [8, 4, 8] } }; } },
  drift: { lands: ['frost'], name: I18N.t('Снежный завал'), ways: ['fire', 'water', 'barrel'], hint: I18N.t('Дорогу засыпало снегом. Он тает, размокает и разлетается'),
    make(g, L) { g.base(0, 15, 1, 14); g.set(6, 8, 4, 4, 1, 14, P.FIRN); g.set(6, 8, 5, 5, 1, 14, P.FIRN); g.set(7, 7, 6, 6, 1, 14, P.FIRN); return { cells: { at: span(6, 8, 4, 6, 1, 14), by: { fire: .4, water: 1.4, barrel: 4.3 /* рыхлый снег разлетается дальше */ }, to: { fire: 0, water: 0, barrel: 0 } } }; } },
  clay: { lands: ['desert', 'swamp', 'garden'], name: I18N.t('Глиняная стена'), ways: ['water', 'barrel'], hint: I18N.t('Стена из сухой глины. Камень её не берёт, а вот размыть или взорвать можно'),
    make(g, L) { g.base(0, 15, 1, 14); g.set(7, 8, 4, 6, 1, 14, P.CLAY); for (const z of [1, 5, 10, 14]) g.set(7, 8, 4, 7, z, z, L.wall); return { cells: { at: span(7, 8, 4, 6, 1, 14).filter(q => ![1, 5, 10, 14].includes(q[2])), by: { water: 1.6, barrel: 1 }, to: { water: 0, barrel: 0 } } }; } },
  crack: { lands: ['frost', 'moon', 'volcano'], name: I18N.t('Треснувшая скала'), ways: ['cold', 'barrel'], hint: I18N.t('В трещине скалы стоит вода. Замёрзнув, вода становится больше и рвёт камень'),
    make(g, L) { g.base(0, 15, 1, 14); g.set(7, 8, 4, 6, 1, 14, L.stone); g.set(7, 8, 4, 6, 7, 9, P.ROCK); g.set(7, 8, 4, 6, 8, 8, P.WATER); return { keys: [{ kind: 'cold', at: [7.4, 5.4, 8.5], reach: 2, need: .6, blast: true }], open: [[7, 8, 4, 6, 7, 9, 0]], burst: 'ice' }; } },
  braziers: { lands: ['moon', 'desert', 'volcano'], name: I18N.t('Две жаровни'), ways: ['fire', 'barrel'], hint: I18N.t('Решётка поднимется, когда загорятся обе жаровни'),
    make(g, L) { g.base(0, 15, 1, 14); const open = door(g, L, 10); return { keys: [5, 10].map(z => ({ ...brazier(g, 6, z), need: .3, blast: true })), open }; } },
  sprout: { lands: ['garden', 'swamp', 'desert'], name: I18N.t('Росток'), ways: ['water', 'fire'], hint: I18N.t('Росток у обрыва засох. Напоите его, и он вырастет мостом. Рядом лежит лёд: растает, тоже станет водой'),
    make(g, L) { g.base(0, 15, 1, 14); chasm(g, 7, 10); g.set(4, 5, 3, 3, 3, 4, T.DIRT); g.set(5, 5, 4, 4, 4, 4, P.TURF); g.set(5, 5, 5, 5, 4, 4, P.REED); g.set(4, 4, 4, 5, 3, 4, P.LAKEICE); return { keys: [{ kind: 'wet', at: [5.2, 4.8, 4.2], reach: 1.9, need: 2 }], open: [[4, 4, 4, 5, 3, 4, 0], [5, 6, 3, 3, 5, 9, P.TURF], [7, 10, 3, 3, 6, 9, P.HEDGE]], grow: true }; } },
  tree: { lands: ['swamp', 'garden', 'volcano'], name: I18N.t('Сухое дерево'), ways: ['fire', 'barrel'], hint: I18N.t('Моста нет, зато у обрыва стоит сухое дерево. Свалите его: подожгите снизу или взорвите'),
    make(g, L) { g.base(0, 15, 1, 14); chasm(g, 7, 10); g.set(5, 5, 4, 9, 7, 9, T.TRUNK); g.set(4, 6, 10, 10, 6, 10, P.BIRCH); return { keys: [{ kind: 'fire', at: [5.5, 4.6, 8.5], reach: 1.9, need: .7, blast: true }], open: [[4, 6, 4, 10, 6, 10, 0], [7, 10, 3, 3, 7, 9, T.TRUNK]] }; } },
  bridge: { lands: ['garden', 'desert', 'moon'], name: I18N.t('Подъёмный мост'), ways: ['water', 'sand', 'stone'], hint: I18N.t('Мост опущен в пропасть. Нагрузите чашу, и противовес его поднимет'),
    make(g, L) { g.base(0, 15, 1, 14); chasm(g, 8, 11); g.set(8, 11, -2, -2, 7, 9, T.PLANK); return { keys: [bowl(g, L, 4, 3)], open: [[8, 11, -2, -2, 7, 9, 0], [8, 11, 3, 3, 7, 9, T.PLANK]] }; } },
  bowls: { lands: ['desert', 'moon', 'swamp'], name: I18N.t('Весы'), ways: ['water', 'sand', 'stone'], hint: I18N.t('Чаш две, и решётка ждёт груза в обеих'),
    make(g, L) { g.base(0, 15, 1, 14); const open = door(g, L, 11); return { keys: [bowl(g, L, 5, 3), bowl(g, L, 5, 11)], open }; } },
  fuse: { lands: ['volcano', 'desert', 'frost'], name: I18N.t('Фитиль'), ways: ['fire', 'barrel'], hint: I18N.t('К бочке у завала тянется пороховая дорожка. Подожгите её издалека и ждите'),
    make(g, L) { g.base(0, 15, 1, 14); g.set(11, 12, 4, 6, 1, 14, L.wall); g.set(11, 12, 4, 6, 7, 9, P.CRUMBLE); const path = [...span(3, 3, 3, 3, 10, 12).reverse(), ...span(4, 6, 3, 3, 10, 10), ...span(6, 6, 3, 3, 11, 12), ...span(7, 9, 3, 3, 12, 12), ...span(9, 9, 3, 3, 9, 11).reverse(), [10, 3, 9]]; for (const [x, y, z] of path) g.set(x, x, y, y, z, z, P.BLACK);
      return { bodies: [['barrel', 10.3, 4.55, 8.5]], keys: [{ kind: 'fuse', at: [3.5, 4, 12.5], path, need: .25 }], cells: { at: span(11, 12, 4, 6, 7, 9), by: { barrel: 1 }, to: { barrel: 0 } } }; } },
  spirit: { lands: ['volcano', 'desert', 'moon'], name: I18N.t('Огненный страж'), ways: ['water', 'sand', 'cold'], hint: I18N.t('Страж горит и бросается наперерез. Погасите его издали, и он рассыплется'),
    make(g, L) { g.base(0, 15, 1, 14); for (const x of [6, 10]) { g.set(x, x, 4, 5, 1, 14, L.wall); g.set(x, x, 4, 5, 5, 10, 0); } for (const x of [7, 8, 9]) { g.set(x, x, 3, 3, 1, 14, P.PAVING); for (const z of [1, 14]) g.set(x, x, 4, 4, z, z, L.wall); } return { bodies: [['boulder', 8.5, 4.8, 4]], guards: [8.5], burning: true }; } },
  altars: { lands: ['moon', 'garden', 'swamp', 'desert', 'frost', 'volcano'], name: I18N.t('Алтари'), ways: [], all: true, hint: I18N.t('Каждый алтарь ждёт своё вещество. Оно нарисовано над алтарём'),
    make(g, L, r, kit) { g.base(0, 15, 1, 14); const open = door(g, L, 11), want = kit.filter(k => k !== 'barrel'), spots = [[5, 3], [5, 12], [8, 3]], n = r > .5 && want.length > 2 ? 3 : 2; return { keys: spots.slice(0, n).map(([x, z], i) => { g.set(x, x, 4, 4, z, z, L.trim); return { kind: 'gift', what: want[(i + Math.floor(r * 7)) % want.length], at: [x + .5, 5.05, z + .5], reach: 1.5 }; }), open }; } },
  path: { lands: ['moon', 'frost', 'volcano', 'swamp'], name: I18N.t('Узкая тропа'), ways: [], hint: I18N.t('Тропа петляет над пропастью. Силовое поле удержит шар, а на краях лежат искры'), sparks: [[4.5, 4.9, 3.5], [12.5, 4.9, 12.5]],
    make(g, L) { g.base(0, 1, 5, 10); g.base(2, 5, 2, 7); g.base(3, 5, 8, 12); g.base(6, 8, 10, 12); g.base(8, 10, 4, 12); g.base(11, 13, 4, 6); g.base(11, 13, 7, 13); g.set(11, 11, -9, 3, 8, 11, 0); g.base(14, 15, 6, 11); return {}; } }
};
const GATE = (x = 10.5) => ({ kind: 'gate', at: [0, 1].flatMap(k => [7.5, 8.5, 9.5].map(z => [x, 4.5 + k, z])), by: [0, -2.06, 0], sec: .6 });
export const ORB = { water: 14, sand: 14, cold: 3, fire: 4, stone: 2, barrel: 1 }; // сколько лежит в одной находке
const WET = ['water', 'sand'], HOT = ['fire', 'barrel'], ALL = ['water', 'sand', 'cold', 'fire', 'stone', 'barrel'];

// Комната кладёт блоки через g. flip: та же комната, отражённая поперёк дороги
function drafter(b, L, [ox, oy, oz], seed, flip) {
  const Z = z => flip ? 15 - z : z, g = { set: (x0, x1, y0, y1, z0, z1, t) => b.box(ox + x0, ox + x1, oy + y0, oy + y1, oz + Math.min(Z(z0), Z(z1)), oz + Math.max(Z(z0), Z(z1)), t) };
  g.base = (x0, x1, z0, z1, y = 4) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const e = Math.min(z - z0, z1 - z), deep = 1 + Math.round(noise((ox + x) * .23, (oz + z) * .23, seed) * 3 + Math.min(e, 5) * .7); g.set(x, x, y - 1, y - 1, z, z, L.floor); g.set(x, x, y - 2, y - 2, z, z, L.soil); g.set(x, x, y - 2 - deep, y - 3, z, z, L.deep); } };
  return g;
}
const TREE = { garden: [T.TRUNK, P.FOLIAGE, 2], swamp: [P.BIRCH, P.SPORE, 2], desert: [P.GREEN, P.GREEN, 1], frost: [T.FROST, P.LAKEICE, 1], volcano: [P.BASALT, P.MAGMAROCK, 1], moon: [P.CONCRETE, P.LUNARROCK, 1] };
function tree(g, L, x, z) { const [a, b, h] = TREE[L.id]; g.set(x, x, 4, 3 + h, z, z, a); if (h > 1) { g.set(x - 1, x + 1, 4 + h, 4 + h, z, z, b); g.set(x, x, 4 + h, 4 + h, z - 1, z + 1, b); } g.set(x, x, 4 + h, 4 + h, z, z, b); }

const shuffle = (list, seed, k) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(hash(seed, i, k) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const waysFor = (id, kit) => ROOMS[id].ways.filter(w => kit.includes(w));
export const fits = (id, kit) => id === 'path' || id === 'altars' || waysFor(id, kit).length > 0;
export function kitFor(seed, runs = 9) { // четыре вещества на весь поход: что-то мокрое или сыпучее, что-то горячее и ещё два. Первый раз всегда одни и те же
  if (!runs) return ['water', 'sand', 'fire', 'stone']; const wet = shuffle(WET, seed, 21)[0], hot = shuffle(HOT, seed, 22)[0], rest = shuffle(ALL.filter(k => k !== wet && k !== hot), seed, 23).slice(0, 2); return ALL.filter(k => k === wet || k === hot || rest.includes(k));
}
export function landsFor(seed, runs = 9) { return ['garden', ...(runs ? shuffle(['desert', 'swamp', 'frost', 'moon'], seed, 31).slice(0, 3) : ['desert', 'swamp', 'frost']), 'volcano']; }
export function road(seed, runs = 9, kit = kitFor(seed, runs)) { // какие загадки в какой земле. Повтор возможен, только когда новые кончились, и не раньше чем через десять загадок
  const lands = landsFor(seed, runs), all = Object.keys(ROOMS).filter(id => fits(id, kit)), used = Object.fromEntries(all.map(id => [id, 0])), out = []; const first = ['moat', 'thorns', 'gate', 'sprout', 'bridge'].filter(id => all.includes(id));
  lands.forEach((l, k) => { for (let i = 0; i < EACH; i++) { if (!runs && !k && first[i]) { used[first[i]]++; out.push(first[i]); continue; } const n = out.length, last = out.slice(-10), score = id => used[id] * 10 + (last.includes(id) ? 50 : 0) - (ROOMS[id].lands.includes(l) ? 3 : 0) + hash(seed, n * 31 + all.indexOf(id), 41) * 2.5; const id = all.reduce((a, b) => score(b) < score(a) ? b : a); used[id]++; out.push(id); } }); return { lands, ids: out };
}
export function course(seed, runs = 9) {
  const [W, H, D] = TREK_SIZE, map = new Uint8Array(W * H * D), at = (x, y, z) => x + W * (y + H * z); const b = { box(x0, x1, y0, y1, z0, z1, t) { for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D) map[at(x, y, z)] = t; } };
  const kit = kitFor(seed, runs), { lands, ids } = road(seed, runs, kit), parts = [], oy = FLOOR - 4, oz = CELL, list = [['start', lands[0]]]; ids.forEach((id, i) => { const k = Math.floor(i / EACH); if (i && i % EACH === 0) list.push(['camp', lands[k]]); list.push([id, lands[k]]); }); list.push(['end', lands[LANDS_IN - 1]]);
  let gift = 0, puzzle = 0; const met = {};
  list.forEach(([id, where], i) => {
    const o = [(i + 1) * CELL, oy, oz], R = ROOMS[id], L = land(where), flip = !!R && (met[id] = (met[id] || 0) + 1) % 2 === (hash(seed, i, 7) > .5 ? 1 : 0) && runs > 0, g = drafter(b, L, o, i + seed % 97, flip), r = k => hash(seed, i * 17 + k, 5), calm = id === 'start' || id === 'camp'; let made = {}; const take = []; if (R) puzzle++;
    if (R) made = R.make(g, L, r(1), kit); else g.base(id === 'start' ? 2 : 0, id === 'end' ? 13 : 15, 2, 13);
    if (id === 'start') { tree(g, L, 4, 4); tree(g, L, 6, 11); tree(g, L, 12, 4); take.push({ what: 'spark', at: [10.5, 4.9, 11.5] }); }
    if (id === 'camp') { tree(g, L, 3, 3); tree(g, L, 12, 12); for (const [x, z] of [[7, 6], [8, 6], [7, 7], [8, 7]]) g.set(x, x, 3, 3, z, z, P.PORT); g.set(12, 12, 4, 4, 3, 3, L.trim); g.set(12, 12, 5, 5, 3, 3, P.LAMP); kit.forEach((k, j) => take.push({ what: k, n: ORB[k], at: [5.5 + j * 2, 4.9, 10.5] })); }
    if (id === 'end') { for (let x = 4; x <= 11; x++) for (let z = 4; z <= 11; z++) { const q = Math.hypot(x - 7.5, z - 7.5); if (q < 3.6) g.set(x, x, 3, 3, z, z, q > 2.6 ? L.trim : P.PORT); } g.set(12, 13, 4, 9, 7, 8, P.WHITE); g.set(12, 13, 6, 6, 7, 8, P.RED); g.set(12, 13, 8, 8, 7, 8, P.RED); g.set(12, 13, 10, 10, 7, 8, P.LAMP); }
    const F = q => flip ? [q[0], q[1], 16 - q[2]] : q, move = q => F(q).map((v, k) => v + o[k]), box = q => { const [x0, y0, z0, x1, y1, z1] = q, a = flip ? [x0, y0, 16 - z1, x1, y1, 16 - z0] : q; return a.map((v, k) => v + o[k % 3]); }, cube = ([x, y, z]) => [x + o[0], y + o[1], (flip ? 15 - z : z) + o[2]], m = made.mech;
    const keys = (made.keys || []).map(q => ({ ...q, at: move(q.at), ...(q.zone ? { zone: box(q.zone) } : {}), ...(q.path ? { path: q.path.map(cube) } : {}) })), ways = R ? R.all ? [...new Set(keys.map(k => k.what))] : waysFor(id, kit) : [];
    if (R) {
      const orb = (what, x, z) => take.push({ what, n: ORB[what] * (what === 'barrel' && id === 'guards' ? 2 : 1), at: [x, 4.9, z] }); if (R.all) ways.forEach((w, j) => orb(w, 2.5, [5.5, 8, 10.5][j])); else if (ways.length) orb(ways[Math.floor(r(2) * ways.length)], 2.5, r(3) > .5 ? 3.5 : 12.5); // у входа лежит то, чем это место проходится
      if (R.sparks) for (const q of R.sparks) take.push({ what: 'spark', at: q }); else take.push({ what: 'spark', at: id === 'guards' ? [6.5, 4.9, r(4) > .5 ? 4 : 11.5] : [13.5, 4.9, r(4) > .5 ? 3 : 12.5] });
      if (puzzle % 3 === 2 && id !== 'path') { gift++; const two = gift % 3 === 0 ? ['heart', kit[Math.floor(r(6) * 4)]] : shuffle(kit, seed, 60 + i).slice(0, 2); two.forEach((k, j) => take.push({ what: k, n: k === 'heart' ? 1 : ORB[k], group: 'g' + gift, at: [id === 'guards' ? 15.4 : 14.5 /* не под боком у сторожа */, 4.9, j ? 10 : 6] })); }
    }
    parts.push({ i, id, L, org: o, flip, n: R ? puzzle : 0, rest: calm, name: R ? R.name : id === 'start' ? I18N.t('Начало') : id === 'camp' ? I18N.t('Привал') : I18N.t('Маяк'), hint: R ? R.hint : '', ways, all: !!(R && R.all), aim: made.aim ? move(made.aim) : null, fills: (made.fills || []).map(([q, k, t, big]) => [box(q), k, t, big]), power: !!(R && R.power), bodies: (made.bodies || []).map(([k, x, y, z, more]) => [k, ...move([x, y, z]), more]), guards: (made.guards || []).map(x => x + o[0]), burning: !!made.burning,
      cells: made.cells ? { ...made.cells, at: made.cells.at.map(cube), swirl: made.cells.swirl ? move(made.cells.swirl) : null } : null, keys, open: (made.open || []).map(([x0, x1, y0, y1, z0, z1, t]) => [...cube([x0, y0, flip ? z1 : z0]), ...cube([x1, y1, flip ? z0 : z1]), t]), grow: !!made.grow, burst: made.burst || '',
      mech: m && { ...(m.press ? { press: { ...m.press, zone: box(m.press.zone), ...(m.press.at ? { at: move(m.press.at) } : {}), ...(m.press.lamp ? { lamp: move(m.press.lamp) } : {}) } } : {}), ...(m.wheel ? { wheel: { ...m.wheel, at: move(m.wheel.at) } } : {}), moves: { ...m.moves, at: m.moves.at.map(move) }, wire: m.wire.map(move) }, take: take.map((t, j) => ({ ...t, id: i + ':' + j, at: calm || R && (t.group || R.sparks) ? (R && R.sparks ? move(t.at) : t.at.map((v, k) => v + o[k])) : t.at.map((v, k) => v + o[k]) })), goal: id === 'end' ? [o[0] + 8, o[2] + 8] : null });
  });
  return { map, parts, kit, lands, end: parts[parts.length - 1].goal[0], scald(x0, x1) { for (let x = Math.max(0, x0); x <= x1; x++) for (let z = CELL; z < CELL * 2; z++) { let any = false; for (let y = FLOOR; y < FLOOR + 12; y++) if (map[at(x, y, z)]) { map[at(x, y, z)] = 0; any = true; } if (any || map[at(x, FLOOR - 1, z)]) map[at(x, FLOOR - 1, z)] = T.MAGMA; } } }; // scald: позади привала уже лава
}
export function trekWorld() { const sills = new Uint8Array(256); for (const L of LANDS) sills[L.floor] = 1; return { size: TREK_SIZE, maze: true, trek: true, sills, parts: [], map: new Uint8Array(1) }; }
