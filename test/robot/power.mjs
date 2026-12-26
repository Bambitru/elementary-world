// Электричество вблизи: как быстро ток доходит и пропадает, ровно ли идёт по воде, что бывает после перемотки
import { open, suite, must } from './robot.mjs'; import { player } from './actions.mjs';
const S = process.argv.includes('--fine') ? 4 : 3; process.argv = process.argv.filter(a => a !== '--fine');
const game = fn => async () => { const g = await open({ s: S, w: 320, h: 200 }), P = player(g); try { const r = await fn(g, P, g.ev); const e = await g.ev(() => KIT.error()); must(!e && !g.errors.length, 'ошибка страницы: ' + (e || g.errors.join(' | '))); return r; } finally { await g.close(); } };
const coil = ev => ev(() => KIT.matter.zones[0] ? KIT.matter.zones[0].power : 0), until = (ev, live, most) => ev(async ([live, most]) => { for (let i = 0; i < most; i++) { const p = KIT.matter.zones[0] ? KIT.matter.zones[0].power : 0; if (live ? p > .1 : p === 0) return i; await KIT.run(1); } return -1; }, [live, most]);
const iron = (ev, x, z, y = 4.52) => ev(([x, y, z]) => { const o = KIT.bodies.list.find(o => o && o.kind === 'iron'); o.rb.setTranslation({ x, y, z }, true); o.rb.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true); o.rb.setLinvel({ x: 0, y: 0, z: 0 }, true); }, [x, y, z]);
await suite([
  ['цепь замкнули и разорвали: ток появляется и пропадает быстро', game(async (g, P, ev) => {
    await P.load('lock'); await P.wait(40); must(await coil(ev) === 0, 'ток есть без железа'); await iron(ev, 6.5, 4.5); const on = await until(ev, true, 90); await P.wait(40); await iron(ev, 6.4, 11.9); const off = await until(ev, false, 120);
    must(on >= 0 && on < 45, `ток дошёл за ${on} шагов`); must(off >= 0 && off < 45, `ток пропал за ${off} шагов`); return `дошёл за ${on} шагов, пропал за ${off}`;
  })],
  ['вода проводит ровно, ток не мигает', game(async (g, P, ev) => {
    await P.load('chain'); await ev(() => { for (const x of [5, 7]) KIT.matter.fill([x, 3, 4, x + 1, 3.95, 5], 0, 20); }); const on = await until(ev, true, 260); must(on >= 0, 'ток по воде не дошёл'); await P.wait(30); const r = await ev(async () => { let low = 9, dark = 0; for (let i = 0; i < 240; i++) { await KIT.run(1); const p = KIT.matter.zones[0].power; low = Math.min(low, p); if (p < .1) dark++; } return { low, dark }; }); must(r.dark === 0, `ток пропадал: ${r.dark} шагов из 240`); return `дошёл за ${on} шагов, меньше ${r.low.toFixed(2)} блока под током не было`;
  })],
  ['железо в сантиметрах мимо щели: ток всё равно идёт, а дальше нет', game(async (g, P, ev) => {
    const out = []; for (const [dx, dz, want] of [[0, 0, true], [.25, 0, true], [-.25, 0, true], [0, .3, true], [0, -.3, true], [0, -1.7, false]]) { await P.load('lock'); await P.wait(10); await iron(ev, 6.5 + dx, 4.5 + dz); await P.wait(60); const p = await coil(ev); must(p > .1 === want, `сдвиг ${dx}, ${dz}: ток ${p.toFixed(2)}`); out.push(p > .1 ? 'да' : 'нет'); } return out.join(' ');
  })]
]);
