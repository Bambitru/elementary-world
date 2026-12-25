import test from 'node:test'; import assert from 'node:assert/strict';
import { lean } from '../../src/ui/touch.js'; import { keysOf } from '../../src/play/keys.js'; import { words } from '../../src/ui/words.js';
import { LANDS, THINGS } from '../../src/maze/lands.js'; import { labyrinth } from '../../src/maze/plan.js'; import { SANDBOX } from '../../src/stages.js';
test('джойстик: середина молчит, край это полный ход, вверх значит вперёд, направление не искажается', () => {
  assert.deepEqual(lean(3, 3, 60), [0, 0]); const [x, y] = lean(0, -60, 60); assert.equal(Math.round(x * 100), 0); assert.ok(Math.abs(y - 1) < 1e-9); const far = lean(600, 0, 60); assert.ok(Math.abs(far[0] - 1) < 1e-9, 'палец ушёл далеко за край: всё равно полный ход');
  const half = lean(20, -20, 60), l = Math.hypot(...half); assert.ok(l > .3 && l < .6, `вполсилы ${l}`); assert.ok(Math.abs(half[0] - half[1]) < 1e-9);
});
test('одна клавиатура на двоих: первому буквы, второму стрелки. Один играет всеми', () => {
  assert.deepEqual(keysOf('ArrowUp', false), { who: 0, code: 'ArrowUp' }); assert.deepEqual(keysOf('ArrowUp', true), { who: 1, code: 'KeyW' }); assert.deepEqual(keysOf('KeyW', true), { who: 0, code: 'KeyW' }); assert.deepEqual(keysOf('Enter', true), { who: 1, code: 'Space' }); assert.deepEqual(keysOf('ShiftRight', true), { who: 1, code: 'ShiftLeft' }); assert.deepEqual(keysOf('Numpad3', true), { who: 1, code: 'Digit3' }); assert.deepEqual(keysOf('Digit3', true), { who: 0, code: 'Digit3' });
});
test('на планшете подсказки не говорят про мышь и клавиши', () => {
  const all = [SANDBOX.hint, ...Object.values(THINGS).map(t => t.about), ...labyrinth().parts.map(p => p.hint)].filter(Boolean); for (const t of all) assert.doesNotMatch(words(t, true), /WASD|мыш|клавиш|[Пп]робел|Shift|Щёлкн/, t); assert.equal(words(all[0], false), all[0]); assert.ok(LANDS.length === 6);
});
