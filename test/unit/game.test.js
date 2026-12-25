// Ход этапа: шар возвращается, сгорает, улетает. Предметы настоящие, вещества и экран понарошку
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { makeConfig } from '../../src/config.js';
import { createBus } from '../../src/bus.js';
import { createBodies } from '../../src/engine/bodies.js';
import { createGame } from '../../src/play/game.js';
import { STAGES } from '../../src/stages.js';

before(async () => { const w = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = w; });
const any = () => new Proxy({}, { get: (o, k) => o[k] || (() => { }) }); // экран, камера и картинка: принимают всё, ничего не делают
function play(id) {
  const cfg = makeConfig(3), bus = createBus(), heard = [], matter = { zones: [], touch: { burn: 0, grain: 0 }, origin: [0, 0, 0], reset() { }, fill() { }, add() { }, watch() { }, setGround() { } }; bus.on('*', e => heard.push(e.type));
  const bodies = createBodies({ RAPIER, cfg, bus, spit() { } }), game = createGame({ cfg, matter, bodies, draw: any(), camera: any(), screen: any(), bus, save: { best: {}, all: true } }); game.load(id); return { game, bodies, matter, heard, at: () => { const t = bodies.ball.rb.translation(); return [t.x, t.y, t.z]; } };
}
const near = (a, b, r = .5) => Math.hypot(...a.map((v, i) => v - b[i])) < r;

test('«Вернуть шар» ставит его на начало этапа и останавливает', () => {
  for (const s of STAGES) { const w = play(s.id), home = s.back || s.ball; w.bodies.ball.rb.setTranslation({ x: 9, y: 9, z: 9 }, true); w.bodies.ball.rb.setLinvel({ x: 5, y: 1, z: 0 }, true); w.game.returnBall(); assert.ok(near(w.at(), home, .6), `${s.id}: шар в ${w.at()}, а должен быть в ${home}`); const v = w.bodies.ball.rb.linvel(); assert.equal(Math.hypot(v.x, v.y, v.z), 0); }
});
test('шар в лаве сгорает, и появляется новый на начале', () => { const w = play('lava'), s = w.game.stage; w.bodies.ball.rb.setTranslation({ x: 8.5, y: 3.4, z: 8 }, true); w.matter.touch.burn = 20; for (let i = 0; i < 12; i++) w.game.watch(1 / 60); assert.ok(w.heard.includes('burn')); assert.ok(near(w.at(), s.back || s.ball, .6), 'шар остался в ' + w.at()); });
test('шар, улетевший с острова, снова на начале', () => { const w = play('pit'), s = w.game.stage; w.bodies.ball.rb.setTranslation({ x: 20, y: -5, z: 8 }, true); assert.equal(w.bodies.step(1 / 60), true); w.game.lostBall(); assert.ok(near(w.at(), s.back || s.ball, .6)); assert.ok(!w.bodies.step(1 / 60)); });
