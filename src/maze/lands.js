// Земли лабиринта: краски, свет, что шар находит и как быстро катится
import '../lang.js';
import { T } from '../stages/blocks.js';
import { P } from '../world/paint.js';

export const LANDS = [
  { id: 'garden', name: I18N.t('Сад'), at: [1, 2], y: 20, light: 'garden', floor: T.GRASS, soil: T.DIRT, deep: P.ROCK, wall: P.HEDGE, trim: P.PATH, stone: T.STONE, lock: P.LOCK1, key: 'bronze' },
  { id: 'desert', name: I18N.t('Пустыня'), at: [11, 1], y: 24, light: 'dunes', floor: T.DUNE, soil: T.SANDSTONE, deep: P.CLAY, wall: T.SANDSTONE, trim: P.CREAM, stone: T.SANDSTONE, lock: P.LOCK2, key: 'gold' },
  { id: 'swamp', name: I18N.t('Болото'), at: [11, 7], y: 16, light: 'swamp', floor: P.BOG, soil: T.DIRT, deep: P.ROCK, wall: P.TIMBER, trim: P.WOOD, stone: P.ROCK, lock: P.LOCK3, key: 'emerald' },
  { id: 'frost', name: I18N.t('Лёд'), at: [1, 7], y: 30, light: 'frost', floor: T.SNOW, soil: T.FROST, deep: P.ROCK, wall: T.FROST, trim: P.FIRN, stone: T.FROST, lock: P.LOCK4, key: 'sapphire' },
  { id: 'volcano', name: I18N.t('Вулкан'), at: [1, 13], y: 22, light: 'ember', floor: T.ASH, soil: P.BASALT, deep: P.BASALT, wall: P.BASALT, trim: P.PAVING, stone: P.BASALT, lock: P.LOCK5, key: 'ruby' },
  { id: 'moon', name: I18N.t('Луна'), at: [12, 14], y: 58, light: 'space', floor: P.LUNAR, soil: P.LUNARROCK, deep: P.LUNARROCK, wall: P.LUNARROCK, trim: P.CONCRETE, stone: P.CONCRETE, lock: P.LOCK6, key: 'star', gravity: 4, pitch: .42 }
];
// Всё, что можно найти. kind: element даёт инструмент, skill умение, key открывает дверь, gem идёт в счёт
export const THINGS = {
  water: { kind: 'element', name: I18N.t('Вода'), about: I18N.t('Держите кнопку мыши и лейте. Вода поднимает шар и давит на плиты'), color: [.25, .6, 1, 1] },
  sand: { kind: 'element', name: I18N.t('Песок'), about: I18N.t('Насыпьте горку, и шар закатится выше. Песок гасит лаву и держит в трясине'), color: [1, .82, .4, 1] },
  fire: { kind: 'element', name: I18N.t('Огонь'), about: I18N.t('Жжёт колючки, плавит лёд и превращает воду в пар'), color: [1, .5, .12, 1] },
  cold: { kind: 'element', name: I18N.t('Мороз'), about: I18N.t('Замораживает воду и остужает лаву'), color: [.6, .92, 1, 1] },
  powder: { kind: 'element', name: I18N.t('Порох'), about: I18N.t('Насыпьте дорожку к бочке и подожгите её огнём издалека'), color: [.5, .5, .58, 1] },
  stone: { kind: 'element', name: I18N.t('Камень'), about: I18N.t('Щёлкните, и появится камень. Он тяжёлый и держит шар'), color: [.75, .77, .82, 1] },
  speed: { kind: 'skill', name: I18N.t('Быстрее'), about: I18N.t('Шар катится заметно быстрее'), color: [1, .85, .3, 1] },
  jump: { kind: 'skill', name: I18N.t('Прыжок'), about: I18N.t('Пробел: шар прыгает на блок вверх и через ямы'), color: [.5, 1, .45, 1] },
  spikes: { kind: 'skill', name: I18N.t('Шипы'), about: I18N.t('Шар больше не скользит по льду'), color: [.8, .9, 1, 1] },
  dash: { kind: 'skill', name: I18N.t('Рывок'), about: I18N.t('Коротко нажмите Shift, и шар выстрелит вперёд. В прыжке тоже: так перелетают широкие провалы'), color: [1, .45, .3, 1] },
  hover: { kind: 'skill', name: I18N.t('Струя пара'), about: I18N.t('Держите пробел в воздухе, и шар полетит'), color: [.9, .95, 1, 1] },
  bronze: { kind: 'key', name: I18N.t('Бронзовый ключ'), color: [.85, .52, .26, 1] }, gold: { kind: 'key', name: I18N.t('Золотой ключ'), color: [1, .8, .2, 1] }, emerald: { kind: 'key', name: I18N.t('Изумрудный ключ'), color: [.15, .85, .5, 1] },
  sapphire: { kind: 'key', name: I18N.t('Сапфировый ключ'), color: [.25, .55, 1, 1] }, ruby: { kind: 'key', name: I18N.t('Рубиновый ключ'), color: [1, .2, .38, 1] },
  gem: { kind: 'gem', name: I18N.t('Кристалл'), color: [.75, .45, 1, 1] }, star: { kind: 'end', name: I18N.t('Звезда'), color: [1, .9, .35, 1] }
};
export const KEYS = ['bronze', 'gold', 'emerald', 'sapphire', 'ruby'], SPEED = [2.7, 3.6, 4.4, 5.2, 6]; // блоков в секунду, с каждым «Быстрее» следующая
