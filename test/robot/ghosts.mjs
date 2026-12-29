// Фантомные звёзды: там, где игра их обещает, этап проходится без единого толчка. node ghosts.mjs [часть названия]
import { open, suite, must } from './robot.mjs'; import { player } from './actions.mjs';
import { STAGES } from '../../src/stages.js';
const S = process.argv.includes('--fine') ? 4 : 3; process.argv = process.argv.filter(a => a !== '--fine');

// Протолкнуть шар ношей: взять предмет в at, поставить его за шаром и вести вправо до площадки. Высоту ноши задаёт колесо мыши, смотрим сверху
const SHOVE = `function* shove(P, K, at, o = {}) {
  const { tools, input, camera, bodies } = K; Object.assign(camera.goal, { pitch: 1.45, yaw: 0, dist: 19, tx: 7.6, ty: 4, tz: 8 }); yield* P.wait(50); if (tools.id !== 'hand') tools.choose('hand', true);
  P.at(at); yield* P.wait(3); input.down = input.start = true; yield* P.wait(2); const b = bodies.held; P.must(b, 'не взял предмет'); let h = b.K.stand ? .5 : 1.1; const q = () => b.rb.translation(), c = () => P.ball(), floor = o.floor ?? 4, x0 = o.x0 ?? 3.2, z0 = o.z ?? 8.5;
  const height = v => { v = Math.max(.2, Math.min(5, v)); if (Math.abs(v - h) > .01) { input.onWheel((h - v) / .003); h = v; } }, go = (x, y, z) => { height(y - floor - .5); P.at([x, floor, z]); };
  for (let n = 0; n < 60 && q().y < floor + 2.5; n++) { height(3); P.at(o.lift || [at[0], floor, at[2]]); yield; }
  for (let n = 0; n < 300; n++) { const s = c(); if (s.x > x0 + 2.1 && q().x < s.x - 1.2 || q().y < floor + .95 && q().x < s.x - .85) break; go(x0, s.x > x0 + 1.6 ? floor + 1.8 : floor + .7, s.z); yield; } // опускаем у самой стенки: ноша выдавливает шар вправо
  for (let n = 0; n < 160; n++) { const s = c(); if (s.y < floor - 1) break; go(Math.max(x0 - .1, s.x - 1.4), floor + .7, s.z); if (q().y < floor + .95 && Math.abs(q().z - s.z) < .25) break; yield; }
  for (let n = 0; n < 700 && !P.done() && !(o.until && o.until(c())); n++) { const s = c(); go(q().x + (o.lag ?? .4), floor + .7, s.z + (s.z - z0) * .5); yield; } // шар уходит вбок: жмём с той же стороны
  if (o.keep) return { go, q, c }; input.down = false; input.up = true; yield; }
const top = (K, kind, x0 = -9, x1 = 99) => { const t = K.bodies.list.filter(o => o && o.kind === kind).map(o => o.rb.translation()).filter(t => t.x > x0 && t.x < x1).sort((a, b) => b.y - a.y)[0]; return t && [t.x, t.y + .4, t.z]; };
const push = function* (P, K, z, most = 14) { for (let i = 0; i < most && !P.done(); i++) { const b = P.ball(), x = b.x - 1.6; yield* P.blow([x, 4, b.z], [x + 3.4, 4, z], P.done, 60); } };`;
export const GHOSTS = {
  rubble: `const { tools, input, camera, bodies } = K; Object.assign(camera.goal, { pitch: 1.45, yaw: 0 }); yield* P.wait(50); if (tools.id !== 'hand') tools.choose('hand', true); P.at([7.5, 6, 7.5]); yield* P.wait(3); input.down = input.start = true; yield* P.wait(2);
    const o = bodies.held; P.must(o, 'не взял камень'); let h = 1.1; const q = () => o.rb.translation(), c = () => P.ball(), go = (x, y, z) => { const v = Math.max(.2, Math.min(5, y - 4.5)); if (Math.abs(v - h) > .01) { input.onWheel((h - v) / .003); h = v; } P.at([x, 4, z]); };
    for (const [z, far] of [[7.5, 10], [8.5, 11]]) { // камнем в руке раздвигаем остальные
      for (let n = 0; n < 200 && !(q().x < 6.65 && Math.abs(q().z - z) < .25); n++) { go(6.25, 6.7, z); yield; } for (let n = 0; n < 120 && !(q().y < 4.95 && Math.abs(q().z - z) < .2); n++) { go(6.25, 4.7, z); yield; }
      for (let n = 0, stall = 0, was = 0; n < 400 && q().x < far && stall < 40; n++) { go(q().x + .4, 4.7, z); stall = q().x - was < .004 ? stall + 1 : 0; was = q().x; yield; } }
    for (let n = 0; n < 90 && q().y <= 6.6; n++) { go(Math.min(q().x, 9), 7.2, 7.9); yield; } for (let n = 0; n < 240; n++) { const b = c(); if (b.x > 5.3 && q().x < b.x - 1.2) break; go(3.2, b.x > 4.8 ? 5.8 : 4.7, b.z); yield; }
    for (let n = 0; n < 160; n++) { const b = c(); go(b.x - 1.4, 4.7, b.z); if (q().y < 4.92 && Math.abs(q().z - b.z) < .25) break; yield; } for (let n = 0; n < 700 && !P.done(); n++) { const b = c(); go(q().x + .4, 4.7, b.z + (b.z - 7.9) * .5); yield; }`,
  plate: `yield* P.carry([4.6, 5, 3.6], [[9, 5.4, 3], [10, 4.4, 3]]); yield* P.open(200); yield* shove(P, K, [6.1, 5, 4.2]);`,
  well: `yield* P.wait(4); for (const p of [[5, 3, 7.5], [4, 4, 7.5], [4, 4, 7.5], [4, 4, 7.5]]) { K.input.force = 3; if (!P.done()) yield* P.use('water', [p], 130); } K.input.force = 1; yield* P.till(P.done, 200);`,
  vessels: `yield* P.wait(4); K.input.force = 3; yield* P.use('water', [[4, 5, 9]], 500); K.input.force = 1; yield* P.till(P.done, 200);`,
  tower: `yield* P.carry([5.95, 7.7, 9.5], [[9.4, 5, 9.6], [9.6, 4.4, 11.6]]); yield* P.wait(200); const h = yield* shove(P, K, top(K, 'crate', 7), { floor: 6.7, z: 9, keep: 1, until: b => b.x > 6.3 && b.y < 5.4 }); for (let n = 0; n < 120; n++) { const s = h.c(); h.go(s.x - 1.4, 7.4 - Math.min(n, 60) / 60 * 2.6, s.z); yield; } for (let n = 0; n < 500 && !P.done(); n++) { const s = h.c(); h.go(h.q().x + .4, 4.7, s.z + (s.z - 8.5) * .5); yield; }`,
  updraft: `for (let i = 0; i < 4 && !P.on(); i++) yield* P.blow([5.2, 7, 3.6], [8, 7, 3.6], P.on, 240); P.must(yield* P.till(() => P.ball().y > 7.4, 400), 'шар не взлетел'); yield* P.wait(30); yield* P.blow([2.4, 8, 9], [6, 8, 9], () => P.ball().x > 6.4, 200); for (let i = 0; i < 9 && !P.done(); i++) { const x = P.ball().x - 1.6; yield* P.blow([x, 6, P.ball().z], [x + 3.4, 6, 9], P.done, 60); }`,
  lake: `yield* P.blow([2.4, 5, 8.5], [6, 5, 8.5], () => P.ball().x > 5.6, 200); yield* push(P, K, 8.5);`,
  cannon: `for (let i = 0; i < 12 && !P.heard.shot; i++) yield* P.use('fire', [[4, 4.9, 3]], 15); yield* P.till(P.done, 200);`,
  chain: `yield* P.carry([5.2, 5, 11.8], [[5.4, 5, 7], [5.5, 4, 4.5]]); yield* P.carry([7.6, 5, 12], [[7.4, 5, 8], [7.5, 4, 4.5]]); yield* P.open(300); yield* shove(P, K, [7.5, 4.2, 4.5]);`,
  gap: `yield* P.wait(60); yield* P.carry([7.5, 5, 4.5], [[7, 5, 8], [4.5, 4, 12]]); yield* P.open(200); yield* shove(P, K, [4.5, 5, 12]);`,
  domino: `yield* P.blow([6, 5, 3.4], [9, 5, 3.4], P.on, 120); yield* P.open(400); yield* P.blow([2.4, 5, 8.5], [6, 5, 8.5], () => P.ball().x > 5.6, 200); yield* push(P, K, 8.5);`,
  mill: `for (let i = 0; i < 3 && !P.on(); i++) yield* P.blow([8.8, 5, 2.6], [5, 5, 3.4], P.on, 160); yield* P.open(200); yield* P.blow([2.4, 5, 8.5], [6, 5, 8.5], () => P.ball().x > 5.6, 200); yield* push(P, K, 8.5);`,
  dune: `for (let i = 0; i < 4 && !P.on(); i++) yield* P.blow([4.7, 5, 3.5], [8.5, 5, i % 2 ? 3.2 : 3.6], P.on, 90); yield* P.open(200); yield* P.blow([2.4, 5, 8.5], [6, 5, 8.5], () => P.ball().x > 5.6, 200); yield* push(P, K, 8.5);`,
  geyser: `for (let i = 0; i < 4 && !P.on(); i++) yield* P.blow([1.7, 4, 3.7], [5.5, 4, 3.75], P.on, 150); yield* P.open(300); yield* P.blow([2.4, 5, 8.5], [6, 5, 8.5], () => P.ball().x > 5.6, 200); yield* push(P, K, 8.5);`,
  drain: `yield* P.carry([12.2, 5, 12.4], [[8, 5, 12.9], [5.5, 4, 13.5]]); P.must(yield* P.till(() => P.ball().y < 4.8, 1800), 'вода не ушла'); yield* P.wait(110); yield* shove(P, K, [5.5, 4.2, 13.5], { z: 9 });`,
  pump: `yield* P.use('magnet', [[11.2, 4.5, 12.4], [9.4, 4.5, 12.3], [7.4, 4.5, 12.6], [5.5, 4.5, 13.5]], 26); yield* P.till(P.done, 2600);`
};
const list = Object.entries(GHOSTS); await suite([['робот знает каждую обещанную звезду', async () => { const said = STAGES.filter(s => s.ghost).map(s => s.id).sort().join(), known = list.map(([id]) => id).sort().join(); must(said === known, `в игре ${said}, у робота ${known}`); return list.length + ' этапов'; }], ...list.map(([id, body]) => [`${STAGES.find(s => s.id === id).n} ${id}: без толчков`, async () => {
  const g = await open({ s: S, w: 480, h: 320 }), P = player(g); try { for (let k = 1; ; k++) { try { // нужно доказать, что так можно, поэтому до трёх попыток
    await P.load(id); await g.ev(() => KIT.game.setFun(true)); /* кое-где помогает лишний материал */ const said = await g.ev(async ([lib, body]) => { const play = (0, eval)(`(function* (P, K) { ${lib}\n${body} })`), gen = KIT.actor.play({ play: P => play(P, KIT) }); let n = 0; try { while (!gen.next().done && !KIT.screen.isWon()) { KIT.actor.track(); await KIT.run(1); if (++n > 4800) return 'слишком долго'; } } catch (e) { return e.message; } finally { KIT.actor.drop(); } await KIT.run(4); return n; }, [SHOVE, body]);
    must(!g.errors.length, g.errors.join(' | ')); must(typeof said === 'number', said + ': ' + await P.state()); const r = await P.result(); must(r.ok, 'не дошёл: ' + r.text); must(await g.ev(() => KIT.game.kicks) === 0, 'толкал'); must(await g.ev(id => (KIT.game.save.ghosts || []).includes(id), id), 'звезда не засчитана'); return `${(said / 60).toFixed(0)} с игры, ${r.text}${k > 1 ? `, с ${k}-й попытки` : ''}`;
  } catch (e) { if (k > 2 || g.errors.length) throw e; } } } finally { await g.close(); }
}])]);
