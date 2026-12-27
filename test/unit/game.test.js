// Ход этапа: шар возвращается, сгорает, улетает. Предметы настоящие, вещества и экран понарошку
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { DT, makeConfig } from '../../src/config.js';
import { createBus } from '../../src/bus.js';
import { createBodies } from '../../src/engine/bodies.js';
import { createGame } from '../../src/play/game.js';
import { STAGES } from '../../src/stages.js';
import { createCamera } from '../../src/view/camera.js';
import { walker } from './walker.js';

before(async () => { const w = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = w; });
const any = () => new Proxy({}, { get: (o, k) => o[k] || (() => { }) }); // экран, камера и картинка: принимают всё, ничего не делают
function play(id) {
  const cfg = makeConfig(3), bus = createBus(), heard = [], matter = { zones: [], touch: { burn: 0, grain: 0 }, origin: [0, 0, 0], reset() { }, fill() { }, add() { }, watch() { }, setGround() { }, kept: [], keep(slot) { this.kept.push(slot); return { slot, n: this.kept.length }; }, recall(m) { this.recalled = m; } }; bus.on('*', e => heard.push(e.type));
  const bodies = createBodies({ RAPIER, cfg, bus, spit() { } }), game = createGame({ cfg, matter, bodies, draw: any(), camera: any(), screen: any(), bus, save: { best: {}, ways: {}, all: true } }); game.load(id); return { game, bodies, matter, heard, at: () => { const t = bodies.ball.rb.translation(); return [t.x, t.y, t.z]; } };
}
const near = (a, b, r = .5) => Math.hypot(...a.map((v, i) => v - b[i])) < r;

