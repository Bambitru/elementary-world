// Этапы и песочница. Новый этап это одно описание в списке, движок менять не нужно.
// Длины в блоках. price: цена блока вещества, взятого рукой предмета, удара молота, секунды огня или мороза.
// pad: площадка [x0, x1, z0, z1]; trap: место, где шар может застрять; back: куда ставить возвращённый шар;
// pour: высота и коридор, в котором льётся струя, чтобы не промахнуться мимо дорожки; theme: 0 день, 1 вулкан, 2 зима
import { WORLD } from './config.js';

const { BX, BY, BZ } = WORLD;
export const T = { GRASS: 1, DIRT: 2, STONE: 3, MAGMA: 4, SANDSTONE: 5, PAD: 6, TRUNK: 7, LEAF: 8, SNOW: 9, ASH: 10, FROST: 11, SPRUCE: 12, GLASS: 13, METAL: 14 }; // виды земли
const CAM = { yaw: -.36, pitch: .78, dist: 18.5, tx: 7.9, ty: 3.2, tz: 8.2 }, KICK = { max: 7.8, up: .10 };
const row = (kind, x, zs) => [0, 1].flatMap(y => zs.map(z => [kind, x, 4.5 + y, z]));

export const STAGES = [
  {
    id: 'pit', n: 1, name: 'Яма', theme: 0, tools: ['water', 'sand'], price: { water: 15, sand: 25 }, gives: ['water', 'sand'],
    hint: 'Докатите шар до жёлтой площадки: потяните его и отпустите',
    ball: [4.2, 4.76, 8], pad: [10.7, 13, 6, 10], trap: [7, 10, 6, 10], cam: CAM, kick: KICK, pour: { y: 4, x: [4, 12], z: [6.95, 9.05] },
    help: s => s.poured.sand > s.poured.water ? 'Тяните шар: из песка он выпрыгивает. Или нажмите «Вернуть шар»' : s.wet ? 'Шар плывёт. Подлейте воды до края и тяните его к жёлтой площадке' : 'Шар в яме. Залейте её водой, и он всплывёт',
    ground(g) { g.base(T.GRASS, T.DIRT); g.set(7, 9, 3, 3, 6, 9, 0); g.walls(5, 10, T.STONE); g.set(11, 12, 3, 3, 6, 9, T.PAD); g.tree(3, 3, 2, T.LEAF); g.tree(12, 3, 1, T.LEAF); },
    bodies: [], fills: []
  },
  {
    id: 'rubble', n: 2, name: 'Завал', theme: 0, tools: ['hand', 'hammer'], price: { hand: 40, hammer: 18 }, gives: ['hand', 'hammer', 'stone'],
    hint: 'Проход завален камнями. Растащите их рукой или разбейте молотом',
    ball: [4.2, 4.76, 8.4], pad: [10.7, 13, 6, 10], trap: null, cam: CAM, kick: KICK, help: () => '',
    ground(g) { g.base(T.GRASS, T.DIRT); g.walls(5, 10, T.SANDSTONE); g.set(7, 7, 4, 5, 5, 6, T.SANDSTONE); g.set(11, 12, 3, 3, 6, 9, T.PAD); g.tree(4, 3, 1, T.LEAF); g.tree(11, 3, 2, T.LEAF); },
    bodies: row('stone', 7.5, [7.5, 8.5, 9.5]), fills: []
  },
  {
    id: 'well', n: 3, name: 'Колодец', theme: 0, tools: ['water', 'sand'], price: { water: 7, sand: 12 }, gives: ['crate'],
    hint: 'Шар на дне колодца. Поднимите его водой или насыпьте горку',
    ball: [4.6, 2.76, 7.5], back: [4.6, 5, 7.5], pad: [10.7, 13, 6, 9], trap: [3, 8, 6, 9], cam: { yaw: -.36, pitch: .98, dist: 18.5, tx: 7.9, ty: 3.0, tz: 7.6 }, kick: { max: 9.6, up: .10 }, pour: { y: 3, x: [3.9, 12], z: [6.9, 8.1] },
    help: s => s.y < 3.4 ? 'Лейте воду, и шар поднимется вместе с ней. Или насыпьте песок горкой к краю' : '',
    ground(g) { g.base(T.GRASS, T.DIRT); g.set(3, 7, 2, 3, 6, 8, 0); g.walls(5, 9, T.STONE); g.set(11, 12, 3, 3, 6, 8, T.PAD); g.tree(4, 3, 1, T.LEAF); g.tree(12, 3, 2, T.LEAF); },
    bodies: [], fills: []
  },
  {
    id: 'lava', n: 4, name: 'Лава', theme: 1, tools: ['cold', 'water', 'sand'], price: { cold: 80, water: 16, sand: 26 }, gives: ['cold', 'lava'],
    hint: 'В лаве шар сгорит. Остудите её морозом или водой, а можно засыпать песком',
    ball: [4.2, 4.76, 8], pad: [10.7, 13, 6, 10], trap: null, cam: CAM, kick: KICK, pour: { y: 4, x: [4, 12], z: [6.95, 9.05] }, help: () => '',
    ground(g) {
      g.base(T.ASH, T.ASH); g.set(7, 9, 3, 3, 6, 9, 0); g.set(7, 9, 2, 2, 6, 9, T.MAGMA); g.walls(5, 10, T.STONE); g.set(11, 12, 3, 3, 6, 9, T.PAD);
      g.set(2, 4, 4, 4, 3, 3, T.ASH); g.set(3, 3, 5, 5, 3, 3, T.ASH); g.set(11, 13, 4, 5, 3, 3, T.ASH); g.set(12, 12, 6, 6, 3, 3, T.ASH);
    },
    bodies: [], fills: [[[7, 3, 6, 10, 3.92, 10], 'lava', 1230]]
  },
  {
    id: 'ice', n: 5, name: 'Лёд', theme: 2, tools: ['fire', 'hammer'], price: { fire: 60, hammer: 18 }, gives: ['fire', 'ice'],
    hint: 'Ледяная стена. Растопите её огнём или разбейте молотом',
    ball: [4.2, 4.76, 8.4], pad: [10.7, 13, 6, 10], trap: null, cam: CAM, kick: KICK, help: () => '',
    ground(g) { g.base(T.SNOW, T.DIRT); g.walls(5, 10, T.FROST); g.set(7, 7, 4, 5, 5, 6, T.FROST); g.set(11, 12, 3, 3, 6, 9, T.PAD); g.tree(3, 3, 2, T.SPRUCE); g.tree(12, 3, 1, T.SPRUCE); },
    bodies: row('ice', 7.5, [7.5, 8.5, 9.5]), fills: []
  }
];

