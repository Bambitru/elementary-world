// Вещества вдали от окна: ждут своего часа, не двоятся после перемотки, не теряются при другой точности сетки
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAfar, join, pack, rescale, unpack } from '../../src/play/afar.js';

const S = 4, pile = (x, z, n = 50, code = 2) => Array.from({ length: n }, (_, i) => [(x + i % 5 * .1) * S, 18 * S, (z + i * .01) * S, code, 20 + i]), sum = a => unpack(a).reduce((s, c) => s + (c[3] >> 4) + 1, 0);
test('место, вещество, размер и температура переживают упаковку', () => { const list = [[-12.5, 60.25, 1275.5, 1 + 112, 1250], [0, 0, 0, 13, -160], [640.03, 71.97, 33.4, 12, 20]], back = unpack(pack(list)); back.forEach((c, i) => { for (let k = 0; k < 3; k++) assert.ok(Math.abs(c[k] - list[i][k]) < .02, `${c[k]} и ${list[i][k]}`); assert.equal(c[3], list[i][3]); assert.ok(Math.abs(c[4] - list[i][4]) <= .5); }); });
test('окно уехало и вернулось: ближнее отдаётся один раз, дальнее ждёт', () => {
  const a = createAfar({ near: 60 }), got = a.leave(); assert.equal(a.count, 0); assert.equal(a.take([10, 0, 10], S).length, 0, 'кубики ещё в пути'); got(pack([...pile(10, 10), ...pile(200, 200, 30)])); assert.equal(a.count, 80);
  assert.equal(a.take([120, 0, 120], S).length, 0); const near = a.take([30, 0, 30], S); assert.equal(near.length / 5, 50); assert.equal(a.count, 30); assert.equal(a.take([30, 0, 30], S).length, 0, 'отдали второй раз'); assert.equal(a.take([190, 0, 190], S).length / 5, 30); assert.equal(a.parts.length, 0);
});
test('перемотка: старый список остаётся каким был, и кубики, пришедшие с опозданием, в нём есть', () => { const a = createAfar({ near: 60 }), got = a.leave(), was = a.parts; got(pack(pile(10, 10))); a.take([10, 0, 10], S); assert.equal(a.count, 0); a.parts = was; assert.equal(a.count, 50); assert.equal(a.take([10, 0, 10], S).length / 5, 50); });
test('сохранение и чтение: тот же список, при другой точности столько же вещества на том же месте', () => {
  const a = createAfar({ near: 60 }); a.leave()(pack(pile(10, 10, 4000))); a.leave()(pack(pile(200, 100, 500, 1 + 112))); const kept = join(a.parts), b = createAfar({ near: 60 }); b.load(kept, S, S); assert.equal(b.count, 4500);
  const c = createAfar({ near: 60 }); c.load(kept, 4, 3); const near = c.take([10, 0, 10], 3); assert.ok(Math.abs(sum(near) / (4000 * 27 / 64) - 1) < .1, 'вещества ' + sum(near)); /* дробные кубики округляются случайно: запас в пять отклонений */ const [x, y, z] = unpack(near)[0]; assert.ok(Math.abs(x / 3 - 10.2) < .6 && Math.abs(y / 3 - 18) < .2 && z / 3 > 9.9); assert.ok(Math.abs(sum(c.take([200, 0, 100], 3)) / (500 * 8 * 27 / 64) - 1) < .06);
});
test('мельче сетка: кубиков больше, вещества столько же', () => { const a = rescale(pack(pile(10, 10, 3000)), 3, 4); assert.ok(Math.abs(sum(a) / (3000 * 64 / 27) - 1) < .05, String(sum(a))); assert.equal(rescale(a, 4, 4), a); });
test('слишком много дальних кубиков: забываем самые старые', () => { const a = createAfar({ near: 10, most: 1000 }); for (let i = 0; i < 6; i++) a.leave()(pack(pile(20 * i, 0, 300))); a.trim(); assert.ok(a.count <= 1000 && a.count >= 700, String(a.count)); assert.equal(a.take([0, 0, 0], S).length, 0); assert.ok(a.take([100, 0, 0], S).length > 0); });
test('ушли из страны, пока кубики ещё в пути: они всё равно дойдут и до записи, и до возвращения', () => { const a = createAfar({ near: 60 }), got = a.leave(), kept = a.parts; assert.equal(join(kept).length, 0); got(pack(pile(10, 10))); assert.equal(join(kept).length / 5, 50); const b = createAfar({ near: 60 }); b.parts = kept; assert.equal(b.take([10, 0, 10], S).length / 5, 50); });
