// Этапы и песочница. Новый этап это одно описание в списке, движок менять не нужно.
// Длины в блоках. price: цена блока вещества, взятого рукой предмета, удара молота, секунды огня или мороза.
// pad: площадка [x0, x1, z0, z1]; trap: место, где шар может застрять; back: куда ставить возвращённый шар;
// pour: высота и коридор, в котором льётся струя, чтобы не промахнуться мимо дорожки; top: откуда она падает; r: её радиус. theme: 0 день, 1 вулкан, 2 зима
// top: высота, на которой лежит площадка; mech: кнопка, ворота, поршень, колесо или пушка, см. play/mech.js; twin: второй механизм; power: на этапе есть ток; gear: вентиляторы, магниты, насосы и гейзеры, см. play/gear.js; rides: шар стоит на поршне; light: свет в красивой графике
import { FIRST } from './stages/first.js';
import { SECOND } from './stages/second.js';
import { THIRD } from './stages/third.js';
import { FOURTH } from './stages/fourth.js';
import { FIFTH } from './stages/fifth.js';
import { SANDBOX } from './stages/sandbox.js';
import { MAZE } from './stages/maze.js';
import { TREK } from './stages/trek.js';
import { EXTRA } from './stages/extra.js';

export { MAZE, SANDBOX, TREK };
export { T, groundOf } from './stages/blocks.js';
export const STAGES = [...FIRST, ...SECOND, ...THIRD, ...FOURTH, ...FIFTH].map(s => ({ ...s, ...EXTRA[s.id] })); // fun: материалы FUN-режима; ghost и haunt: бывает ли фантомная звезда в обычном и в FUN-режиме
export const stageById = id => id === SANDBOX.id ? SANDBOX : id === MAZE.id ? MAZE : id === TREK.id ? TREK : STAGES.find(s => s.id === id) || STAGES[0];
