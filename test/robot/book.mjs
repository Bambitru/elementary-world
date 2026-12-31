// Книга открытий: страницы открываются от настоящих превращений, надпись видна, книга помещается на любом экране
import { open, suite, must } from './robot.mjs';
const ROOM = `{ bodies: [], fills: [], ball: [2.8, 4.76, 3.6], ground(g) { g.base(T.GRASS, T.DIRT); g.set(5, 10, 3, 3, 5, 9, T.STONE); g.walls(4, 10, T.STONE); } }`;
await suite([
  ['вода на лаве: две страницы открыты, надпись видна, счёт в меню верный', async () => {
    const g = await open({ w: 900, h: 620, q: '&rich=0' }), { ev } = g; try {
      await ev(room => { KIT.play(`(T => (${room}))(KIT.T)`); }, ROOM); must((await ev(() => document.getElementById('bookOpen').textContent)) === 'Книга: 0 из 29', 'счёт в меню'); await ev(async () => { KIT.matter.fill([5, 4, 5, 9, 5, 9], 1, 1240); await KIT.run(10); for (let i = 0; i < 40; i++) { for (let k = 0; k < 40; k++) KIT.matter.add((6 + Math.random() * 2) * KIT.cfg.S, 7.5 * KIT.cfg.S, (6 + Math.random() * 2) * KIT.cfg.S, 0, 0, -3 * KIT.cfg.S, 0, 20); await KIT.run(1); } await KIT.run(60); });
      const book = await ev(() => KIT.game.save.book || []); must(book.includes('water-steam') && book.includes('lava-rock'), 'открыто: ' + book); must(await ev(() => !document.getElementById('found').hidden), 'надписи нет'); await g.shot('found', { ui: true }); await ev(() => document.getElementById('found').click()); const s = await ev(() => ({ open: !document.getElementById('book').hidden, pages: document.querySelectorAll('#pages .page').length, got: document.querySelectorAll('#pages .page:not(.shut)').length, pause: KIT.view.pause })); must(s.open && s.pages === 29 && s.got === book.length && s.pause, JSON.stringify(s));
      await ev(() => document.getElementById('bookClose').click()); must(await ev(() => document.getElementById('book').hidden && !KIT.view.pause), 'не закрылась или игра осталась на паузе'); must(!g.errors.length, g.errors.join(' | ')); return book.join(', ');
    } finally { await g.close(); }
  }],
  ['книга помещается: широкий экран, телефон, низкий экран, половина планшета', async () => {
    const out = []; for (const [w, h, touch] of [[1280, 800], [390, 720, true], [820, 400, true], [590, 820, true]]) { const g = await open({ w, h, touch, q: '&rich=0' }); try { await g.ev(() => { KIT.screen.pages(['water-steam', 'lava-rock', 'stone-crush', 'barrel-blast']); document.getElementById('bookOpen').click(); }); const r = await g.ev(() => { const b = document.getElementById('book'), q = b.getBoundingClientRect(), wide = [...b.querySelectorAll('.page')].every(p => p.scrollWidth <= p.clientWidth + 1); b.scrollTop = 1e6; const c = document.getElementById('bookClose').getBoundingClientRect(); b.scrollTop = 0; return { x: q.left, y: q.top, r: q.right, b: q.bottom, wide, close: c.bottom }; }); must(r.x >= 0 && r.y >= 0 && r.r <= w && r.b <= h && r.wide && r.close <= h, `${w}×${h}: ${JSON.stringify(r)}`); await g.shot(`book-${w}`, { ui: true }); out.push(`${w}×${h}`); } finally { await g.close(); } } return out.join(', ');
  }]
]);
