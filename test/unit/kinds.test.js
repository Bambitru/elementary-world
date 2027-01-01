// Новые предметы: ворота и поршень стоят, где велено; приколотый лёд держит воду, пока цел; бочка взрывается; домино падает рядом
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { makeConfig, MAXB } from '../../src/config.js';
import { createBus } from '../../src/bus.js';
import { createBodies } from '../../src/engine/bodies.js';
import { KINDS } from '../../src/objects.js';
import { STAGES, T, groundOf } from '../../src/stages.js';
import { M } from '../../src/materials.js';
import { landOf } from '../../src/engine/land.js';

const map = landOf(groundOf(STAGES[0]), [16, 11, 16]), count = o => o.vox.reduce((a, v) => a + v, 0), at = o => o.rb.translation();
before(async () => { const w = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = w; });
function world(S = 3, ground = map) {
  const crumbs = [], heard = [], bus = createBus(), cfg = makeConfig(S); bus.on('*', e => heard.push(e));
  const b = createBodies({ RAPIER, cfg, bus, spit: (...a) => crumbs.push(a) }); b.reset(ground); b.make('ball', 4.2, 4.76, 8); return { b, crumbs, heard, cfg };
}
const run = (b, n) => { for (let i = 0; i < n; i++) b.step(1 / 60); }, force = (o, y) => { const i = new Int32Array(MAXB * 16), k = o.slot * 16; i[k + 1] = y; i[k + 6] = 9000; return { i, steps: 1 }; };

test('ворота не падают, не уходят от воды и едут туда, куда велено', () => {
  const { b } = world(), g = b.make('gate', 8.5, 6.5, 4.5); b.push(force(g, 900000)); run(b, 60); assert.ok(Math.abs(at(g).y - 6.5) < 1e-4, 'сдвинулись сами: ' + at(g).y);
  for (let i = 0; i < 30; i++) { b.move(g, [8.5, 6.5 - i / 30, 4.5]); b.step(1 / 60); } assert.ok(Math.abs(at(g).y - (6.5 - 29 / 30)) < 1e-4); assert.ok(Math.abs(g.v1.y + 2) < .05, 'скорость для воды ' + g.v1.y);
  const { data } = b.pack(); assert.ok(data[g.slot * 44 + 11] > 1e6, 'для видеокарты ворота неподъёмные');
});
test('ворота не берёт ни молот, ни огонь', () => { const { b, crumbs } = world(), g = b.make('gate', 8.5, 4.5, 4.5), n = count(g); b.strike({ x: 8.5, y: 5, z: 4.5 }, .9, .6); for (let i = 0; i < 90; i++) { b.heat(g, { x: 8.5, y: 5, z: 4.5 }, 1 / 60, 'fire'); b.step(1 / 60); } assert.equal(count(g), n); assert.equal(crumbs.length, 0); });
test('поршень поднимает шар', () => { const { b } = world(), l = [[5.5, 11.5], [6.5, 11.5], [5.5, 12.5], [6.5, 12.5]].map(([x, z]) => [b.make('lift', x, 4.5, z), x, z]); b.ball.rb.setTranslation({ x: 6, y: 5.8, z: 12 }, true); run(b, 30); const y0 = at(b.ball).y; for (let i = 0; i <= 60; i++) { for (const [o, x, z] of l) b.move(o, [x, 4.5 + i / 60, z]); b.step(1 / 60); } assert.ok(at(b.ball).y > y0 + .9, `был ${y0.toFixed(2)}, стал ${at(b.ball).y.toFixed(2)}`); });
test('приколотый лёд висит, а после удара падает', () => {
  const { b } = world(), i = b.make('ice', 5, 6.5, 4, { pinned: true }); b.push(force(i, -900000)); run(b, 60); assert.ok(Math.abs(at(i).y - 6.5) < 1e-4, 'не удержался'); assert.ok(b.pack().data[i.slot * 44 + 11] > 1e6);
  b.strike({ x: 5, y: 7, z: 4 }, .62, .6); run(b, 60); const left = b.list.filter(o => o && o.kind === 'ice'); assert.ok(left.every(o => at(o).y < 6), 'осколок висит в воздухе');
});
test('приколотый лёд тает от огня и отпускается', () => { const { b, crumbs } = world(), o = b.make('ice', 5, 6.5, 4, { pinned: true }); for (let i = 0; i < 300 && b.list[o.slot] === o && o.pinned; i++) { b.heat(o, { x: 5, y: 7, z: 4 }, 1 / 60, 'fire'); b.step(1 / 60); } assert.ok(!o.pinned || b.list[o.slot] !== o, 'так и держится'); assert.ok(crumbs.some(c => c[3] === M.water)); });
test('плотина от одного удара рушится вся и почти не оставляет крошки', () => {
  const { b, crumbs } = world(), dam = [4.5, 5.5].flatMap(y => [5.5, 6.5].map(x => b.make('ice', x, y, 12, { pinned: true, together: 'crack', T: -1 }))); run(b, 30); b.strike({ x: 5.5, y: 6, z: 12.4 }, .62, .6); run(b, 60); const left = b.list.filter(o => o && o.kind === 'ice').reduce((a, o) => a + count(o), 0); assert.ok(left < 864 * .2, 'осталось ' + left); assert.ok(crumbs.length < 864 * .25, 'крошки ' + crumbs.length); assert.ok(dam.every(o => !o.pinned || b.list[o.slot] !== o));
});
test('стенка из ящиков: тронули один, отпустились все', () => { const { b } = world(), w = [4.5, 5.5, 6.5].flatMap(y => [5.5, 6.5].map(x => b.make('crate', x, y, 12, { pinned: true, together: 'fall' }))); b.free(w[1]); assert.ok(w.every(o => !o.pinned)); });
test('взятое рукой отпускается', () => { const { b } = world(), o = b.make('crate', 5, 6.5, 4, { pinned: true }); b.free(o); run(b, 40); assert.ok(at(o).y < 6); assert.ok(o.mass < 1e6); });

