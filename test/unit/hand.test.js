// Рука шар не толкает: ни предметом, который держит, ни брошенным, ни через другие предметы. Так очки честные: шар двигают толчок, вещества и механизмы
import test from 'node:test';
import assert from 'node:assert/strict';
import { DT } from '../../src/config.js';
import { SANDBOX } from '../../src/stages.js';
import { off, shove, yard } from './yard.js';

test('предмет в руке шар не толкает, с какой стороны ни подвези', () => {
  for (const kind of ['stone', 'crate', 'iron', 'ice']) for (const [sx, sz] of [[-1, 0], [1, 0], [0, -1], [0, 1], [.7, .7]]) {
    const w = yard({ bodies: [[kind, 8 + sx * 4, 4.5, 8 + sz * 4]] }), at = w.ball(); w.take(w.thing(kind)); w.run(150, i => { const k = 4 - Math.min(i, 120) / 120 * 8; w.aim([8 + sx * k, 4, 8 + sz * k]); }); assert.ok(off(w, at) < .03, `${kind} с ${sx}, ${sz}: шар сдвинут на ${off(w, at).toFixed(2)}`); assert.ok(Math.abs(w.ball()[1] - at[1]) < .03, `${kind}: шар поднят`); assert.equal(w.game.kicks, 0);
  }
});
test('взмах и бросок в шар его не двигают, а долежавший предмет снова обычный', () => {
  const fling = (lead, wait, free) => { const w = yard({ bodies: [['stone', 4, 4.5, 8]], free }), at = w.ball(), o = w.thing('stone'); w.take(o); w.run(12); w.run(wait, () => { const p = w.pos(o); w.aim([p[0] + lead, 4, 8]); }); w.drop(); w.run(200); return off(w, at); }, hits = [];
  for (const lead of [.7, 1.1, 1.6]) for (const wait of [6, 12, 18, 24, 30, 40]) if (fling(lead, wait, true) > .3) hits.push([lead, wait]); assert.ok(hits.length >= 3, 'проверка пустая: броски и без запрета не достают до шара, попаданий ' + hits.length); for (const [lead, wait] of hits) assert.ok(fling(lead, wait) < .05, `бросок ${lead}, ${wait}: шар улетел на ${fling(lead, wait).toFixed(2)}`);
  const w = yard({ bodies: [['crate', 5, 4.5, 8]] }), o = w.thing('crate'); w.take(o); w.run(10); w.drop(); w.run(120); const p = w.pos(o); w.bodies.ball.rb.setLinvel({ x: -9, y: 0, z: 0 }, true); w.run(80); assert.ok(Math.abs(w.pos(o)[0] - p[0]) > .1, 'шар, который катится сам, полежавший ящик больше не сдвигает');
});
test('брошенный предмет прислонился к шару: выпрямляем его, и шар остаётся на месте', () => {
  const bad = []; for (const kind of ['stone', 'crate', 'iron']) for (const lead of [.5, .65, .8, 1.1]) for (const wait of [14, 18, 23, 28]) for (const side of [0, .25]) { const w = yard({ bodies: [[kind, 4, 4.5, 8 + side]] }), at = w.ball(), o = w.thing(kind); w.take(o); w.run(12); w.run(wait, () => { const p = w.pos(o); w.aim([p[0] + lead, 4, 8 + side]); }); w.drop(); w.run(260); const l = off(w, at); if (l > .05) bad.push(`${kind} ${lead.toFixed(2)} ${wait} ${side}: ${l.toFixed(2)}`); }
  assert.equal(bad.length, 0, bad.length + ' бросков сдвинули шар: ' + bad.slice(0, 5).join('; '));
});
test('через другой предмет рука шар тоже не толкает', () => {
  const chain = (kind, free) => { const w = yard({ bodies: [[kind, 3, 4.5, 8], [kind, 5.2, 4.5, 8]], free }), at = w.ball(), o = w.thing(kind); w.take(o); w.run(10); shove(w, o, [1, 0], 260); const held = off(w, at); w.drop(); w.run(80); return Math.max(held, off(w, at)); };
  for (const kind of ['stone', 'crate']) { assert.ok(chain(kind, true) > .5, kind + ': проверка пустая, цепочка и без запрета не достаёт до шара'); assert.ok(chain(kind) < .06, `${kind}: шар сдвинут на ${chain(kind).toFixed(2)}`); }
});
test('другие предметы рука толкает, как раньше', () => { const w = yard({ bodies: [['stone', 3, 4.5, 12], ['stone', 6, 4.5, 12]] }), o = w.thing('stone'); w.take(o); w.run(10); shove(w, o, [1, 0], 200); assert.ok(w.pos(w.thing('stone', 1))[0] > 7, `второй камень на ${w.pos(w.thing('stone', 1))[0].toFixed(2)}`); });
test('катящийся шар предмет в руке не разгоняет и не ведёт', () => {
  const roll = (chase, free) => { const w = yard({ bodies: [['stone', 2.4, 4.5, 8]], ball: [4.2, 4.76, 8], free }), o = w.thing('stone'); w.take(o); w.run(10); w.bodies.ball.rb.setLinvel({ x: 2.4, y: 0, z: 0 }, true); if (chase) shove(w, o, [1, 0], 260); else w.run(260); return w.ball()[0]; }, alone = roll(false), led = roll(true);
  assert.ok(roll(true, true) > alone + 1, 'проверка пустая: и без запрета шар не ведётся'); assert.ok(led <= alone + .1, `сам прокатился до ${alone.toFixed(2)}, а с камнем до ${led.toFixed(2)}`);
});
test('поднять шар предметом снизу тоже нельзя', () => {
  const lift = free => { const w = yard({ bodies: [['stone', 4, 4.5, 8]], free }), o = w.thing('stone'), b = w.bodies; b.held = o; b.ball.rb.setTranslation({ x: 8, y: 7, z: 8 }, true); b.ball.rb.setLinvel({ x: 0, y: 0, z: 0 }, true); o.rb.setTranslation({ x: 8, y: 5, z: 8 }, true); let top = 0; for (let i = 0; i < 90; i++) { b.held = o; o.rb.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true); o.rb.setTranslation({ x: 8, y: Math.min(5 + i * .04, 8), z: 8 }, true); o.rb.setLinvel({ x: 0, y: 2.4, z: 0 }, true); b.step(DT); if (i > 45) top = Math.max(top, w.ball()[1]); } return top; };
  assert.ok(lift(true) > 7.6, 'проверка пустая: ' + lift(true)); assert.ok(lift(false) < 7.1, `предмет поднял шар до ${lift(false).toFixed(2)}`);
});
test('железо, которое ведут магнитом, шар не толкает', () => { const w = yard({ bodies: [['iron', 3, 4.5, 8]] }), at = w.ball(); w.tools.choose('magnet', true); w.aim([4, 4.5, 8]); w.run(2); w.input.down = w.input.start = true; w.run(260, i => w.aim([4 + Math.min(i, 220) / 220 * 9, 4.5, 8])); assert.ok(w.pos(w.thing('iron'))[0] > 4.5, 'магнит не потянул'); assert.ok(off(w, at) < .04, `железо сдвинуло шар на ${off(w, at).toFixed(2)}`); });
test('толчок работает и тогда, когда шара касается предмет в руке', () => { const w = yard({ bodies: [['stone', 5, 4.5, 8]] }); w.take(w.thing('stone')); w.run(60, () => w.aim([6.4, 4, 8])); w.input.finish = true; w.run(30); assert.equal(w.game.kicks, 1); assert.ok(off(w, [8, 0, 8]) > 1.5, 'шар застрял у предмета'); });
test('об этом сказано словами, один раз, а не каждый миг', () => { const w = yard({ bodies: [['stone', 4, 4.5, 8]] }); w.take(w.thing('stone')); w.run(120, () => w.aim([9, 4, 8])); assert.equal(w.hints.filter(t => /рук/i.test(t)).length, 1, w.hints.join(' | ')); });
test('в песочнице шар можно толкать чем угодно', () => { const w = yard({ bodies: [['stone', 4, 4.5, 8]], free: true }), at = w.ball(); w.take(w.thing('stone')); w.run(160, i => w.aim([4 + Math.min(i, 120) / 120 * 8, 4, 8])); assert.ok(off(w, at) > .5, 'в песочнице шар не сдвинулся'); assert.ok(SANDBOX); });
test('перемотка назад: шар не остаётся прикованным и не теряет запрет', () => {
  const w = yard({ bodies: [['stone', 4, 4.5, 8]] }), o = w.thing('stone'), free = w.bodies.save(), at = w.ball(); w.take(o); w.run(10); let locked = null; for (let i = 0; i < 200 && !locked; i++) { shove(w, o, [1, 0], 1); if (w.bodies.ball.still) locked = w.bodies.save(); } assert.ok(locked, 'проверка пустая: ноша шара не касается');
  w.drop(); w.bodies.load(free); w.run(5); w.input.finish = true; w.run(40); assert.ok(off(w, at) > 1.5, 'вернулись к началу, а шар прикован');
  w.bodies.load(locked); w.run(3); w.input.finish = true; w.run(40); assert.ok(off(w, at) > 1, 'вернулись к мигу касания, и толчок не сработал'); w.bodies.load(locked); w.run(120); assert.ok(off(w, at) < .05, 'без толчка шар должен стоять'); assert.ok(!w.bodies.ball.still, 'предмета в руке больше нет, а шар прикован');
});
