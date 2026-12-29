// Подсказки у кнопок: что делает и какая клавиша. Место на экране, клавиши второго игрока, слова не расходятся с клавишами игры
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { TIPS, spot } from '../../src/ui/bubble.js'; import { capOf, keysOf } from '../../src/play/keys.js';
const read = p => readFileSync(new URL('../../src/' + p, import.meta.url), 'utf8'), page = read('page.html'), player = read('player.js');

test('клавиша на подсказке: одному как есть, второму его собственная, а если её нет, то никакой', () => {
  for (const who of [undefined, 0]) { assert.equal(capOf('V', who), 'V'); assert.equal(capOf('Пробел', who), 'Пробел'); assert.equal(capOf('3', who), '3'); }
  assert.equal(capOf('V', 1), 'Backspace'); assert.equal(capOf('Z', 1), '/'); assert.equal(capOf('C', 1), 'Ж'); assert.equal(capOf('3', 1), 'Num 3'); for (const k of ['B', 'H', 'M', 'G', 'U', 'Esc', 'Пробел', '']) assert.equal(capOf(k, 1), '', k);
});
test('клавиши второго на подсказках и правда его: Backspace начинает заново, как V', () => { assert.deepEqual(keysOf('Backspace', true), { who: 1, code: 'KeyV' }); assert.deepEqual(keysOf('Slash', true), { who: 1, code: 'KeyZ' }); assert.deepEqual(keysOf('Semicolon', true), { who: 1, code: 'KeyC' }); assert.deepEqual(keysOf('Numpad3', true), { who: 1, code: 'Digit3' }); });
test('у каждой подсказки есть кнопка на странице, а у клавиши дело в игре', () => {
  const CODE = { Пробел: 'Space', Esc: 'Escape' }; for (const [id, [text, key]] of Object.entries(TIPS)) { assert.match(page, new RegExp(`<button[^>]* id="${id}"`), 'нет кнопки ' + id); assert.ok(text || key, id); if (key && key !== 'Enter') assert.ok(player.includes(`'${CODE[key] || 'Key' + key}'`), `${id}: клавишу ${key} игра не слушает`); }
});
test('заново это V, звук U, записи L; старых всплывающих надписей у кнопок не осталось', () => {
  assert.equal(TIPS.again[1], 'V'); assert.equal(TIPS.better[1], 'V'); assert.equal(TIPS.sound[1], 'U'); assert.equal(TIPS.tapesOpen[1], 'L'); assert.equal(TIPS.back[1], 'Z'); assert.doesNotMatch(page, /<button[^>]*title=/); for (const id of ['back', 'return', 'again', 'tip', 'places', 'skinsOpen', 'rich', 'sound', 'time', 'pause', 'slow', 'heat']) assert.ok(TIPS[id] && TIPS[id][1], 'у кнопки есть клавиша, а подсказка молчит: ' + id);
});
test('подсказки не говорят с длинным тире и не заканчиваются точкой', () => { for (const [id, [text]] of Object.entries(TIPS)) { assert.doesNotMatch(text, /[—–]/, id); assert.doesNotMatch(text, /\.$/, id); } });
test('место: под кнопкой, внизу экрана над ней, за край не вылезает', () => {
  const game = { left: 0, top: 0, width: 1000, height: 700 }, box = { w: 200, h: 40 }, at = (left, top, width = 80, height = 40) => ({ left, top, width, height, right: left + width, bottom: top + height });
  let p = spot(box, at(400, 14), game); assert.deepEqual([p.x, p.y > 54, p.y < 80], [340, true, true]); p = spot(box, at(400, 620), game); assert.ok(p.y + 40 < 620, 'над кнопкой'); p = spot(box, at(400, 500), game); assert.ok(p.y > 540, 'ниже середины, но место под кнопкой есть: слова над ней не закрываем'); p = spot(box, at(930, 14, 60), game); assert.ok(p.x + 200 <= 992); p = spot(box, at(0, 14), game); assert.equal(p.x, 8);
});
test('место: у меню справа подсказка сбоку и не закрывает соседние кнопки, а в узком окне под кнопкой', () => {
  const box = { w: 220, h: 40 }, b = { left: 820, top: 300, width: 140, height: 42, right: 960, bottom: 342 }, menu = { left: 670, top: 68, width: 316, height: 600, right: 986, bottom: 668 }; let p = spot(box, b, { left: 0, top: 0, width: 1000, height: 700 }, menu); assert.ok(p.x + 220 <= 670 - 6, 'слева от меню'); assert.ok(Math.abs(p.y + 20 - 321) < 1, 'напротив кнопки');
  p = spot(box, { ...b, left: 200, right: 340 }, { left: 0, top: 0, width: 390, height: 700 }, { ...menu, left: 60, right: 376 }); assert.ok(p.y > 342 || p.y + 40 < 300);
});
test('вторая половина экрана: место считается от её края', () => { const p = spot({ w: 100, h: 30 }, { left: 700, top: 20, width: 60, height: 40, right: 760, bottom: 60 }, { left: 500, top: 0, width: 500, height: 600 }); assert.equal(p.x, 180); });
