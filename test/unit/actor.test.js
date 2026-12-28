// Робот внутри игры: повторяет дело, пока механизм не сработает до конца, и дожидается последней порции
import test from 'node:test';
import assert from 'node:assert/strict';
import { createActor } from '../../src/play/actor.js';

function rig() { // механизм понарошку: копит вклад с опозданием, остывает, открывается за 40 шагов
  const mech = { on: false, open: 0, spec: { moves: {} } }, game = { mech, twin: mech, done: () => false }, flying = []; let heat = 0, t = 0; const actor = createActor({ game, tools: { id: 'fire', choose() { } }, input: { release() { } }, camera: { project: () => ({ x: 0, y: 0 }) }, bodies: { list: [] }, bus: { on() { } } });
  return { mech, actor, acts: 0, run(gen, { need, late, cool }) { for (t = 0; t < 5000; t++) { const r = gen.next(); while (flying.length && flying[0] <= t) { flying.shift(); heat += 1; } heat = Math.max(0, heat - cool); mech.on = heat >= need; mech.open = mech.on ? Math.min(1, mech.open + 1 / 40) : Math.max(0, mech.open - 1 / 40); if (r.done) return t; } return -1; }, act: function* () { this.acts++; flying.push(t + this.late); for (let i = 0; i < 10; i++) yield; }, late: 0 };
}
test('последняя порция долетает не сразу: робот её дожидается', () => { const r = rig(); r.late = 90; const n = r.run(r.actor.work(() => r.act(), 3), { need: 3, late: 90, cool: 0 }); assert.ok(n > 90 && r.mech.open === 1, `шагов ${n}, открыто ${r.mech.open}`); assert.equal(r.acts, 3); });
test('пар остыл на полпути: робот добавляет ещё', () => { const r = rig(); const n = r.run(r.actor.work(() => r.act(), 5), { need: 2.4, late: 0, cool: .012 }); assert.ok(n > 0 && r.mech.open === 1, String(n)); assert.equal(r.acts, 4, 'трёх порций хватило бы только открыться наполовину'); });
test('порции уже хватает, она просто ещё летит: робот не тратит лишнего', () => { const r = rig(); r.late = 60; r.run(r.actor.work(() => r.act(), 4), { need: 4, late: 60, cool: 0 }); assert.equal(r.acts, 4); });
test('не вышло за все попытки: робот признаётся', () => { const r = rig(); assert.throws(() => r.run(r.actor.work(() => r.act(), 3), { need: 99, late: 0, cool: 0 }), /не сработал/); assert.ok(r.acts < 25, String(r.acts)); });
test('робот умеет все движения, о которых говорят подсказки', async () => { const { readFileSync } = await import('node:fs'), P = rig().actor, used = new Set([...readFileSync(new URL('../../src/play/ways.js', import.meta.url), 'utf8').matchAll(/\bP\.([a-zA-Z]+)/g)].map(m => m[1])); assert.ok(used.size > 15 && used.has('pound')); for (const name of used) assert.ok(name in P, `робот не умеет ${name}`); });
