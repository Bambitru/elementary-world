// Способы пройти этапы: подсказки словами и движения робота. Одни и те же движения показывает игра и проверяет робот
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WAYS, wayOf } from '../../src/play/ways.js';
import { STAGES } from '../../src/stages.js';
import { TOOLS } from '../../src/ui/screen.js';

test('на каждый способ каждого этапа есть подсказка и показ', () => { let n = 0; for (const s of STAGES) for (const t of s.tools) { const w = wayOf(s.id, t); assert.ok(w, `${s.name}: ${t}`); assert.equal(w.stage, s.id); assert.equal(w.tool, t); assert.equal(typeof w.play, 'function'); n++; } assert.equal(WAYS.length, n); });
test('подсказка называет свой инструмент, а место лежит на острове', () => {
  const FORM = { metal: /металл/i, hand: /рук/i, hammer: /молот/i, fire: /ого?н/i, cold: /мороз/i, water: /вод/i, sand: /пес/i, salt: /сол/i, lava: /лав/i, oil: /масл/i, powder: /порох/i, spark: /ток/i, magnet: /магнит/i, wind: /вет[её]?р/i };
  for (const w of WAYS) { const id = w.stage + ' ' + w.tool; assert.match(w.take, FORM[w.tool], id); assert.match(w.take, /^Возьмите /, id); for (const t of [w.take, w.place]) assert.ok(t.length > 15 && t.length < 125 && !/[—–]|\.$/.test(t), `${id}: ${t}`); assert.ok(w.at.length >= 1 && w.at.length <= 4, id); for (const [x, y, z] of w.at) assert.ok(x > 1 && x < 15 && y > 2 && y < 9 && z > 1 && z < 15, `${id}: ${[x, y, z]}`); assert.ok(TOOLS[w.tool]); }
});
test('робот проверяет ровно те движения, которые показывает игра', () => { const robot = readFileSync(new URL('../robot/ways.mjs', import.meta.url), 'utf8'); assert.match(robot, /import \{ WAYS \} from '\.\.\/\.\.\/src\/play\/ways\.js'/); assert.match(robot, /for \(const w of WAYS\)|WAYS\.map/); });
