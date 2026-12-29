// Чёткость картинки: снижается, только когда кадров правда мало, и возвращается без качелей
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBeat, createTune } from '../../src/view/tune.js';

const opt = { best: 1, low: .5, goal: 60 };
const run = (t, n, fps, ms, hz = 60) => { let s; for (let i = 0; i < n; i++) s = t.tick({ fps: typeof fps === 'function' ? fps(t.sharp) : fps, ms, hz }); return s; };

test('77 кадров при долгом кадре на видеокарте: ничего не снижаем', () => { assert.equal(run(createTune(opt), 200, 77, 9, 144), 1); assert.equal(run(createTune(opt), 200, 60, 14, 60), 1); });
test('кадров мало и видеокарта занята: чёткость падает до предела, не ниже', () => { const t = createTune(opt); assert.ok(run(t, 8, 30, 25) < .9); assert.equal(run(t, 80, 30, 25), .5); });
test('кадров мало, а видеокарта свободна: это не картинка виновата', () => { assert.equal(run(createTune(opt), 80, 30, 2), 1); assert.equal(run(createTune(opt), 80, 30, 20, 30), 1, 'экран сам показывает 30 кадров'); });
test('короткая просадка не в счёт', () => { const t = createTune(opt); for (let i = 0; i < 60; i++) t.tick({ fps: i % 3 ? 60 : 30, ms: 12, hz: 60 }); assert.equal(t.sharp, 1); });
test('видеокарта не сообщает время: судим по кадрам', () => { assert.ok(run(createTune(opt), 20, 35, 0) < .8); });
test('стало легче: чёткость возвращается полностью', () => { const t = createTune(opt); run(t, 40, 30, 25); assert.equal(t.sharp, .5); assert.equal(run(t, 240, 60, 6), 1); });
test('на грани сил не качается: пробует выше всё реже', () => { // выше .8 кадров уже не хватает
  const t = createTune(opt), fps = s => s > .8 ? 46 : 60; run(t, 60, fps, 12); let moves = 0, last = t.sharp; for (let i = 0; i < 1200; i++) { t.tick({ fps: fps(t.sharp), ms: 12, hz: 60 }); if (t.sharp !== last) { moves++; last = t.sharp; } }
  assert.ok(moves <= 14, `за десять минут переключений ${moves}`); assert.ok(t.sharp > .6 && t.sharp <= .8, `осталась на ${t.sharp}`);
});
test('сменили картинку: всё сначала', () => { const t = createTune(opt); run(t, 60, 30, 25); t.reset({ best: .75, low: .55, goal: 40 }); assert.equal(t.sharp, .75); assert.equal(run(t, 60, 42, 20), .75); });
test('частота экрана видна, даже когда игра не успевает', () => {
  const run = f => { const b = createBeat(); let t = 0; for (let i = 0; i < 200; i++) b.tick(t += f(i)); return b.hz; };
  assert.ok(Math.abs(run(() => 16.7) - 60) < 1); assert.ok(Math.abs(run(i => i % 3 ? 33.4 : 16.7) - 60) < 1); assert.ok(Math.abs(run(() => 33.3) - 30) < 1); assert.ok(Math.abs(run(() => 6.94) - 144) < 2);
});
