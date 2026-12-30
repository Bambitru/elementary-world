// Дыры: ни один этап не проходится одними толчками и возвратами, без ресурсов. node holes.mjs [номер или имя этапа]
import { open, suite, must } from './robot.mjs';
import { STAGES } from '../../src/stages.js';

const C = (...t) => t.map(at => ({ at, c: 1 })), back = (n, every) => Array.from({ length: n }, (_, i) => ({ at: 2 + i * every }));
const TRICKS = [['один толчок', C(3)], ['четыре быстрых', C(3, 11, 19, 27)], ['четыре редких', C(3, 33, 63, 93)], ['девять возвратов и два толчка', [...back(9, 9), ...C(86, 94)]], ['возврат и толчок на лету', [...back(1, 1), ...C(6, 14), { at: 40 }, ...C(48, 56, 64)]]];
const QUICK = [['частые, каждые 8 шагов', 8, false], ['частые, каждые 20 шагов', 20, false], ['частые зигзагом, каждые 12 шагов', 12, true], ['возврат и сразу частые, каждые 8 шагов', 8, false, true]]; // название, шагов между толчками, вилять ли, вернуть ли сперва шар
const CHEAP = 250; // дешевле это уже полтора десятка толчков и одна звезда: не дыра, но строка о ней остаётся в отчёте
let g = null; const page = async () => g ||= await open({ s: 3, w: 320, h: 220 });
await suite(STAGES.map(s => [`${s.n} ${s.id}: без ресурсов не пройти`, async () => {
  const { ev } = await page(); let far = -9; const luck = []; for (const [name, acts] of TRICKS) {
    const r = await ev(async ([id, acts]) => { KIT.game.save.all = true; KIT.game.load(id); KIT.input.over = false; await KIT.run(2); const end = acts[acts.length - 1].at + 100; let far = -9, still = 0; for (let t = 0; t < end; t++) { for (const q of acts) if (q.at === t) { if (q.c) KIT.input.finish = true; else KIT.game.returnBall(); } await KIT.run(1); const b = KIT.ball(); far = Math.max(far, b.x); if (KIT.game.won || KIT.screen.isWon()) return { won: true, t, kicks: KIT.game.kicks }; still = b.v < .06 ? still + 1 : 0; if (t > acts[acts.length - 1].at + 20 && still > 20) break; } return { won: false, far }; }, [s.id, acts]);
    must(!r.won, `«${name}»: площадка поймала шар на шаге ${r.t}, толчков ${r.kicks}`); far = Math.max(far, r.far);
  }
  for (const [name, gap, turn, back] of QUICK) { // частые толчки, пока есть от них толк: так переплывали «Озеро» и перескакивали «Лаву»
    const r = await ev(async ([id, gap, turn, back]) => { const G = KIT.game, tick = async () => { await KIT.run(1); return KIT.screen.isWon(); }; G.load(id); KIT.input.over = false; await KIT.run(20); if (back) { G.returnBall(); await KIT.run(2); } let best = KIT.ball().x, far = best, dull = 0; const pad = G.stage.pad, x1 = pad[0] - .2;
      for (let i = 0; i < 24 && dull < 9; i++) { const p = KIT.ball(), near = p.x > x1; if (near) { for (let k = 0; k < 90; k++) if (await tick()) return { won: true, kicks: G.kicks, points: G.result.points }; } if (turn && !near) { const s = i % 2 ? 1.6 : -1.6; G.stage.pad = [pad[0], pad[1], pad[2] + s, pad[3] + s]; } KIT.input.finish = true; await KIT.run(1); G.stage.pad = pad; for (let k = 1; k < gap; k++) if (await tick()) return { won: true, kicks: G.kicks, points: G.result.points }; const x = KIT.ball().x; far = Math.max(far, x); if (x > best + .05) { best = x; dull = 0; } else dull++; }
      for (let k = 0; k < 90; k++) if (await tick()) return { won: true, kicks: G.kicks, points: G.result.points }; return { won: false, far }; }, [s.id, gap, turn, back]);
    must(!r.won || r.points < CHEAP, `«${name}»: площадка поймала шар, толчков ${r.kicks}, очков ${r.points}`); if (r.won) luck.push(`${name}: ${r.points}`); else far = Math.max(far, r.far);
  }
  must(!g.errors.length, g.errors.join(' | ')); return `дальше всего x ${far.toFixed(1)}${luck.length ? ', повезло: ' + luck.join(', ') : ''}`;
}])); if (g) await g.close();
