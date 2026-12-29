// Лабиринт: земля ломается только в перелёте, и ни дверь, ни обвал не останавливают игру. Считаем миллисекунды процессора на шаг и кадр
// node test/robot/crumble.mjs          кадры складывает в shots
import { open, suite, must } from './robot.mjs'; import { labyrinth } from '../../src/maze/plan.js'; import { runAt } from '../unit/walker.js'; import { enter } from './quest.mjs';
const W = labyrinth(), LIMIT = 150; // программная видеокарта и чужой компьютер: порог с запасом, до правки было больше полусекунды
await suite([
  ['дверь: прошлая комната стоит, игра не замирает', async () => {
    const g = await open({ s: 3, w: 640, h: 400 }); try { await enter(g, runAt(W, 0)); await g.run(40); const r = await g.ev(async () => {
      const q = KIT.game.quest, p = q.parts[1], b = KIT.bodies.ball.rb, long = []; const at = (x, z) => KIT.game.land.at(16 + x, 19, 32 + z); b.setTranslation({ x: p.org[0] + 2.6, y: p.entry[1], z: p.entry[2] }, true); for (let i = 0; i < 70; i++) { const t = performance.now(); await KIT.run(1); long.push(performance.now() - t); } let n = 0; for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) if (at(x, z)) n++; return { part: q.part, n, usual: [...long].sort((a, b) => a - b)[35], worst: Math.max(...long) }; });
      await g.shot('crumble-door'); must(!g.errors.length, g.errors.join(' | ')); const text = `обычный шаг ${r.usual.toFixed(0)} мс, худший ${r.worst.toFixed(0)}`; must(r.part === 1 && r.n > 40, JSON.stringify(r)); must(r.worst - r.usual < LIMIT, text); return text; } finally { await g.close(); }
  }],
  ['перелёт: вся земля падает по дороге, полёт не замирает, травы в воздухе не остаётся', async () => {
    const g = await open({ s: 3, w: 640, h: 400 }); try { await enter(g, runAt(W, 5)); await g.run(40); await g.ev(() => KIT.game.quest.launch()); const long = []; let k = 0;
      while (await g.ev(() => KIT.game.quest.state === 'flight') && k < 600) { long.push(...await g.ev(async () => { const l = []; for (let i = 0; i < 20 && KIT.game.quest.state === 'flight'; i++) { const t = performance.now(); await KIT.run(1); l.push(performance.now() - t); } return l; })); k += 20; if ([40, 80, 140].includes(k)) await g.shot('crumble-fly-' + k); }
      const r = await g.ev(() => { const q = KIT.game.quest; let n = 0; for (const p of q.parts.slice(0, 6)) for (const [cx, cz] of p.cells) for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) for (let y = 0; y < 96; y++) if (KIT.game.land.at(cx * 16 + x, y, cz * 16 + z)) n++; return { part: q.part, n }; }); await g.shot('crumble-landed');
      must(!g.errors.length, g.errors.join(' | ')); const usual = [...long].sort((a, b) => a - b)[long.length >> 1], worst = Math.max(...long), text = `обычный шаг ${usual.toFixed(0)} мс, худший ${worst.toFixed(0)}, шагов ${long.length}`; must(r.part === 6 && r.n === 0, JSON.stringify(r)); must(worst - usual < LIMIT, text); return text; } finally { await g.close(); }
  }]
]);
