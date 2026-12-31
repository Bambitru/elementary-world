import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { makeConfig, MAXB } from '../../src/config.js';
import { createBus } from '../../src/bus.js';
import { createBodies } from '../../src/engine/bodies.js';
import { STAGES, groundOf } from '../../src/stages.js';
import { M } from '../../src/materials.js';
import { landOf } from '../../src/engine/land.js';

const cfg = makeConfig(3), map = landOf(groundOf(STAGES[0]), [16, 11, 16]), count = o => o.vox.reduce((a, v) => a + v, 0);
before(async () => { const w = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = w; });
function world() {
  const crumbs = [], heard = [], bus = createBus(); bus.on('*', e => heard.push(e));
  const b = createBodies({ RAPIER, cfg, bus, spit: (...a) => crumbs.push(a) }); b.reset(map); b.make('ball', 4.2, 4.76, 8);
  return { b, crumbs, heard };
}
const run = (b, n) => { for (let i = 0; i < n; i++) b.step(1 / 60); };

test('новый камень состоит из 216 кубиков, а шар всегда предмет номер ноль', () => {
  const { b } = world(), s = b.make('stone', 5, 6, 4);
  assert.equal(count(s), 216); assert.equal(b.ball.slot, 0); assert.equal(s.slot, 1);
});
test('сколотое не исчезает: уцелевшие кубики и крошка вместе дают целый камень', () => {
  const { b, crumbs } = world(), s = b.make('stone', 5, 6, 4);
  b.chip(s, (x, y, z) => Math.hypot(x, y - .5, z) < .4);
  assert.ok(crumbs.length > 10); assert.equal(count(s) + crumbs.length, 216); assert.ok(crumbs.every(c => c[3] === M.rock));
});
const topOf = o => { // середина верха уцелевшей части: туда и целится игрок
  let sx = 0, sz = 0, n = 0, top = -1; const d = o.dim, t = o.rb.translation(); for (let k = 0, z = 0; z < d; z++) for (let y = 0; y < d; y++) for (let x = 0; x < d; x++, k++) if (o.vox[k]) { sx += x; sz += z; n++; top = Math.max(top, y); }
  return { x: t.x + (sx / n + .5) / d - .5, y: t.y + (top + 1) / d - .5, z: t.z + (sz / n + .5) / d - .5 };
};
test('молот раскалывает камень не больше чем за три удара по верху', () => {
  for (let k = 0; k < 20; k++) { const { b } = world(); b.make('stone', 5, 6, 4); let n = 0; for (let o; (o = b.list.find(o => o && o.kind === 'stone')) && n < 10; n++) b.strike(topOf(o), .62, .6); assert.ok(n <= 3, `ударов ${n}`); }
});
test('разрезанный пополам камень становится двумя предметами', () => {
  const { b, crumbs } = world(), s = b.make('stone', 5, 6, 4);
  b.chip(s, x => Math.abs(x) < .1);
  const parts = b.list.filter(o => o && o.kind === 'stone'); assert.equal(parts.length, 2);
  assert.equal(parts.reduce((a, o) => a + count(o), 0) + crumbs.length, 216);
});
test('железо и шар молоту не поддаются', () => {
  const { b, crumbs } = world(), s = b.make('iron', 5, 6, 4); b.strike({ x: 5, y: 6.5, z: 4 }, .62, .6); b.strike({ x: 4.2, y: 5.4, z: 8 }, .62, .6);
  assert.equal(count(s), 216); assert.equal(crumbs.length, 0);
});
test('лёд под огнём тает в воду, а сам по себе лежит', () => {
  const { b, crumbs } = world(), s = b.make('ice', 5, 4.5, 4); run(b, 120); assert.equal(count(s), 216, 'лёд растаял без огня');
  for (let i = 0; i < 240 && b.list[1]; i++) { const t = b.list[1].rb.translation(); b.heat(b.list[1], { x: t.x, y: t.y + .3, z: t.z }, 1 / 60, 'fire'); b.step(1 / 60); }
  assert.ok(crumbs.length > 60, `капель ${crumbs.length}`); assert.ok(crumbs.every(c => c[3] === M.water));
});
test('раскалённый камень плавится в лаву', () => {
  const { b, crumbs } = world(), s = b.make('stone', 5, 4.5, 4);
  for (let i = 0; i < 200 && b.list[1]; i++) { b.heat(b.list[1], { x: 5, y: 5, z: 4 }, 1 / 60, 'fire'); b.step(1 / 60); }
  assert.ok(crumbs.some(c => c[3] === M.lava));
});
test('удар о землю слышен: событие с местом и силой', () => {
  const { b, heard } = world(); b.make('iron', 8, 8, 11.6); run(b, 60);
  const h = heard.filter(e => e.type === 'hit' && e.power > 5); assert.ok(h.length > 0); assert.ok([h[0].x, h[0].y, h[0].z].every(Number.isFinite)); assert.ok(Math.abs(h[0].x - 8) < 1 && Math.abs(h[0].y - 4) < .5);
});
test('камень, упавший с большой высоты, крошится сам', () => { const { b, crumbs } = world(); b.make('stone', 4, 10, 4); run(b, 70); assert.ok(crumbs.length > 0); });
test('вода толкает шар вверх', () => {
  const { b } = world(), i = new Int32Array(MAXB * 16); const m = b.ball.rb.mass(); i[1] = Math.round(m * 3 * 3 * 1000); i[6] = 3000;
  b.push({ i, steps: 1 }); b.step(1 / 60); assert.ok(b.ball.rb.linvel().y > .3); b.push({ i: new Int32Array(MAXB * 16), steps: 1 }); assert.equal(b.ball.wet, 0, 'вышел из воды'); assert.equal(b.ball.rb.gravityScale(), 1);
});
test('больше 48 предметов не помещается, и это не ошибка', () => { const { b } = world(); let last; for (let i = 0; i < MAXB + 3; i++) last = b.make('crate', 2 + i % 12, 6 + (i / 12 | 0), 4); assert.equal(last, null); assert.equal(b.list.filter(Boolean).length, MAXB); });
test('снимок возвращает всё как было: места, формы, число предметов', () => {
  const { b } = world(), s = b.make('stone', 5, 4.5, 4), c = b.make('crate', 5, 5.5, 4); run(b, 30); b.chip(s, (x, y) => y > .3); run(b, 5);
  const snap = b.save(), was = b.list.filter(Boolean).map(o => [o.slot, o.kind, count(o), ...Object.values(o.rb.translation())]);
  b.strike({ x: 5, y: 5, z: 4 }, .9, .6); b.ball.rb.applyImpulse({ x: 40, y: 10, z: 0 }, true); b.make('iron', 8, 9, 4); run(b, 60);
  b.load(snap); const now = b.list.filter(Boolean).map(o => [o.slot, o.kind, count(o), ...Object.values(o.rb.translation())]);
  assert.equal(now.length, was.length); now.forEach((r, i) => r.forEach((v, k) => typeof v === 'number' ? assert.ok(Math.abs(v - was[i][k]) < 1e-5, `${r} против ${was[i]}`) : assert.equal(v, was[i][k])));
  run(b, 60); assert.ok(b.ball.rb.translation().y > 4.5, 'после возврата мир живой, шар лежит на земле');
});
test('упавшее с острова исчезает, а о шаре сообщают', () => {
  const { b } = world(); b.make('crate', 0.2, 5, .2); b.ball.rb.setTranslation({ x: -5, y: 3, z: 8 }, true); const lost = b.step(1 / 60); assert.equal(lost, true);
  run(b, 90); assert.equal(b.list.filter(o => o && o.kind === 'crate').length, 0);
});
test('число кубиков для рисования не больше места в буфере', () => { const { b } = world(); b.make('stone', 5, 6, 4); let n = 0; b.flush((slot, data) => { n++; assert.equal(data.length, cfg.VSLOT * 2); }); assert.equal(n, 2); b.flush(() => assert.fail('второй раз отдавать нечего')); });

