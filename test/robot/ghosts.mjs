// Фантомные звёзды: там, где игра их обещает, этап проходится без единого толчка. node ghosts.mjs [часть названия]
import { open, suite, must } from './robot.mjs'; import { player } from './actions.mjs';
import { STAGES } from '../../src/stages.js';
const S = process.argv.includes('--fine') ? 4 : 3; process.argv = process.argv.filter(a => a !== '--fine');

const HELP = `const push = function* (P, K, z, most = 14) { for (let i = 0; i < most && !P.done(); i++) { const b = P.ball(), x = b.x - 1.6; yield* P.blow([x, 4, b.z], [x + 3.4, 4, z], P.done, 60); } }; // ветром до площадки
const hose = function* (P, K, z0, force = 1, d = 1.05, most = 900) { const { tools, input } = K, at = () => { const b = P.ball(); P.at([Math.max(3.4, b.x - d), 4, b.z + (b.z - z0) * .5]); }; if (tools.id !== 'water') tools.choose('water', true); at(); yield; input.force = force; input.down = true; for (let n = 0; n < most && !P.done(); n++) { at(); yield; } input.down = false; input.up = true; input.force = 1; yield; };`; // струя идёт следом за шаром и гонит его
export const GHOSTS = {
  pit: `yield* P.wait(4); K.input.force = 3; yield* P.use('water', [[8.5, 4, 8]], 34); K.input.force = 1; yield* P.wait(40); yield* hose(P, K, 8); yield* P.till(P.done, 200);`,
  lava: `yield* P.wait(4); yield* P.use('water', [[7.5, 4, 8], [8.5, 4, 8], [9.5, 4, 8]], 14); yield* P.wait(50); yield* hose(P, K, 8, 3); yield* P.till(P.done, 200);`,
  dam: `yield* P.wait(4); K.input.force = 3; yield* P.use('water', [[6.5, 3, 9]], 60); K.input.force = 1; yield* P.wait(40); yield* hose(P, K, 8.5, 3); yield* P.till(P.done, 200);`,
  well: `yield* P.wait(4); for (const p of [[5, 3, 7.5], [4, 4, 7.5], [4, 4, 7.5], [4, 4, 7.5]]) { K.input.force = 3; if (!P.done()) yield* P.use('water', [p], 130); } K.input.force = 1; yield* P.till(P.done, 200);`,
  vessels: `yield* P.wait(4); K.input.force = 3; yield* P.use('water', [[4, 5, 9]], 500); K.input.force = 1; yield* P.till(P.done, 200);`,
  updraft: `for (let i = 0; i < 4 && !P.on(); i++) yield* P.blow([5.2, 7, 3.6], [8, 7, 3.6], P.on, 240); P.must(yield* P.till(() => P.ball().y > 7.4, 400), 'шар не взлетел'); yield* P.wait(30); yield* P.blow([2.4, 8, 9], [6, 8, 9], () => P.ball().x > 6.4, 200); for (let i = 0; i < 9 && !P.done(); i++) { const x = P.ball().x - 1.6; yield* P.blow([x, 6, P.ball().z], [x + 3.4, 6, 9], P.done, 60); }`,
  lake: `yield* P.blow([2.4, 5, 8.5], [6, 5, 8.5], () => P.ball().x > 5.6, 200); yield* push(P, K, 8.5);`,
  cannon: `for (let i = 0; i < 12 && !P.heard.shot; i++) yield* P.use('fire', [[4, 4.9, 3]], 15); yield* P.till(P.done, 200);`,
  domino: `yield* P.blow([6, 5, 3.4], [9, 5, 3.4], P.on, 120); yield* P.open(400); yield* P.blow([2.4, 5, 8.5], [6, 5, 8.5], () => P.ball().x > 5.6, 200); yield* push(P, K, 8.5);`,
  mill: `for (let i = 0; i < 3 && !P.on(); i++) yield* P.blow([9.5, 4.9, 3], [5, 4.9, 3.4], P.on, 240); yield* P.open(200); yield* P.blow([2.4, 5, 8.5], [6, 5, 8.5], () => P.ball().x > 5.6, 200); yield* push(P, K, 8.5);`,
  dune: `for (let i = 0; i < 4 && !P.on(); i++) yield* P.blow([4.7, 5, 3.5], [8.5, 5, i % 2 ? 3.2 : 3.6], P.on, 90); yield* P.open(200); yield* P.blow([2.4, 5, 8.5], [6, 5, 8.5], () => P.ball().x > 5.6, 200); yield* push(P, K, 8.5);`,
  geyser: `for (let i = 0; i < 4 && !P.on(); i++) yield* P.blow([1.7, 4, 3.7], [5.5, 4, 3.75], P.on, 150); yield* P.open(300); yield* P.blow([2.4, 5, 8.5], [6, 5, 8.5], () => P.ball().x > 5.6, 200); yield* push(P, K, 8.5);`
};
const list = Object.entries(GHOSTS); await suite([['робот знает каждую обещанную звезду', async () => { const said = STAGES.filter(s => s.ghost).map(s => s.id).sort().join(), known = list.map(([id]) => id).sort().join(); must(said === known, `в игре ${said}, у робота ${known}`); return list.length + ' этапов'; }], ...list.map(([id, body]) => [`${STAGES.find(s => s.id === id).n} ${id}: без толчков`, async () => {
  const g = await open({ s: S, w: 480, h: 320 }), P = player(g); try { for (let k = 1; ; k++) { try { // нужно доказать, что так можно, поэтому до трёх попыток
    await P.load(id); await g.ev(() => KIT.game.setFun(true)); /* кое-где помогает лишний материал */ const said = await g.ev(async ([lib, body]) => { const play = (0, eval)(`(function* (P, K) { ${lib}\n${body} })`), gen = KIT.actor.play({ play: P => play(P, KIT) }); let n = 0; try { while (!gen.next().done && !KIT.screen.isWon()) { KIT.actor.track(); await KIT.run(1); if (++n > 4800) return 'слишком долго'; } } catch (e) { return e.message; } finally { KIT.actor.drop(); } await KIT.run(4); return n; }, [HELP, body]);
    must(!g.errors.length, g.errors.join(' | ')); must(typeof said === 'number', said + ': ' + await P.state()); const r = await P.result(); must(r.ok, 'не дошёл: ' + r.text); must(await g.ev(() => KIT.game.kicks) === 0, 'толкал'); must(await g.ev(id => (KIT.game.save.ghosts || []).includes(id), id), 'звезда не засчитана'); must(await g.ev(() => !document.getElementById('ghostStar').hidden && /Фантомная звезда/.test(document.getElementById('wonText').textContent) && document.querySelectorAll('.st.caught').length === 1), 'в окне победы и в списке звезды нет'); return `${(said / 60).toFixed(0)} с игры, ${r.text}${k > 1 ? `, с ${k}-й попытки` : ''}`;
  } catch (e) { if (k > 2 || g.errors.length) throw e; } } } finally { await g.close(); }
}])]);
