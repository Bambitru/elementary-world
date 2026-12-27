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
  'лёд: молотом': ['ice', 'hammer', async P => { await P.smash('ice', GATE, 18); await P.wait(10); await P.roll(7.6, 8.5, 7); }],
  'плита: рукой': ['plate', 'hand', async P => { await P.carry([4.6, 5, 3.6], [[9, 5.4, 3], [10, 4.4, 3]]); await P.open(200); await P.roll(0, 8.5, 5); }],
  'плита: песком': ['plate', 'sand', async P => { await P.use('sand', [[10, 4.4, 3]], 24); await P.open(200); await P.roll(0, 8.5, 5); }],
  'плита: водой': ['plate', 'water', async P => { await P.use('water', [[10, 4.4, 3]], 36); await P.open(200); await P.roll(0, 8.5, 5); }],
  'пар: огнём': ['steam', 'fire', async P => { for (let i = 0; i < 9 && !await P.ev(() => KIT.game.mech.on); i++) await P.use('fire', [[5, 4.9, 3]], 15); await P.open(160); await P.roll(0, 8.5, 5); }],
  'пар: водой': ['steam', 'water', async P => { for (let i = 0; i < 9 && !await P.ev(() => KIT.game.mech.on); i++) await P.use('water', [[8, 4, 3]], 15); await P.open(160); await P.roll(0, 8.5, 5); }],
  'домино: рукой': ['domino', 'hand', async P => { await P.carry([5.4, 4.95, 5.2], [[5.7, 5.2, 3.2], [5.8, 5, 3]]); await P.put('hand', [1.97, 5.6, 3.34]); await P.open(400); await P.roll(0, 8.5, 5); }],
  'домино: молотом': ['domino', 'hammer', async P => { await P.put('hammer', [6.55, 5.6, 3.34]); await P.open(400); await P.roll(0, 8.5, 5); }],
  'плотина: молотом': ['dam', 'hammer', async P => { for (let i = 0; i < 4 && await P.ev(() => KIT.bodies.list.some(o => o && o.pinned)); i++) await P.smash('ice', [4.9, 7.1, 6, 7], 1); await P.wait(170); await P.roll(0, 8.5, 6); }],
  'плотина: огнём': ['dam', 'fire', async P => { await P.melt('ice', [4.9, 7.1, 6, 7], 90); await P.wait(170); await P.roll(0, 8.5, 6); }],
  'сосуды: водой': ['vessels', 'water', async P => { await P.use('water', [[4, 5, 9]], 118); await P.wait(60); await P.roll(0, 8.5, 6); }],
  'сосуды: рукой': ['vessels', 'hand', async P => { for (const [i, [x, z]] of [[3, 11.7], [4.3, 12.2], [5.6, 11.8], [6.9, 12.2]].entries()) { const a = i % 2 ? 4.42 : 3.58, b = i % 2 ? 9.42 : 8.58; await P.carry([x, 5, z], [[a, 6, b + .6], [a, 4.4, b]]); } await P.wait(40); await P.roll(0, 8.5, 6); }],
  'лифт: огнём': ['lift', 'fire', async P => { for (let i = 0; i < 12 && !await P.ev(() => KIT.game.mech.on); i++) await P.use('fire', [[4, 3.9, 9.4]], 15); await P.open(260); await P.roll(0, 9, 5); }],
  'лифт: лавой': ['lift', 'lava', async P => { for (let i = 0; i < 12 && !await P.ev(() => KIT.game.mech.on); i++) { await P.use('lava', [[4, 3.9, 9]], 10); await P.wait(12); } await P.open(260); await P.roll(0, 9, 5); }],
  'порох: дорожкой': ['powder', 'powder', async P => { await P.use('powder', [[6.9, 4, 8.35], [6.4, 4, 8.1], [5.8, 4, 7.9], [5.3, 4, 7.8], [4.8, 4, 7.7], [4.3, 4, 7.6], [3.8, 4, 7.6], [3.5, 4, 7.5]], 3); must(await P.till(() => KIT.heard.blast, 400), 'бочка не взорвалась'); await P.wait(60); await P.roll(0, 8.5, 6); }],
  'порох: огнём': ['powder', 'fire', async P => { for (let i = 0; i < 12 && !await P.ev(() => KIT.heard.blast || KIT.bodies.list.some(o => o && o.fuse > 0)); i++) await P.use('fire', [[7.35, 5, 8.6]], 5); must(await P.till(() => KIT.heard.blast, 200), 'бочка не взорвалась'); await P.wait(60); await P.roll(0, 8.5, 6); }],
  'башня: рукой': ['tower', 'hand', async P => { await P.carry([5.95, 7.7, 9.5], [[9.4, 5, 9.6], [9.6, 4.4, 11.6]]); await P.wait(200); await P.roll(0, 8.5, 6); }],
  'башня: огнём': ['tower', 'fire', async P => { await P.use('fire', [[5.95, 7.4, 9.4]], 24); await P.wait(300); await P.roll(0, 8.5, 6); }],
  'мельница: водой': ['mill', 'water', async P => { for (let i = 0; i < 16 && !await P.ev(() => KIT.game.mech.on); i++) await P.use('water', [[7.6, 7, 3.5]], 15); await P.open(300); await P.roll(0, 8.5, 5); }],
  'мельница: песком': ['mill', 'sand', async P => { for (let i = 0; i < 16 && !await P.ev(() => KIT.game.mech.on); i++) await P.use('sand', [[7.6, 7, 3.5]], 15); await P.open(300); await P.roll(0, 8.5, 5); }],
  'пушка: огнём': ['cannon', 'fire', async P => { for (let i = 0; i < 12 && !await P.ev(() => KIT.heard.shot); i++) await P.use('fire', [[4, 4.9, 3]], 15); await P.till(() => KIT.screen.isWon(), 200); }],
  'пушка: маслом': ['cannon', 'oil', async P => { await P.use('oil', [[4, 4.9, 3]], 30); await P.use('fire', [[4, 4.9, 3]], 12); await P.till(() => KIT.screen.isWon(), 600); }],
  'цепь: солью': ['chain', 'salt', async P => { for (const x of [5.5, 7.5]) await P.use('salt', [[x, 4, 4.5]], 34); for (let i = 0; i < 6 && !await P.ev(() => KIT.game.mech.on); i++) { await P.wait(40); await P.use('salt', [[i % 2 ? 7.5 : 5.5, 4, 4.5]], 12); } await P.open(300); await P.roll(0, 8.5, 5); }],
  'цепь: рукой': ['chain', 'hand', async P => { await P.carry([5.2, 5, 11.8], [[5.4, 5, 7], [5.5, 4, 4.5]]); await P.carry([7.6, 5, 12], [[7.4, 5, 8], [7.5, 4, 4.5]]); await P.open(300); await P.roll(0, 8.5, 5); }],
  'обрыв: морозом': ['gap', 'cold', async P => { await P.wait(60); for (let i = 0; i < 14 && !await P.ev(() => KIT.game.mech.on); i++) await P.use('cold', [[5.5, 3.95, 4.5]], 12); await P.open(200); await P.roll(0, 8.5, 5); }],
  'обрыв: рукой': ['gap', 'hand', async P => { await P.wait(60); await P.carry([7.5, 5, 4.5], [[7, 5, 8], [4.5, 4, 12]]); await P.open(200); await P.roll(0, 8.5, 5); }],
  'запал: водой': ['fuse', 'water', async P => { for (let i = 0; i < 6 && !await P.ev(() => KIT.heard.blast || KIT.bodies.list.some(o => o && o.fuse > 0)); i++) await P.use('water', [[4.6, 4, 4.5], [5.5, 4, 4.5], [6.3, 4, 4.5]], 9); must(await P.till(() => KIT.heard.blast, 300), 'бочка не взорвалась'); await P.wait(70); await P.roll(0, 8.5, 6); }],
  'запал: током': ['fuse', 'spark', async P => { for (let i = 0; i < 12 && !await P.ev(() => KIT.heard.blast || KIT.bodies.list.some(o => o && o.fuse > 0)); i++) await P.use('spark', [[7.5, 4, 4.6]], 6); must(await P.till(() => KIT.heard.blast, 300), 'бочка не взорвалась'); await P.wait(70); await P.roll(0, 8.5, 6); }],
  'оттепель: солью': ['thaw', 'salt', async P => { for (let i = 0; i < 16 && !await P.ev(() => KIT.game.mech.on); i++) { await P.use('salt', [[5.5, 4, 13.5]], 20); await P.wait(40); } await P.open(500); await P.wait(20); await P.roll(0, 9, 5); }],
  'оттепель: рукой': ['thaw', 'hand', async P => { await P.carry([11.6, 5, 13.2], [[8.5, 5, 13.4], [5.5, 4.2, 13.5]]); await P.open(500); await P.wait(20); await P.roll(0, 9, 5); }],
  'шлюз: рукой': ['lock', 'hand', async P => { await P.carry([6.4, 5, 11.9], [[6.6, 5, 8], [6.5, 4, 4.5]]); await P.open(300); await P.kick(3.7, 0); must(await P.till(() => KIT.ball().x > 6.4, 200), 'шар не закатился в шлюз'); await P.wait(20); await P.carry([6.5, 5, 4.5], [[7, 5, 8], [4, 4, 12]]); must(await P.till(() => KIT.game.twin.open === 1, 300), 'вторые ворота не открылись'); await P.roll(0, 8.5, 5); }],
  'шлюз: морозом': ['lock', 'cold', async P => { await P.carry([6.4, 5, 11.9], [[6.6, 5, 8], [6.5, 4, 4.5]]); await P.open(300); await P.kick(3.7, 0); must(await P.till(() => KIT.ball().x > 6.4, 200), 'шар не закатился в шлюз'); await P.wait(20); for (let i = 0; i < 14 && await P.ev(() => KIT.game.mech.on); i++) await P.use('cold', [[8.5, 3.95, 4.5]], 12); must(await P.till(() => KIT.game.twin.open === 1, 300), 'вторые ворота не открылись'); await P.roll(0, 8.5, 5); }]
};
process.argv = process.argv.filter(a => a !== '--fine');
await suite(Object.entries(WAYS).map(([name, [stage, way, play]]) => [name, async () => {
  const g = await open({ s: S, w: 480, h: 320 }), P = player(g); try { await P.load(stage); if (process.env.LAG) await P.lag(+process.env.LAG); await P.wait(4); try { await play(P); } catch (e) { if (process.env.PEEK) await g.shot('peek-' + name.replace(/[: ]+/g, '-')); throw e; } if (process.env.PEEK) await g.shot('peek-' + name.replace(/[: ]+/g, '-')); const r = await P.result(); must(!g.errors.length, g.errors.join(' | ')); if (process.env.SHOTS) await g.shot('way-' + name.replace(/[: ]+/g, '-')); must(r.ok, 'не дошёл: ' + r.text); must(r.w === way, `способ ${r.w}, а ждали ${way}`); must(r.s === 3, 'мало звёзд: ' + r.text); return r.text; } finally { await g.close(); }
}]));
