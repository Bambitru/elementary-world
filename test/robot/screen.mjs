// Экран: ничего не наезжает друг на друга и не вылезает за край в окнах разного размера
import { open, suite, must } from './robot.mjs';
const SIZES = [[1920, 1080], [1440, 860], [1200, 800], [1100, 700], [900, 600], [700, 900], [390, 844], [844, 390], [360, 640]];
const g = await open({ w: 1440, h: 860 });
const check = (label, ids) => g.ev(([label, ids]) => { // пары видимых блоков не пересекаются, каждый целиком в окне, текст внутри не обрезан
  const bad = [], W = innerWidth, H = innerHeight, box = ids.flatMap(q => [...document.querySelectorAll(q)]).filter(e => e.offsetParent !== null || getComputedStyle(e).position === 'fixed').filter(e => !e.closest('[hidden]') && getComputedStyle(e).display !== 'none').map(e => ({ n: e.id || e.textContent.trim().slice(0, 12), r: e.getBoundingClientRect(), e }));
  for (const { n, r, e } of box) { if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) bad.push(`${n} за краем ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); if (e.scrollWidth > e.clientWidth + 2) bad.push(`${n} текст шире блока ${e.scrollWidth}>${e.clientWidth}`); }
  for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) { const a = box[i].r, b = box[j].r, x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (x > 1 && y > 1) bad.push(`${box[i].n} и ${box[j].n} наезжают на ${Math.round(x)}×${Math.round(y)}`); }
  return bad.map(b => `${label} ${W}×${H}: ${b}`);
}, [label, ids]);
const MAIN = ['#stats', '#score', '#menu > button', '#bar', '#hint', '#how', '#howFly'], shots = process.argv.includes('--shots'); process.argv = process.argv.filter(a => !a.startsWith('--'));
async function every(label, prepare, ids, after) { const bad = []; for (const [w, h] of SIZES) { await g.page.setViewportSize({ width: w, height: h }); await g.ev(prepare); await g.page.waitForTimeout(320); bad.push(...await check(label, ids)); if (shots && (w === 1440 || w === 900 || w === 390 || w === 844)) { await g.run(1); await g.shot(`${label}-${w}`, { ui: true }); } if (after) await g.ev(after); } must(!bad.length, '\n  ' + bad.join('\n  ')); }
await suite([
  ['обычный этап', () => every('этап', () => { KIT.game.load('pit'); KIT.screen.el('fps').textContent = '60'; }, MAIN)],
  ['песочница со всеми инструментами', () => every('песочница', () => { if (!KIT.game.save.all) KIT.game.openAll(true); KIT.game.load('sandbox'); KIT.screen.hint('Держите нажатым, чтобы лить. Блок воды стоит 15', 9000); }, MAIN)],
  ['карта страны', () => every('карта', () => { if (!KIT.game.save.all) KIT.game.openAll(true); if (KIT.game.stage.id !== 'sandbox') KIT.game.load('sandbox'); KIT.map.toggle(true); }, ['#stats', '#menu > button', '#map'], () => KIT.map.toggle(false))],
  ['меню над страной', () => every('меню-страна', () => { if (!KIT.game.save.all) KIT.game.openAll(true); if (KIT.game.stage.id !== 'sandbox') KIT.game.load('sandbox'); KIT.screen.panel(true); KIT.screen.info('Кубиков: 12 345 из 40 000\nПредметов: 12\nФизика 3,4 мс, картинка 2,2 мс\nВидеокарта: NVIDIA GeForce RTX 3060 Laptop GPU'); KIT.screen.gpuTip(true); }, ['#stats', '#panel', '#menu > button'], () => KIT.screen.panel(false))],
  ['открытое меню', () => every('меню', () => { KIT.game.load('pit'); KIT.screen.panel(true); KIT.screen.info('Кубиков: 12 345 из 40 000\nПредметов: 12\nФизика 3,4 мс, картинка 2,2 мс\nВидеокарта: NVIDIA GeForce RTX 3060 Laptop GPU'); KIT.screen.gpuTip(true); }, ['#stats', '#panel', '#menu > button', '#stages > button'].slice(0, 3), () => KIT.screen.panel(false))],
  ['перемотка и счёт', () => every('перемотка', () => { KIT.game.load('pit'); KIT.screen.rewind(9.8); }, [...MAIN, '#rewind'], () => KIT.screen.rewind(null))],
  ['итог этапа', () => every('итог', () => { const s = KIT.game.stage; KIT.screen.won({ save: { v: 1, best: { pit: 890 }, ways: { pit: ['water'] }, all: false }, points: 512, stars: 2, way: 'water', before: 480, rewards: ['water', 'sand'] }, { stage: s, spent: 301, kicks: 3 }); }, ['#won'], () => KIT.screen.closeWon())]
]);
if (g.errors.length) { console.log('ПРОВАЛ ошибки страницы: ' + g.errors.join(' | ')); process.exitCode = 1; }
await g.close();
