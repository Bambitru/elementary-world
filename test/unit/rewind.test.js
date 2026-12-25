import test from 'node:test';
import assert from 'node:assert/strict';
import { createRewind } from '../../src/engine/rewind.js';

// Мир из одного числа: по нему видно, какой момент восстановлен. Видеокарта заменена записью номеров мест
function toy(count = 5) {
  const w = { t: 0, score: 0, fits: true, shown: null };
  const matter = { origin: [0, 0, 0], snaps: new Map(), canSnap: () => w.fits, snap(slot) { this.snaps.set(slot, w.t); }, restore(a, b) { w.shown = [this.snaps.get(a), this.snaps.get(b)]; } };
  const bodies = { save: () => ({ t: w.t }), load(s, next) { w.t = s.t; w.next = next ? next.t : null; } }, meta = { get: () => ({ score: w.score }), set: m => { w.score = m.score; } };
  const r = createRewind({ matter, bodies, meta, snap: { every: 10, count } }); const live = n => { for (let i = 0; i < n; i++) { w.t++; w.score = -w.t; r.tick(); } };
  return { w, r, live };
}
const DT = 1 / 60;

test('пустая лента: перематывать нечего и ничего не ломается', () => { const { w, r } = toy(); assert.equal(r.length, 0); assert.equal(r.back(DT), null); r.release(); assert.equal(w.t, 0); assert.equal(r.active, false); });
test('снимок каждые десять шагов, старые вытесняются', () => { const { r, live } = toy(5); live(30); assert.equal(r.length, 3); live(200); assert.equal(r.length, 5); });
test('перемотка идёт назад и не уходит раньше начала ленты', () => {
  const { w, r, live } = toy(); live(47); let prev = Infinity; for (let i = 0; i < 400; i++) { const p = r.back(DT); assert.ok(p.left <= prev + 1e-9); prev = p.left; } assert.equal(prev, 0); r.release(); assert.equal(w.t, 10); assert.equal(w.score, -10);
});
test('короткое нажатие возвращает совсем недавнее', () => { const { w, r, live } = toy(); live(47); for (let i = 0; i < 6; i++) r.back(DT); r.release(); assert.ok(w.t < 47 && w.t >= 30, `вернулись к ${w.t}`); });
test('пока держим, видно промежуточное между двумя соседними снимками', () => { const { w, r, live } = toy(); live(47); const p = r.back(.05); assert.ok(p.mix >= 0 && p.mix <= 1); assert.equal(w.shown[0], 40); assert.equal(w.shown[1], 47); assert.equal(w.next, 47); });
test('после возврата будущее стёрто, лента пишется дальше', () => { const { w, r, live } = toy(20); live(50); for (let i = 0; i < 90; i++) r.back(DT); r.release(); const t = w.t; live(20); assert.equal(w.t, t + 20); for (let i = 0; i < 400; i++) r.back(DT); r.release(); assert.equal(w.t, 10); });
test('новый этап начинает ленту заново', () => { const { r, live } = toy(); live(40); r.clear(); assert.equal(r.length, 0); assert.equal(r.back(DT), null); });
test('если кубиков слишком много для снимка, лента очищается, а не врёт', () => { const { w, r, live } = toy(); live(40); w.fits = false; live(10); assert.equal(r.length, 0); w.fits = true; live(10); assert.equal(r.length, 1); });
test('чем дольше держим, тем быстрее едем, но не быстрее тройной скорости', () => { const { r, live } = toy(60); live(599); const a = r.back(DT).left, b = r.back(DT).left; for (let i = 0; i < 150; i++) r.back(DT); const c = r.back(DT).left, d = r.back(DT).left; assert.ok(c - d > (a - b) * 1.5); assert.ok(c - d <= 3 * DT + 1e-9); });
