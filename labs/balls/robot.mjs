// Робот щупает шары: на каждой из десяти площадок каждый шар проходит много попыток с неточным прицелом, как у ребёнка.
// node labs/balls/robot.mjs [попыток] [шар]. Считает, а не судит: весело ли это, решает человек
import RAPIER from '@dimforge/rapier3d-compat';
import { BALLS } from './balls.js'; import { GROUNDS } from './grounds.js'; import { createWorld, DT } from './physics.js';
if (!process.argv[3]) { // каждый шар считает свой процесс, не больше четырёх сразу
  const { execFile } = await import('node:child_process'), rows = [], queue = [...BALLS]; const next = async () => { for (let b; b = queue.shift();) rows.push(...await new Promise((ok, no) => execFile(process.execPath, [process.argv[1], process.argv[2] || '24', b.id], { maxBuffer: 1e8 }, (e, o) => e ? no(e) : ok(JSON.parse(o))))); };
  await Promise.all([next(), next(), next(), next()]); show(rows); process.exit(); }
await RAPIER.init(); const TRIES = +process.argv[2] || 24, only = process.argv[3], KICKS = 8;
let seed = 7; const rnd = () => { seed = seed * 1664525 + 1013904223 >>> 0; return seed / 4294967296; }, gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2832 * rnd());
const out = []; for (const spec of BALLS) { if (only && spec.id !== only) continue; for (const stage of GROUNDS) {
  const s = { ball: spec.id, stage: stage.id, wins: 0, first: 0, kicks: 0, winKicks: 0, bounces: 0, walls: 0, falls: 0, top: 0, busy: 0 };
  for (let i = 0; i < TRIES; i++) {
    seed = 1000 + i * 77; let high = 0; const w = createWorld(RAPIER, stage, (type, b, e) => { if (type === 'hit' && e.power > 1.5) { if (!e.prop) e.wall ? s.walls++ : s.bounces++; } }), b = w.add(spec), way = stage.way || [];
    for (let j = 0; j < 40; j++) w.step(); let step = 0;
    for (let k = 0; k < KICKS && !w.won; k++) {
      const t = b.rb.translation(), p = stage.pad, end = p ? [(p[0] + p[1]) / 2, (p[2] + p[3]) / 2] : [12, 8], next = way.find(([x, z]) => stage.id === 'bank' ? t.z > 6 && t.x < 8 : x > t.x + 1.2) || end, a = Math.atan2(next[1] - t.z, next[0] - t.x) + gauss() * .16, lob = stage.arc === 'any' ? rnd() < .5 : stage.arc === 'lob', far = Math.hypot(next[0] - t.x, next[1] - t.z), pull = Math.max(.1, Math.min(1, (stage.id === 'bank' ? 1 : lob ? Math.sqrt(far / 6.5) : .35 + far / 14) + gauss() * .14)); // сила на глаз
      w.kick(b, [Math.cos(a), Math.sin(a)], pull, lob); for (step = 0; step < 240 && !w.won; step++) { w.step(); high = Math.max(high, b.rb.translation().y - stage.ball[1]); const v = b.rb.linvel(), sp = Math.hypot(v.x, v.y, v.z); if (sp > .5) s.busy += DT; else if (step > 20 && b.air === 0) break; }
    }
    s.kicks += w.kicks; s.falls += w.falls; s.top += high; if (w.won) { s.wins++; s.winKicks += w.kicks; if (w.kicks <= 1) s.first++; } w.free();
  }
  const T = TRIES, per = v => +(v / Math.max(1, s.kicks)).toFixed(1); out.push({ шар: spec.name, площадка: stage.name, 'прошёл %': Math.round(s.wins / T * 100), 'с 1 толчка %': Math.round(s.first / T * 100), 'толчков до победы': s.wins ? +(s.winKicks / s.wins).toFixed(1) : '-', 'отскоков/толчок': per(s.bounces), 'рикошетов/толчок': per(s.walls), 'сек движения/толчок': per(s.busy), 'высота': +(s.top / T).toFixed(1), 'падений/попытку': +(s.falls / T).toFixed(1) });
} }
console.log(JSON.stringify(out));

function show(out) {
  const names = BALLS.map(b => b.name), get = (n, g, key) => out.find(r => r.шар === n && r.площадка === g)[key];
  for (const key of ['прошёл %', 'толчков до победы', 'отскоков/толчок', 'рикошетов/толчок', 'сек движения/толчок', 'высота', 'падений/попытку']) { console.log('\n' + key + '\n' + ['площадка'.padEnd(10), ...names.map(n => n.slice(0, 9).padStart(10))].join('')); for (const g of GROUNDS) console.log([g.name.padEnd(10), ...names.map(n => String(get(n, g.name, key)).padStart(10))].join('')); }
}
