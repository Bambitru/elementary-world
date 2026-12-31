// «Поход» целиком: робот проходит весь путь мышью и клавишами на разных семенах, а без веществ дальше первой загадки не уходит
import { readFileSync } from 'node:fs'; import path from 'node:path'; import { must, open, suite } from './robot.mjs';
const BOT = readFileSync(path.join(import.meta.dirname, 'trekbot.js'), 'utf8');
const go = async (seed, drive, none = false) => { const g = await open({ s: 4, w: 400, h: 260, q: '&draft&stage=trek' }); try { await g.ev(BOT); const r = await g.ev(o => BOT(o), { seed, drive, think: 0, none, max: 60 * (none ? 150 : 900) }); must(!g.errors.length, g.errors.join(' | ')); return r; } finally { await g.close(); } };
await suite([...[[11, 'mouse'], [14, 'keys'], [21, 'keys'], [5, 'mouse']].map(([seed, drive]) => [`поход ${seed}: ${drive === 'keys' ? 'клавишами' : 'мышью'}`, async () => { const r = await go(seed, drive); must(r.won, 'не дошёл: ' + JSON.stringify(r).slice(0, 400)); return `${r.sec} с, очков ${r.points}, ударов о поле ${r.hits}, набор ${r.kit}`; }]),
  ['без веществ поход не пройти', async () => { const r = await go(11, 'mouse', true); must(!r.won, 'прошёл без веществ'); return `дошёл до ${r.part}`; }]]);
