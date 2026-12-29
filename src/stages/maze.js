// Лабиринт: шестнадцатый этап, вид от третьего лица. Сам мир строит maze/plan.js, ход ведёт maze/quest.js
import '../lang.js';
export const MAZE = {
  id: 'maze', n: 16, name: I18N.t('Лабиринт'), theme: 0, world: 'maze', light: 'garden', tools: ['water'], price: {}, gives: [], hint: '', ball: [17.6, 20.8, 40.5], pad: null, trap: null, kick: { max: 0, up: 0 }, help: () => '', bodies: [], fills: [],
  cam: { yaw: -Math.PI / 2, pitch: .66, dist: 10.5, tx: 17.6, ty: 21, tz: 40.5 }
};
