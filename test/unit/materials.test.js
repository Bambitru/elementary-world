import test from 'node:test';
import assert from 'node:assert/strict';
import { MATERIALS, M, GONE, idsWGSL, propsWGSL, changesWGSL, looksWGSL } from '../../src/materials.js';

test('номера веществ совпадают с порядком в таблице', () => { MATERIALS.forEach((m, i) => assert.equal(M[m.key], i)); assert.ok(MATERIALS.length <= 16, 'в номер кубика помещается 16 веществ'); assert.ok(GONE > 16 * 8); });
test('каждое превращение ведёт в существующее вещество', () => {
  for (const m of MATERIALS) for (const t of [...(m.turns || []), ...(m.fuel ? [m.fuel] : [])]) assert.ok(t.to in M, `${m.key} → ${t.to}`);
});
test('превращения не зацикливаются: то, во что вещество превратилось, не превращается сразу обратно', () => {
  for (const m of MATERIALS) for (const t of m.turns || []) {
    const T = t.T ?? t.over ?? t.under, back = (MATERIALS[M[t.to]].turns || []).filter(b => b.to === m.key);
    for (const b of back) { if (b.over !== undefined && !b.latent) assert.ok(T <= b.over, `${m.key} ⇄ ${t.to}`); if (b.under !== undefined && !b.latent) assert.ok(T >= b.under, `${m.key} ⇄ ${t.to}`); }
  }
});
test('шейдер знает все вещества', () => {
  const p = idsWGSL(), c = changesWGSL(), l = looksWGSL();
  MATERIALS.forEach((m, i) => { assert.match(p, new RegExp(`const ${m.key.toUpperCase()}=${i}u;`)); assert.match(c, new RegExp(`case ${i}u:`)); assert.match(l, new RegExp(`case ${i}u:`)); });
});
test('новое вещество добавляется одним описанием', () => {
  const oil = { key: 'oil', name: 'Масло', rho: .8, grav: 1, cond: .04, rest: .93, visc: .9, look: { a: [.2, .15, .05], b: [.3, .2, .1], shape: 'drop' }, fuel: { over: 200, heat: 12, steps: 90, to: 'smoke', T: 900 } };
  const all = [...MATERIALS, oil], n = all.length - 1;
  assert.match(idsWGSL(all), new RegExp(`const OIL=${n}u;`)); assert.match(propsWGSL(all), new RegExp(`array<f32,${n + 1}>\\([^)]*0\\.8\\)`));
  assert.match(changesWGSL(all), new RegExp(`case ${n}u:[^\\n]*m=SMOKE`)); assert.doesNotThrow(() => looksWGSL(all));
});
test('числа в шейдере всегда с точкой: целые WGSL не примет', () => assert.doesNotMatch(propsWGSL(), /array<f32,\d+>\((?:[^)]*,)?-?\d+[,)]/));
test('соль не берётся из ниоткуда: пар и талая вода пресные, а выкипевшая солёная капля с вероятностью своей солёности оставляет крупинку', () => {
  const t = (from, to) => MATERIALS[M[from]].turns.find(q => q.to === to); assert.equal(t('water', 'steam').bond, 0); assert.equal(t('ice', 'water').bond, 0); assert.equal(t('steam', 'water').bond, 0); assert.equal(t('brine', 'steam').bond, 0); assert.equal(t('brine', 'steam').leaves, 'salt');
  assert.match(changesWGSL(), /<bond0\)\{ m=SALT;/); assert.equal(MATERIALS[M.water].bond || 0, 0); assert.ok(MATERIALS[M.brine].bond > .06);
});
test('солёная вода кипит позже, а мёрзнет холоднее пресной', () => { const at = (k, up) => MATERIALS[M[k]].turns.find(t => up ? t.over !== undefined : t.under !== undefined); assert.ok(at('brine', true).over > at('water', true).over); assert.ok(at('brine').under < at('water').under - 15); assert.ok(MATERIALS[M.saltice].turns[0].over < 0 && MATERIALS[M.saltice].turns[0].T > at('brine').under, 'растаяла и тут же не замёрзла'); });
