// Песочница шаров labs/balls: шары и правда разные, площадки собраны без ошибок
import test from 'node:test'; import assert from 'node:assert/strict'; import RAPIER from '@dimforge/rapier3d-compat';
import { BALLS, ballById } from '../../labs/balls/balls.js'; import { GROUNDS } from '../../labs/balls/grounds.js'; import { createWorld, R } from '../../labs/balls/physics.js';
await RAPIER.init(); const lawn = GROUNDS[0];
function drop(id, h = 4) { // когда шар долетел до земли и какую долю скорости сохранил после удара
  const w = createWorld(RAPIER, lawn), b = w.add(ballById(id), [8, 4 + R + h, 8]); let was = 0, first = 0, kept = 0; for (let i = 1; i < 400 && !first; i++) { w.step(); const v = b.rb.linvel().y; if (v > was + 1) { first = i; kept = Math.max(0, v) / -was; } was = v; } w.free(); return { first, kept };
}
test('отскок такой, какой записан у шара', () => { for (const b of BALLS) { const { kept } = drop(b.id); assert.ok(Math.abs(kept - b.bounce) < .06, `${b.id}: ${kept.toFixed(2)}, а ждали ${b.bounce}`); } });
test('боулинг падает раньше всех, пляжный позже всех', () => { const t = BALLS.map(b => [b.id, drop(b.id).first]).sort((a, b) => a[1] - b[1]); assert.equal(t[0][0], 'bowling'); assert.equal(t.at(-1)[0], 'beach'); });
test('на каждой площадке любой шар спокойно стоит на старте и сам не побеждает', () => { for (const g of GROUNDS) for (const b of BALLS) { const w = createWorld(RAPIER, g), o = w.add(b); for (let i = 0; i < 120; i++) w.step(); const t = o.rb.translation(); assert.ok(Math.hypot(t.x - g.ball[0], t.y - g.ball[1], t.z - g.ball[2]) < .1, `${g.id} ${b.id}`); assert.equal(w.won, 0); assert.equal(w.falls, 0); w.free(); } });
test('толчок в воздухе ждёт касания земли', () => { const w = createWorld(RAPIER, lawn), b = w.add(ballById('football'), [8, 7.5, 8]); for (let i = 0; i < 12; i++) w.step(); w.kick(b, [1, 0], 1, false); w.step(); assert.equal(w.kicks, 0); for (let i = 0; i < 50; i++) w.step(); assert.equal(w.kicks, 1); w.free(); });
