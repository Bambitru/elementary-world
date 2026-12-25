import test from 'node:test'; import assert from 'node:assert/strict';
import { createPace } from '../../src/engine/pace.js';
import { FLOOR, LIMIT } from '../../src/config.js';
const run = (p, n, o) => { let r, asked = 0; for (let i = 0; i < n; i++) { r = p.tick({ budget: r ? r.budget : LIMIT, ...o, ...(r ? { budget: r.budget } : {}) }); if (r.coarse) asked++; } return { ...r, asked }; };

test('видеокарта не успевает, кубиков много: предел опускается, но не ниже пола', () => {
  const r = run(createPace(), 6, { fps: 25, alive: 30000, ms: 34 }); assert.ok(r.budget < 26000, `предел ${r.budget}`);
  assert.equal(run(createPace(), 200, { fps: 12, alive: 30000, ms: 80 }).budget, FLOOR);
});
test('браузер сам держит 30 кадров, а видеокарта свободна: ничего не меняем', () => {
  const r = run(createPace(), 60, { fps: 30, alive: 30000, ms: 5 }); assert.equal(r.budget, LIMIT); assert.equal(r.asked, 0);
});
test('короткая просадка не в счёт', () => { const p = createPace(); let budget = LIMIT; for (let i = 0; i < 40; i++) { const r = p.tick({ fps: i % 3 ? 20 : 60, alive: 30000, ms: 30, budget }); budget = r.budget; assert.equal(r.coarse, false); } assert.equal(budget, LIMIT); });
test('стало легче: предел возвращается и останавливается на полном', () => { const r = run(createPace(), 200, { budget: 9000, fps: 60, alive: 5000, ms: 6 }); assert.equal(r.budget, LIMIT); });
test('шесть секунд подряд тяжело даже без кубиков: просит крупную сетку один раз', () => {
  assert.equal(run(createPace(), 11, { fps: 24, alive: 100, ms: 38 }).asked, 0); assert.equal(run(createPace(), 40, { fps: 24, alive: 100, ms: 38 }).asked, 1);
});
test('видеокарта не сообщает время: судим по кадрам', () => { const r = run(createPace(), 12, { fps: 24, alive: 30000, ms: 0 }); assert.ok(r.budget < LIMIT); assert.equal(r.asked, 1); });
test('на крупной сетке видеокарта почти свободна: в следующий раз можно мелкую', () => {
  const calm = { fps: 60, alive: 3000, ms: 2.5 }; const seen = (n, o) => { const p = createPace(); let got = 0; for (let i = 0; i < n; i++) if (p.tick({ budget: LIMIT, ...o }).roomy) got++; return got; };
  assert.equal(seen(19, calm), 0); assert.equal(seen(60, calm), 1); assert.equal(seen(60, { ...calm, ms: 6 }), 0); assert.equal(seen(60, { ...calm, ms: 0 }), 0); assert.equal(seen(60, { ...calm, fps: 40 }), 0); assert.equal(seen(60, { ...calm, alive: 0 }), 0); // в пустом мире свободна любая
});
