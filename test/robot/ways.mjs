// LAG=2 добавляет задержку ответа, как на настоящей видеокарте.
// Все одиннадцать способов пройти этапы, каждый на три звезды: так подобраны цены. node test/robot/ways.mjs [3|4] [часть названия]
import { open, suite, must } from './robot.mjs'; import { player } from './actions.mjs';
const S = process.argv.includes('--fine') ? 4 : 3, GATE = [6.4, 8.6, 6.5, 10];
const WAYS = {
  'яма: водой': ['pit', 'water', async P => { await P.use('water', [[8.5, 4, 8]], 106); await P.wait(70); await P.roll(0, 8, 5); }],
  'яма: песком': ['pit', 'sand', async P => { await P.use('sand', [[7.7, 3, 7.9], [8.5, 3, 7.9], [9.3, 3, 7.9]], 27); await P.wait(40); await P.roll(0, 8, 7); }],
  'завал: рукой': ['rubble', 'hand', async P => { for (let i = 0; i < 9; i++) { const [s] = await P.stones([4.9, 10, 6, 10]); if (!s) break; await P.carry([s[0] - .2, s[1] + .5, s[2]], [[s[0], 4.6, 12.1]]); } await P.roll(7.6, 8.5, 6); }],
  'завал: молотом': ['rubble', 'hammer', async P => { await P.smash('stone', GATE, 18); await P.wait(10); await P.roll(7.6, 8.5, 7); }],
  'колодец: водой': ['well', 'water', async P => { await P.use('water', [[6, 2.2, 7.5], [6.6, 2.2, 7.5]], 110); await P.wait(20); for (let i = 0; i < 5 && (await P.ball()).y < 4.3; i++) { await P.use('water', [[6.4, 3, 7.5]], 40); await P.wait(15); } await P.roll(0, 7.5, 5); }],
  'колодец: песком': ['well', 'sand', async P => { await P.use('sand', [[6.9, 3, 7.5], [7.2, 3, 7.5], [6.9, 3, 7.5]], 40); await P.wait(20); await P.roll(0, 7.5, 8); }],
  'лава: морозом': ['lava', 'cold', async P => { await P.use('cold', [[7.6, 3.9, 7.6], [8.6, 3.9, 7.6], [9.4, 3.9, 7.6], [9.4, 3.9, 8.6], [8.4, 3.9, 8.6], [7.5, 3.9, 8.6]], 28); await P.wait(10); await P.roll(0, 8, 6); }],
  'лава: водой': ['lava', 'water', async P => { await P.use('water', [[7.6, 4, 7.6], [8.6, 4, 7.6], [9.4, 4, 7.6], [9.4, 4, 8.6], [8.4, 4, 8.6], [7.5, 4, 8.6]], 22); await P.wait(60); await P.roll(0, 8, 6); }],
  'лава: песком': ['lava', 'sand', async P => { await P.use('sand', [[7.3, 4, 8], [7.9, 4, 8], [8.5, 4, 8], [9.1, 4, 8], [9.7, 4, 8]], 12); await P.wait(30); await P.roll(0, 8, 7); }],
  'лёд: огнём': ['ice', 'fire', async P => { await P.melt('ice', GATE, 700); await P.wait(30); await P.roll(7.6, 8.5, 6); }],
  'лёд: молотом': ['ice', 'hammer', async P => { await P.smash('ice', GATE, 18); await P.wait(10); await P.roll(7.6, 8.5, 7); }]
};
process.argv = process.argv.filter(a => a !== '--fine');
await suite(Object.entries(WAYS).map(([name, [stage, way, play]]) => [name, async () => {
  const g = await open({ s: S, w: 480, h: 320 }), P = player(g); try { await P.load(stage); if (process.env.LAG) await P.lag(+process.env.LAG); await P.wait(4); await play(P); const r = await P.result(); must(!g.errors.length, g.errors.join(' | ')); if (process.env.SHOTS) await g.shot('way-' + name.replace(/[: ]+/g, '-')); must(r.ok, 'не дошёл: ' + r.text); must(r.w === way, `способ ${r.w}, а ждали ${way}`); must(r.s === 3, 'мало звёзд: ' + r.text); return r.text; } finally { await g.close(); }
}]));
