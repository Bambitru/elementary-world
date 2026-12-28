// Дыры: ни один этап не проходится одними толчками и возвратами, без ресурсов. node holes.mjs [номер или имя этапа]
import { open, suite, must } from './robot.mjs';
import { STAGES } from '../../src/stages.js';

const C = (...t) => t.map(at => ({ at, c: 1 })), back = (n, every) => Array.from({ length: n }, (_, i) => ({ at: 2 + i * every }));
const TRICKS = [['один толчок', C(3)], ['четыре быстрых', C(3, 11, 19, 27)], ['четыре редких', C(3, 33, 63, 93)], ['девять возвратов и два толчка', [...back(9, 9), ...C(86, 94)]], ['возврат и толчок на лету', [...back(1, 1), ...C(6, 14), { at: 40 }, ...C(48, 56, 64)]]];
let g = null; const page = async () => g ||= await open({ s: 3, w: 320, h: 220 });
await suite(STAGES.map(s => [`${s.n} ${s.id}: без ресурсов не пройти`, async () => {
  const { ev } = await page(); let far = -9; for (const [name, acts] of TRICKS) {
    const r = await ev(async ([id, acts]) => { KIT.game.save.all = true; KIT.game.load(id); KIT.input.over = false; await KIT.run(2); const end = acts[acts.length - 1].at + 100; let far = -9, still = 0; for (let t = 0; t < end; t++) { for (const q of acts) if (q.at === t) { if (q.c) KIT.input.finish = true; else KIT.game.returnBall(); } await KIT.run(1); const b = KIT.ball(); far = Math.max(far, b.x); if (KIT.game.won || KIT.screen.isWon()) return { won: true, t, kicks: KIT.game.kicks }; still = b.v < .06 ? still + 1 : 0; if (t > acts[acts.length - 1].at + 20 && still > 20) break; } return { won: false, far }; }, [s.id, acts]);
    must(!r.won, `«${name}»: площадка поймала шар на шаге ${r.t}, толчков ${r.kicks}`); far = Math.max(far, r.far);
  }
  must(!g.errors.length, g.errors.join(' | ')); return `дальше всего x ${far.toFixed(1)}`;
}])); if (g) await g.close();