test('шар катают через край ямы во все стороны, и физика не падает', () => { // Rapier 0.21 падал на паре «шар и земля из вокселей»
  for (const st of STAGES) for (let k = 0; k < 6; k++) {
    const b = createBodies({ RAPIER, cfg, bus: createBus(), spit() { } }); b.reset(landOf(groundOf(st), [16, 11, 16])); b.make('ball', ...st.ball); for (const o of st.bodies) b.make(...o);
    for (let i = 0; i < 240; i++) { if (i % 60 === 10) { const a = k + i, v = 4 + k; b.ball.rb.setLinvel({ x: Math.cos(a) * v, y: k, z: Math.sin(a) * v * .4 }, true); } b.step(1 / 60); }
  }
});
test('обломки падают, катятся и сталкиваются с шаром без сбоев', () => {
  for (let k = 0; k < 8; k++) { const { b } = world(); for (let i = 0; i < 4; i++) { const o = b.make(i % 2 ? 'stone' : 'crate', 4 + i, 6 + i, 7.5); b.chip(o, (x, y, z) => x + y * (i - 1.5) + z * .4 > .1 * k - .3); } b.ball.rb.setLinvel({ x: 6, y: 2, z: 0 }, true); run(b, 200); }
});
test('земля и обломок собираются в коробки без дыр и наложений', async () => {
  const { boxesOf } = await import('../../src/engine/boxes.js'), n = 7, has = (x, y, z) => (x * 5 + y * 3 + z * 7) % 4 !== 0, seen = new Uint8Array(n ** 3);
  for (const [a, b, c, d, e, f] of boxesOf(n, n, n, has)) for (let z = c; z < f; z++) for (let y = b; y < e; y++) for (let x = a; x < d; x++) seen[x + n * (y + n * z)]++;
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) assert.equal(seen[x + n * (y + n * z)], has(x, y, z) ? 1 : 0);
  assert.equal(boxesOf(4, 4, 4, () => true).length, 1);
});
test('разбитый лёд почти не оставляет крошки, камень оставляет меньше половины', () => { // иначе шар вязнет в проходе
  const left = kind => { let all = 0, crumbs = 0; for (let k = 0; k < 12; k++) { const { b, crumbs: dropped } = world(); all += count(b.make(kind, 5, 6, 4)); for (let n = 0, o; (o = b.list.find(o => o && o.kind === kind)) && n < 10; n++) b.strike(topOf(o), .62, .6); crumbs += dropped.length; } return crumbs / all; };
  const ice = left('ice'), stone = left('stone'); assert.ok(ice < .2, `льда ${ice.toFixed(2)}`); assert.ok(stone > .2 && stone < .5, `камня ${stone.toFixed(2)}`);
});
test('пустой ответ, без единого шага, ничего не меняет', () => { const { b } = world(), i = new Int32Array(MAXB * 16); i[1] = 90000; i[6] = 9000; b.push({ i, steps: 1 }); b.step(1 / 60); const v = b.ball.rb.linvel().y, wet = b.ball.wet; assert.ok(wet > 0 && v > 0); b.push({ i: new Int32Array(MAXB * 16), steps: 0 }); assert.equal(b.ball.rb.linvel().y, v); assert.equal(b.ball.wet, wet); });
test('силы, посчитанные до появления предмета, ему не достаются', () => {
  const { b } = world(), s = b.make('crate', 8, 9, 4), i = new Int32Array(MAXB * 16); i[s.slot * 16 + 1] = 900000; i[s.slot * 16 + 6] = 9000; b.pack(); b.step(1 / 60); const v = s.rb.linvel().y;
  b.push({ i, steps: 1, behind: 1 }); assert.equal(s.rb.linvel().y, v, 'ответ старше предмета'); b.pack(); b.push({ i, steps: 1, behind: 1 }); b.step(1 / 60); assert.ok(s.rb.linvel().y > v, 'а этот уже его');
  assert.deepEqual(b.newborn.splice(0), [0, s.slot]); assert.deepEqual(b.newborn, []);
});
// Вода понарошку: выталкивает по объёму шарового куска, тянет за собой воду, упруго отвечает на быстрый сдвиг и опаздывает.
// Как и настоящий шейдер, она сама доводит предмет до места, где он окажется, когда процессор узнает о последних силах
function pool(b, o, { level = 7, lag = 0, gaps = false, firm = 4, steps = 700 }) {
  const m = o.rb.mass(), S = cfg.S, line = [], seen = [], gains = [], R0 = .75, dt = 1 / 60; let was = 0, at = null, spring = 0, sum = null, n = 0, applied = 0;
  for (let i = 0; i < steps; i++) {
    const { data } = b.pack(undefined, i - applied), k = o.slot * 44; let v = data[k + 9] / S - data[k + 37] / S, y = data[k + 1] / S - data[k + 37] / S * dt * (i - applied + 1) / 2, up = 0; for (let j = applied; j < i; j++) { up += gains[j]; y += up * dt; } v += up;
    const h = Math.max(0, Math.min(2 * R0, level - y + R0)), add = o.isBall ? S ** 3 * Math.PI * h * h * (R0 - h / 3) : S ** 3 * Math.max(0, Math.min(1, level - y + .5)); at ??= y; spring = spring * .85 - firm * add * (y - at); const J = add * .4 * (.7 * was - v) + spring + add * 20 / 60; was = v; at = y; gains.push(J / (m + .8 * add));
    sum = { J: J + (sum ? sum.J : 0), add: (sum ? sum.add : 0) + add }; n++; if (!gaps || i % 3 !== 1) { line.push({ ...sum, n, at: i }); sum = null; n = 0; }
    if (line.length && line[0].at <= i - lag) { let r = null; while (line.length && line[0].at <= i - lag) { const q = line.shift(); r = r ? { J: r.J + q.J, add: r.add + q.add, n: r.n + q.n, at: q.at } : q; } const R = new Int32Array(16 * MAXB), a = o.slot * 16; R[a + 1] = Math.round(r.J * 1000 * S); R[a + 6] = Math.round(r.add * 1000 * cfg.SUB); b.push({ i: R, steps: r.n, behind: i - r.at }); applied = r.at + 1; }
    b.step(dt); seen.push(o.rb.translation().y);
  }
  const tail = seen.slice(-150); return { swing: Math.max(...tail) - Math.min(...tail), y: tail.reduce((a, v) => a + v, 0) / tail.length, top: Math.max(...seen.slice(40)) };
}
// Неровная вода: толкает предмет то сильнее, то слабее, а процессор узнаёт об этом на lag шагов позже. seen: где предмет на самом деле и где он на экране
function choppy(b, o, { lag, wave, flow = 0, steps = 400 }) {
  const m = o.rb.mass(), S = cfg.S, seen = [], push = i => { const v = o.rb.linvel(); return [(flow - v.x) * m * .3 * (flow ? 1 : 0), m * 20 / 60 + m * wave * Math.sin(i / 12 * 2 * Math.PI)]; }, line = [];
  for (let i = 0; i < steps; i++) { b.pack(undefined, Math.min(i, lag)); line.push(push(i)); if (line.length > lag) { const [x, y] = line.shift(), R = new Int32Array(16 * MAXB), a = o.slot * 16; R[a] = Math.round(x * 1000 * S); R[a + 1] = Math.round(y * 1000 * S); R[a + 6] = 7 * 1000 * cfg.SUB; b.push({ i: R, steps: 1, behind: lag }); } b.step(1 / 60); seen.push([o.rb.translation(), o.s1.t].map(t => [t.x, t.y, t.z])); }
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), tail = seen.slice(-181), shake = k => { let path = 0; for (let i = 1; i < tail.length; i++) path += far(tail[i][k], tail[i - 1][k]); return (path - far(tail[0][k], tail.at(-1)[k])) / 3; }; return { real: shake(0), shown: shake(1), apart: Math.max(...tail.map(t => far(...t))), speed: far(tail[0][0], tail.at(-1)[0]) / 3 };
}
test('предмет на неровной воде на экране не дрожит, хотя силы приходят с опозданием', () => { for (const lag of [1, 2, 3, 4]) for (const wave of [.3, .5]) { const { b } = world(), o = b.make('crate', 8, 9, 8), r = choppy(b, o, { lag, wave }), id = `опоздание ${lag}, волна ${wave}: `; assert.ok(r.real > .1, id + `а он и не качался: ${r.real.toFixed(3)}`); assert.ok(r.shown < .06, id + `на экране дрожь ${r.shown.toFixed(3)} блока в секунду, на деле ${r.real.toFixed(3)}`); } });
test('предмет, который несёт течением, на экране не отстаёт', () => { for (const flow of [.5, 1, 3]) { const { b } = world(), o = b.make('crate', 3, 9, 8), r = choppy(b, o, { lag: 1, wave: 0, flow, steps: Math.round(5 / flow * 60) + 200 }); assert.ok(r.speed > flow * .5 || o.rb.translation().x > 8, `не плывёт: ${r.speed}`); assert.ok(r.apart < .07, `течение ${flow}: на экране отстал на ${r.apart.toFixed(3)} блока`); } });
test('шар на воде успокаивается, даже если видеокарта отвечает на четыре шага позже', () => { for (const lag of [0, 1, 2, 3, 4]) for (const firm of [0, 4]) for (const gaps of [false, true]) { const { b } = world(); b.ball.rb.setTranslation({ x: 8.5, y: 7.9, z: 8 }, true); const r = pool(b, b.ball, { lag, firm, gaps }), id = `опоздание ${lag}, упругость ${firm}, неровно ${gaps}: `; assert.ok(r.swing < .02, id + `качается на ${r.swing.toFixed(3)}`); assert.ok(Math.abs(r.y - 7.37) < .05, id + `высота ${r.y.toFixed(2)}`); assert.ok(r.top < 8.3, id + `выпрыгнул на ${r.top.toFixed(2)}`); } });
test('лёд, который почти плавает у самого дна, не дрожит при любом опоздании', () => { for (const lag of [0, 1, 2, 3, 4]) { const { b } = world(), s = b.make('ice', 8.5, 3.55, 8), r = pool(b, s, { lag, level: 3.9, firm: 2 }); assert.ok(r.swing < .012, `опоздание ${lag}: дрожит на ${r.swing.toFixed(3)}`); assert.ok(r.y > 3.4 && r.y < 3.7, `высота ${r.y.toFixed(2)}`); } });

