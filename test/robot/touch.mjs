// Планшет: несколько пальцев сразу, один игрок и двое. Касания настоящие, через отладочный порт браузера
import { open, suite, must } from './robot.mjs';
import { labyrinth } from '../../src/maze/plan.js'; import { runAt } from '../unit/walker.js';
const W = labyrinth();
async function table({ w = 1180, h = 820, two = false } = {}) {
  const g = await open({ w, h, touch: true, q: '&rich=0' + (two ? '&two' : '') }); if (two) await g.page.waitForFunction('globalThis.KIT2 && KIT2.ready', null, { timeout: 120000 }); const cdp = await g.page.context().newCDPSession(g.page), on = new Map();
  const send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...on].map(([id, [x, y]]) => ({ id, x: Math.round(x), y: Math.round(y) })) });
  g.finger = { down: async (id, p) => { on.set(id, p); await send('touchStart'); }, move: async (id, p) => { on.set(id, p); await send('touchMove'); }, up: async () => { on.clear(); await send('touchEnd'); } }; // отладочный порт умеет поднять только все пальцы сразу
  g.spot = (kit, id, ax = .5, ay = .5) => g.ev(([kit, id, ax, ay]) => { const r = globalThis[kit].screen.el(id).getBoundingClientRect(); return [r.left + r.width * ax, r.top + r.height * ay]; }, [kit, id, ax, ay]); // точка на кнопке или на поле
  g.world = (kit, p) => g.ev(([kit, p]) => { const K = globalThis[kit]; K.draw.resize(); K.camera.update(K.draw.aspect); const q = K.camera.project({ x: p[0], y: p[1], z: p[2] }), r = K.screen.el('view').getBoundingClientRect(), s = K.input.flip ? -1 : 1; return [r.left + (q.x * s + 1) / 2 * r.width, r.top + (1 - q.y * s) / 2 * r.height]; }, [kit, p]); // где на экране точка мира
  g.maze = (kit, k) => g.ev(async ([kit, run]) => { const K = globalThis[kit]; K.game.openAll(true); K.game.save.maze = { run, best: null }; K.game.load('maze'); await K.run(6); }, [kit, runAt(W, k)]); return g;
}
const state = (g, i = 0) => g.ev(i => { const p = TABLE.players[i], b = globalThis[i ? 'KIT2' : 'KIT'].bodies.ball.rb.translation(); return { stick: p.fingers.stick.map(v => +v.toFixed(2)), down: p.input.down, yaw: p.game.quest.on ? +globalThis[i ? 'KIT2' : 'KIT'].camera.goal.yaw.toFixed(3) : 0, ball: [b.x, b.y, b.z], alive: p.matter.alive(), kicks: p.game.kicks, held: p.game.quest.held, boost: p.game.quest.on ? p.game.quest.info().boost : 0, stage: p.game.stage.id }; }, i);
const pump = (g, n, kits = ['KIT']) => g.ev(async ([n, kits]) => { for (let i = 0; i < n; i++) for (const [j, k] of kits.entries()) { TABLE.players[j].fly(0); await globalThis[k].run(1); } }, [n, kits]);
await suite([
  ['лабиринт: одним пальцем катим, другим льём, третьим прыгаем', async () => {
    const g = await table(); try {
      await g.maze('KIT', 12); const a = await state(g), p = W.parts[12]; await g.finger.down(1, await g.spot('KIT', 'stick', .5, .5)); await g.finger.move(1, await g.spot('KIT', 'stick', .5, .1)); await g.finger.down(2, await g.world('KIT', [p.org[0] + 6, p.floor, p.org[2] + 5])); await pump(g, 8); const b = await state(g);
      must(b.stick[1] > .9 && Math.abs(b.stick[0]) < .1, `джойстик ${b.stick}`); must(b.down, 'второй палец не льёт'); must(b.ball[0] - a.ball[0] > .15, `шар не поехал: ${b.ball[0] - a.ball[0]}`); must(b.alive > 40, `вода не льётся: ${b.alive}`);
      await g.finger.down(3, await g.spot('KIT', 'leap')); const c = await state(g); must(c.held, 'прыжок не нажался'); must(c.down && c.stick[1] > .9, 'остальные пальцы отпустило'); await g.finger.up(); const d = await state(g); must(!d.held && !d.down && d.stick.every(v => !v), `пальцы подняли, а нажатие осталось: ${JSON.stringify(d)}`); must(!g.errors.length, g.errors.join(' | ')); return `проехал ${(b.ball[0] - a.ball[0]).toFixed(2)}, налил ${b.alive}`;
    } finally { await g.close(); }
  }],
  ['лабиринт: пока держат «Разгон», шар катится быстрее, а короткое нажатие это рывок', async () => {
    const g = await table(); try {
      await g.maze('KIT', 27); await g.finger.down(1, await g.spot('KIT', 'stick', .5, .1)); await g.finger.down(2, await g.spot('KIT', 'haste')); await pump(g, 60); const a = await state(g); must(a.boost > .04 && a.boost < .06, `за секунду ${a.boost}`); const v = () => g.ev(() => { const v = KIT.bodies.ball.rb.linvel(); return Math.hypot(v.x, v.z); }); must(await v() < 8, 'удержание не должно дёргать'); await g.finger.up(); await pump(g, 70); must((await state(g)).boost === 0, 'отпустили, а разгон остался');
      await g.maze('KIT', 27); await g.finger.down(1, await g.spot('KIT', 'stick', .5, .1)); await pump(g, 12); await g.finger.down(2, await g.spot('KIT', 'haste')); await pump(g, 4); await g.ev(() => { const b = KIT.screen.el('haste'); b.dispatchEvent(new PointerEvent('pointerup', { pointerId: 2, pointerType: 'touch' })); }); await pump(g, 3); const s = await v(); must(s > 11, `рывок ${s.toFixed(1)}`); await g.finger.up(); must(!g.errors.length, g.errors.join(' | ')); return `за секунду +${(a.boost * 100).toFixed(0)}%, рывок ${s.toFixed(1)} блока в секунду`;
    } finally { await g.close(); }
  }],
  ['лабиринт: левый палец катит, два правых крутят взгляд', async () => {
    const g = await table(); try {
      await g.maze('KIT', 4); await g.finger.down(1, await g.spot('KIT', 'stick', .5, .1)); const a = await state(g); await g.finger.down(2, [700, 400]); await g.finger.down(3, [820, 400]); await g.finger.move(2, [760, 400]); await g.finger.move(3, [880, 400]); await g.finger.move(2, [800, 400]); await g.finger.move(3, [920, 400]); const b = await state(g);
      must(Math.abs(b.yaw - a.yaw) > .2, `взгляд ${a.yaw} → ${b.yaw}`); must(b.stick[1] > .7, 'джойстик отпустило'); must(!b.down, 'два пальца не должны лить'); await g.finger.up(); return `взгляд ${a.yaw} → ${b.yaw}`;
    } finally { await g.close(); }
  }],
  ['двое: первый катит шар в лабиринте, второй в это же время толкает шар на первом этапе', async () => {
    const g = await table({ two: true }); try {
      await g.maze('KIT', 0); await g.ev(async () => { KIT2.game.load('pit'); await KIT2.run(6); }); const a = [await state(g, 0), await state(g, 1)], [x, y, z] = a[1].ball;
      await g.finger.down(1, await g.spot('KIT', 'stick', .5, .1)); await g.finger.down(2, await g.world('KIT2', [x, y + .2, z])); await pump(g, 4, ['KIT', 'KIT2']); await g.finger.move(2, await g.world('KIT2', [x + 2.2, y, z])); await pump(g, 26, ['KIT', 'KIT2']); await g.finger.up(); await pump(g, 24, ['KIT', 'KIT2']); const b = [await state(g, 0), await state(g, 1)];
      must(b[0].ball[0] - a[0].ball[0] > .4, `первый не поехал: ${b[0].ball[0] - a[0].ball[0]}`); must(b[1].kicks === 1, `толчков у второго ${b[1].kicks}`); must(b[1].ball[0] - x > .5, `шар второго не покатился: ${b[1].ball[0] - x}`); must(b[0].kicks === 0 && b[0].stage === 'maze' && b[1].stage === 'pit', 'игры перепутались'); must(!g.errors.length, g.errors.join(' | ')); return `первый проехал ${(b[0].ball[0] - a[0].ball[0]).toFixed(1)}, второй толкнул на ${(b[1].ball[0] - x).toFixed(1)}`;
    } finally { await g.close(); }
  }],
  ['двое напротив друг друга: вторая половина вверх ногами, а толчок летит куда тянут', async () => {
    const g = await table({ two: true }); try {
      await g.ev(async () => { TABLE.table.flip(true); TABLE.players[1].flip(true); KIT2.game.load('pit'); await KIT2.run(6); }); const a = await state(g, 1), [x, y, z] = a.ball; await g.finger.down(1, await g.world('KIT2', [x, y + .2, z])); await pump(g, 4, ['KIT', 'KIT2']); await g.finger.move(1, await g.world('KIT2', [x + 2.2, y, z])); await pump(g, 6, ['KIT', 'KIT2']); await g.finger.up(); await pump(g, 24, ['KIT', 'KIT2']); const b = await state(g, 1);
      must(b.kicks === 1 && b.ball[0] - x > .5 && Math.abs(b.ball[2] - z) < .4, `толчков ${b.kicks}, сдвиг ${(b.ball[0] - x).toFixed(2)} ${(b.ball[2] - z).toFixed(2)}`); return `сдвиг ${(b.ball[0] - x).toFixed(1)}`;
    } finally { await g.close(); }
  }],
  ['двое на вертикальном экране сидят напротив: второй сверху и вверх ногами, на горизонтальном рядом, кнопка есть у обоих', async () => {
    const g = await table({ two: true }); const fps = () => g.ev(() => TABLE.players.map(p => { const on = q => p.seat.querySelector(q).getClientRects().length, words = [...p.seat.querySelectorAll('#again span, #return span')], pics = [...p.seat.querySelectorAll('#again canvas, #return canvas')]; if (!on('#points')) return 'нет очков'; return on('#stats') + on('#tip') + on('#kicks') + on('#ways') + on('#score small') + words.filter(e => e.offsetWidth > 1).length + pics.filter(e => !e.getClientRects().length).length; })); must(String(await fps()) === '0,0', 'вдвоём видно лишнее: счётчик, лампочка или слово «Заново»'); await g.ev(() => TABLE.two(false)); must(String(await fps()) === '9', 'счётчик, лампочка, толчки, способы и слова на кнопках не вернулись одному'); await g.ev(() => TABLE.two(true)); must(String(await fps()) === '0,0', 'лишнее видно после возвращения второго'); const seen = () => g.ev(() => { const [a, b] = TABLE.players.map(p => p.seat.getElementById('game').getBoundingClientRect()), menu = TABLE.players[1].seat.getElementById('menu').getBoundingClientRect(); return { above: b.bottom <= a.top + 1, flipped: TABLE.table.flipped, input: TABLE.players[1].input.flip, low: menu.top > b.top + b.height / 2, shown: TABLE.players.every(p => !p.seat.getElementById('turn').hidden) }; }), size = async (width, height) => { await g.page.setViewportSize({ width, height }); await g.page.waitForTimeout(300); return seen(); }; try {
      let a = await size(820, 1180); must(a.above && a.flipped && a.input && a.low && a.shown, 'стоя: ' + JSON.stringify(a)); a = await size(1180, 820); must(!a.flipped && !a.input && !a.above, 'лёжа: ' + JSON.stringify(a));
      await size(820, 1180); await g.ev(() => TABLE.players[0].seat.getElementById('turn').click()); a = await seen(); must(!a.flipped && !a.input && !a.above, 'кнопка первого не вернула: ' + JSON.stringify(a)); must(!g.errors.length, g.errors.join(' | '));
    } finally { await g.close(); }
  }]
]);
