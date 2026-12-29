// Где шар доезжает сам: играем каждый показанный игрой способ, но без единого толчка. Дошёл: толчки тут не нужны, и фантомной звезды на этапе быть не должно (free в stages/extra.js)
// node still.mjs [--fine] [--all: все этапы, а не только со звездой] [этап]
import { open, suite, must } from './robot.mjs'; import { player } from './actions.mjs';
import { WAYS, FUN_WAYS } from '../../src/play/ways.js'; import { STAGES } from '../../src/stages.js';
const S = process.argv.includes('--fine') ? 4 : 3, ALL = process.argv.includes('--all');
export const walk = async (g, P, id, tool) => { // способ без толчков: вместо каждого толчка ждём. true: дошёл
  await P.load(id); const fun = !STAGES.find(s => s.id === id).tools.includes(tool); await g.ev(([id, fun]) => KIT.game.load(id, true, fun), [id, fun]); return g.ev(async ([id, tool]) => {
    const way = KIT.wayOf(id, tool), rest = function* (P, most) { let calm = 0, was = P.ball(); for (let i = 0; i < most && calm < 5 && !P.done(); i += 30) { yield* P.till(P.done, 30); const b = P.ball(); calm = Math.hypot(b.x - was.x, b.y - was.y, b.z - was.z) < .03 && !KIT.game.won ? calm + 1 : 0; was = b; } }; // ждём, пока шар две с половиной секунды не простоит на месте
    const gen = KIT.actor.play({ ...way, play: function* (P) { P.finish = () => {}; P.kick = function* () { yield* P.till(P.done, 20); }; P.roll = function* () {}; let why = null; try { yield* way.play(P); } catch (e) { why = e; } yield* rest(P, 900); if (why) throw why; } }); let n = 0, why = '';
    try { while (!gen.next().done && !KIT.screen.isWon() && n++ < 5000) { KIT.actor.track(); await KIT.run(1); } } catch (e) { why = e.message; } finally { KIT.actor.drop(); }
    await KIT.run(4); const b = KIT.bodies.ball.rb.translation(); return { won: KIT.screen.isWon(), kicks: KIT.game.kicks, x: +b.x.toFixed(1), n, why };
  }, [id, tool]);
};
const ways = [...WAYS, ...FUN_WAYS].filter(w => ALL || (s => s.tools.includes(w.tool) ? s.ghost : s.haunt)(STAGES.find(s => s.id === w.stage)));
await suite(ways.map(w => [`${STAGES.find(s => s.id === w.stage).n} ${w.stage}: ${w.tool}`, async () => { const g = await open({ s: S, w: 480, h: 320 }); try { const r = await walk(g, player(g), w.stage, w.tool); must(!g.errors.length, g.errors.join(' | ')); const s = STAGES.find(s => s.id === w.stage), free = s.tools.includes(w.tool) ? s.free : s.easy; /* у каждого режима свои способы и своя звезда */ must(free || !r.kicks, 'толкал'); must(!r.won || free, 'дошёл без толчков обычным способом за ' + (r.n / 60).toFixed(0) + ' с игры'); return r.won ? 'доехал сам, звезды тут и нет' : `${(r.n / 60).toFixed(0)} с игры, шар остался на x=${r.x}${r.why ? ', ' + r.why : ''}`; } finally { await g.close(); } }]));