// ---------- показ записи ----------
test('предмет ведут по записи: место точное, скорость для воды верная, силы не сбивают', () => {
  const { b } = world(), o = b.make('crate', 6, 6, 8), way = n => [6 + n * .05, 6 + Math.sin(n / 10) * .4, 8, 0, Math.sin(n * .01), 0, Math.cos(n * .01)]; let n = 0; b.lead = q => q === o ? way(n) : null;
  for (; n < 60; n++) { o.rb.applyImpulse({ x: -40, y: 30, z: 20 }, true); b.step(1 / 60); const t = o.rb.translation(), q = o.rb.rotation(), v = way(n); assert.ok(Math.hypot(t.x - v[0], t.y - v[1], t.z - v[2]) < 1e-4, `шаг ${n}`); assert.ok(Math.abs(q.y - v[4]) < 1e-4); if (n > 1) { assert.ok(Math.abs(o.v1.x - 3) < .02, `скорость ${o.v1.x}`); assert.ok(Math.abs(o.rb.angvel().y - 1.2) < .03, `вращение ${o.rb.angvel().y}`); } }
  b.lead = null; const y = o.rb.translation().y; run(b, 60); assert.ok(o.rb.translation().y < y - .3, 'отпустили, а он висит');
});
test('приколотый предмет в записи поехал: значит, его уже откололи', () => { const { b } = world(), o = b.make('ice', 6, 6, 8, { pinned: true }); let x = 6; b.lead = q => q === o ? [x, 6, 8, 0, 0, 0, 1] : null; run(b, 5); assert.ok(o.pinned, 'стоит, как стоял'); for (let i = 0; i < 20; i++) { x += .05; b.step(1 / 60); } assert.ok(!o.pinned); assert.ok(Math.abs(o.rb.translation().x - 7) < 1e-3); });
test('чего в записи нет, то живёт само', () => { const { b } = world(), o = b.make('crate', 6, 7, 8); b.lead = () => null; run(b, 90); assert.ok(o.rb.translation().y < 5); });

