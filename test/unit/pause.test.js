// Этап сменили, а мир ещё не сделал ни шага: игра стоит на паузе или экран быстрее шестидесяти кадров. Кадр рисуется уже для нового этапа
import test from 'node:test'; import assert from 'node:assert/strict'; import { STAGES } from '../../src/stages.js'; import { yard } from './yard.js';

test('с этапа, где льют внутри поля, ушли на другой: первый же кадр рисуется, шага для этого не нужно', () => {
  for (const s of STAGES.filter(s => s.pour)) { const w = yard({ stage: s.id }); w.tools.choose(s.tools.find(t => ['water', 'sand', 'salt', 'oil', 'powder', 'lava', 'steam'].includes(t)), true); w.aim([8, 4, 8]); w.run(5); for (let i = 0; i < 60; i++) w.tools.field(1 / 60); assert.ok(w.tools.marks(0).length, s.id + ': поле не видно'); w.game.load('rubble', true); w.tools.reset(); w.tools.field(1 / 144); assert.doesNotThrow(() => w.tools.marks(0), s.id); }
});
test('вместо того, что льют, взяли другой инструмент: кадр до первого шага тоже рисуется', () => {
  for (const s of STAGES.filter(s => s.pour)) for (const fun of [false, true]) { if (fun && !s.fun) continue; const w = yard({ stage: s.id }); w.game.load(s.id, true, fun); w.tools.reset(); const flows = w.game.tools.filter(t => ['water', 'sand', 'salt', 'oil', 'powder', 'lava', 'steam'].includes(t)), rest = ['hand', 'hammer', 'cold', 'fire', 'magnet', 'stone', ...w.game.tools]; if (!flows.length) continue; for (const next of rest) { w.tools.choose(flows[0], true); w.aim([8, 4, 8]); w.run(5); for (let i = 0; i < 60; i++) w.tools.field(1 / 60); w.tools.choose(next, true); w.tools.field(1 / 144); assert.doesNotThrow(() => w.tools.marks(0), `${s.id}: ${flows[0]} → ${next}`); } }
});
