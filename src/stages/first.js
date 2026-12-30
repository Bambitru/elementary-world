// Этапы 1–5: первый выпуск
import '../lang.js';
import { CAM, KICK, T, row } from './blocks.js';

export const FIRST = [
  {
    id: 'pit', grit: true, n: 1, name: I18N.t('Яма'), theme: 0, tools: ['water', 'sand'], price: { water: 15, sand: 25 }, gives: ['water', 'sand'],
    hint: I18N.t('Докатите шар до жёлтой площадки: потяните его и отпустите'),
    ball: [4.2, 4.76, 8], pad: [10.7, 13, 6, 10], trap: [7, 10, 6, 10], cam: CAM, kick: KICK, pour: { y: 4, x: [4, 12], z: [6.95, 9.05] },
    help: s => s.poured.sand > s.poured.water ? I18N.t('Тяните шар: из песка он выпрыгивает. Или нажмите «Вернуть шар»') : s.wet ? I18N.t('Шар плывёт. Подлейте воды до края и тяните его к жёлтой площадке') : I18N.t('Шар в яме. Залейте её водой, и он всплывёт'),
    ground(g) { g.base(T.GRASS, T.DIRT); g.set(7, 9, 3, 3, 6, 9, 0); g.walls(5, 10, T.STONE); g.set(11, 12, 3, 3, 6, 9, T.PAD); g.tree(3, 3, 2, T.LEAF); g.tree(12, 3, 1, T.LEAF); },
    bodies: [], fills: []
  },
  {
    id: 'rubble', n: 2, name: I18N.t('Завал'), theme: 0, tools: ['hand', 'hammer'], price: { hand: 40, hammer: 12 }, gives: ['hand', 'hammer', 'stone'],
    hint: I18N.t('Проход завален камнями. Растащите их рукой или разбейте молотом'),
    ball: [4.2, 4.76, 8.4], pad: [10.7, 13, 6, 10], trap: null, cam: CAM, kick: KICK, help: () => '',
    ground(g) { g.base(T.GRASS, T.DIRT); g.walls(5, 10, T.SANDSTONE); g.set(7, 7, 4, 5, 5, 6, T.SANDSTONE); g.set(11, 12, 3, 3, 6, 9, T.PAD); g.tree(4, 3, 1, T.LEAF); g.tree(11, 3, 2, T.LEAF); },
    bodies: row('stone', 7.5, [7.5, 8.5, 9.5]), fills: []
  },
  {
    id: 'well', n: 3, name: I18N.t('Колодец'), theme: 0, tools: ['water', 'sand'], price: { water: 7, sand: 12 }, gives: ['crate'],
    hint: I18N.t('Шар на дне колодца. Поднимите его водой или насыпьте горку'),
    ball: [4.6, 2.76, 7.5], pad: [10.7, 13, 6, 9], trap: [3, 8, 6, 9], cam: { yaw: -.36, pitch: .98, dist: 18.5, tx: 7.9, ty: 3.0, tz: 7.6 }, kick: { max: 9.6, up: .10 }, pour: { y: 3, x: [3.9, 12], z: [6.9, 8.1] },
    help: s => s.y < 3.4 ? I18N.t('Лейте воду, и шар поднимется вместе с ней. Или насыпьте песок горкой к краю') : '',
    ground(g) { g.base(T.GRASS, T.DIRT); g.set(3, 7, 2, 3, 6, 8, 0); g.walls(5, 9, T.STONE); g.set(11, 12, 3, 3, 6, 8, T.PAD); g.tree(4, 3, 1, T.LEAF); g.tree(12, 3, 2, T.LEAF); },
    bodies: [], fills: []
  },
  {
    id: 'lava', n: 4, name: I18N.t('Лава'), theme: 1, tools: ['cold', 'water', 'sand'], price: { cold: 80, water: 11, sand: 26 }, gives: ['cold', 'lava'],
    hint: I18N.t('В лаве шар сгорит. Остудите её морозом или водой, а можно засыпать песком'),
    ball: [4.2, 4.76, 8], pad: [10.7, 13, 6, 10], trap: [7, 10, 6, 10], cam: CAM, kick: KICK, pour: { y: 4, x: [4, 12], z: [6.95, 9.05] }, help: () => '',
    ground(g) {
      g.base(T.ASH, T.ASH); g.set(7, 9, 3, 3, 6, 9, 0); g.set(7, 9, 2, 2, 6, 9, T.MAGMA); g.walls(5, 10, T.STONE); g.set(11, 12, 3, 3, 6, 9, T.PAD);
      g.set(2, 4, 4, 4, 3, 3, T.ASH); g.set(3, 3, 5, 5, 3, 3, T.ASH); g.set(11, 13, 4, 5, 3, 3, T.ASH); g.set(12, 12, 6, 6, 3, 3, T.ASH);
    },
    bodies: [], fills: [[[7, 3, 6, 10, 3.92, 10], 'lava', 1230]]
  },
  {
    id: 'ice', n: 5, name: I18N.t('Лёд'), theme: 2, tools: ['fire', 'hammer'], price: { fire: 50, hammer: 13 }, gives: ['fire', 'ice'],
    hint: I18N.t('Ледяная стена. Прожгите в ней ход для шара огнём или пробейте молотом: свод удержится сам'),
    ball: [4.2, 4.76, 8.4], pad: [10.7, 13, 6, 10], trap: null, cam: CAM, kick: KICK, help: () => '',
    ground(g) { g.base(T.SNOW, T.DIRT); g.walls(5, 10, T.FROST); g.set(7, 7, 4, 5, 5, 6, T.FROST); g.set(11, 12, 3, 3, 6, 9, T.PAD); g.tree(3, 3, 2, T.SPRUCE); g.tree(12, 3, 1, T.SPRUCE); },
    bodies: row('ice', 7.5, [7.5, 8.5, 9.5], { pinned: true, together: 'frozen' }), fills: []
  }
];
