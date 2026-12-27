// Никто ничего не трогает: этап не должен пройти себя сам. Шар на месте, кнопка не нажата, лёд не тает, вода не кипит
// node test/robot/idle.mjs [этап] [--fine], SEC=30: сколько секунд игры ждать
import { open, suite, must } from './robot.mjs'; import { player } from './actions.mjs';
import { STAGES } from '../../src/stages.js';
const S = process.argv.includes('--fine') ? 4 : 3; process.argv = process.argv.filter(a => a !== '--fine'); const SEC = +(process.env.SEC || 24);
const look = ev => ev(async () => {
  const c = await KIT.census(), b = KIT.ball(), m = KIT.game.mech, home = KIT.game.stage.ball, z = KIT.matter.zones[0] || {}, n = {}, T = {}; for (const [k, v] of Object.entries(c)) { n[k] = v.n; T[k] = v.T; }
  const cubes = await KIT.cubes(), all = {}; for (const q of cubes) all[q.m] = (all[q.m] || 0) + q.n; let solid = 0; for (const o of KIT.bodies.list) if (o && !o.isBall) solid += o.vox.reduce((a, v) => a + v, 0);
  return { all, T, solid, ball: Math.hypot(b.x - home[0], b.z - home[2]), y: b.y, fill: m.fill, on: m.on, zone: z, twin: !!KIT.game.twin.on, won: KIT.screen.isWon(), things: KIT.bodies.list.filter(Boolean).length };
});
await suite(STAGES.map(s => [`${s.n} ${s.id}`, async () => {
  const g = await open({ s: S, w: 320, h: 200 }), P = player(g); try {
    await P.load(s.id); await P.wait(Math.round(SEC * 60 / 3)); const a = await look(g.ev); await P.wait(Math.round(SEC * 60 * 2 / 3)); const b = await look(g.ev), kinds = new Set([...Object.keys(a.all), ...Object.keys(b.all)]);
    const say = [...kinds].map(k => `${k} ${a.all[k] || 0}→${b.all[k] || 0} T${a.T[k] ?? '-'}→${b.T[k] ?? '-'}`).join(', '), text = `${say || 'веществ нет'}; предметы ${a.solid}→${b.solid}, кнопка ${a.fill.toFixed(2)}→${b.fill.toFixed(2)}, шар ушёл на ${b.ball.toFixed(2)}`, bad = [];
    if (b.won) bad.push('этап пройден сам'); const born = on => (s.gear || []).some(q => q.born && q.on === on), vent = (s.gear || []).some(q => q.kind === 'vent'); if (born('mech') ? !b.on || b.fill < .9 : b.on || b.fill > .2) bad.push('кнопка нажалась сама'); if (born('twin') !== b.twin && s.gear) bad.push('второй механизм переключился сам'); if (b.ball > .4) bad.push('шар укатился сам'); if (Math.abs(b.solid - a.solid) > 1 || b.things !== a.things) bad.push('предметы меняются сами');
    for (const k of kinds) if (!(vent && (k === 'steam' || k === 'water')) && Math.abs((a.all[k] || 0) - (b.all[k] || 0)) > 12 + .02 * Math.max(a.all[k] || 0, b.all[k] || 0)) bad.push(`само меняется: ${k}`);
    must(!bad.length, bad.join(', ') + ' · ' + text); must(!g.errors.length, g.errors.join(' | ')); return text;
  } finally { await g.close(); }
}]));
