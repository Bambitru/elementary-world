// Соль: растворяется и не теряется, пускает ток по воде, топит лёд, остаётся после кипения, переживает мороз и перемотку
import { open, suite, must } from './robot.mjs'; import { player } from './actions.mjs';
const S = process.argv.includes('--fine') ? 4 : 3, V = 8 * S ** 3; process.argv = process.argv.filter(a => a !== '--fine');
const game = fn => async () => { const g = await open({ s: S, w: 320, h: 200 }), P = player(g); try { const r = await fn(g, P, g.ev); const e = await g.ev(() => KIT.error()); must(!e && !g.errors.length, 'ошибка страницы: ' + (e || g.errors.join(' | '))); return r; } finally { await g.close(); } };
const pool = (more = '') => `({ ground(g) { g.base(KIT.T.GRASS, KIT.T.DIRT); g.set(5, 10, 4, 4, 5, 10, KIT.T.STONE); g.set(6, 9, 3, 4, 6, 9, 0); }, ball: [2.5, 4.76, 13], ${more} })`; // бассейн 4×4 блока с бортами
const salt = ev => ev(() => KIT.salt()), pct = (a, b) => Math.round(a / b * 100), coil = ev => ev(() => KIT.matter.zones[0] ? KIT.matter.zones[0].power : 0);
await suite([
  ['соль растворилась, разошлась по всей воде и не потерялась', game(async (g, P, ev) => {
    await ev(t => KIT.play(t), pool("fills: [[[6, 3, 6, 10, 3.9, 10], 'water', 20]]")); await P.wait(20); const put = await ev(() => { KIT.matter.fill([7.5, 4.3, 7.5, 8.5, 5.3, 8.5], KIT.M.salt, 20); return KIT.matter.pending(); }); await P.wait(60); const a = await salt(ev); await P.wait(300); const b = await salt(ev);
    must(Math.abs(a.all / put - 1) < .02 && Math.abs(b.all / put - 1) < .02, `насыпали ${put}, через секунду ${a.all.toFixed(0)}, через шесть ${b.all.toFixed(0)}`); must(b.dry < put * .02, `не растворилось ${b.dry}`); must(b.brine > 20 * b.water, `солёной ${b.brine}, пресной ${b.water}`); return `насыпали ${put}, осталось ${b.all.toFixed(0)}, солёность от ${b.low.toFixed(3)} до ${b.high.toFixed(3)}`;
  })],
  ['чистая вода ток не пускает, а щепотка соли пускает и не мигает', game(async (g, P, ev) => {
    await P.load('chain'); await P.wait(180); must(await coil(ev) === 0, 'ток прошёл по чистой воде'); await ev(() => { for (const x of [5, 7]) KIT.matter.fill([x + .3, 4, 4.3, x + .7, 4.6, 4.7], KIT.M.salt, 20); });
    const on = await ev(async () => { for (let i = 0; i < 400; i++) { if (KIT.matter.zones[0] && KIT.matter.zones[0].power > .1) return i; await KIT.run(1); } return -1; }); must(on >= 0, 'ток по солёной воде не дошёл: ' + JSON.stringify(await salt(ev))); await P.wait(60);
    const r = await ev(async () => { let low = 9, dark = 0; for (let i = 0; i < 240; i++) { await KIT.run(1); const p = KIT.matter.zones[0].power; low = Math.min(low, p); if (p < .1) dark++; } return { low, dark }; }); const s = await salt(ev); must(r.dark === 0, `ток пропадал: ${r.dark} шагов из 240, соль ${JSON.stringify(s)}`); return `дошёл за ${on} шагов, меньше ${r.low.toFixed(2)} не было, солёность от ${s.low.toFixed(3)} до ${s.high.toFixed(3)}`;
  })],
  ['соль топит ледяную крошку, без соли она лежит', game(async (g, P, ev) => {
    const go = async salty => { await ev(t => KIT.play(t), pool("fills: [[[7, 3, 7, 9, 4, 9], 'ice', -8]]")); await P.wait(30); const a = await salt(ev); if (salty) await ev(() => KIT.matter.fill([7.2, 4.3, 7.2, 8.8, 4.7, 8.8], KIT.M.salt, 20)); await P.wait(420); const b = await salt(ev); return [a, b]; };
    const [a0, b0] = await go(false), [a, b] = await go(true); must(b0.ice > a0.ice * .9, `без соли растаяло само: ${a0.ice} → ${b0.ice}`); must(b.ice < a.ice * .55, `с солью осталось ${b.ice} из ${a.ice}`); return `без соли осталось ${pct(b0.ice, a0.ice)}%, с солью ${pct(b.ice, a.ice)}%`;
  })],
  ['соль топит глыбу льда', game(async (g, P, ev) => {
    const left = () => ev(() => KIT.bodies.list.filter(o => o && o.kind === 'ice').reduce((a, o) => a + o.vox.reduce((x, v) => x + v, 0), 0)), go = async n => { await ev(t => KIT.play(t), pool("bodies: [['ice', 7.5, 3.5, 7.5, { pinned: true }]]")); await P.wait(20); const a = await left(); if (n) await ev(n => KIT.matter.fill([7.1, 4.1, 7.1, 7.9, 4.1 + n, 7.9], KIT.M.salt, 20), n); const line = []; for (let i = 0; i < 6; i++) { await P.wait(60); line.push(await left()); } return [a, line]; };
    const [a0, dry] = await go(0), [a, wet] = await go(.4); must(dry.at(-1) > a0 * .97, `без соли растаяло само: ${a0} → ${dry}`); must(wet.at(-1) < a * .4, `с солью осталось ${wet} из ${a}`); return `без соли ${pct(dry.at(-1), a0)}%, с солью по секундам ${wet.map(v => pct(v, a) + '%').join(' ')}`;
  })],
  ['солёная вода выкипела: пар ушёл пресный, соль осталась', game(async (g, P, ev) => {
    await ev(t => KIT.play(t), pool("tools: ['fire'], price: {}, ground(g) { g.base(KIT.T.GRASS, KIT.T.DIRT); g.set(6, 9, 4, 5, 6, 9, KIT.T.STONE); g.set(7, 8, 3, 5, 7, 8, 0); }, fills: [[[7, 3, 7, 9, 3.6, 9], 'brine', 20]]")); await P.wait(30); const a = await salt(ev); for (let i = 0; i < 14; i++) await P.use('fire', [[7.6, 3.6, 7.6], [8.4, 3.6, 7.6], [8.4, 3.6, 8.4], [7.6, 3.6, 8.4]], 15); await P.wait(60); const b = await salt(ev);
    must(b.dry > 30, `сухой соли ${b.dry}: ${JSON.stringify(b)}`); must(b.stray < .5, 'пар унёс соль: ' + b.stray); must(Math.abs(b.all / a.all - 1) < .3, `соли было ${a.all.toFixed(0)}, стало ${b.all.toFixed(0)}`); return `воды ${a.brine} → ${b.brine + b.water}, сухой соли ${b.dry}, всего соли ${a.all.toFixed(0)} → ${b.all.toFixed(0)}`;
  })],
  ['мороз рвёт цепь, а растаявший солёный лёд её снова замыкает', game(async (g, P, ev) => {
    await P.load('lock'); await P.wait(20); await ev(() => { const o = KIT.bodies.list.find(o => o && o.kind === 'iron'); o.rb.setTranslation({ x: 6.5, y: 4.52, z: 4.5 }, true); o.rb.setLinvel({ x: 0, y: 0, z: 0 }, true); }); must(await P.till(() => KIT.matter.zones[0].power > .1, 200), 'с железом тока нет'); for (let i = 0; i < 20 && await coil(ev) > 0; i++) await P.use('cold', [[8.5, 3.95, 4.5]], 10); must(await coil(ev) === 0, 'мороз цепь не разорвал'); const ice = await salt(ev);
    for (let i = 0; i < 30 && await coil(ev) === 0; i++) await P.use('fire', [[8.5, 3.95, 4.5]], 10); must(await P.till(() => KIT.matter.zones[0].power > .1, 200), 'растаяло, а ток не пошёл: ' + JSON.stringify(await salt(ev))); return `солёного льда ${ice.saltice}, после огня ток снова идёт`;
  })],
  ['перемотка возвращает солёность', game(async (g, P, ev) => {
    await ev(t => KIT.play(t), pool("fills: [[[6, 3, 6, 10, 3.6, 10], 'water', 20]]")); await P.wait(10); await ev(() => KIT.matter.fill([7, 4.4, 7, 9, 4.8, 9], KIT.M.salt, 20)); await P.wait(200); const a = await salt(ev); await P.wait(20); for (let i = 0; i < 20; i++) await ev(() => KIT.back1()); await ev(() => KIT.stopBack()); const b = await salt(ev); await P.wait(60); const c = await salt(ev);
    must(Math.abs(b.all / a.all - 1) < .06 && Math.abs(c.all / a.all - 1) < .06, `было ${a.all.toFixed(0)}, после перемотки ${b.all.toFixed(0)}, потом ${c.all.toFixed(0)}`); must(c.brine > a.brine * .9, `солёной было ${a.brine}, стало ${c.brine}`); return `${a.all.toFixed(0)} → ${b.all.toFixed(0)} → ${c.all.toFixed(0)}`;
  })]
]);