test('домино тонкое и стоит само', () => { for (const S of [3, 4]) { const { b, cfg } = world(S), d = b.make('domino', 5, 4.5, 4); assert.ok(count(d) < (2 * S) ** 3 * .4); run(b, 240); const q = d.rb.rotation(); assert.ok(Math.abs(q.w) > .9999, `S ${cfg.S}: упало само`); } });
test('ряд домино падает до конца от удара молотом по первой костяшке', () => {
  for (const S of [3, 4]) for (const gap of [.65, .8]) {
    const { b } = world(S), row = []; for (let i = 0; i < 11; i++) row.push(b.make('domino', 3 + i * gap, 4.5, 12)); run(b, 20); const p = at(row[0]);
    b.strike({ x: p.x - .17, y: p.y + .3, z: p.z }, .62, .6); let n = 0; for (; n < 600 && row.some(o => Math.abs(o.rb.rotation().z) < .3); n++) b.step(1 / 60);
    const still = row.filter(o => Math.abs(o.rb.rotation().z) < .3).length; assert.equal(still, 0, `S ${S}, шаг ${gap}: стоят ${still}`); assert.equal(row.filter(o => count(o) > 0).length, 11);
  }
});
test('куда бы ни щёлкнули по костяшке, она падает к соседке', () => {
  for (const S of [3, 4]) for (const [dx, dy, dz] of [[-.17, .1, 0], [0, .1, .33], [.12, .3, .33], [0, .5, 0], [.1, .5, .2]]) { const { b } = world(S), row = []; for (let i = 0; i < 5; i++) row.push(b.make('domino', 4 + i * .75, 4.5, 12)); run(b, 10); b.strike({ x: 4 + dx, y: 4.5 + dy, z: 12 + dz }, .1, 0); run(b, 200); assert.ok(row.every(o => Math.abs(o.rb.rotation().z) > .3), `S ${S}, щелчок ${dx},${dy},${dz}: ` + row.map(o => o.rb.rotation().z.toFixed(2))); }
});
test('пропуск в ряду останавливает падение', () => { const { b } = world(), row = []; for (let i = 0; i < 9; i++) if (i !== 4 && i !== 5) row.push(b.make('domino', 3 + i * .7, 4.5, 12)); run(b, 20); const p = at(row[0]); b.strike({ x: p.x - .17, y: p.y + .3, z: p.z }, .62, .6); run(b, 360); assert.ok(row.slice(0, 4).every(o => Math.abs(o.rb.rotation().z) > .3), 'первые не упали'); assert.ok(row.slice(4).every(o => Math.abs(o.rb.rotation().z) < .1), 'перепрыгнуло через пропуск'); });

