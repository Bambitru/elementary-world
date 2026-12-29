// Запись строкой: туда и обратно, помещается в сообщение, узнаётся в любом тексте, испорченную и чужую бессмыслицу не берём
import test from 'node:test';
import assert from 'node:assert/strict';
import { packer, readLetter, seal, unpacker, writeLetter } from '../../src/play/letter.js';
import { createRecorder, stepsOf, tapeOf } from '../../src/play/recorder.js';

let seed = 1; const rnd = () => { seed = Math.imul(seed ^ seed >>> 15, 0x2C1B3C6D) + 0x9E3779B9 | 0; return ((seed ^ seed >>> 13) >>> 0) / 2 ** 32; }, shake = a => (rnd() - .5) * 2 * a;
const CAM = [.4, .8, 18, 8, 3, 8], eyeOf = ([yaw, pitch, dist, x, y, z], k = 1) => [x + Math.sin(yaw) * Math.cos(pitch) * dist * k, y + Math.sin(pitch) * dist * k, z + Math.cos(yaw) * Math.cos(pitch) * dist * k], to = (eye, p) => { const d = p.map((v, i) => v - eye[i]), l = Math.hypot(...d); return d.map(v => v / l); };
// plan: [{ n: шагов, down, tool, half, at: куда на острове смотрит курсор, cam, v: скорость шара, say, things }]
function play(plan, { wide = 1, id = 'mill', S = 3, points = 812, spent = { water: 41.27 }, kicks = 1 } = {}) {
  const rec = createRecorder(); rec.start({ id, S }); let x = 4, held = false, t = 0; for (const q of plan) for (let i = 0; i < q.n; i++, t++) {
    const down = !!q.down, cam = q.cam ? q.cam(i) : CAM, eye = eyeOf(cam, wide), at = q.at ? q.at(i) : [8, 4, 8]; rec.input({ eye, dir: to(eye, at), cam, down, start: down && !held, up: !down && held, tool: q.tool || 'water', slow: false, touch: false, force: q.force || 1, finish: !!q.finish && !i }); held = down; if (q.say) q.say(rec, i); x += (q.v || 0) / 60; const a = x / .75;
    rec.frame({ things: [[0, 'ball', [x, 4.75 + (q.bob || 0) * Math.sin(t / 9), 8, 0, 0, -Math.sin(a / 2), Math.cos(a / 2)]], ...(q.things ? q.things(i) : [])], mechs: [{ open: Math.min(1, t / 300), fill: 0, on: t > 100, angle: t * .02, turned: t * .003, spin: 1.2 }], flow: down ? 4 : 0 });
  } return rec.finish({ points, spent, kicks });
}
const paid = tool => (r, i) => r.pay(tool, 1 / 60), kicked = r => r.event('kick', { power: .83 }), hand = (x, z) => i => [x + Math.sin(i / 25) + shake(.03), 4, z + Math.cos(i / 31) + shake(.03)]; // рука ведёт курсор и дрожит
const attempt = opt => play([{ n: 70, at: hand(6, 7) }, { n: 200, down: true, at: hand(6, 8), say: paid('water') }, { n: 80, at: hand(9, 8), cam: i => [.4 + i * .01, .8, 18, 8, 3, 8] }, { n: 40, down: true, at: hand(4, 8) }, { n: 1, say: kicked }, { n: 400, v: 2, bob: .01 }], opt);
const close = (a, b, eps, text) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= eps, `${text}: ${a} и ${b}`));

