// --fine: мелкая сетка и сглаживание, как на мощной видеокарте.
// Красивая графика: каждая сцена рисуется без ошибок и не выходит ни чёрной, ни белой. Снимки остаются в shots/
import { open, suite, must } from './robot.mjs'; import { player, yard } from './actions.mjs';
const S = process.argv.includes('--fine') ? 4 : 3; process.argv = process.argv.filter(a => a !== '--fine');
const look = async (g, name) => { await g.shot(name); return g.ev(async () => { const r = await KIT.shot(); let n = 0, a = 0, b = 0, dark = 0, white = 0; for (let y = 0; y < r.H; y += 3) for (let x = 0; x < r.W; x += 3) { const i = y * r.bpr + x * 4, l = (r.data[i] + r.data[i + 1] + r.data[i + 2]) / 765; n++; a += l; b += l * l; if (l < .02) dark++; if (l > .985) white++; } a /= n; return { mean: a, spread: Math.sqrt(b / n - a * a), dark: dark / n, white: white / n }; }); };
const POUR = `KIT.tools.choose('water', true)`, scene = (stage, name, act, limits = {}) => [`${name}`, async () => {
  const g = await open({ s: S, w: 1100, h: 660, smooth: S === 4 }), P = player(g); try { await P.load(stage); await P.wait(4); if (act) await act(P, g.ev); await g.ev(() => { KIT.input.over = false; }); const q = await look(g, `beauty-${stage}${act ? '-' + act.name : ''}`), e = await g.ev(() => KIT.error()); must(!e && !g.errors.length, e || g.errors.join(' | ')); must(await g.ev(() => KIT.draw.rich), 'рисует простая');
    must(q.mean > (limits.min || .22) && q.mean < .80 && q.spread > .09 && q.dark < (limits.dark || .12) && q.white < .05, 'странная картинка: ' + JSON.stringify(q)); return `яркость ${q.mean.toFixed(2)}, размах ${q.spread.toFixed(2)}, белого ${(q.white * 100).toFixed(1)}%`; } finally { await g.close(); }
}];
await suite([
  scene('pit', 'этап 1'), scene('rubble', 'этап 2, закат'), scene('well', 'этап 3, полдень'), scene('lava', 'этап 4, вулкан', null, { min: .10 }), scene('ice', 'этап 5, зима'), scene('sandbox', 'песочница'),
  ...['plate', 'domino', 'dam', 'vessels', 'powder', 'tower', 'mill'].map(id => scene(id, 'этап ' + id)), scene('lift', 'этап lift, вулкан', async function up(P) { await P.use('fire', [[4, 3.9, 9.4]], 40); }, { min: .10 }),
  scene('steam', 'пар под колпаком', async function hood(P) { await P.use('fire', [[5, 4.9, 3]], 60); await P.wait(10); }), scene('cannon', 'ночь, горящее масло', async function oil(P) { await P.use('oil', [[4, 4.9, 3]], 30); await P.use('fire', [[4, 4.9, 3]], 12); await P.wait(20); }, { min: .05, dark: .4 }),
  scene('pit', 'вода с плавающим шаром', async function pool(P, ev) { await ev(() => { KIT.matter.fill([7, 3, 6, 10, 3.95, 10], 0, 20); KIT.bodies.ball.rb.setTranslation({ x: 8.6, y: 5, z: 8.2 }, true); }); await P.wait(70); }),
  scene('lava', 'пар над лавой', async function steam(P) { await P.use('water', [[8.4, 4, 8]], 40); await P.wait(24); }, { min: .10 }),
  scene('sandbox', 'полигон, горят ящики', async function fire(P) { yard(P); await P.load('sandbox'); await P.wait(20); await P.use('fire', [[11.6, 5.4, 12.4]], 60); }),
  ...['park', 'square', 'baikal', 'volcano'].map((id, i) => scene('sandbox', ['парк Краснодар', 'Красная площадь на закате', 'Байкал', 'вулкан ночью'][i], { [id]: async (P, ev) => { await ev(([id, t]) => { KIT.game.daytime(t); KIT.game.travel.go(KIT.PLACES.find(p => p.id === id)); KIT.camera.update(9); }, [id, [0, 1, 0, 2][i]]); await P.wait(48); } }[id], id === 'volcano' ? { min: .06, dark: .35 } : {}))
]);