test('ящик от короткого огня сгорает весь, и соседний ящик тоже, а далёкий цел', () => {
  for (const S of [3, 4]) { const { b, crumbs } = world(S), a = b.make('crate', 6, 4.5, 12, { pinned: true }), c = b.make('crate', 6, 5.5, 12, { pinned: true }), far = b.make('crate', 12, 4.5, 12); let n = 0; for (; n < 900 && b.list.filter(o => o && o.kind === 'crate').length > 1; n++) { if (n < 15) b.heat(a, { x: 6.3, y: 4.8, z: 12.5 }, 1 / 60, 'fire'); b.step(1 / 60); } assert.ok(n > 90 && n < 800, `S ${S}: сгорели за ${n} шагов`); assert.equal(count(far), (2 * S) ** 3); assert.ok(crumbs.every(q => q[3] === M.smoke || q[3] === M.chips)); assert.ok(b.list[c.slot] !== c); }
});
test('бочка от огня взрывается не сразу, крошит камни рядом и толкает остальное', () => {
  const { b, heard, crumbs } = world(), k = b.make('barrel', 6, 4.5, 12), near = b.make('stone', 7.1, 4.5, 12), far = b.make('stone', 12, 4.5, 12), iron = b.make('iron', 4.9, 4.5, 12); let n = 0;
  for (; n < 300 && !heard.some(e => e.type === 'blast'); n++) { if (n < 20) b.heat(k, { x: 6, y: 5, z: 12 }, 1 / 60, 'fire'); b.step(1 / 60); } assert.ok(n > 15 && n < 150, `взрыв через ${n} шагов`); assert.equal(b.list[k.slot] === k, false, 'бочка осталась'); run(b, 5);
  assert.ok(b.list[near.slot] !== near || count(near) < 120, 'камень рядом цел'); assert.equal(count(far), 216); assert.ok(Math.hypot(iron.rb.linvel().x, iron.rb.linvel().y, iron.rb.linvel().z) > 1, 'железо не шелохнулось'); assert.ok(crumbs.some(c => c[3] === M.smoke));
});
test('бочка взрывается от молота и от сильного удара, соседние бочки подхватывают', () => {
  const { b, heard } = world(), a = b.make('barrel', 6, 4.5, 12), c = b.make('barrel', 7.4, 4.5, 12); b.strike({ x: 6, y: 5, z: 12 }, .62, .6); run(b, 120); assert.equal(heard.filter(e => e.type === 'blast').length, 2); assert.ok(b.list[a.slot] !== a && b.list[c.slot] !== c);
  const w = world(); const o = w.b.make('barrel', 6, 10, 12); o.rb.setLinvel({ x: 0, y: -6, z: 0 }, true); run(w.b, 90); assert.equal(w.heard.filter(e => e.type === 'blast').length, 1, 'не взорвалась от падения');
});
test('поставленная бочка взрывается через две секунды: фитиль укорачивается, во вторую секунду одно мерцание', () => {
  for (const S of [3, 4]) {
    const { b, heard } = world(S), o = b.make('barrel', 6, 4.5, 4), n = 2 * S, seen = [], glow = []; b.light(o); let i = 0, a = null;
    for (; i < 200 && !heard.some(e => e.type === 'blast'); i++) { b.flush((slot, d) => { if (slot === o.slot && b.list[slot] === o) a = d; }); let w = 0, red = 0; for (let k = 0; k < a.length; k += 2) if (a[k]) { if ((a[k] >> 8 & 255) >= n) w++; else red += a[k + 1] >> 8 & 255; } seen.push(w); glow.push(red); b.step(1 / 60); }
    assert.ok(Math.abs(i - 120) <= 1, `S ${S}: взрыв через ${i} шагов`); assert.equal(seen[0], 8); assert.ok(seen[60] <= 4, 'за первую секунду фитиль не укоротился'); assert.equal(seen.at(-1), 1); assert.ok(seen.every((v, k) => !k || v <= seen[k - 1]), 'фитиль вырос');
    const up = glow.map(v => v > glow[0]), starts = up.flatMap((v, k) => v && !up[k - 1] ? [k] : []); assert.equal(starts.length, 1, 'мерцаний: ' + starts.length); assert.ok(starts[0] > 60, 'мерцает в первую секунду'); assert.equal(up.at(-1), false);
  }
});
test('горящую бочку удар взрывает сразу, а снимок и память страны помнят фитиль', () => {
  const { b, heard } = world(), o = b.make('barrel', 6, 4.5, 4); b.light(o); run(b, 30); const s = b.save(), kept = b.pick([b.list[o.slot]]); b.strike({ x: 6, y: 5, z: 4 }, .62, .6); run(b, 12); assert.equal(heard.filter(e => e.type === 'blast').length, 1, 'молот не взорвал');
  b.load(s); run(b, 80); assert.equal(heard.filter(e => e.type === 'blast').length, 1, 'после перемотки взорвалась раньше'); run(b, 15); assert.equal(heard.filter(e => e.type === 'blast').length, 2, 'после перемотки не взорвалась');
  b.lay(kept); run(b, 80); assert.equal(heard.filter(e => e.type === 'blast').length, 2); run(b, 15); assert.equal(heard.filter(e => e.type === 'blast').length, 3, 'из памяти страны вышла без фитиля');
});
test('бочка лежит спокойно и сама не взрывается', () => { const { b, heard } = world(); b.make('barrel', 6, 4.5, 4); run(b, 200); assert.ok(!heard.some(e => e.type === 'blast')); });

