// Страна помнит постройку: уход на этап, закрытая игра, игрушки мест, чужая карта, «Заново» и «Вернуть»
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { DT, makeConfig } from '../../src/config.js';
import { createBus } from '../../src/bus.js';
import { createBodies } from '../../src/engine/bodies.js';
import { createGame } from '../../src/play/game.js';
import { createCamera } from '../../src/view/camera.js';
import { readKeep } from '../../src/play/keepsake.js';
import { PLACES } from '../../src/world/places.js';
import { P } from '../../src/world/paint.js';
import { walker } from './walker.js';

before(async () => { const w = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = w; });
const sit = () => { const w = walker({ RAPIER, makeConfig, createBus, createBodies, createCamera, createGame, DT }); w.game.load('sandbox'); return w; };
const things = w => w.bodies.list.filter(o => o && !o.isBall).map(o => { const t = o.rb.translation(); return [o.kind, o.yard || '', o.pinned, o.vox.reduce((a, v) => a + v, 0), ...[t.x, t.y, t.z].map(v => v.toFixed(1))].join(' '); }).sort(), ball = w => { const t = w.bodies.ball.rb.translation(); return [t.x, t.y, t.z].map(v => +v.toFixed(2)); };
const X = 120, Z = 300, dig = (w, x = X, z = Z) => { const y = w.game.land.top(x, z); w.game.dig.edit([[x, y, z, 0], [x, y - 1, z, 0]]); return y; }, idle = (w, n) => { for (let i = 0; i < n; i++) { w.bodies.step(DT); w.game.watch(DT); } };
function build(w) { const y = dig(w); w.bodies.make('stone', X + 3, y + 1.5, Z); const c = w.bodies.make('crate', X + 5, y + 1.5, Z); w.bodies.chip(c, (a, b, d) => a > .2, { dust: 1 }); w.game.travel.put({ x: X - 3, y: y + 1.9, z: Z }); Object.assign(w.camera.goal, { tx: X, tz: Z, yaw: 1.2, pitch: .7, dist: 21 }); w.game.stir(); idle(w, 90); return y; }

test('ушёл на этап и вернулся: камни, обломки, яма, шар и взгляд на месте', () => {
  const w = sit(), y = build(w), was = things(w), b = ball(w); assert.ok(was.length >= 2); w.game.load('pit'); assert.equal(w.game.land.at(X, 3, 8) !== undefined, true); w.game.load('sandbox'); assert.deepEqual(things(w), was); assert.deepEqual(ball(w), b); assert.equal(w.game.land.at(X, y, Z), 0); assert.equal(w.game.land.at(X, y - 1, Z), 0); for (const [k, v] of Object.entries({ tx: X, tz: Z, yaw: 1.2, pitch: .7, dist: 21 })) assert.ok(Math.abs(w.camera.goal[k] - v) < 1e-6, k); assert.equal(w.matter.recalled.slot, 1);
});
test('игру закрыли и открыли: запись читается, всё на месте', async () => {
  const w = sit(), y = build(w), was = things(w), b = ball(w), kept = []; w.game.onKeep = r => { kept.push(structuredClone(r)); }; await w.game.saveCountry(); assert.equal(kept.length, 1); const n = sit(); n.game.load('pit'); n.game.country = readKeep(kept[0]); n.game.load('sandbox'); assert.deepEqual(things(n), was); assert.deepEqual(ball(n), b); assert.equal(n.game.land.at(X, y, Z), 0);
});
test('испорченная и чужая запись не мешает: страна начинается с чистого листа', () => { for (const bad of [null, undefined, 7, 'x', {}, { v: 9 }, { v: 1 }, { v: 1, S: 3, things: 'нет', dug: [], org: [1, 2, 3] }]) assert.equal(readKeep(bad), null, JSON.stringify(bad)); });
test('карта страны в новой версии другая: яма появляется только там, где земля прежняя', () => {
  const w = sit(), y = dig(w), kept = w.game.dig.changes(); w.game.dig.reset(); const i = kept.findIndex((v, k) => k % 3 === 0), at = kept[0], real = w.game.land.map[at]; w.game.land.map[at] = P.GOLD; w.game.dig.apply(kept); assert.equal(w.game.land.map[at], P.GOLD, 'чужой блок вынут'); assert.equal(w.game.land.at(X, y - 1, Z), 0); w.game.dig.reset(); w.game.land.map[at] = real; assert.equal(i, 0);
});
test('игрушки места не двоятся и остаются там, где их бросили, даже если улететь далеко', () => {
  const w = sit(), yard = PLACES.find(p => p.id === 'yard'), go = (x, z) => { w.game.travel.put({ x, y: 40, z }); Object.assign(w.camera.goal, { tx: x, tz: z }); for (let i = 0; i < 240; i++) { w.game.travel.free(); w.game.watch(DT); } }; go(yard.x, yard.z); const toys = () => w.bodies.list.filter(o => o && o.yard === 'yard'), n = toys().length; assert.ok(n > 3, 'игрушек ' + n);
  const o = toys().find(o => o.kind === 'stone'); o.rb.setTranslation({ x: yard.x + 1, y: 30, z: yard.z + 1 }, true); w.game.stir(); w.game.load('pit'); w.game.load('sandbox'); for (let i = 0; i < 60; i++) w.game.watch(DT); assert.equal(toys().length, n, 'после этапа'); go(yard.x - 120, yard.z - 120); assert.equal(toys().length, 0, 'вдали игрушек нет'); go(yard.x, yard.z); assert.equal(toys().length, n, 'после полёта'); assert.ok(toys().some(o => { const t = o.rb.translation(); return Math.hypot(t.x - yard.x - 1, t.z - yard.z - 1) < .6; }), 'сдвинутый камень вернулся на старое место');
});
test('«Заново» убирает постройку из памяти, «Вернуть» возвращает и память', () => {
  const w = sit(); build(w); const was = things(w); w.game.load('pit'); w.game.load('sandbox'); w.game.stir(); w.game.restart(); assert.equal(things(w).length, 0); w.game.load('pit'); w.game.load('sandbox'); assert.equal(things(w).length, 0, 'постройка вернулась сама'); build(w); w.game.restart(); assert.ok(w.game.undoRestart()); assert.deepEqual(things(w), was); w.game.load('pit'); w.game.load('sandbox'); assert.deepEqual(things(w), was);
});
test('сама собой страна записывается, только если в ней что-то меняли', async () => { const w = sit(), kept = []; w.game.onKeep = r => kept.push(r); const wait = async s => { for (let i = 0; i < s; i++) { w.game.tickCountry(1); await null; await null; await null; } }; await wait(40); assert.equal(kept.length, 0); w.game.stir(); await wait(13); assert.equal(kept.length, 1); await wait(13); assert.equal(kept.length, 2, 'ещё раз, когда всё улеглось'); await wait(60); assert.equal(kept.length, 2); });
