// Проходчик лабиринта без видеокарты: жмёт те же клавиши, что игрок. Там, где нужны вещества, работа элемента подменяется готовым итогом
import { P as INK } from '../../src/world/paint.js';
import { T } from '../../src/stages/blocks.js';
const any = () => new Proxy({}, { get: (o, k) => k in o ? o[k] : () => { }, set: (o, k, v) => { o[k] = v; return true; } });

export function walker({ RAPIER, makeConfig, createBus, createBodies, createCamera, createGame, DT }) {
  const cfg = makeConfig(3), bus = createBus(), camera = createCamera(), matter = { zones: [], touch: { burn: 0, grain: 0, wet: 0 }, origin: [0, 0, 0], pull: 20, reset() { }, clear() { }, fill() { }, add() { }, watch() { }, redraw() { }, alive: () => 0, setGround(l, at) { this.origin.splice(0, 3, ...at || [0, 0, 0]); }, moveTo(at) { if (at.every((v, i) => v === this.origin[i])) return false; this.origin.splice(0, 3, ...at); return true; } };
  const bodies = createBodies({ RAPIER, cfg, bus, spit() { } }); bodies.origin = matter.origin; const said = [], screen = any(); screen.hint = t => { if (t) said.push(t); };
  const game = createGame({ cfg, matter, bodies, draw: any(), camera, screen, bus, save: { best: {}, ways: {}, all: true } }), q = game.quest, log = []; let stuck = '', fails = 0;
  const t = () => bodies.ball.rb.translation(), v = () => bodies.ball.rb.linvel(), at = (x, y, z) => game.land.at(Math.floor(x), Math.floor(y), Math.floor(z));
  const own = { look: false }; function step(n = 1) { for (let i = 0; i < n; i++) { if (own.look) q.view(DT); else camera.goal.yaw = -Math.PI / 2; game.mech.step(DT); // look: камера живёт сама, как в игре
    q.drive(DT); if (bodies.step(DT)) game.lostBall(); game.watch(DT); if (q.back && !stuck) { stuck = `${q.parts[q.part].land} ${q.parts[q.part].room}: ${q.back.why} у ${[t().x, t().y, t().z].map(a => a.toFixed(1))}`; fails++; } } }
  const face = (x, z) => { const p = t(), d = [x - p.x, z - p.z], l = Math.hypot(...d) || 1; return [d[0] / l, d[1] / l, l]; };
  // катиться к точке: near насколько близко, jump прыгать, если упёрся; over(x) прыгать у края
  function go(x, z, { near = .55, limit = 12, jump = true, until = null, brake = true } = {}) {
    let slow = 0; for (let i = 0; i < limit * 60; i++) {
      if (stuck) return false; if (until && until()) return true; const [dx, dz, l] = face(x, z); if (l < near) { q.want = [0, 0]; return true; } const p = t(), h = Math.hypot(v().x, v().z), k = brake && l < h * .16 ? .2 : 1; q.want = [dz * k, dx * k]; if (k < 1) q.want = [0, 0]; if (brake && bodies.pull < 10 && h * h / 13 > l && v().x * dx + v().z * dz > 0) q.want = [-v().z / h, -v().x / h]; // на Луне тормозим заранее
      const y = Math.floor(p.y - .6), hot = [1.1, 1.5].some(a => { const k = at(p.x + dx * a, y - .5, p.z + dz * a); return k === T.MAGMA || k === INK.MUD && h > 5; }); slow = h < 1.1 ? slow + 1 : 0; if (jump && q.skills.jump && (slow > 9 || hot && q.mechFree !== false)) { q.leap(true); slow = 0; } else q.leap(false);
      const ahead = [p.x + dx * 1.15, p.z + dz * 1.15]; for (const a of [0, 1]) { const b = [Math.floor(ahead[0]), Math.floor(p.y) + a, Math.floor(ahead[1])], kind = game.land.at(...b); if (kind === INK.BRAMBLE || kind === INK.LAKEICE && b[1] >= q.parts[q.part].floor) { q.want = [0, 0]; for (let n = 0; n < 45; n++) { q.scorch('fire', { block: b, kind }, DT); step(); } } }
      step();
    } stuck ||= `${q.parts[q.part].land} ${q.parts[q.part].room}: не дошёл до ${x.toFixed(1)},${z.toFixed(1)}, стоит у ${[t().x, t().y, t().z].map(a => a.toFixed(1))}`; return false;
  }
  const wait = (sec, until) => { q.want = [0, 0]; for (let i = 0; i < sec * 60 && !stuck; i++) { if (until && until()) return true; step(); } return !until; };
  const hop = (x, z, o) => { const [dx, dz] = face(x, z); q.want = [dz, dx]; q.leap(true); step(2); q.leap(false); return go(x, z, { jump: false, near: .9, ...o }); };
  const fillIn = (p, x0, x1, y, kind = T.STONE) => { const list = []; for (let x = x0; x <= x1; x++) for (const z of [7, 8, 9]) list.push([p.org[0] + x, p.org[1] + y, p.org[2] + z, kind]); game.dig.edit(list); };
  const force = () => { matter.zones = [{ steam: 9, weight: 9, liquid: 9, hot: 0 }]; }, ease = () => { matter.zones = []; };
  const ROUTE = { // p отрезок, L(x, z) точка в его координатах
    moat(p, L) { go(...L(4.2, 8.5)); wait(3.5); fillIn(p, 6, 9, 3); }, bowl(p, L) { go(...L(5.5, 8.5)); wait(2.5); force(); wait(2); ease(); }, mill(p, L) { go(...L(5.5, 8.5)); wait(4); game.mech.setMeta({ ...game.mech.meta(), fill: 1, on: true, turned: 99 }); wait(1.5); },
    dune(p, L) { go(...L(3.5, 8.5)); go(...L(6, 8.5)); wait(3); const q2 = L(9, 8.5); bodies.ball.rb.setTranslation({ x: q2[0], y: p.org[1] + 5.8, z: q2[1] }, true); }, ford(p, L) { go(...L(4, 8.5)); wait(3); fillIn(p, 6, 8, 3); },
    storm(p, L) { const calm = () => { const w = p.wind, c = q.meta().r.wind % (w.calm + w.blow); return c < .25; }; go(...L(2, 8.5)); wait(6, calm); go(...L(5, 8.3)); wait(6, calm); go(...L(9, 8.3)); wait(6, calm); },
    pyramid(p, L) { go(...L(2.2, 8.5)); go(...L(8, 8.5)); go(...L(8, 3.6)); go(...L(8, 6)); }, mire(p, L) { go(...L(2.4, 8.3)); hop(...L(5, 5)); hop(...L(8, 7)); hop(...L(11, 10)); hop(...L(13.5, 8.5)); }, thorns(p, L) { go(...L(3.5, 8.5)); },
    steam(p, L) { go(...L(7.5, 8.5)); wait(4); force(); wait(1); go(...L(10.5, 8.5), { near: .4 }); wait(4, () => t().y > p.org[1] + 7.6); ease(); }, geyser(p, L) { go(...L(5, 8.5), { near: .4 }); wait(5, () => v().y > 6); go(...L(10, 8.5), { near: .5, limit: 5, until: () => t().y < p.org[1] + 8 && t().x > p.org[0] + 9.6 }); wait(6, () => v().y > 6); },
    rink(p, L) { go(...L(3.4, 9.5), { near: .9 }); go(...L(4.5, 12), { near: 1.1 }); go(...L(9.5, 12), { near: 1.2 }); go(...L(12.4, 9.4), { near: 1 }); go(...L(14.2, 8.5), { near: .8 }); }, hole(p, L) { go(...L(3.6, 8.5)); wait(4); fillIn(p, 5, 9, 2, T.FROST); go(...L(7, 8.5)); }, dam(p, L) { go(...L(3, 8.5)); wait(5); fillIn(p, 4, 8, 3); }, icicles(p, L) { for (const x of [5.5, 11.5]) { go(...L(x - 3.2, 8.5), { near: .3 }); while (!stuck && !q.meta().r.icicles.some(a => Math.abs(a[0] - p.org[0] - x) < .1)) { q.want = [0, .4]; step(); } wait(1.5); go(...L(x + 1.4, 8.5), { near: .7 }); } }, crust(p, L) { go(...L(3.4, 8.5)); wait(4); fillIn(p, 5, 10, 3); },
    blast(p, L) { go(...L(3, 8.5)); wait(4); for (const o of [...bodies.list]) if (o && (o.kind === 'stone' || o.kind === 'barrel')) bodies.remove(o); }, escape(p, L) { go(...L(2.6, 8.5)); const run = (x, dash) => { go(...L(x, 8.5), { near: .35, jump: false, brake: false }); q.want = [0, 1]; q.leap(true); step(3); q.leap(false); if (dash) { step(14); q.rush(); } }; run(8.6); run(14.6, true); run(23.6); go(...L(29, 8.5)); },
    cannon(p, L) { go(...L(3, 8.9), { near: .3 }); go(...L(6, 9), { near: .35 }); wait(3); force(); wait(6, () => q.state === 'flight'); ease(); }, craters(p, L) { // прыгнул, сел на середину камня, успокоился, подкатился к краю, прыгнул дальше
      const calm = (x, z, near) => { for (let i = 0; i < 480 && !stuck; i++) { const [dx, dz, l] = face(x, z), m = Math.min(1, l / 3.2), h = Math.hypot(v().x, v().z); if (q.meta().r.air < .03 && h < .8 && l < near) break; q.want = [dz * m, dx * m]; step(); } q.want = [0, 0]; };
      for (const [x, z, a, b] of [[15, 6, 4.6, 8], [25, 11, 16.6, 7], [36, 7, 27, 10], [45, 8.5, 38.2, 7.4]]) { calm(...L(a, b), .5); hop(...L(x, z), { limit: 9 }); calm(...L(x, z), 1.3); } },
    cubes(p, L) { go(...L(3.2, 8.5)); wait(4); force(); wait(2); ease(); }, jets(p, L) { go(...L(3, 8.5)); go(...L(5.8, 8.5)); wait(.4); q.leap(true); step(12); for (let i = 0; i < 60 * 9 && t().y < p.org[1] + 18.6 && !stuck; i++) { q.want = [0, t().x < p.org[0] + 6.6 ? .3 : 0]; q.held = true; step(); } q.want = [0, 1]; step(40); q.leap(false); }, last(p, L) { go(...L(5.4, 8.5)); go(...L(12.5, 8.5), { until: () => q.state === 'done' }); }
  };
  function ride(p, L) { // от ключа к двери на аттракционе своей земли
    const s = p.pads[0], on = () => !!q.meta().r.toss, ahead = (until, sec) => { for (let i = 0; i < sec * 60 && !stuck && !until(); i++) { q.want = [0, 1]; const x = t().x, y = Math.floor(t().y - .5); if (p.land === 'desert' && [1.3, 1.9].some(a => at(x + a, y, t().z))) q.leap(true); else q.leap(false); step(); } q.leap(false); if (!until()) stuck ||= `${p.land}: на аттракционе встал у ${[t().x, t().y, t().z].map(a => a.toFixed(1))}`; };
    go(s.at[0], s.at[2], { near: .3, until: on }); if (stuck) return; const last = p.org[0] + p.size[0] * 16 - 6.2; if (p.land === 'volcano') { const [a, b] = [p.chase.rows[0].z0 + 1.5, p.chase.rows[0].z1 - .5], low = p.maze.lane.low, one = low ? b : a, two = low ? a : b; ahead(() => !on() && t().x > p.org[0] + 8.5, 3); for (const [x, z] of [[11.6, one], [15, one], [18.2, two], [22, two], [25.2, one], [29, one], [32.2, two], [36, two], [41.5, two]]) if (!go(p.org[0] + x, z, { near: .8, brake: false, jump: false })) return; } else ahead(() => t().x > last && t().y < p.floor + 1.2, 25);
  }
  function part(k) { // пройти один отрезок и войти в следующий
    const p = q.parts[k], L = (x, z) => [p.org[0] + x, p.org[2] + z], t0 = q.time; wait(.3); if (p.path) { const list = p.path; for (const [x, z] of list) if (!go(x, z, { near: .8, brake: false })) break; if (!stuck && p.ride) ride(p, L); } else if (ROUTE[p.room]) ROUTE[p.room](p, L);
    if (!stuck && p.port) { go(p.org[0] + 4.6, p.entry[2]); go(...p.port.at, { until: () => q.state === 'flight' }); } if (!stuck && q.state === 'flight') { for (let i = 0; i < 600 && q.state === 'flight'; i++) step(); } else if (!stuck && q.state !== 'done') { go(p.exit[0] + 3.4, p.exit[2], { until: () => q.part > k, limit: 14, brake: false }); }
    const ok = !stuck && (q.part === k + 1 || q.state === 'done'); if (!ok) stuck ||= `${p.land} ${p.room}: следующий отрезок не начался, шар у ${[t().x, t().y, t().z].map(a => a.toFixed(1))}`; if (globalThis.process?.env.SAY) console.log(ok ? "ок" : "СТОП", k, p.land, p.room, (q.time - t0).toFixed(1)); log.push(`${ok ? 'ок    ' : 'СТОП  '} ${k} ${p.land} ${p.room} ${(q.time - t0).toFixed(1)} с`); return ok;
  }
  return { bodies, game, q, camera, own, step, go, wait, hop, part, get stuck() { return stuck; }, said, load(run) { game.save = { best: {}, ways: {}, all: true, maze: run ? { run, best: null } : undefined }; game.load('maze'); stuck = ''; },
    all(W, from = 0) { this.load(); for (let k = from; k < W.parts.length; k++) if (!part(k)) break; return { stuck, log, time: q.time, q }; } };
}

export const runAt = (W, k) => { // что шар уже нашёл к отрезку k
  const tools = ['water'], skills = { speed: 0, jump: 0, spikes: 0, dash: 0, hover: 0 }, keys = []; for (const p of W.parts.slice(0, k)) for (const t of p.take) { if (t.what in skills) skills[t.what]++; else if (['sand', 'fire', 'cold', 'powder', 'stone'].includes(t.what)) tools.push(t.what); else if (t.what !== 'gem' && t.what !== 'star') keys.push(t.what); } return { part: k, tools, skills, keys, gems: [], time: 0, backs: 0 };
};