test('снимок помнит ворота и приколотый лёд', () => {
  const { b } = world(), g = b.make('gate', 8.5, 4.5, 4.5), i = b.make('ice', 5, 6.5, 4, { pinned: true }), s = [g.slot, i.slot], snap = b.save(); for (let k = 0; k < 20; k++) { b.move(b.list[s[0]], [8.5, 4.5 - k * .05, 4.5]); b.step(1 / 60); } b.free(b.list[s[1]]); run(b, 40); b.load(snap);
  run(b, 40); assert.ok(Math.abs(at(b.list[s[0]]).y - 4.5) < 1e-4, 'ворота не вернулись'); assert.ok(b.list[s[1]].pinned && Math.abs(at(b.list[s[1]]).y - 6.5) < 1e-4, 'лёд не вернулся');
});
test('луч проходит сквозь стекло, а шар нет', () => {
  const g = landOf(groundOf({ ground(k) { k.base(T.GRASS, T.DIRT); k.set(6, 6, 4, 6, 6, 9, T.GLASS); } }), [16, 11, 16]), { b } = world(3, g), r = b.ray([4.2, 5, 7], [1, 0, 0], b.ball); assert.ok(!r || r.t > 5, 'луч упёрся в стекло'); b.ball.rb.setLinvel({ x: 9, y: 0, z: 0 }, true); run(b, 60); assert.ok(at(b.ball).x < 5.4, 'шар прошёл сквозь стекло');
});
test('у каждого предмета есть имя, раскраска и крошка', () => { for (const [k, K] of Object.entries(KINDS)) { assert.ok(K.name, k); if (k === 'ball' || K.round) { assert.ok(!K.paint, k + ': круглые раскрашены в skins.js'); continue; } const c = K.paint(1, 1, 1, 6, .5, false); assert.ok(c.length === 3 && c.every(v => v >= 0 && v <= 300), k + c); assert.ok(K.crumb !== undefined, k); } });
