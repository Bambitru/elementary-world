// Планшет и два игрока: в окнах разных планшетов ничего не наезжает и не вылезает, кнопки не мельче пальца
// node test/robot/tablet.mjs [--shots]
import { open, suite, must } from './robot.mjs';
const MOUSE = process.argv.includes('--mouse'), SIZES = MOUSE ? [[1920, 1080], [1536, 864], [1366, 768], [1280, 720]] : [[1366, 1024], [1180, 820], [1024, 768], [1280, 800], [820, 1180], [768, 1024], [772, 812]], shots = process.argv.includes('--shots'); process.argv = process.argv.filter(a => a !== '--shots' && a !== '--mouse'); // --mouse: двое за компьютером
const g = await open({ w: 1180, h: 820, touch: !MOUSE, q: '&rich=0&two' }); await g.page.waitForFunction('globalThis.KIT2 && KIT2.ready', null, { timeout: 120000 });
if (MOUSE) await g.ev(() => { KIT.mouse = true; }); const seats = n => g.ev(async n => { if ((TABLE.players.length > 1) !== (n > 1)) await TABLE.two(n > 1); }, n);
const check = label => g.ev(label => { // по каждой половине отдельно
  const bad = []; TABLE.players.forEach((p, i) => {
    const root = p.seat, G = root.getElementById('game').getBoundingClientRect(), pick = ['#stats', '#score', '#menu > button', '#bar', '#hint.on', '#how', '#howFly', '#howRoll', '#lull', '#lulled', '#road', '#bag', '#boost', '#news', '#stick', '#acts > button', '#panel', '#map', '#won'], modal = ['panel', 'map', 'won'].some(id => !root.getElementById(id).hidden);
    const box = pick.flatMap(q => [...root.querySelectorAll(q)]).filter(e => !e.closest('[hidden]') && getComputedStyle(e).display !== 'none' && e.getClientRects().length).map(e => ({ n: e.id || e.textContent.trim().slice(0, 12), r: e.getBoundingClientRect(), e }));
    for (const { n, r, e } of box) { if (r.left < G.left - 1 || r.top < G.top - 1 || r.right > G.right + 1 || r.bottom > G.bottom + 1) bad.push(`${n} за краем`); if (e.scrollWidth > e.clientWidth + 2) bad.push(`${n} текст шире блока ${e.scrollWidth}>${e.clientWidth}`); }
    for (let a = 0; a < box.length; a++) for (let b = a + 1; b < box.length; b++) { if (modal && !/^(panel|map|won|stats)$/.test(box[a].n) && !/^(panel|map|won|stats)$/.test(box[b].n)) continue; if (modal && [box[a].n, box[b].n].some(n => /^(panel|map|won)$/.test(n)) && ![box[a].n, box[b].n].includes('stats')) continue; const p = box[a].r, q = box[b].r, x = Math.min(p.right, q.right) - Math.max(p.left, q.left), y = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top); if (x > 1 && y > 1) bad.push(`${box[a].n} и ${box[b].n} наезжают на ${Math.round(x)}×${Math.round(y)}`); }
    for (const e of root.querySelectorAll('#menu > button, #bar button, #acts > button, #lull, #panel button')) { const r = e.getBoundingClientRect(); if (!KIT.mouse && !e.closest('[hidden]') && getComputedStyle(e).display !== 'none' && r.height && (r.height < 43 || r.width < 40)) bad.push(`${e.id || e.textContent.slice(0, 9)} мелкая ${Math.round(r.width)}×${Math.round(r.height)}`); }
    bad.forEach((t, k) => { if (!/^\d/.test(t)) bad[k] = `${i + 1}-й игрок: ${t}`; });
  }); return bad.map(b => `${label} ${innerWidth}×${innerHeight}: ${b}`);
}, label);
const SCENES = {
  'первый этап': K => { K.game.load('pit'); }, 'этап с тремя элементами': K => { K.game.load('steam'); }, 'песочница': K => { K.game.load('sandbox'); }, 'карта': K => { K.game.load('sandbox'); K.map.toggle(true); }, 'меню': K => { K.game.load('pit'); K.screen.panel(true); K.screen.info('Кубиков: 12 345 из 40 000\nПредметов: 12\nФизика 3,4 мс, картинка 2,2 мс\nВидеокарта: Apple'); },
  'лабиринт': K => { K.screen.lull(true); K.game.save.maze = { best: null, run: { part: 31, tools: ['water', 'sand', 'fire', 'cold', 'powder', 'stone'], skills: { speed: 4, jump: 1, spikes: 1, dash: 1, hover: 1 }, keys: ['bronze', 'gold', 'emerald', 'sapphire', 'ruby'], gems: [], time: 1431, backs: 12 } }; K.game.load('maze'); K.screen.quest({ ...K.game.quest.info(), boost: 1 }); K.screen.news('dash', { kind: 'skill', name: 'Рывок' }, 'Коротко нажмите Shift, и шар выстрелит вперёд. В прыжке тоже: так перелетают широкие провалы'); K.screen.hint('Последняя дверь. Её открывают пять ключей: бронзовый, золотой, изумрудный, сапфировый и рубиновый', 9000); },
  'итог лабиринта': K => { K.game.load('maze'); K.game.quest.onWin({ points: 712, time: 1003, backs: 7, gems: 9, all: 15 }); }
};
await suite([1, 2].flatMap(n => Object.entries(SCENES).map(([name, fn]) => [`${n === 1 ? 'один' : 'двое'}: ${name}`, async () => {
  await seats(n); const bad = []; for (const [w, h] of SIZES) { await g.page.setViewportSize({ width: w, height: h }); await g.ev(async src => { const f = eval(`(${src})`); for (const K of [KIT, ...(TABLE.players.length > 1 ? [KIT2] : [])]) { if (!K.game.save.all) K.game.openAll(true); K.screen.panel(false); K.screen.closeWon(); K.map.toggle(false); K.screen.lull(false); f(K); } for (const p of TABLE.players) { p.fingers.show(!KIT.mouse); p.fly(0); p.hands(); } }, String(fn)); await g.page.waitForTimeout(300); bad.push(...await check(name)); if (shots && (w === 1180 || w === 820 || w === 1366 && MOUSE)) await g.page.screenshot({ path: `shots/планшет-${n}-${name.replace(/ /g, '-')}-${w}.png` }); }
  must(!bad.length, '\n  ' + [...new Set(bad)].slice(0, 24).join('\n  '));
}])));
if (g.errors.length) { console.log('ПРОВАЛ ошибки страницы: ' + g.errors.join(' | ')); process.exitCode = 1; }
await g.close();