test('«Вернуть шар» ставит его на начало этапа и останавливает', () => {
  for (const s of STAGES) { const w = play(s.id), home = s.back || s.ball; w.bodies.ball.rb.setTranslation({ x: 9, y: 9, z: 9 }, true); w.bodies.ball.rb.setLinvel({ x: 5, y: 1, z: 0 }, true); w.game.returnBall(); assert.ok(near(w.at(), home, .6), `${s.id}: шар в ${w.at()}, а должен быть в ${home}`); const v = w.bodies.ball.rb.linvel(); assert.equal(Math.hypot(v.x, v.y, v.z), 0); }
});
test('шар в лаве сгорает, и появляется новый на начале', () => { const w = play('lava'), s = w.game.stage; w.bodies.ball.rb.setTranslation({ x: 8.5, y: 3.4, z: 8 }, true); w.matter.touch.burn = 20; for (let i = 0; i < 12; i++) w.game.watch(1 / 60); assert.ok(w.heard.includes('burn')); assert.ok(near(w.at(), s.back || s.ball, .6), 'шар остался в ' + w.at()); });
test('шар, улетевший с острова, снова на начале', () => { const w = play('pit'), s = w.game.stage; w.bodies.ball.rb.setTranslation({ x: 20, y: -5, z: 8 }, true); assert.equal(w.bodies.step(1 / 60), true); w.game.lostBall(); assert.ok(near(w.at(), s.back || s.ball, .6)); assert.ok(!w.bodies.step(1 / 60)); });
test('двое в песочнице: каждый копает свою страну, а шар прилетает к своей камере', () => {
  const sit = () => { const w = walker({ RAPIER, makeConfig, createBus, createBodies, createCamera, createGame, DT }); w.game.load('sandbox'); return w; }, a = sit(), b = sit(); assert.notEqual(a.game.land, b.game.land); const x = 150, z = 288, y = a.game.land.top(x, z), was = b.game.land.at(x, y, z); assert.ok(was); a.game.dig.edit([[x, y, z, 0]]); assert.equal(a.game.land.at(x, y, z), 0); assert.equal(b.game.land.at(x, y, z), was, 'второму тоже выкопало яму');
  Object.assign(a.camera.goal, { tx: 150, tz: 290 }); a.game.returnBall(); const t = a.bodies.ball.rb.translation(); assert.ok(Math.hypot(t.x - 150, t.z - 290) < 8, `шар у ${t.x.toFixed(0)}, ${t.z.toFixed(0)}`);
});
test('«Заново» на каждом этапе собирает его точно таким же: ни двойников, ни открытых ворот', () => {
  for (const st of STAGES) { const w = play(st.id), look = () => { const c = {}; for (const o of w.bodies.list) if (o) c[o.kind + (o.pinned ? '*' : '')] = (c[o.kind + (o.pinned ? '*' : '')] || 0) + 1; return JSON.stringify([Object.entries(c).sort(), w.game.mech.meta(), w.at().map(v => +v.toFixed(2)), w.game.kicks, w.game.points()]); }, was = look();
    if (st.mech) { w.matter.zones = [{ steam: 9, weight: 9, liquid: 9, hot: 0 }]; for (let i = 0; i < 90; i++) { w.game.mech.step(1 / 60); w.bodies.step(1 / 60); } w.matter.zones = []; } w.game.kicks = 3; w.game.restart(); assert.equal(look(), was, st.id); }
});
const sight = w => JSON.stringify([w.bodies.list.map(o => o && [o.kind, o.pinned, ...Object.values(o.rb.translation()).map(v => +v.toFixed(3))]), w.game.meta()]);
test('«Вернуть» после «Заново» ставит всё на те же места: предметы, счёт, ворота', () => {
  for (const id of ['plate', 'domino', 'lock', 'mill']) { const w = play(id), was = sight(w); assert.equal(w.game.undoRestart(), false, 'возвращать нечего'); w.game.kicks = 2; w.game.pay(w.game.stage.tools[0], 1); const o = w.bodies.list.find(o => o && !o.fixed && !o.isBall && !o.pinned); if (o) o.rb.setTranslation({ x: 9, y: 6, z: 3 }, true); w.matter.zones = [{ steam: 9, weight: 9, liquid: 9, hot: 0, power: 9 }]; for (let i = 0; i < 60; i++) { w.game.machines(1 / 60); w.bodies.step(1 / 60); } w.matter.zones = []; const built = sight(w); assert.notEqual(built, was);
    w.game.restart(); assert.equal(sight(w), was, id); assert.ok(w.game.undo && w.game.undo.left === 10); assert.equal(w.game.undoRestart(), true); assert.equal(sight(w), built, id + ': вернулось не то'); assert.equal(w.matter.recalled.slot, 0); assert.equal(w.game.undo, null); }
});
test('второе «Заново» подряд закладку не портит, а после нового толчка она другая', () => {
  const w = play('plate'), hit = n => { w.game.kicks = n; w.game.touched = true; }; hit(3); w.game.restart(); w.game.tickUndo(6); w.game.restart(); assert.equal(w.game.undo.left, 10, 'время пошло заново'); assert.equal(w.matter.kept.length, 1, 'пустой этап записали поверх построенного'); w.game.undoRestart(); assert.equal(w.game.kicks, 3); w.game.restart(); hit(1); w.game.restart(); w.game.undoRestart(); assert.equal(w.game.kicks, 1);
});
test('закладка живёт десять секунд и пропадает на другом этапе, после победы и в гонке', () => {
  const w = play('plate'), again = () => { w.game.touched = true; w.game.restart(); }; again(); w.game.tickUndo(9.5); assert.ok(w.game.undo); w.game.tickUndo(.6); assert.equal(w.game.undo, null); assert.equal(w.game.undoRestart(), false); again(); w.game.load('pit'); assert.equal(w.game.undo, null); w.game.won = 99; again(); assert.equal(w.game.undo, null, 'после победы возвращать нечего'); w.game.enter(w.game.stage, { kind: 'stage', id: 'pit' }); again(); assert.equal(w.game.undo, null, 'в гонке закладки нет');
});
test('в стране «Вернуть» возвращает и раскопанное, и поставленное', () => {
  const w = walker({ RAPIER, makeConfig, createBus, createBodies, createCamera, createGame, DT }); w.game.load('sandbox'); const x = 150, z = 288, y = w.game.land.top(x, z), was = w.game.land.at(x, y, z); w.game.dig.edit([[x, y, z, 0]]); w.bodies.make('stone', 150, y + 3, 290); const n = w.bodies.list.filter(Boolean).length; w.game.touched = true;
  w.game.restart(); assert.equal(w.game.land.at(x, y, z), was); assert.ok(w.bodies.list.filter(Boolean).length < n); assert.ok(w.game.undoRestart()); assert.equal(w.game.land.at(x, y, z), 0); assert.equal(w.bodies.list.filter(Boolean).length, n);
});
