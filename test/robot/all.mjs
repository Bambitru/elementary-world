// Все проверки роботом подряд: node test/robot/all.mjs [--fine]. На программной видеокарте это час с лишним, на настоящей минуты
import { spawnSync } from 'node:child_process'; import path from 'node:path';
const fine = process.argv.includes('--fine'), FINE = new Set(['world', 'ways', 'idle', 'float', 'salt', 'power', 'undo', 'memory', 'tips', 'rewind', 'sandbox', 'country', 'quest', 'beauty', 'replay', 'letters', 'air']), bad = [];
for (const name of ['smoke', 'world', 'ways', 'holes', 'fun', 'ghosts', 'idle', 'float', 'salt', 'power', 'undo', 'rewind', 'sandbox', 'country', 'memory', 'tips', 'replay', 'letters', 'takes', 'slow', 'hints', 'force', 'honest', 'air', 'quest', 'trek', 'live', 'start', 'old', 'launch', 'site', 'lang', 'sound', 'book', 'race', 'screen', 'tablet', 'touch', 'beauty']) {
  console.log(`\n== ${name}`); const run = spawnSync(process.execPath, [path.join(import.meta.dirname, name + '.mjs'), ...(fine && FINE.has(name) ? ['--fine'] : [])], { stdio: 'inherit' });
  if (run.status !== 0) bad.push(name);
}
console.log(bad.length ? `\nНе прошли: ${bad.join(', ')}` : '\nВсё прошло'); process.exitCode = bad.length ? 1 : 0;