// ---------- качение ----------
const flat = () => { const { b } = world(); b.reset(landOf(groundOf({ ground(g) { g.set(0, 15, 0, 3, 0, 15, 1); } }), [16, 11, 16])); return { b, ball: b.make('ball', 2, 4.75, 8) }; }; // ровный пол
const spin = (o, v) => { o.rb.setLinvel({ x: v, y: 0, z: 0 }, true); o.rb.setAngvel({ x: 0, y: 0, z: -v / .75 }, true); }, fast = o => { const v = o.rb.linvel(); return Math.hypot(v.x, v.z); };
test('шар катится всё медленнее и совсем останавливается', () => {
  const { b, ball } = flat(); run(b, 20); spin(ball, 1.5); run(b, 60); assert.ok(fast(ball) > .9, `встал слишком резко: ${fast(ball)}`); run(b, 300); assert.ok(fast(ball) < .001, `всё ещё катится: ${fast(ball)}`);
});
test('слабый постоянный толчок лежащий шар не сдвигает, сильный сдвигает', () => {
  for (const [a, moves] of [[.35, false], [1, true]]) { const { b, ball } = flat(); run(b, 20); const x = ball.rb.translation().x; for (let i = 0; i < 300; i++) { ball.rb.applyImpulse({ x: ball.rb.mass() * a / 60, y: 0, z: 0 }, true); b.step(1 / 60); } const far = ball.rb.translation().x - x; assert.ok(moves ? far > 1 : far < .02, `толчок ${a}: ушёл на ${far}`); }
});
