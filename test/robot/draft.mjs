// Черновая графика ?draft: крошечная картинка, рисуется каждый шестой кадр, свет без картинки не считается. Физика и прицел те же
// node test/robot/draft.mjs [часть названия]
import { open, suite, must } from './robot.mjs';
const spy = ev => ev(() => { const log = globalThis.SPY = { light: 0, dim: 0 }, m = KIT.matter, was = m.light; m.light = (en, o) => { log[o.dim ? 'dim' : 'light']++; return was(en, o); }; });
const pour = async draft => { // одно и то же прохождение: чем кончилось и сколько раз считали свет
  const g = await open({ s: 3, w: 480, h: 320, q: '&rich=0' + (draft ? '&draft' : '') }); try {
    await spy(g.ev); const r = await g.ev(async () => {
      KIT.game.load('pit', true); const gen = KIT.actor.play(KIT.wayOf('pit', 'water')), hits = []; let n = 0; while (!KIT.screen.isWon() && n < 260) { if (gen.next().done) break; KIT.actor.track(); await KIT.run(1); if (++n % 40 === 0) hits.push(KIT.tools.aim ? 1 : 0); } KIT.actor.drop();
      const b = KIT.ball(); return { n, hits, spent: KIT.game.spent.water, cubes: KIT.matter.alive(), ball: [b.x, b.y, b.z], size: KIT.draw.size, spy: SPY, err: String(KIT.error() || '') };
    }); must(!g.errors.length, g.errors.join(' | ')); must(!r.err, r.err); return r;
  } finally { await g.close(); }
};
await suite([
  ['по шагам: свет не считается, а физика, расход и прицел прежние', async () => {
    const [a, b] = [await pour(false), await pour(true)]; must(a.spy.dim === 0 && a.spy.light > 200, 'обычный режим изменился: ' + JSON.stringify(a.spy)); must(b.spy.light === 0 && b.spy.dim > 200, 'в черновом считали свет: ' + JSON.stringify(b.spy));
    must(a.n === b.n && a.spent === b.spent && a.hits.join() === b.hits.join(), JSON.stringify([a, b])); const far = Math.hypot(...a.ball.map((v, i) => v - b.ball[i])); must(far < .3 && Math.abs(a.cubes - b.cubes) <= a.cubes * .03, JSON.stringify([a, b])); return `шар разошёлся на ${far.toFixed(3)}, кубиков ${a.cubes} и ${b.cubes}`;
  }],
  ['картинка вчетверо мельче, рисуется каждый шестой кадр, точка острова остаётся на экране', async () => {
    const g = await open({ s: 3, w: 640, h: 480, q: '&draft' }); try {
      await spy(g.ev); const r = await g.ev(async () => { KIT.frame(0, 1 / 60); const sizes = KIT.draw.size, v = document.getElementById('view'); SPY.light = SPY.dim = 0; for (let i = 1; i <= 60; i++) KIT.frame(i * 16, 1 / 60); await KIT.gpu.dev.queue.onSubmittedWorkDone(); const p = KIT.camera.project({ x: 8, y: 4, z: 8 }); return { sizes, css: [v.clientWidth, v.clientHeight], light: SPY.light, dim: SPY.dim, rich: KIT.draw.rich, p: [p.x, p.y], err: String(KIT.error() || '') }; });
      must(!g.errors.length, g.errors.join(' | ')); must(!r.err, r.err); must(!r.rich, 'красивая графика не выключилась'); must(r.sizes.every((n, i) => Math.abs(n - r.css[i] / 4) <= 1), JSON.stringify(r)); must(r.light === 10 && r.dim === 50, JSON.stringify(r)); must(r.p.every(v => Math.abs(v) < 1), JSON.stringify(r)); return r.sizes.join('×');
    } finally { await g.close(); }
  }],
  ['игроку черновая графика не достанется: без ?test адрес ничего не меняет', async () => {
    const { readFileSync } = await import('node:fs'); must(/draft = TEST && /.test(readFileSync(new URL('../../src/player.js', import.meta.url), 'utf8')), 'draft должен работать только вместе с ?test');
  }]
]);