test('кодер: любые числа возвращаются такими же', () => {
  for (let round = 0; round < 40; round++) { const m = [0, 1, 2].map(() => ({ p: 32768, n: 0 })), w = [0, 1, 2].map(() => ({ p: 32768, n: 0 })), list = Array.from({ length: 400 + round * 37 }, () => rnd() < .8 ? [Math.floor(rnd() * 3), rnd() < [.02, .5, .97][round % 3] ? 1 : 0] : [9, Math.floor(rnd() * 1024)]), p = packer(); for (const [k, v] of list) if (k === 9) p.raw(v, 10); else p.bit(m[k], v); const u = unpacker(p.done()); for (const [k, v] of list) assert.equal(k === 9 ? u.raw(10) : u.bit(w[k]), v); }
});
test('строка туда и обратно: этап, очки, расход, лента и путь те же', () => {
  for (const opt of [{}, { S: 4, wide: 1.37, id: 'pit' }]) {
    const r = attempt(opt), got = readLetter(writeLetter(r)); assert.ok(got.rec, got.bad); const q = got.rec, a = tapeOf(r), b = tapeOf(q); assert.deepEqual([q.id, q.S, q.n, q.points, q.kicks, q.spent, q.tidy], [r.id, r.S, r.n, 812, 1, { water: 41.27 }, true]);
    const strip = x => stepsOf(x).map(s => [s.id, s.from, s.to, s.times, s.power && Math.round(s.power * 100)]); assert.deepEqual(strip(q), strip(r)); assert.ok(strip(q).length === 2);
    for (let n = 0; n < r.n; n++) { const x = a.input(n), y = b.input(n); assert.deepEqual([y.down, y.start, y.up, y.tool, y.kick, y.force, y.finish], [x.down, x.start, x.up, x.tool, x.kick, x.force, x.finish], `шаг ${n}`); if (x.down) { close(x.dir, y.dir, .003, `взгляд на шаге ${n}`); close(x.eye, y.eye, .06, `глаз на шаге ${n}`); } close(x.cam, y.cam, .035, `камера на шаге ${n}`); const p = a.pose(0, 'ball', n), v = b.pose(0, 'ball', n); close(p.slice(0, 3), v.slice(0, 3), .03, `шар на шаге ${n}`); const m = a.mech(0, n), k = b.mech(0, n); assert.equal(m.on, k.on); close([m.open, m.fill, m.turned], [k.open, k.fill, k.turned], .03, `ворота на шаге ${n}`); }
  }
});
test('в строке только латинские буквы и цифры, и у похожих попыток она совсем разная', () => { const a = writeLetter(attempt()), b = writeLetter(attempt({ points: 813 })); assert.match(a, /^EW1[0-9A-Za-z]+$/); let same = 0; for (let i = 12; i < 100; i++) if (a[i] === b[i]) same++; assert.ok(same < 12, `совпало ${same}`); });
test('минутная попытка с дрожащей рукой и десятком предметов помещается в одно сообщение', () => {
  const fall = i => Array.from({ length: 9 }, (_, k) => { const t = Math.max(0, i - k * 14) / 60, a = Math.min(1.45, t * t * 6); return [k + 1, 'domino', [5 + k * .7 + Math.sin(a) * .3, 4.5 + Math.cos(a) * .4, 8, 0, 0, -Math.sin(a / 2), Math.cos(a / 2)]]; }), r = play([{ n: 90, at: hand(6, 7) }, { n: 600, down: true, at: hand(6, 8), say: paid('water'), things: () => fall(0) }, { n: 120, at: hand(9, 8), cam: i => [.4 + Math.sin(i / 40), .8 + Math.sin(i / 70) * .2, 18, 8, 3, 8], things: () => fall(0) }, { n: 1800, v: .25, bob: .3, things: fall }, { n: 60, down: true, at: hand(4, 8), things: () => fall(999) }, { n: 1, say: kicked, things: () => fall(999) }, { n: 700, v: 1, things: () => fall(999) }]); const s = writeLetter(r); assert.ok(r.n > 2500, `шагов ${r.n}`); assert.ok(s.length < 4000, `знаков ${s.length}`);
});
test('строка узнаётся в любом тексте: слова вокруг, пробелы, переносы и невидимые знаки внутри', () => { const s = writeLetter(attempt()), broken = s.replace(/(.{37})/g, '$1\n'), spaced = s.replace(/(.{50})/g, '$1 \u200b'); for (const text of [s, `  ${s}\n`, `Смотри, как я прошёл: ${s} Попробуй лучше!`, `«${s}»`, broken, spaced, `EW-что-то ${s}`, `${s} ${s}`]) assert.equal(readLetter(text).rec && readLetter(text).rec.points, 812, text.slice(0, 40)); });
test('обрезанную, испорченную и подправленную строку не берём', () => {
  const s = writeLetter(attempt()); for (const k of [4, 11, 13, 40, s.length >> 1, s.length - 1]) assert.equal(readLetter(s.slice(0, k)).bad, 'torn', `осталось ${k}`); assert.equal(readLetter(s.slice(5)).bad, 'none');
  for (let i = 3; i < s.length; i += 7) { const c = s[i] === 'a' ? 'b' : 'a'; assert.ok(readLetter(s.slice(0, i) + c + s.slice(i + 1)).bad, `знак ${i}`); }
});
test('пусто, не строка и строка из новой игры: у каждого случая своё слово', () => { assert.equal(readLetter('').bad, 'empty'); assert.equal(readLetter('  \n').bad, 'empty'); assert.equal(readLetter(null).bad, 'empty'); assert.equal(readLetter('привет, как дела').bad, 'none'); assert.equal(readLetter('https://example.com/EWok').bad, 'none'); assert.equal(readLetter('EW4' + writeLetter(attempt()).slice(3)).bad, 'newer'); });
test('бессмыслица с верной суммой не роняет игру и не подвешивает её', () => {
  const t0 = performance.now(); for (let i = 0; i < 1500; i++) { const bytes = Uint8Array.from({ length: 1 + Math.floor(rnd() * 300) }, () => i % 5 ? Math.floor(rnd() * 256) : i % 10 ? 255 : 0), got = readLetter(seal(bytes)); assert.ok(got.bad === 'torn' || got.rec); }
  assert.ok(readLetter(seal(new Uint8Array(20000))).bad); assert.ok(readLetter(seal(new Uint8Array(20000).fill(255))).bad); const ms = performance.now() - t0; assert.ok(ms < 8000, `${Math.round(ms)} мс`);
});
test('запись из строки не выходит за пределы игры', () => { const r = attempt(); for (const bad of [{ ...r, points: 1200 }, { ...r, things: [] }, { ...r, S: 6 }, { ...r, things: [{ ...r.things[0], slot: 77 }] }]) assert.equal(readLetter(writeLetter(bad)).bad, 'torn'); });
test('запись из FUN-режима: в ней лишний материал, поэтому прежние выпуски попросят обновиться, а этот прочтёт', () => { const plain = attempt({ id: 'pit', spent: { water: 41 } }), party = attempt({ id: 'pit', spent: { lava: 41 } }); assert.match(writeLetter(plain), /^EW1/); const line = writeLetter(party); assert.match(line, /^EW3/); const got = readLetter(line); assert.ok(got.rec, got.bad); assert.deepEqual(got.rec.spent, { lava: 41 }); });
