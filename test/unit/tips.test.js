// Подсказка по шагам: инструмент, место, показ. Показ ничего не засчитывает и возвращает мир
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTips } from '../../src/play/tips.js';
import { stageById } from '../../src/stages.js';
import { toolsOf } from '../../src/score.js';

function rig(id = 'pit', ways = {}) {
  const log = [], stage = stageById(id); let won = false; const game = { stage, fun: !!ways.fun, get tools() { return toolsOf(this.stage, this.fun); }, racing: null, showing: null, save: { best: {}, ...(ways.save || { ways }) }, done: () => won, startShow: () => { log.push('start'); game.showing = {}; won = false; return { mark: 1 }; }, endShow: m => { log.push('back' + m.mark); game.showing = null; won = false; } };
  const screen = { hint: t => log.push('say ' + t), point: t => log.push('point ' + t), show: on => log.push('show ' + on), said: () => log.filter(t => t.startsWith('say ')).at(-1) }, input = { lock: on => log.push('lock ' + on) }, camera = { goal: { yaw: 1, pitch: .5, dist: 9, tx: 1, ty: 2, tz: 3 } }, tools = { id: 'sand', choose: t => { tools.id = t; } };
  let script = function* () { for (let i = 0; i < 5; i++) yield; won = true; }; const actor = { play: w => { log.push('play ' + w.tool); return script(w); }, track() { }, drop() { } }, tips = createTips({ game, screen, input, camera, tools, actor }); return { tips, game, log, screen, camera, tools, set script(f) { script = f; }, until(n = 6000) { let k = 0; while (tips.on && k < n) { tips.step(); k++; } return k; } };
}
test('три ступени: инструмент, место, робот. После показа всё как было', () => {
  const r = rig(); r.tips.ask(); assert.match(r.screen.said(), /[Вв]озьмите воду/); assert.ok(r.log.includes('point water')); assert.equal(r.tips.spots().length, 0); r.tips.ask(); assert.match(r.screen.said(), /яму/); assert.ok(r.tips.spots().length >= 1); r.tips.ask(); assert.ok(r.tips.on); assert.deepEqual(r.log.filter(t => !t.startsWith('say')).slice(-4), ['start', 'lock true', 'show true', 'play water']); r.camera.goal.yaw = 7; const n = r.until(); assert.ok(n > 40 && n < 200, `после победы ещё секунду видно шар на площадке: ${n}`); assert.ok(!r.tips.on); assert.ok(r.log.includes('back1') && r.log.includes('lock false') && r.log.includes('show false')); assert.equal(r.camera.goal.yaw, 1); assert.equal(r.tools.id, 'sand'); assert.match(r.screen.said(), /[Тт]еперь/);
  r.tips.ask(); assert.ok(r.tips.on, 'ещё раз: показ повторяется');
});
test('предлагает способ, которого игрок ещё не нашёл, а на новом этапе начинает сначала', () => { const r = rig('pit', { pit: ['water'] }); r.tips.ask(); assert.ok(r.log.includes('point sand')); r.tips.ask(); r.game.stage = stageById('ice'); r.tips.ask(); assert.ok(r.log.includes('point fire')); r.tips.ask(); r.game.save.ways.ice = ['fire']; r.tips.ask(); assert.ok(r.log.includes('point hammer'), 'нашёл этот способ сам: подсказываем другой'); });
test('показ можно прервать, и он не бывает бесконечным', () => { const r = rig(); for (let i = 0; i < 3; i++) r.tips.ask(); r.tips.step(); r.tips.ask(); assert.ok(!r.tips.on); assert.ok(r.log.includes('back1')); r.script = function* () { while (true) yield; }; r.tips.ask(); const n = r.until(9000); assert.ok(n < 5400, String(n)); assert.match(r.screen.said(), /не вышло/); });
test('робот споткнулся: мир возвращается, а игра говорит честно', () => { const r = rig(); for (let i = 0; i < 2; i++) r.tips.ask(); r.script = function* () { yield; throw new Error('бочка не взорвалась'); }; r.tips.ask(); r.until(); assert.ok(r.log.includes('back1')); assert.match(r.screen.said(), /не вышло/); });
test('в стране, лабиринте, гонке и после победы подсказок нет', () => { for (const id of ['sandbox', 'maze']) { const r = rig(id); r.tips.ask(); assert.equal(r.log.length, 0, id); assert.equal(r.tips.may(), false); } const r = rig(); r.game.racing = {}; r.tips.ask(); assert.equal(r.log.length, 0); });
test('во время показа перешли на другой этап: робот бросает дело, а новый этап не портит', () => { const r = rig(); for (let i = 0; i < 3; i++) r.tips.ask(); r.tips.step(); r.game.stage = stageById('ice'); r.game.showing = null; r.tips.check(); /* игра может стоять на паузе, шагов нет */ assert.ok(!r.tips.on); assert.ok(!r.log.includes('back1')); assert.ok(r.log.includes('lock false') && r.log.includes('show false')); });
test('в FUN-режиме подсказка говорит только о его материалах, и найденное в обычном режиме не считается', () => {
  const first = (fun, ways = {}) => { const r = rig('pit', { fun, save: { all: true, ways: { pit: ['water'] }, fun: { on: fun, best: {}, ways } } }); r.tips.ask(); return r.screen.said(); };
  assert.match(first(true), /лаву/); assert.match(first(true, { pit: ['lava'] }), /камень/); assert.match(first(true, { pit: ['lava', 'stone'] }), /лаву/, 'нашёл всё: снова первый'); assert.match(first(false, { pit: ['lava'] }), /песок/);
});
test('на том же этапе сменили режим: подсказка начинает сначала и говорит о новых материалах', () => {
  const r = rig('pit', { fun: false, save: { all: true, ways: {}, fun: { best: {}, ways: {} } } }); r.tips.ask(); r.tips.ask(); assert.ok(r.tips.spots().length); r.game.fun = true; assert.equal(r.tips.spots().length, 0, 'стрелки прежнего режима остались'); r.tips.ask(); assert.match(r.screen.said(), /лаву/); assert.equal(r.tips.level, 1);
});
