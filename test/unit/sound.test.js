import test from 'node:test';
import assert from 'node:assert/strict';
import { SOUNDS, level, sound } from '../../src/sound/synth.js';

const RATE = 24000, made = {}, wave = name => made[name] ||= sound(name, RATE), names = Object.keys(SOUNDS), loops = names.filter(n => SOUNDS[n].loop), shots = names.filter(n => !SOUNDS[n].loop);
const peak = a => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0), rms = a => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
function centre(a) { // средняя частота по спектру: высокий звук или низкий
  const n = 1024; let up = 0, all = 0; for (let f = 60; f < RATE / 2; f *= 1.09) { const w = 2 * Math.PI * f / RATE; let p = 0; for (let s = 0; s + n <= Math.min(a.length, n * 6); s += n) { let re = 0, im = 0; for (let i = 0; i < n; i++) { const k = a[s + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / n)); re += k * Math.cos(w * i); im += k * Math.sin(w * i); } p += re * re + im * im; } up += p * f * f; all += p * f; } return up / all;
}
const ring = a => { const m = peak(a); let last = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i]) > m * .1) last = i; return last / RATE; }; // сколько секунд звук слышен

test('звуки конечны и не перегружены', () => { for (const n of names) { const a = wave(n), p = peak(a); assert.ok(a.length > RATE * .02 && a.length <= RATE * 5, `${n}: ${a.length}`); assert.ok(a.every(Number.isFinite), n); assert.ok(p > .05 && p <= 1, `${n}: пик ${p}`); } });
test('одиночный звук начинается и кончается тишиной: без щелчков', () => { for (const n of shots) { const a = wave(n), tail = a.subarray(a.length - RATE * .004 | 0); assert.ok(Math.abs(a[0]) < .03, `${n}: начало ${a[0]}`); assert.ok(peak(tail) < .02, `${n}: конец ${peak(tail)}`); } });
test('петля сшита: на стыке нет скачка больше обычного', () => { for (const n of loops) { const a = wave(n); let step = 0; for (let i = 1; i < a.length; i++) step = Math.max(step, Math.abs(a[i] - a[i - 1])); assert.ok(Math.abs(a[0] - a[a.length - 1]) <= step, `${n}: ${Math.abs(a[0] - a[a.length - 1])} против ${step}`); const q = a.length >> 2; assert.ok(rms(a.subarray(0, q)) > rms(a) * .4 && rms(a.subarray(a.length - q)) > rms(a) * .4, `${n}: провал у стыка`); } });
test('одно зерно даёт одну и ту же волну, другое другую', () => { const a = sound('wood', RATE, 1), b = sound('wood', RATE, 1), c = sound('wood', RATE, 2); assert.deepEqual(a, b); assert.notDeepEqual(a, c); });
test('материалы различимы на слух', () => {
  const c = Object.fromEntries(['ground', 'wood', 'stone', 'iron', 'ice'].map(n => [n, centre(wave(n))])); assert.ok(c.ground < c.wood && c.wood < c.stone && c.stone < c.ice, JSON.stringify(c)); assert.ok(ring(wave('iron')) > ring(wave('wood')) * 3, `железо звенит ${ring(wave('iron'))}, дерево ${ring(wave('wood'))}`);
  assert.ok(centre(wave('lava')) < 400 && centre(wave('steam')) > 2500, `лава ${centre(wave('lava'))}, пар ${centre(wave('steam'))}`);
});
test('громкость выровнена: удары друг с другом, петли друг с другом', () => { const spread = list => { const l = list.map(n => 20 * Math.log10(level(wave(n), RATE, SOUNDS[n].loop))); return [Math.min(...l), Math.max(...l)]; }; for (const list of [loops, ['wood', 'stone', 'iron', 'ice', 'domino', 'barrel', 'ball', 'ground', 'sand', 'snow', 'glass']]) { const [a, b] = spread(list); assert.ok(b - a < 5, `${list}: от ${a.toFixed(1)} до ${b.toFixed(1)} дБ`); } });
test('всё считается быстро', () => { const t = performance.now(); for (const n of names) sound(n, 48000); assert.ok(performance.now() - t < 4000, `${performance.now() - t} мс`); });
