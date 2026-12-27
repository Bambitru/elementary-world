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
const sight = w => { const { rec, ...meta } = w.game.meta(); return JSON.stringify([w.bodies.list.map(o => o && [o.kind, o.pinned, ...Object.values(o.rb.translation()).map(v => +v.toFixed(3))]), meta]); };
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

// ---------- запись лучшего прохождения ----------
const STILL = { eye: [0, 9, 0], dir: [0, -1, 0], cam: [0, .8, 18, 8, 3, 8], down: false, start: false, up: false, tool: 'water', slow: false, touch: false };
function steps(w, n) { for (let i = 0; i < n; i++) { w.game.rec.input(STILL); w.game.watch(1 / 60); w.game.rec.frame({ things: w.bodies.list.filter(o => o && !o.fixed).map(o => { const t = o.rb.translation(), q = o.rb.rotation(); return [o.slot, o.kind, [t.x, t.y, t.z, q.x, q.y, q.z, q.w]]; }), mechs: [w.game.mech, w.game.twin] }); } }
function pass(w, spent, before = 30) { w.game.restart(); steps(w, before); w.game.pay('water', spent / w.game.priceOf('water')); const [x0, x1, z0, z1] = w.game.stage.pad; w.bodies.ball.rb.setTranslation({ x: (x0 + x1) / 2, y: 4.8, z: (z0 + z1) / 2 }, true); w.bodies.ball.rb.setLinvel({ x: 0, y: 0, z: 0 }, true); steps(w, 20); assert.ok(w.game.done(), 'не победил'); }
test('лучшее прохождение сохраняется, худшее его не затирает', async () => {
  const w = play('pit'), kept = []; w.game.onTape = (id, t) => { kept.push([id, t.points]); }; assert.equal(w.game.taped(), 0); assert.equal(await w.game.tape('pit'), null); pass(w, 200); assert.equal(w.game.taped(), 800); pass(w, 400); assert.equal(w.game.taped(), 800); pass(w, 100, 50); assert.equal(w.game.taped(), 900); assert.deepEqual(kept, [['pit', 800], ['pit', 900]]); const t = await w.game.tape('pit'); assert.equal(t.points, 900); assert.ok(t.n > 60 && t.n < 70, 'шагов ' + t.n); assert.ok(t.things.length >= 1);
});
test('запись с диска, а если она пропала или испорчена, о ней больше не напоминаем', async () => { const w = play('pit'); pass(w, 200); const good = structuredClone(await w.game.tape('pit')), v = play('pit'); v.game.save.tapes = { pit: 800 }; v.game.fetchTape = async () => good; assert.equal((await v.game.tape('pit')).points, 800); const u = play('pit'); u.game.save.tapes = { pit: 800, lava: 700 }; u.game.fetchTape = async () => ({ v: 1, id: 'pit' }); assert.equal(await u.game.tape('pit'), null); assert.equal(u.game.taped('pit'), 0); assert.equal(u.game.taped('lava'), 700); });
test('в лабиринте, песочнице и во время показа запись не ведётся, после показа идёт дальше', () => { const w = play('pit'); steps(w, 40); assert.equal(w.game.rec.length, 40); w.matter.turned = []; const m = w.game.startShow(); assert.equal(w.game.rec.on, false); steps(w, 5); w.game.endShow(m); assert.ok(w.game.rec.on); assert.equal(w.game.rec.length, 40); steps(w, 3); assert.equal(w.game.rec.length, 43); w.game.load('sandbox'); assert.equal(w.game.rec.on, false); });
test('«Вернуть шар» попадает в запись, а сгоревший шар нет: он вернулся сам', () => { const w = play('lava'); steps(w, 10); w.game.returnBall(); steps(w, 5); w.bodies.ball.rb.setTranslation({ x: 8.5, y: 3.4, z: 8 }, true); w.matter.touch.burn = 20; steps(w, 12); assert.ok(w.heard.includes('burn')); const t = w.game.rec.finish({ points: 1, spent: {}, kicks: 0 }); assert.equal(t.events.filter(e => e[1] === 'return').length, 1); });

// ---------- наряды ----------
function dressed(save) { // игра со своим сохранением и экраном, который всё запоминает
  const said = [], screen = new Proxy({ skins: s => { said.push(['skins', s.skin]); }, newSkins: l => { said.push(['new', ...l.map(k => k.id)]); } }, { get: (o, k) => o[k] || (() => { }) }), cfg = makeConfig(3), bus = createBus(), matter = { zones: [], touch: { burn: 0, grain: 0 }, origin: [0, 0, 0], reset() { }, fill() { }, add() { }, watch() { }, setGround() { }, keep: slot => ({ slot }), recall() { } }, bodies = createBodies({ RAPIER, cfg, bus, spit() { } }), kept = [], game = createGame({ cfg, matter, bodies, draw: any(), camera: any(), screen, bus, save, onSave: s => kept.push(s) }); game.load('pit'); return { game, bodies, matter, said, kept };
}
test('наряд на шаре тот, что выбран: и после «Заново», и на другом этапе, и у видеокарты свой номер', () => {
  const w = dressed({ best: {}, ways: {}, all: true }), mark = () => w.bodies.pack().data[w.bodies.ball.slot * 44 + 19]; assert.equal(w.bodies.skin.id, 'classic'); assert.equal(mark(), 1); assert.equal(w.game.wear('melon'), true); assert.equal(w.bodies.skin.id, 'melon'); assert.equal(mark(), 4); assert.equal(w.kept.at(-1).skin, 'melon'); w.game.restart(); assert.equal(w.bodies.skin.id, 'melon'); w.game.load('lava'); assert.equal(w.bodies.skin.id, 'melon'); assert.equal(mark(), 4);
  assert.equal(w.game.wear('нет такого'), false); assert.equal(w.bodies.skin.id, 'melon'); w.game.openAll(false); assert.equal(w.bodies.skin.id, 'classic', 'закрытый наряд остался на шаре'); assert.equal(w.game.wear('melon'), false);
});
test('победа открывает наряд, и об этом говорят один раз', () => { const w = dressed({ best: {}, ways: {}, all: false }); pass(w, 100); assert.deepEqual(w.game.result.skins.map(k => k.id), ['mandarin']); pass(w, 50); assert.deepEqual(w.game.result.skins, []); assert.ok(!w.said.some(s => s[0] === 'new'), 'о наряде за этап говорит окно победы'); });
test('рекорд лабиринта тоже даёт звёзды и наряды', () => { const w = dressed({ best: {}, ways: {}, all: false }); w.game.quest.onWin({ points: 700, time: 900, backs: 2, gems: 2, all: 15 }); assert.equal(w.kept.at(-1).maze.best.points, 700); assert.equal(w.game.wear('mandarin'), true); });
test('кристалл лабиринта открывает наряд прямо в пути', () => { const w = dressed({ best: { pit: 700 }, ways: {}, all: false }), run = n => ({ part: 3, gems: Array.from({ length: n }, (_, i) => i) }); w.game.kept(run(3)); assert.ok(!w.said.some(s => s[0] === 'new')); w.game.kept(run(4)); assert.deepEqual(w.said.filter(s => s[0] === 'new'), [['new', 'disco']]); w.game.kept(run(1)); assert.equal(w.game.save.gems, 4, 'после «Лабиринт заново» кристаллы забылись'); w.game.kept(run(4)); assert.equal(w.said.filter(s => s[0] === 'new').length, 1); });
