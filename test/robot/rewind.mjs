// Перемотка: возвращаются шар, вещества, предметы и счёт; после возврата ничего не прыгает; пустая лента и начало этапа безвредны
import { open, suite, must } from './robot.mjs'; import { player } from './actions.mjs';
const S = process.argv.includes('--fine') ? 4 : 3; process.argv = process.argv.filter(a => a !== '--fine'); const back = 1 / 60;
const game = fn => async () => { const g = await open({ s: S, w: 480, h: 320 }), P = player(g); try { const r = await fn(g, P, g.ev); const e = await g.ev(() => KIT.error()); must(!e && !g.errors.length, 'ошибка страницы: ' + (e || g.errors.join(' | '))); return r; } finally { await g.close(); } };
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
await suite([
  ['вода, толчок и очки возвращаются', game(async (g, P, ev) => {
    await P.load('pit'); await P.use('water', [[8.5, 4, 8]], 40); await P.wait(40); const look = () => ev(async () => ({ b: KIT.ball(), c: (await KIT.census()).water, p: KIT.game.points(), k: KIT.game.kicks, m: { ...KIT.game.poured } }));
    await ev(async () => { while (KIT.rewind.length * 10 % 10 || KIT.matter.frame % 10) await KIT.run(1); }); const was = await look(); await P.kick(3, 0); await P.wait(50); await P.use('water', [[8.5, 4, 8]], 20); const later = await look(); must(later.k === 1 && later.p < was.p && far(later.b, was.b) > 1, 'мир не изменился, проверять нечего');
    const path = await ev(async pts => { let left = null, n = 0; for (; n < 200; n++) { left = await KIT.back1(); if (KIT.game.points() >= pts) break; } KIT.stopBack(); return { left, n }; }, was.p); const r = await look();
    must(far(r.b, was.b) < .1, `шар ${JSON.stringify(r.b)}, а был ${JSON.stringify(was.b)}`); must(r.p === was.p && r.k === 0, `очки ${r.p}, толчков ${r.k}, а было ${was.p} и 0`); must(Math.abs(r.c.n - was.c.n) <= 80, `воды ${r.c.n}, а было ${was.c.n}`); must(r.m.water >= was.m.water - 80 && r.m.water <= was.m.water, 'налитое не вернулось');
    return `за ${path.n} кадров: очки ${later.p} → ${r.p}, толчков ${later.k} → ${r.k}, воды ${later.c.n} → ${r.c.n} (было ${was.c.n}), шар в ${far(r.b, was.b).toFixed(3)} от прежнего места`;
  })],
  ['после возврата спокойная вода не прыгает', game(async (g, P, ev) => {
    await P.load('pit'); await ev(() => { KIT.matter.fill([7, 3, 6, 10, 3.95, 10], 0, 20); }); await P.wait(260); await ev(async () => { for (let i = 0; i < 40; i++) await KIT.back1(); KIT.stopBack(); }); const r = await ev(async () => { const a = new Map((await KIT.cubes()).map(c => [c.i, c])); await KIT.run(30); let s = 0, n = 0, w = 0; for (const c of await KIT.cubes()) { const p = a.get(c.i); if (!p) continue; const l = Math.hypot(...c.d.map((v, j) => v - p.d[j])) * KIT.cfg.S * 2; s += l; w = Math.max(w, l); n++; } return { mean: s / n, w, n }; });
    must(r.n === 2592 * (S / 3) ** 3 || r.n > 2500, 'кубики потерялись: ' + r.n); must(r.mean < .3, `сдвиг ${r.mean.toFixed(2)} кубика за полсекунды`); return `сдвиг за полсекунды в среднем ${r.mean.toFixed(3)}, самый большой ${r.w.toFixed(2)} кубика`;
  })],
  ['разбитый камень снова целый', game(async (g, P, ev) => {
    await P.load('rubble'); await P.wait(40); const count = () => ev(async () => [KIT.bodies.list.filter(o => o && o.kind === 'stone').map(o => o.vox.reduce((a, v) => a + v, 0)).sort((a, b) => b - a), KIT.game.points(), Object.values(await KIT.census()).reduce((a, c) => a + c.n, 0)]); const was = await count(); await P.smash('stone', [6.4, 8.6, 6.5, 10], 3); const broken = await count(); must(broken[0].join() !== was[0].join(), 'камень цел, проверять нечего');
    await ev(async pts => { for (let n = 0; n < 200 && KIT.game.points() < pts; n++) await KIT.back1(); for (let n = 0; n < 4; n++) await KIT.back1(); KIT.stopBack(); }, was[1]); const r = await count(); must(r[0].join() === was[0].join(), `кубиков в камнях ${r[0]}, а было ${was[0]}`); must(r[2] === was[2], `осколков ${r[2]}, а было ${was[2]}`); await P.wait(30); const l = await count(); must(l[0].join() === was[0].join(), 'камни снова рассыпались'); return `камней ${broken[0].length} → ${r[0].length}, очки ${broken[1]} → ${r[1]}`;
  })],
  ['начало этапа, пустая лента, конец ленты', game(async (g, P, ev) => {
    await P.load('pit'); const empty = await ev(() => { const r = KIT.goBack(1 / 60); KIT.stopBack(); return r; }); must(empty === false, 'пустая лента что-то перемотала'); await P.wait(35); const b0 = await P.ball(); await P.kick(3, 0); await P.wait(30);
    const left = await ev(async () => { let t = null; for (let i = 0; i < 200; i++) t = await KIT.back1(); KIT.stopBack(); return t; }); must(left === '0,0 с', 'в начале ленты показано ' + left); const b = await P.ball(); must(far(b, b0) < .1, 'не вернулись в начало'); await P.wait(20); must(await ev(() => KIT.game.kicks) === 0, 'толчок остался'); await P.kick(3, 0); must(await ev(() => KIT.game.kicks) === 1, 'после перемотки шар не толкается'); return 'раньше начала не уходит, играть можно дальше';
  })],
  ['победа после перемотки засчитывается', game(async (g, P, ev) => {
    await P.load('rubble'); await ev(() => { for (const o of [...KIT.bodies.list]) if (o && !o.isBall) KIT.bodies.kill(o); }); await P.wait(20); await P.roll(7.6, 8.5, 2); await ev(async () => { for (let i = 0; i < 30; i++) await KIT.back1(); KIT.stopBack(); }); await P.roll(7.6, 8.5, 6); const r = await P.result(); must(r.ok, r.text); return r.text;
  })]
]);
