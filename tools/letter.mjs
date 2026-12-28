// Прочитать строку с прохождением: node tools/letter.mjs файл-или-строка [--path]. Рассказывает по шагам, что делал игрок, куда и что стало с шаром
import { existsSync, readFileSync } from 'node:fs';
import { readLetter } from '../src/play/letter.js';
import { stepsOf, tapeOf } from '../src/play/recorder.js';
import { STAGES } from '../src/stages.js';
import { points } from '../src/score.js';
import { TOOLS_RU, tell } from './tell.mjs';

const [what, ...more] = process.argv.slice(2); if (!what) { console.log('Строку или файл с ней: node tools/letter.mjs строка'); process.exit(1); }
const got = readLetter(existsSync(what) ? readFileSync(what, 'utf8') : what); if (got.bad) { console.log({ none: 'Записи в этом тексте нет', torn: 'Строка с ошибкой: не вся или с опечаткой', newer: 'Строка из более новой игры', empty: 'Пусто' }[got.bad] || got.bad); process.exit(1); }
const r = got.rec, stage = STAGES.find(s => s.id === r.id); console.log(tell(r, { stage, steps: stepsOf(r), tape: tapeOf(r), count: points(r.spent, r.kicks) }).join('\n'));
if (more.includes('--path')) { const t = tapeOf(r); for (let n = 0; n < r.n; n += 6) console.log(`${(n / 60).toFixed(1)} с: ${t.pose(0, 'ball', n).slice(0, 3).map(v => v.toFixed(2)).join(' ')}`); } void TOOLS_RU;
