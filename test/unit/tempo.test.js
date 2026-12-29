// Медленное время: плавный переход, кто его держит, короткое касание
import test from 'node:test'; import assert from 'node:assert/strict';
import { RAMP, SLOW, TAP, createTempo } from '../../src/play/tempo.js'; import { createInput } from '../../src/play/input.js';
const make = () => { const w = { on: false, tempo: null }; w.tempo = createTempo({ get: () => w.on, set: v => { w.on = v; } }); return w; };

test('время замедляется впятеро и плавно, отпустили: так же плавно обратно', () => {
  const { tempo } = make(); assert.equal(tempo.step(false), 1); const down = Array.from({ length: RAMP + 5 }, () => tempo.step(true)), up = Array.from({ length: RAMP + 5 }, () => tempo.step(false)), all = [1, ...down];
  assert.ok(down[0] < 1 && down[0] > .8, 'начинается сразу, но без рывка: ' + down[0]); all.slice(1).forEach((v, i) => assert.ok(v <= all[i] && v >= all[i] * .8, `рывок на шаге ${i}: ${all[i]} и ${v}`)); assert.ok(Math.abs(down.at(-1) - SLOW) < 1e-12); assert.ok(Math.abs(SLOW - .2) < 1e-12); assert.equal(up.at(-1), 1); assert.equal(tempo.part, 0);
});
test('ход зависит только от признака на каждом шаге: показ записи повторяет его точно', () => {
  const flags = Array.from({ length: 300 }, (_, i) => i % 70 > 40 || i % 11 === 0), run = () => { const { tempo } = make(); return flags.map(f => tempo.step(f)); }; assert.deepEqual(run(), run()); assert.ok(new Set(run()).size > 8);
});
test('Shift: медленно, пока держат. Держат оба: отпустили один, время ещё медленное', () => {
  const { tempo } = make(); assert.equal(tempo.shift, false); tempo.key('ShiftLeft', true); tempo.key('ShiftRight', true); tempo.key('ShiftLeft', false); assert.equal(tempo.shift, true); tempo.key('ShiftRight', false); assert.equal(tempo.shift, false);
});
test('отпускание Shift потерялось: видим это по любому другому событию', () => { const { tempo } = make(); tempo.key('ShiftLeft', true); tempo.key('ShiftRight', true); tempo.bare(); assert.equal(tempo.shift, false); tempo.key('ShiftLeft', true); tempo.letGo(); assert.equal(tempo.shift, false, 'окно потеряло клавиатуру'); });
test('палец: держат кнопку, время медленное; отпустили, снова обычное', () => { const w = make(); w.tempo.finger(true, 1000); assert.equal(w.tempo.touch, true); assert.equal(w.on, false); w.tempo.finger(false, 1000 + TAP + 400); assert.equal(w.tempo.touch, false); assert.equal(w.on, false); });
test('палец: короткое касание оставляет время медленным, следующее возвращает', () => {
  const w = make(); w.tempo.finger(true, 0); w.tempo.finger(false, TAP - 60); assert.equal(w.on, true); w.tempo.finger(true, 5000); assert.equal(w.on, true, 'пока палец на кнопке, ничего не дёргается'); w.tempo.finger(false, 5080); assert.equal(w.on, false); w.tempo.finger(true, 6000); w.tempo.finger(false, 6050); assert.equal(w.on, true); w.tempo.finger(true, 7000); w.tempo.finger(false, 9000); assert.equal(w.on, false, 'долгое нажатие тоже возвращает');
});
test('F: держат, время медленное; отпустили, снова обычное. Коротко нажали: надолго, до следующего нажатия', () => {
  const w = make(), { tempo } = w; tempo.press(true, 0); assert.equal(tempo.hand, true); tempo.press(true, 200); tempo.press(false, TAP + 100); assert.equal(tempo.hand, false); assert.equal(w.on, false, 'автоповтор не сдвигает начало нажатия');
  tempo.press(true, 1000); tempo.press(false, 1080); assert.equal(w.on, true); tempo.press(true, 2000); assert.equal(w.on, true); tempo.press(false, 2080); assert.equal(w.on, false);
  tempo.press(true, 3000); tempo.bare(); assert.equal(tempo.hand, true, 'мышь без Shift не отпускает F'); tempo.letGo(); assert.equal(tempo.hand, false); tempo.press(false, 3050); assert.equal(w.on, false, 'опоздавшее отпускание ничего не включает');
});
test('окно свернули с пальцем на кнопке: опоздавшее отпускание ничего не включает', () => { const w = make(); w.tempo.finger(true, 0); w.tempo.letGo(); assert.equal(w.tempo.touch, false); w.tempo.finger(false, 50); assert.equal(w.on, false); });

test('Shift с левой кнопкой льёт и толкает: в медленном времени играют как обычно. Поворачивают средняя и правая', () => {
  const on = {}, turned = [], canvas = { addEventListener: (t, f) => { on[t] = f; }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }), setPointerCapture() { } }, input = createInput(canvas, { turn: (...a) => turned.push(a), zoom() { } }), press = more => { on.pointerdown({ pointerId: 1, pointerType: 'mouse', button: 0, clientX: 50, clientY: 50, ...more }); const d = input.down; on.pointermove({ pointerId: 1, pointerType: 'mouse', clientX: 70, clientY: 50, ...more }); on.pointerup({ pointerId: 1, pointerType: 'mouse' }); return d; };
  assert.equal(press({ shiftKey: true }), true); assert.equal(turned.length, 0); assert.equal(press({ button: 1 }), false); assert.equal(press({ button: 2, shiftKey: true }), false); assert.equal(turned.length, 2);
});
test('мышь без Shift говорит об этом: потерянное отпускание заметят', () => { const on = {}, canvas = { addEventListener: (t, f) => { on[t] = f; }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }), setPointerCapture() { } }, input = createInput(canvas, { turn() { }, zoom() { } }); let bare = 0; input.onBare = () => { bare++; }; on.pointermove({ pointerId: 1, pointerType: 'mouse', clientX: 5, clientY: 5, shiftKey: true }); assert.equal(bare, 0); on.pointermove({ pointerId: 1, pointerType: 'mouse', clientX: 6, clientY: 5, shiftKey: false }); assert.equal(bare, 1); });
