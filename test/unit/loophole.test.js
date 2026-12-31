// Лазейки: шар не выталкивают поставленным блоком, «Вернуть шар» не пушка, щелчок не бесплатный, ворота шлюза открываются по очереди
import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS } from '../../src/objects.js';
import { off, yard } from './yard.js';

const put = (w, kind, p) => { w.tools.choose(kind, true); w.aim(p); w.run(2); w.input.down = w.input.start = true; w.run(1); w.input.down = false; w.input.up = true; w.run(1); };
const click = (w, id, p, n) => { w.tools.choose(id, true); w.aim(p); w.run(2); w.input.down = w.input.start = true; w.run(n); w.input.down = false; w.input.up = true; w.run(1); };

test('блок, поставленный внахлёст с шаром, его не выталкивает', () => {
  const go = (kind, dx, dz, free) => { const w = yard({ tools: ['stone', 'iron', 'ice', 'barrel'], free }), at = w.ball(); put(w, kind, [8 + dx, 4, 8 + dz]); assert.ok(w.thing(kind), 'блок не встал'); w.run(kind === 'barrel' ? 110 : 240); /* через две секунды бочка взорвётся, и шар толкнёт уже взрыв */ return off(w, at); };
  assert.ok(go('stone', -1, 0, true) > .15, 'проверка пустая: и без запрета шар стоит');
  for (const kind of ['stone', 'iron', 'ice', 'barrel']) for (const [dx, dz] of [[-1, 0], [-.9, .2], [0, -1], [.8, .6], [-1.2, 0]]) assert.ok(go(kind, dx, dz) < .06, `${kind} ${dx}, ${dz}: шар уехал на ${go(kind, dx, dz).toFixed(2)}`);
});
test('камень с нависанием упал на шар позже: шар стоит', () => {
  const go = free => { const w = yard({ bodies: [['stone', 6.4, 4.5, 8], ['stone', 6.4, 5.5, 8]], free }), at = w.ball(), top = w.thing('stone', 1); if (!free) top.hand = true; w.run(60); top.rb.setTranslation({ x: 7.02, y: 5.56, z: 8 }, true); w.run(300); return off(w, at); };
  assert.ok(go(true) > .3, 'проверка пустая'); assert.ok(go(false) < .06, 'шар уехал на ' + go(false).toFixed(2));
});
test('костяшка, которую свалили молотом, шар не толкает', () => {
  const go = free => { const w = yard({ bodies: [['domino', 6.7, 4.5, 8]], tools: ['hammer'], free }), at = w.ball(); w.bodies.strike({ x: 6.55, y: 4.9, z: 8 }, .62, .6); w.run(200); return off(w, at); };
  assert.ok(go(true) > .2, 'проверка пустая: ' + go(true)); assert.ok(go(false) < .06, 'шар уехал на ' + go(false).toFixed(2));
});
test('«Вернуть шар» на занятое место: стоит сверху, пока не толкнут, а не скатывается', () => {
  const w = yard({ bodies: [['stone', 3, 4.5, 3]] }), at = w.ball(), o = w.thing('stone'); w.bodies.ball.rb.setTranslation({ x: 8, y: 4.76, z: 3 }, true); o.rb.setTranslation({ x: 7.42, y: 4.5, z: 8 }, true); w.run(20);
  w.game.returnBall(); w.run(400); assert.ok(off(w, at) < .1, 'скатился сам на ' + off(w, at).toFixed(2)); assert.ok(w.ball()[1] > 5.5, 'стоит не сверху: ' + w.ball()[1]);
  w.input.finish = true; w.run(40); assert.equal(w.game.kicks, 1); assert.ok(off(w, at) > 1, 'толчок не сработал');
});
test('место освободили: шар спокойно опускается на землю', () => {
  const w = yard({ bodies: [['stone', 3, 4.5, 3]] }), at = w.ball(), o = w.thing('stone'); w.bodies.ball.rb.setTranslation({ x: 8, y: 4.76, z: 3 }, true); o.rb.setTranslation({ x: 7.42, y: 4.5, z: 8 }, true); w.run(20); w.game.returnBall(); w.run(60);
  o.rb.setTranslation({ x: 3, y: 4.5, z: 3 }, true); w.run(120); assert.ok(Math.abs(w.ball()[1] - at[1]) < .05, 'висит: ' + w.ball()[1]); assert.ok(off(w, at) < .06); assert.ok(!w.bodies.ball.tied, 'остался привязан');
});
test('короткий щелчок стоит как четверть секунды, а долгое нажатие ровно по времени', () => {
  const w = yard({ tools: ['fire', 'wind', 'spark'] }), paid = (id, n) => { const was = w.game.spent[id] || 0; click(w, id, [4, 4, 4], n); return (w.game.spent[id] || 0) - was; };
  w.game.stage.price = { fire: 100, spark: 100 }; for (const id of ['fire', 'spark']) { assert.ok(Math.abs(paid(id, 1) - 25) < .01, `${id}: шаг`); assert.ok(Math.abs(paid(id, 9) - 25) < .01, `${id}: девять шагов`); assert.ok(Math.abs(paid(id, 60) - 100) < .5, `${id}: секунда`); }
  w.input.force = 3; assert.ok(Math.abs(paid('fire', 1) - 75) < .01, 'втрое сильнее, втрое дороже');
});
test('шлюз: вторые ворота ждут, пока закроются первые, и наоборот', () => {
  const w = yard({ stage: 'lock' }), { mech, twin } = w.game, zones = p => { w.tools; w.game.mech.spec; return p; }; let both = 0; zones(0);
  const power = v => { w.zones[0] = { power: v }; w.zones[1] = { power: v }; }; power(0); w.run(10); assert.equal(twin.open, 1); assert.equal(mech.open, 0);
  for (const v of [1, 0, 1, 0]) { power(v); for (let i = 0; i < 150; i++) { w.run(1); if (mech.open > .06 && twin.open > .06) both++; } assert.equal(mech.open, v); assert.equal(twin.open, 1 - v); } assert.equal(both, 0, 'открыты разом: ' + both);
});
test('бочка, упавшая с двух блоков, взрывается, а поставленная нет', () => {
  const drop = h => { const w = yard({ bodies: [['barrel', 4, 4.5 + h, 4]] }); let boom = false; for (let i = 0; i < 120; i++) { w.run(1); if (!w.thing('barrel')) boom = true; } return boom; };
  assert.ok(drop(1.75), 'упала и не взорвалась'); assert.ok(!drop(.6), 'взорвалась от постановки'); assert.ok(KINDS.barrel.breaks < 8);
});
test('поршень поднимает шар, даже когда рядом железо, которое положила рука', () => {
  const w = yard({ stage: 'thaw' }), o = w.bodies.make('iron', 11, 4.5, 11); o.byHand = 12; o.hand = true; o.rb.setTranslation({ x: 4, y: 4.5, z: 7.9 }, true); w.game.returnBall(); w.zones[0] = { power: 1 }; w.run(1); o.byHand = 12;
  w.run(260); assert.ok(w.ball()[1] > 7.2, 'шар остался внизу: ' + w.ball()[1].toFixed(2));
});
test('пока игрок ничего не трогал, совет застрявшему не мешает заданию этапа', () => {
  const w = yard({ stage: 'vessels' }), n = w.hints.length; for (let i = 0; i < 300; i++) { w.run(1); w.game.watch(1 / 60); } assert.equal(w.hints.length, n, w.hints.slice(n).join(' | '));
  w.game.stir(); for (let i = 0; i < 300; i++) { w.run(1); w.game.watch(1 / 60); } assert.ok(w.hints.length > n, 'начал и застрял, а совета нет');
});
test('взяли предмет, отпустили: следующее нажатие рукой снова гребёт, даже без отметки начала, как у робота', () => {
  const w = yard({ bodies: [['stone', 4, 4.5, 4]] }); w.matter.alive = () => 100; w.take(w.thing('stone')); w.drop(); w.run(5); const was = w.game.spent.hand; w.aim([12, 4, 12]); w.run(2); w.input.down = true; w.run(30); assert.ok(w.game.spent.hand > was, 'рука не гребёт');
});
test('этап, где шар стоит в воде, начинается спокойно', () => { const w = yard({ stage: 'vessels' }); w.game.load('vessels', true); assert.ok(w.bodies.ball.tied); w.game.load('pit', true); assert.ok(!w.bodies.ball.tied); });
test('блок глубоко в шаре или зажат между шаром и стеной: шар не выстреливает и через десять секунд', () => {
  // шар в 1,2 от стены, как на старте большинства этапов. Щелчок по полу у самой стены: край блока уходит в стену, и его выталкивает в шар
  const bad = [], wall = g => g.set(6, 6, 4, 5, 5, 11, 1); for (const walls of [null, wall]) for (const kind of ['stone', 'iron', 'ice', 'barrel']) for (const dx of [-1.15, -1.1, -1.05, -.95, -.8, -.6, -.4]) for (const dz of [0, .15, .4]) {
    const w = yard({ tools: ['stone'], ball: [8.2, 4.76, 8], walls }), at = w.ball(), o = w.bodies.make(kind, at[0] + dx, 4.52, 8 + dz); w.bodies.byHand(o); w.run(600); if (off(w, at) > .08) bad.push(`${walls ? 'у стены ' : ''}${kind} ${dx} ${dz}: ${off(w, at).toFixed(2)}`); }
  assert.equal(bad.length, 0, `${bad.length}: ${bad.slice(0, 12).join('; ')}`);
});
test('бочка: падение и удар другого предмета от 7,6 взрывают, а разогнанный шар только от 8,5, иначе «Порох» проходится одними толчками', () => {
  const hit = (kind, v) => { const w = yard({ tools: ['stone'], ball: kind === 'ball' ? [6, 4.76, 8] : [2, 4.76, 2] }), o = w.bodies.make('barrel', 8, 4.52, 8), b = kind === 'ball' ? w.bodies.ball : w.bodies.make(kind, 6.6, 4.6, 8), full = o.vox.reduce((n, v) => n + !!v, 0); w.run(20); const t = o.rb.translation(); b.rest = 0; b.tied = false; b.rb.setTranslation({ x: t.x - 1.4, y: 4.76, z: t.z }, true); b.rb.setLinvel({ x: v, y: 0, z: 0 }, true); let lit = false; for (let i = 0; i < 20 && !lit; i++) { w.run(1); lit = !!o.fuse || w.bodies.list[o.slot] !== o; } if (!lit) assert.equal(o.vox.reduce((n, v) => n + !!v, 0), full, 'бочка раскрошилась'); return lit; };
  assert.equal(hit('ball', 8.2), false, 'шар на 8,2'); assert.equal(hit('ball', 11), true, 'шар на 11'); assert.equal(hit('iron', 8.4), true, 'железо на 8,4');
});
