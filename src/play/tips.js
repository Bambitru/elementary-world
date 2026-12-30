// Подсказка по шагам: сначала инструмент, потом место, на третий раз робот проходит этап сам. Показ ничего не засчитывает:
// мир до него лежит в закладке и возвращается, чем бы показ ни кончился
import '../lang.js';
import { wayOf } from './ways.js';
import { recordsOf } from '../score.js';

const LONG = 80 * 60, REST = 75, LOOK = 12; // дольше стольких шагов робот не показывает; сколько ещё смотреть на шар после победы; сколько секунд видны стрелки
export function createTips({ game, screen, input, camera, tools, actor, now = () => performance.now() }) {
  const me = { level: 0, way: null, get on() { return !!run; } }; let run = null, stage = null, fun = false /* в каком режиме шла подсказка: на одном острове их два */, until = 0; const same = () => stage === game.stage && fun === !!game.fun;
  me.may = () => !!game.stage && !!game.stage.pad && !game.racing;
  const found = t => (recordsOf(game.save, game.fun).ways[game.stage.id] || []).includes(t), pick = () => { const id = game.stage.id, list = game.tools.filter(t => wayOf(id, t)); return wayOf(id, list.find(t => !found(t)) || game.tools[0]); }; // сначала то, чего игрок ещё не пробовал. В FUN-режиме материалы и способы свои
  me.ask = () => {
    if (run) return me.stop(); if (!me.may() || game.done()) return; if (!same() || me.way && found(me.way.tool) && pick() !== me.way) { stage = game.stage; fun = !!game.fun; me.level = 0; me.way = pick(); }
    me.level = Math.min(3, me.level + 1); const w = me.way; if (me.level === 1) { screen.point(w.tool); screen.hint(w.take + I18N.t('. Нажмите ещё раз, и я покажу место'), 9000); } else if (me.level === 2) { until = now() + LOOK * 1000; screen.point(w.tool); screen.hint(words(w) + I18N.t('. Ещё раз, и робот пройдёт этап сам'), LOOK * 1000); } else start(w);
  };
  me.spots = () => !run && me.way && same() && me.level === 2 && now() < until ? me.way.at : []; // над чем рисовать стрелки

  const words = w => w.tap && tools.how && tools.how() === 'touch' ? w.tap : w.place; // на планшете клавиш нет
  function start(w) { until = 0; const kept = game.startShow(); run = { kept, stage: game.stage, cam: { ...camera.goal }, tool: tools.id, steps: 0, rest: 0, gen: null }; input.lock(true); Object.assign(camera.goal, game.stage.cam); screen.show(true); screen.hint(words(w), 9000); run.gen = actor.play(w); }
  function finish(say) { const { kept, cam, tool } = run; run = null; actor.drop(); game.endShow(kept); Object.assign(camera.goal, cam); if (game.tools.includes(tool)) tools.choose(tool, true); input.lock(false); screen.show(false); screen.hint(say, 7000); }
  me.stop = () => { me.check(); if (run) finish(I18N.t('Всё стоит так, как было до показа')); };
  me.check = () => { if (run && (game.stage !== run.stage || !game.showing)) { run = null; actor.drop(); input.lock(false); screen.show(false); } }; // ушли на другой этап: возвращать нечего
  me.step = () => { // перед каждым шагом мира
    me.check(); if (!run) return;
    if (game.done()) { if (++run.rest > REST) finish(I18N.t('Вот так. Теперь ваша очередь: всё стоит, как до показа')); return; }
    let end = ++run.steps > LONG; try { end ||= run.gen.next().done && !game.done(); } catch (e) { console.warn('показ:', e.message); end = true; } if (end) return finish(I18N.t('У робота в этот раз не вышло. Попробуйте сами: ') + words(me.way).charAt(0).toLowerCase() + words(me.way).slice(1)); actor.track();
  };
  return me;
}
