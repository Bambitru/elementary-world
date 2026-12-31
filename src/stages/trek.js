// Поход: вид сверху, шар едет туда, куда щёлкнули, а другой кнопкой игрок творит вещества. Мир строит trek/plan.js, ход ведёт trek/trek.js
import '../lang.js';
export const TREK = {
  id: 'trek', n: 0, name: I18N.t('Поход'), theme: 0, world: 'trek', light: 'garden', tools: ['water', 'sand', 'fire', 'stone'], price: {}, gives: [], hint: '', ball: [21, 20.76, 24], pad: null, trap: null, kick: { max: 0, up: 0 }, help: () => '', bodies: [], fills: [],
  cam: { yaw: -1.22, pitch: .93, dist: 17, tx: 21, ty: 21, tz: 24 }
};
