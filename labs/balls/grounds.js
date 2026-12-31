// Десять площадок. Длины в блоках, как в игре: верх обычной земли на высоте 4, шар полтора блока в поперечнике.
// set(x0, x1, y0, y1, z0, z1, вид): заполнить блоками включительно. pad: [x0, x1, z0, z1, высота]; way: куда целиться роботу по очереди; arc: чем робот толкает
export const K = { GRASS: 1, DIRT: 2, STONE: 3, PAD: 4, JUMP: 5, BUMP: 6, PLANK: 7, SAND: 8, SNOW: 9, GLASS: 10, HAY: 11 };
export const SIZE = [18, 14, 16];
const isle = (set, x0, x1, z0, z1, top = K.GRASS, h = 4, soil = K.DIRT) => { set(x0, x1, h - 1, h - 1, z0, z1, top); set(x0, x1, h - 2, h - 2, z0, z1, soil); if (x1 - x0 > 2 && z1 - z0 > 2) set(x0 + 1, x1 - 1, h - 3, h - 3, z0 + 1, z1 - 1, K.STONE); };
const fence = (set, x0, x1, z0, z1, y0, y1, t) => { set(x0, x1, y0, y1, z0, z0, t); set(x0, x1, y0, y1, z1, z1, t); set(x0, x0, y0, y1, z0, z1, t); set(x1, x1, y0, y1, z0, z1, t); };

export const GROUNDS = [
  { id: 'lawn', name: 'Лужайка', hint: 'Потяните шар в нужную сторону и отпустите', ball: [3.5, 4.76, 8], pad: [13, 16, 6, 10, 4], arc: 'any',
    ground(set) { isle(set, 1, 16, 2, 13); fence(set, 1, 16, 2, 13, 4, 4, K.STONE); set(16, 16, 4, 4, 2, 13, K.HAY); set(13, 15, 3, 3, 6, 9, K.PAD); } },
  { id: 'stairs', name: 'Лестница', hint: 'Столкните шар вниз по ступенькам', ball: [2.5, 10.76, 8], pad: [14, 17, 5, 11, 4], arc: 'any',
    ground(set) { [[1, 3, 10], [4, 5, 9], [6, 7, 8], [8, 9, 7], [10, 11, 6], [12, 13, 5], [14, 16, 4]].forEach(([a, b, h]) => { set(a, b, 1, h - 2, 5, 10, K.DIRT); set(a, b, h - 1, h - 1, 5, 10, h === 4 ? K.PAD : K.SAND); set(a, b, 1, h, 4, 4, K.STONE); set(a, b, 1, h, 11, 11, K.STONE); }); set(17, 17, 1, 6, 4, 11, K.HAY); } },
  { id: 'gap', name: 'Пропасть', hint: 'Перепрыгните: бросайте навесом', ball: [4.6, 4.76, 8], pad: [13, 16, 5, 11, 4], arc: 'lob',
    ground(set) { isle(set, 1, 6, 4, 11); isle(set, 10, 16, 4, 11); set(13, 15, 3, 3, 5, 10, K.PAD); set(16, 16, 4, 6, 4, 11, K.HAY); set(1, 1, 4, 4, 4, 11, K.STONE); } },
  { id: 'tramp', name: 'Батут', hint: 'Попадите на синий батут и взлетите на уступ', ball: [3, 4.76, 8], pad: [12, 15, 5, 11, 7], arc: 'lob', way: [[7.5, 8]],
    ground(set) { isle(set, 1, 9, 4, 11, K.SNOW); set(6, 8, 3, 3, 6, 9, K.JUMP); set(10, 16, 1, 5, 4, 11, K.STONE); set(10, 16, 6, 6, 4, 11, K.SNOW); set(12, 14, 6, 6, 5, 10, K.PAD); set(16, 16, 7, 10, 4, 11, K.GLASS); set(1, 1, 4, 4, 4, 11, K.STONE); set(1, 16, 4, 4, 3, 3, K.STONE); set(1, 16, 4, 4, 12, 12, K.STONE); } },
  { id: 'bank', name: 'Рикошет', hint: 'Прямо нельзя: ударьте шар об стену', ball: [3.5, 4.76, 10.5], pad: [12, 16, 8, 13, 4], arc: 'flat', way: [[8.5, 3.75]],
    ground(set) { isle(set, 1, 16, 2, 13, K.PLANK); fence(set, 1, 16, 2, 13, 4, 6, K.STONE); set(8, 8, 4, 6, 6, 12, K.STONE); set(12, 15, 3, 3, 8, 12, K.PAD); } },
  { id: 'pinball', name: 'Пинбол', hint: 'Красные столбы отбивают шар сильнее', ball: [2.9, 4.76, 8], pad: [14, 16, 5, 11, 4], arc: 'flat',
    ground(set) { isle(set, 1, 16, 2, 13, K.PLANK); fence(set, 1, 16, 2, 13, 4, 6, K.STONE); set(14, 15, 3, 3, 5, 10, K.PAD); for (const [x, z] of [[6, 4], [6, 8], [6, 11], [9, 6], [9, 10], [12, 4], [12, 8], [12, 11]]) set(x, x, 4, 5, z, z, K.BUMP); } },
  { id: 'pins', name: 'Кегли', hint: 'Сбейте все кегли', ball: [3, 4.76, 8], pad: null, arc: 'flat', way: [[11, 8]],
    ground(set) { isle(set, 1, 16, 4, 11, K.PLANK); fence(set, 1, 16, 4, 11, 4, 4, K.STONE); }, bodies: [[10, 8], [11.2, 7.3], [11.2, 8.7], [12.4, 6.6], [12.4, 8], [12.4, 9.4]].map(([x, z]) => ['pin', x, 4.71, z]) },
  { id: 'crates', name: 'Ящики', hint: 'Пробейте стену из ящиков или перелетите её', ball: [3, 4.76, 8], pad: [13, 16, 5, 11, 4], arc: 'any',
    ground(set) { isle(set, 1, 16, 4, 11); fence(set, 1, 16, 4, 11, 4, 5, K.STONE); set(13, 15, 3, 3, 5, 10, K.PAD); }, bodies: [0, 1].flatMap(y => [0, 1, 2, 3, 4, 5].map(i => ['crate', 9, 4.5 + y * 1.001, 5.5 + i])) },
  { id: 'basket', name: 'Корзина', hint: 'Забросьте шар в корзину. Можно от щита', ball: [3.5, 4.76, 8], pad: [9, 12, 6, 10, 4], arc: 'lob', way: [[10.6, 8]],
    ground(set) { isle(set, 1, 16, 2, 13, K.PLANK); fence(set, 1, 16, 2, 13, 4, 4, K.STONE); fence(set, 8, 12, 5, 10, 4, 4, K.BUMP); set(9, 11, 3, 3, 6, 9, K.PAD); set(12, 12, 4, 8, 5, 10, K.GLASS); } },
  { id: 'hops', name: 'Островки', hint: 'Скачите с островка на островок', ball: [2.5, 4.76, 8], pad: [14, 17, 6, 10, 4], arc: 'lob', way: [[7.5, 8], [11.7, 8], [15.5, 8]],
    ground(set) { isle(set, 1, 4, 6, 9); isle(set, 6, 8, 6, 9, K.SAND); isle(set, 10, 12, 6, 9, K.SNOW); isle(set, 14, 16, 6, 9, K.PAD); } },
];