// Песочница: остров с каньоном, прудом и горячим дном. Задач и очков нет, инструменты приходят с этапов
export const SANDBOX = {
  id: 'sandbox', n: 0, name: 'Песочница', theme: 0, tools: [], price: {}, gives: [],
  hint: 'Песочница: здесь всё можно трогать, ломать, плавить и морозить',
  ball: [3, 4.76, 7.5], pad: null, trap: null, cam: { yaw: -.42, pitch: .74, dist: 23, tx: 8, ty: 2.5, tz: 8.3 }, kick: { max: 16, up: .36 }, help: () => '',
  ground(g) {
    g.set(4, 11, 0, 0, 4, 11, T.STONE); g.set(2, 13, 1, 1, 2, 13, T.STONE); g.set(1, 14, 2, 2, 1, 14, T.DIRT); g.set(1, 14, 3, 3, 1, 14, T.GRASS);
    g.set(6, 9, 2, 3, 2, 13, 0); g.set(6, 9, 3, 3, 1, 1, 0); g.set(6, 9, 3, 3, 14, 14, 0);                     // каньон с низкими порогами на краях
    g.set(6, 9, 1, 1, 4, 11, T.MAGMA); g.set(6, 9, 2, 2, 3, 3, T.STONE); g.set(6, 9, 2, 2, 12, 12, T.STONE);   // горячее дно и бортики для лавы
    g.set(1, 5, 4, 4, 1, 5, T.STONE); g.set(1, 1, 5, 6, 1, 5, T.STONE); g.set(1, 5, 5, 6, 1, 1, T.STONE); g.set(1, 5, 5, 6, 5, 5, T.STONE); // пруд
    g.set(14, 14, 4, 4, 5, 10, T.GRASS); g.set(1, 1, 4, 4, 6, 14, T.GRASS); g.set(11, 14, 4, 4, 1, 2, T.GRASS); g.set(13, 14, 5, 5, 1, 1, T.GRASS);
  },
  bodies: [...[6.5, 7.5, 8.5].flatMap(z => [['stone', 5.5, 4.5, z], ['stone', 5.5, 5.5, z]]), ...[2.5, 3.5, 4.5].flatMap(z => [['stone', 5.5, 5.5, z], ['stone', 5.5, 6.5, z]]),
    ['crate', 11.6, 4.5, 12.4], ['crate', 12.7, 4.5, 12.5], ['crate', 12.1, 5.5, 12.4], ['iron', 11.4, 4.5, 4.4]],
  fills: [[[6, 2, 4, 10, 2.85, 12], 'lava', 1230], [[2, 5, 2, 5, 6.8, 5], 'water', 20], [[2, 4, 11.4, 4.6, 5.5, 14], 'sand', 20]]
};

export const stageById = id => id === SANDBOX.id ? SANDBOX : STAGES.find(s => s.id === id) || STAGES[0];

export function groundOf(stage) { // остров как массив блоков
  const map = new Uint8Array(BX * BY * BZ), at = (x, y, z) => x + BX * (y + BY * z);
  const set = (x0, x1, y0, y1, z0, z1, t) => { for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) map[at(x, y, z)] = t; };
  stage.ground({
    set,
    base(top, soil) { set(5, 10, 0, 0, 6, 9, T.STONE); set(3, 12, 1, 1, 4, 10, T.STONE); set(1, 14, 2, 2, 3, 12, soil); set(1, 14, 3, 3, 3, 12, top); },
    walls(z0, z1, t) { set(2, 13, 4, 4, z0, z0, t); set(2, 13, 4, 4, z1, z1, t); set(2, 2, 4, 4, z0, z1, t); set(13, 13, 4, 5, z0, z1, t); },
    tree(x, z, h, leaf) { set(x, x, 4, 3 + h, z, z, T.TRUNK); set(x - 1, x + 1, 4 + h, 4 + h, z, z + 1, leaf); set(x, x, 5 + h, 5 + h, z, z, leaf); }
  });
  return map;
}
