import test from 'node:test'; import assert from 'node:assert/strict';
import { spotsOf } from '../../src/engine/matter.js';
test('место, где считают воду и пар, стоит в мире: окно переехало, а место осталось', () => {
  const box = [41, 20, 34, 43, 23, 36], a = spotsOf([box], [16, 16, 32], 3), b = spotsOf([box], [32, 16, 32], 3);
  assert.deepEqual([...a.slice(0, 8)], [75, 12, 6, 1, 81, 21, 12, 0]); assert.deepEqual([...b.slice(0, 8)], [27, 12, 6, 1, 33, 21, 12, 0]); assert.equal(b[11], 0, 'второго места нет');
});
import { soundsOf, turnsOf } from '../../src/engine/matter.js'; import { CHANGES, LIVE, changesWGSL } from '../../src/materials.js'; import { SHOW } from '../../src/engine/wgsl/life.js'; import { REACT } from '../../src/engine/wgsl/heat.js'; import { makeConfig } from '../../src/config.js';
test('из ответа видеокарты видно, сколько вещества звучит и где оно', () => {
  const S = 3, i = new Int32Array(48 * 16), steps = 2, blocks = 1.5, sum = blocks * 8 * S ** 3 * steps; i.set([sum, sum * 12, sum * 15, sum * 24], 4 * 16 + 12); const q = soundsOf(i, steps, S, [16, 4, 32]);
  assert.ok(Math.abs(q.water.n - 1.5) < 1e-6); assert.deepEqual([q.water.x, q.water.y, q.water.z], [20, 9, 40]); assert.equal(q.lava.n, 0); assert.deepEqual(Object.keys(q), ['water', 'lava', 'steam', 'fire', 'sand']);
});
test('каждое превращение вещества видеокарта считает на своём месте', () => {
  assert.equal(new Set(CHANGES.map(c => c.id)).size, CHANGES.length); assert.ok(CHANGES.length <= LIVE, 'последнее место занято водой под током'); assert.equal(LIVE, 19); const text = changesWGSL(); CHANGES.forEach((c, k) => { if (c.rule) assert.match(text, new RegExp(`m=${c.to.toUpperCase()}; e=0\\.0; how=${k}u;`), c.id); });
  for (const id of ['salt-brine', 'ice-brine', 'brine-salt', 'brine-steam', 'brine-saltice', 'saltice-brine']) assert.ok(CHANGES.some(c => c.id === id), id);
  const i = new Int32Array(48 * 16), at = k => k < 12 ? (9 + (k >> 2)) * 16 + 12 + (k & 3) : (28 + (k - 12 >> 2)) * 16 + 12 + (k & 3); for (let k = 0; k < 20; k++) i[at(k)] = k + 1; assert.deepEqual(turnsOf(i), Array.from({ length: 20 }, (_, k) => k + 1)); assert.equal(turnsOf(i).length, LIVE + 1);
  assert.match(text, /fn turnAt\(k:u32\)->u32/);
});
test('в проходах не больше восьми буферов на запись и чтение: таков предел у всех видеокарт', () => { for (const code of [SHOW, REACT]) assert.ok((code(makeConfig(3)).match(/var<storage/g) || []).length <= 8); });
import { SALTY, SOAK } from '../../src/engine/wgsl/salt.js'; import { M } from '../../src/materials.js'; import { SNAP, RESTORE } from '../../src/engine/wgsl/rewind.js';
test('проходы соли: буферов не больше восьми, солёность лежит у капли и переживает перемотку', () => { const cfg = makeConfig(3); for (const code of [SOAK, SALTY, SNAP, RESTORE]) assert.ok((code(cfg).match(/var<storage/g) || []).length <= 8); assert.ok(M.salt > 10 && M.brine > 10 && M.saltice > 10); assert.match(SNAP(cfg), /sqrt\(/); });
test('молот не вышибает соль из воды: сцепление рвётся только у твёрдого', () => assert.match(REACT(makeConfig(3)), /shearOf\(m\)>0\.0/));
import { LAYERS, SINK, layered } from '../../src/engine/wgsl/sink.js';
test('тонуть и всплывать есть чему, только когда в мире и жидкость, и что-то ещё', () => {
  const kinds = (...l) => l.reduce((a, m) => a | 1 << M[m], 0); for (const l of [[], ['water'], ['sand'], ['sand', 'rock', 'chips'], ['water', 'steam', 'smoke'], ['lava', 'rock'], ['water', 'brine']]) assert.equal(layered(kinds(...l)), false, l.join('+')); for (const l of [['water', 'sand'], ['oil', 'water'], ['brine', 'ice'], ['oil', 'rock', 'steam'], ['lava', 'water'], ['water', 'brine', 'salt']]) assert.equal(layered(kinds(...l)), true, l.join('+')); assert.equal(layered(0xffff), true);
  for (const code of [LAYERS, SINK]) assert.ok((code(makeConfig(3)).match(/var<storage/g) || []).length <= 8);
});
