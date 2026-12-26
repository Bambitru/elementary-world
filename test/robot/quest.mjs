// Лабиринт с настоящими веществами: робот жмёт те же клавиши и льёт те же элементы, что игрок
// node test/robot/quest.mjs [комната] [--fine]     каждая комната отдельно
// node test/robot/quest.mjs --all [--fine]          весь лабиринт подряд, как играет человек
import { open, suite, must } from './robot.mjs';
import { labyrinth } from '../../src/maze/plan.js'; import { runAt as runFor } from '../unit/walker.js';
import { P as INK } from '../../src/world/paint.js'; import { T } from '../../src/stages/blocks.js';
const flag = f => { const on = process.argv.includes(f); process.argv = process.argv.filter(a => a !== f); return on; }, S = flag('--fine') ? 4 : 3, ALL = flag('--all'), W = labyrinth();
export const runAt = k => runFor(W, k);
// Выполняется в странице
export const driver = ([INK, T]) => {
  const { game, bodies, camera, input, tools } = KIT, q = game.quest, t = () => bodies.ball.rb.translation(), v = () => bodies.ball.rb.linvel(), run = n => KIT.run(n), B = globalThis.BOT = { say: [], why: '' }, land = (x, y, z) => game.land.at(Math.floor(x), Math.floor(y), Math.floor(z));
  const steer = (dx, dz) => { const s = Math.sin(camera.goal.yaw), c = Math.cos(camera.goal.yaw); q.want = [c * dx - s * dz, -s * dx - c * dz]; }, stop = () => { q.want = [0, 0]; }, face = (x, z) => { const p = t(), d = [x - p.x, z - p.z], l = Math.hypot(...d) || 1; return [d[0] / l, d[1] / l, l]; };
  const where = () => { const p = t(), r = q.parts[q.part]; return `отрезок ${q.part} ${r.room}, шар ${[p.x - r.org[0], p.y - r.org[1], p.z - r.org[2]].map(a => a.toFixed(1)).join(' ')}, откатов ${q.backs}`; }, bad = s => { stop(); throw new Error(s + ': ' + where() + (B.why ? ` (${B.why})` : '')); };
  B.go = async (x, z, { near = .55, limit = 14, jump = true, until = null, brake = true } = {}) => {
    let slow = 0; for (let i = 0; i < limit * 60; i++) {
      if (q.back) B.why = q.back.why; if (until && until()) return true; const [dx, dz, l] = face(x, z); if (l < near) { stop(); return true; } const p = t(), h = Math.hypot(v().x, v().z);
      if (brake && l < h * .16) stop(); else steer(dx, dz); if (brake && bodies.pull < 10 && h * h / 13 > l && v().x * dx + v().z * dz > 0) steer(-v().x / h, -v().z / h);
      const y = Math.floor(p.y - .6), hot = [1.1, 1.5].some(a => land(p.x + dx * a, y - .5, p.z + dz * a) === T.MAGMA); slow = h < 1.1 ? slow + 1 : 0; if (jump && q.skills.jump && (slow > 9 || hot)) { q.leap(true); slow = 0; } else q.leap(false);
      for (const a of [0, 1]) { const b = [Math.floor(p.x + dx * 1.15), Math.floor(p.y) + a, Math.floor(p.z + dz * 1.15)], kind = land(...b); if (kind === INK.BRAMBLE || kind === INK.LAKEICE && b[1] >= q.parts[q.part].floor) { stop(); await B.use('fire', b.map(c => c + .5), 1.6, () => land(...b) !== kind); await B.wait(1.2, () => !land(...b)); } }
      await run(1);
    } bad(`не дошёл до ${x.toFixed(1)},${z.toFixed(1)}`);
  };
  B.wait = async (sec, until) => { stop(); for (let i = 0; i < sec * 60; i++) { if (q.back) B.why = q.back.why; if (until && until()) return true; await run(1); } return !until; };
  B.hop = async (x, z, o) => { const [dx, dz] = face(x, z); steer(dx, dz); q.leap(true); await run(2); q.leap(false); return B.go(x, z, { jump: false, near: .9, ...o }); };
  B.use = async (id, p, sec, until) => { // держать кнопку мыши на точке: камера едет, поэтому целимся каждый кадр
    if (!q.tools.includes(id)) bad('нет элемента ' + id); const at = k => typeof p === 'function' ? p(k) : p; tools.choose(id, true); KIT.aim(...at(0)); await run(1); for (let i = 0; i < sec * 60; i++) { if (until && until()) break; KIT.aim(...at(i / sec / 60)); // p: точка или путь от 0 до 1
      input.down = true; input.start = i === 0; await run(1); } KIT.up(); await run(1);
  };
  B.full = async id => B.wait(9, () => (q.info().charge[id] ?? 1) > .98); // подождать, пока элемент наберётся
  const need = async (ok, sec, text) => { if (!await B.wait(sec, ok)) bad(text); };
  B.ROUTE = { // p отрезок, L точка на полу в его координатах, A точка в воздухе
    async moat(p, L, A) { await B.go(...L(3.6, 8.5)); await B.use('water', A(7.6, 4, 8.5), 3.4); await B.wait(1); },
    async bowl(p, L, A) { await B.go(...L(4.5, 8.5)); for (let i = 0; i < 3 && !game.mech.on; i++) { await B.use('water', A(10, 4.5, 3), 3.2, () => game.mech.on); await B.wait(2.5, () => game.mech.on); if (!game.mech.on) await B.full('water'); } await need(() => game.mech.open > .95, 4, 'ворота не открылись'); },
    async mill(p, L, A) { await B.go(...L(4.8, 8.5)); for (let i = 0; i < 4 && game.mech.open < .97; i++) { await B.use('water', A(7.6, 6.6, 3.5), 3.4, () => game.mech.open > .99); await B.full('water'); } if (game.mech.open < .97) bad('колесо не подняло ворота: оборот ' + game.mech.turned.toFixed(2)); },
    async dune(p, L, A) { await B.go(...L(3.5, 8.5)); await B.go(...L(4.4, 8.5)); await B.use('sand', A(7.2, 4.2, 8.5), 2.6); await B.wait(1); },
    async ford(p, L, A) { await B.go(...L(3.4, 8.5)); for (const x of [6.6, 7.5, 8.4]) await B.use('sand', A(x, 4, 8.5), 1.05); await B.wait(1.5); },
    async storm(p, L) { const calm = () => { const w = p.wind, c = q.meta().r.wind % (w.calm + w.blow); return c < .25; }; await B.go(...L(2, 8.5)); await B.wait(6, calm); await B.go(...L(5, 8.3)); await B.wait(6, calm); await B.go(...L(9, 8.3)); await B.wait(6, calm); },
    async pyramid(p, L) { await B.go(...L(2.2, 8.5)); for (let i = 0; i < 4; i++) try { await B.go(...L(8, 8.5), { limit: 8 }); await B.go(...L(8, 3.6), { limit: 5 }); break; } catch (e) { B.say.push('соскользнул с пирамиды'); await B.go(...L(8, 11), { limit: 9 }); } await B.go(...L(8, 6)); }, // за кристаллом можно и не попасть с первого раза
    async mire(p, L) { await B.go(...L(2.4, 8.3)); await B.hop(...L(5, 5)); await B.hop(...L(8, 7)); await B.hop(...L(11, 10)); await B.hop(...L(13.5, 8.5)); },
    async thorns(p, L) { await B.go(...L(3.5, 8.5)); },
    async steam(p, L, A) { await B.go(...L(7.6, 8.5)); for (let i = 0; i < 4 && !game.mech.on; i++) { await B.use('fire', A(5, 4.6, 3), 5.6, () => game.mech.on); if (!game.mech.on) await B.wait(4, () => game.mech.on); } if (!game.mech.on) bad('пар не нажал кнопку: ' + JSON.stringify(KIT.matter.zones[0])); await B.go(...L(10.5, 8.5), { near: .4 }); await need(() => t().y > p.org[1] + 7.6, 9, 'платформа не подняла шар'); },
    async geyser(p, L) { await B.go(...L(5, 8.5), { near: .4 }); await B.wait(5, () => v().y > 6); await B.go(...L(10, 8.5), { near: .5, limit: 5, until: () => t().y < p.org[1] + 8 && t().x > p.org[0] + 9.6 }); await B.wait(6, () => v().y > 6); },
    async rink(p, L) { await B.go(...L(3.4, 9.5), { near: .9 }); await B.go(...L(4.5, 12), { near: 1.1 }); await B.go(...L(9.5, 12), { near: 1.2 }); await B.go(...L(12.4, 9.4), { near: 1 }); await B.go(...L(14.2, 8.5), { near: .8 }); },
    async hole(p, L, A) { await B.go(...L(3.6, 8.5)); for (const x of [6, 8, 6, 8]) { await B.use('cold', A(x, 3.1, 8.5), 2.6); await B.wait(1); } await B.full('cold'); const c = await KIT.census(); if (!c.ice || c.ice.n < 60 * KIT.cfg.S ** 3) bad('вода не замёрзла: ' + JSON.stringify(c)); await B.go(...L(7, 8.5)); },
    async dam(p, L, A) { await B.go(...L(2.6, 8.5)); await B.use('fire', A(6, 5, 7), 5.6, () => !bodies.list.some(o => o && o.kind === 'ice')); await B.wait(4); if (bodies.list.some(o => o && o.kind === 'ice')) { await B.full('fire'); await B.use('fire', A(6, 5, 7), 5.6, () => !bodies.list.some(o => o && o.kind === 'ice')); await B.wait(3); } },
    async icicles(p, L) { for (const x of [5.5, 11.5]) { await B.go(...L(x - 3.2, 8.5), { near: .3 }); for (let i = 0; i < 240 && !q.meta().r.icicles.some(a => Math.abs(a[0] - p.org[0] - x) < .1); i++) { steer(.4, 0); await run(1); } await B.wait(1.6); await B.go(...L(x + 1.4, 8.5), { near: .7 }); } },
    async crust(p, L, A) { await B.go(...L(3.4, 8.5)); for (let i = 0; i < 3; i++) { await B.use('cold', A(6 + i * 1.6, 4, 8.5), 3.4); if (i === 1) await B.full('cold'); } await B.full('cold'); for (const x of [6.2, 8.6, 9.8]) await B.use('cold', A(x, 4, 8.5), 1.8); await B.wait(1); },
    async blast(p, L, A) { await B.go(...L(3, 8.5)); await B.use('powder', k => A(7.7 - 3.2 * k, 4, 8.5), 3.2); await B.wait(.4); await B.go(...L(1.2, 8.5)); await B.use('fire', A(4.6, 4.1, 8.5), 3, () => !bodies.list.some(o => o && o.kind === 'barrel')); await B.wait(2.5); if (bodies.list.some(o => o && o.kind === 'barrel')) bad('бочка не взорвалась'); },
    async escape(p, L) { await B.go(...L(2.6, 8.5)); const jump = async (x, dash) => { await B.go(...L(x, 8.5), { near: .35, jump: false, brake: false }); steer(1, 0); q.leap(true); await run(3); q.leap(false); if (dash) { await run(14); q.rush(); } }; await jump(8.6); await jump(14.6, true); await jump(23.6); await B.go(...L(29, 8.5)); },
    async cannon(p, L, A) { await B.go(...L(3, 8.9), { near: .3 }); await B.go(...L(6, 9), { near: .35 }); for (let i = 0; i < 4 && q.state !== 'flight'; i++) { await B.use('fire', A(6, 4.6, 3), 5.6, () => q.state === 'flight'); await B.wait(4, () => q.state === 'flight'); } if (q.state !== 'flight') bad('пушка не выстрелила: ' + JSON.stringify(KIT.matter.zones[0])); },
    async craters(p, L) { // прыгнул, сел на середину камня, успокоился, подкатился к краю, прыгнул дальше
      const calm = async (x, z, near) => { for (let i = 0; i < 480; i++) { if (q.back) B.why = q.back.why; const [dx, dz, l] = face(x, z), m = Math.min(1, l / 3.2), h = Math.hypot(v().x, v().z); if (q.meta().r.air < .03 && h < .8 && l < near) break; steer(dx * m, dz * m); await run(1); } stop(); };
      for (const [x, z, a, b] of [[15, 6, 4.6, 8], [25, 11, 16.6, 7], [36, 7, 27, 10], [45, 8.5, 38.2, 7.4]]) { await calm(...L(a, b), .5); await B.hop(...L(x, z), { limit: 9 }); await calm(...L(x, z), 1.3); } },
    async cubes(p, L, A) { await B.go(...L(3.2, 8.5)); await B.go(...L(5, 8.8)); for (const z of [5.2, 3.9]) { await B.use('stone', A(6.7, 4, z), .05); await B.wait(1.6); } await need(() => game.mech.open > .95, 4, 'камни не открыли ворота: ' + JSON.stringify(KIT.matter.zones[0])); },
    async jets(p, L) { await B.go(...L(3, 8.5)); await B.go(...L(5.8, 8.5)); await B.wait(.4); q.leap(true); await run(12); for (let i = 0; i < 540 && t().y < p.org[1] + 18.6; i++) { steer(t().x < p.org[0] + 6.6 ? .3 : 0, 0); if (t().x >= p.org[0] + 6.6) stop(); q.held = true; await run(1); } steer(1, 0); await run(40); q.leap(false); },
    async last(p, L) { await B.go(...L(5.4, 8.5)); await B.go(...L(12.5, 8.5), { until: () => q.state === 'done' }); }
  };
  B.part = async k => { // пройти отрезок и войти в следующий
    const p = q.parts[k], L = (x, z) => [p.org[0] + x, p.org[2] + z], A = (x, y, z) => [p.org[0] + x, p.org[1] + y, p.org[2] + z], t0 = q.time, b0 = q.backs; B.why = ''; await B.wait(.3);
    for (let tries = 0; ; tries++) try {
      if (p.path) { for (const [x, z] of p.path) await B.go(x, z, { near: .8, brake: false }); } else if (B.ROUTE[p.room]) await B.ROUTE[p.room](p, L, A);
      if (p.port) { await B.go(p.org[0] + 4.6, p.entry[2]); await B.go(...p.port.at, { until: () => q.state === 'flight' }); } if (q.state === 'flight') { for (let i = 0; i < 700 && q.state === 'flight'; i++) await run(1); } else if (q.state !== 'done') await B.go(p.exit[0] + 3.4, p.exit[2], { until: () => q.part > k, limit: 14, brake: false }); break;
    } catch (e) { if (tries > 1 || !B.again) throw e; B.say.push(`снова ${k}: ${e.message}`); B.why = ''; await B.wait(2); if (q.part > k) break; }
    if (q.part !== k + 1 && q.state !== 'done') bad('следующий отрезок не начался'); return `${(q.time - t0).toFixed(1)} с, откатов ${q.backs - b0}${B.why ? ` (${B.why})` : ''}`;
  };
};
export async function enter(g, run) { await g.ev(run => { KIT.game.openAll(true); KIT.game.save.maze = { run, best: null }; KIT.game.load('maze'); }, run); await g.ev(driver, [INK, T]); }
// Ошибка: время само возвращается туда, где шар стоял спокойно, и мир возвращается вместе с ним
const mistake = (k, spoil, check) => async () => {
  const g = await open({ s: S, w: 320, h: 200 }); try {
    await enter(g, runAt(k)); const r = await g.ev(async ([k, spoil]) => { const q = KIT.game.quest, p = q.parts[k], L = (x, z) => [p.org[0] + x, p.org[2] + z], t = () => KIT.bodies.ball.rb.translation(), at = () => { const a = t(); return [a.x - p.org[0], a.y - p.org[1], a.z - p.org[2]].map(v => +v.toFixed(2)); }; const before = await eval(`(${spoil})`)({ q, p, L, t, at, B: BOT });
      let n = 0, why = ''; while (!q.back && n < 420) { await KIT.run(1); n++; } why = q.back && q.back.why; const fell = at(); let m = 0; while (q.back && m < 900) { await KIT.run(1); m++; } await KIT.run(3); return { before, why, wait: n, fell, took: m, now: at(), backs: q.backs, state: q.state, part: q.part, oops: document.getElementById('oops').hidden, stones: KIT.bodies.list.filter(Boolean).length, tape: KIT.rewind.length }; }, [k, String(spoil)]);
    const text = `${r.why || 'ошибки не было'}: был ${r.before}, упал на ${r.fell}, вернулся на ${r.now} за ${r.took} кадров`; must(r.why, text); must(r.took > 0 && r.took < 900, text); must(r.backs === 1 && r.state === 'play' && r.part === k && r.oops, text + JSON.stringify(r)); must(check(r), text); must(!g.errors.length, g.errors.join(' | ')); return text;
  } finally { await g.close(); }
}, near = (a, b, d) => Math.hypot(a[0] - b[0], a[2] - b[2]) < d;
const FAILS = [
  ['откат: сдуло с моста', mistake(8, async ({ L, B, at }) => { await B.go(...L(5, 8.3)); await B.wait(1.5); const a = at(); KIT.bodies.ball.rb.setLinvel({ x: 2, y: 3, z: 9 }, true); return a; }, r => r.now[1] > 4.6 && near(r.now, r.before, 2.6))],
  ['откат: сгорел в лаве', mistake(7, async ({ L, B, at, q }) => { await B.go(...L(3.6, 8.5)); await B.wait(1.5); const a = at(); q.want = [0, 1]; return a; }, r => r.now[1] > 4.6 && r.now[0] < 5.4)],
  ['откат: затянула трясина', mistake(12, async ({ L, B, at, q }) => { await B.go(...L(2.4, 8.3)); await B.wait(1.5); const a = at(); q.want = [.9, .4]; await KIT.run(70); q.want = [0, 0]; return a; }, r => r.now[1] > 4.6 && r.now[0] < 3 && r.now[2] > 7 && r.now[2] < 10)],
  ['откат: ошибся сразу, безопасного места ещё нет: комната с начала', mistake(8, async ({ at }) => { const a = at(), p = KIT.game.quest.parts[8]; KIT.bodies.ball.rb.setTranslation({ x: p.org[0] + 6, y: p.org[1] + 4.8, z: p.org[2] + 11.4 }, true); return a; }, r => near(r.now, r.before, .6))]
];
FAILS.push(['без мороза из проруби не выбраться', async () => { // иначе загадки нет: шар просто переплывает
  const g = await open({ s: S, w: 320, h: 200 }); try { await enter(g, runAt(19)); const r = await g.ev(async () => { const q = KIT.game.quest, p = q.parts[19], t = () => KIT.bodies.ball.rb.translation(); let top = 0; await BOT.wait(.3); for (let i = 0; i < 600 && q.part === 19; i++) { q.want = [0, 1]; if (i % 40 === 0) q.leap(t().x - p.org[0] > 5.6); else if (i % 40 === 3) q.leap(false); await KIT.run(1); if (t().x - p.org[0] > 5.6) top = Math.max(top, t().y - p.org[1]); } return { part: q.part, x: +(t().x - p.org[0]).toFixed(2), y: +(t().y - p.org[1]).toFixed(2), top: +top.toFixed(2) }; }); must(r.part === 19 && r.x < 10.2, 'переплыл: ' + JSON.stringify(r)); return JSON.stringify(r); } finally { await g.close(); }
}]);
FAILS.push(['комната с начала: испортили всё, нажали R, и она снова как новая', async () => { // R это единственный выход, если загадку испортили
  const g = await open({ s: S, w: 320, h: 200 }), out = []; try { for (const k of [1, 2, 3, 7, 13, 14, 19, 20, 21, 24, 25, 26, 28, 30, 31]) { await enter(g, runAt(k)); const r = await g.ev(async k => {
    const q = KIT.game.quest, p = q.parts[k], land = KIT.game.land, [W, H] = land.size, look = async () => { const c = await KIT.census(), ground = []; for (const [cx, cz] of p.cells) for (let z = cz * 16; z < cz * 16 + 16; z++) for (let x = cx * 16; x < cx * 16 + 16; x++) for (let y = p.floor - 3; y < p.floor + 12; y++) ground.push(land.at(x, y, z)); const t = KIT.bodies.ball.rb.translation(), kinds = {}; for (const o of KIT.bodies.list) if (o) kinds[o.kind + (o.pinned ? '*' : '')] = (kinds[o.kind + (o.pinned ? '*' : '')] || 0) + 1; return { n: Object.fromEntries(Object.entries(c).map(([m, v]) => [m, v.n])), ground, kinds: JSON.stringify(Object.entries(kinds).sort()), at: [t.x, t.y, t.z], charge: Object.values(q.info().charge), open: KIT.game.mech.open }; };
    await KIT.run(20); const a = await look(), A = (x, y, z) => [p.org[0] + x, p.org[1] + y, p.org[2] + z], tools = q.tools.slice(-3); for (const id of tools) for (const [x, y, z] of [[7, 4.2, 8.5], [9, 5, 5]]) { if (q.back || q.state !== 'play') break; KIT.tools.choose(id, true); KIT.aim(...A(x, y, z)); await KIT.run(1); for (let i = 0; i < 45 && !q.back; i++) { KIT.aim(...A(x, y, z)); KIT.input.down = true; KIT.input.start = i === 0; await KIT.run(1); } KIT.up(); await KIT.run(1); }
    KIT.game.dig.edit([[...A(8, 3, 8).map(Math.floor), 0]]); await KIT.run(20); let n = 0; while (q.back && n++ < 900) await KIT.run(1); const mid = await look(); KIT.game.restart(); await KIT.run(20); const b = await look(), bad = []; let diff = 0; a.ground.forEach((v, i) => { if (v !== b.ground[i]) diff++; }); if (diff) bad.push('земля отличается в ' + diff); if (a.kinds !== b.kinds) bad.push(`предметы ${a.kinds} → ${b.kinds}`); for (const m of new Set([...Object.keys(a.n), ...Object.keys(b.n)])) if (Math.abs((a.n[m] || 0) - (b.n[m] || 0)) > 40 + (a.n[m] || 0) * .06) bad.push(`${m}: ${a.n[m] || 0} → ${b.n[m] || 0}`); if (Math.hypot(...a.at.map((v, i) => v - b.at[i])) > .4) bad.push('шар не на входе'); if (Math.min(...b.charge) < .99) bad.push('запас не полный'); if (Math.abs(a.open - b.open) > .02) bad.push('ворота');
    return { bad, was: JSON.stringify(mid.n) }; }, k); out.push(`${k} ${W.parts[k].room}: ${r.bad.join(', ') || 'ок'}`); console.log('       ' + out.at(-1)); if (r.bad.length) out.bad = true; must(!g.errors.length, g.errors.join(' | ')); } must(!out.bad, out.join('; ')); return out.length + ' комнат'; } finally { await g.close(); }
}]);
FAILS.push(['подорвался на своей бочке: время вернулось, бочка и стена целы, и комната проходится', async () => {
  const g = await open({ s: S, w: 320, h: 200 }); try { await enter(g, runAt(25)); const r = await g.ev(async () => { const q = KIT.game.quest, p = q.parts[25], L = (x, z) => [p.org[0] + x, p.org[2] + z], A = (x, y, z) => [p.org[0] + x, p.org[1] + y, p.org[2] + z], kinds = () => KIT.bodies.list.filter(Boolean).map(o => o.kind).sort().join(), was = kinds(); await BOT.wait(.3); await BOT.go(...L(3, 8.5)); await BOT.use('powder', k => A(7.7 - 2.4 * k, 4, 8.5), 2.6); await BOT.wait(.4); await BOT.go(...L(6.5, 8.5), { near: .4, limit: 6 }); await BOT.wait(.6); await BOT.use('fire', A(7.4, 4.1, 8.5), 5, () => !!q.back); await BOT.wait(3, () => !!q.back);
    const why = q.back && q.back.why; let n = 0; while (q.back && n++ < 900) await KIT.run(1); await KIT.run(5); const now = kinds(); await BOT.wait(.5); await BOT.full('powder'); await BOT.full('fire'); const said = await BOT.part(25); return { why, was, now, said, backs: q.backs }; }); const text = JSON.stringify(r); must(/бочк|сгорел/i.test(r.why || ''), text); must(r.was === r.now, text); must(r.backs === 1, text); must(!g.errors.length, g.errors.join(' | ')); return text; } finally { await g.close(); }
}]);
if (process.argv[1] && process.argv[1].endsWith('quest.mjs')) {
  if (ALL) await suite([['весь лабиринт', async () => {
    const g = await open({ s: S, w: 320, h: 200 }); try { await enter(g, runAt(+(process.env.FROM || 0))); for (let k = +(process.env.FROM || 0); k < W.parts.length; k++) { const t0 = Date.now(); console.log(`       ${k} ${W.parts[k].land} ${W.parts[k].room}: ${await g.ev(k => BOT.part(k), k)} · ${((Date.now() - t0) / 1000).toFixed(0)} с`); must(!g.errors.length, g.errors.join(' | ')); } return await g.ev(() => `прошёл за ${Math.round(KIT.game.quest.time)} с, откатов ${KIT.game.quest.backs}`); } finally { await g.close(); }
  }]]);
  else await suite([...FAILS, ...W.parts.filter(p => !p.maze || process.env.MAZES).map(p => [`${p.id} ${p.land} ${p.room}`, async () => {
    const g = await open({ s: S, w: 480, h: 300 }); try { await enter(g, runAt(p.id)); let said; try { said = await g.ev(k => BOT.part(k), p.id); } catch (e) { await g.shot('q-' + p.id); throw new Error(String(e.message).split('\n')[0].replace('page.evaluate: Error: ', '')); } must(!g.errors.length, g.errors.join(' | ')); must(/откатов 0/.test(said), said); return said; } finally { await g.close(); }
  }])]);
}
