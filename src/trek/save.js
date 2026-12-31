// Что поход помнит между заходами: рекорд, сколько искр накоплено за всё время и что они открыли
import '../lang.js';
export const UNLOCKS = [{ at: 20, id: 'heart', name: I18N.t('четвёртое сердце') }, { at: 50, id: 'bag', name: I18N.t('полная сумка с самого начала') }, { at: 90, id: 'life', name: I18N.t('пятое сердце') }];
export const freshTrek = () => ({ runs: 0, wins: 0, best: 0, sparks: 0 }), num = v => Math.max(0, Number.isFinite(v) ? v : 0);
const readRun = q => q && typeof q === 'object' && Number.isFinite(q.seed) ? { seed: Math.round(q.seed), runs: num(q.runs), wins: num(q.wins), camp: Math.round(num(q.camp)), bag: q.bag && typeof q.bag === 'object' ? Object.fromEntries(Object.keys(q.bag).slice(0, 6).map(k => [k, Math.min(48, num(q.bag[k]))])) : null, sparks: Math.min(99, Math.round(num(q.sparks))), time: num(q.time), losses: Math.round(num(q.losses)), falls: Math.round(num(q.falls)), used: num(q.used), mains: Array.isArray(q.mains) ? q.mains.filter(m => typeof m === 'string').slice(0, 6) : [] } : null; // незаконченный поход: дорога и последний привал
export const readTrek = q => { const f = freshTrek(); if (!q || typeof q !== 'object') return f; for (const k in f) f[k] = Math.max(0, Math.round(Number.isFinite(q[k]) ? q[k] : 0)); f.best = Math.min(1000, f.best); const run = readRun(q.run); if (run) f.run = run; return f; };
export const kitOf = (save, kit) => { const on = id => save.sparks >= UNLOCKS.find(u => u.id === id).at; const k = on('bag') ? 2 : 1, start = { water: 14, sand: 14, cold: 2, fire: 2, stone: 1, barrel: 1 }; return { hearts: 3 + (on('heart') ? 1 : 0) + (on('life') ? 1 : 0), bag: Object.fromEntries(kit.map(id => [id, start[id] * k])) }; };
// Счёт до 1000: дорога 300, маяк 100, быстрота 250, целость 150, искры 100, бережливость 50, разные вещества 50. Всё, кроме дороги и искр, только за победу
export const QUICK = { best: 12, last: 70 }; // секунд на одну преграду: за 12 полная быстрота, за 70 никакой
export const levelOf = save => { const w = Math.min(4, save.wins); return { heat: [.5, .6, .85, 1.2, 1.64][w], far: [13, 13, 12, 11, 9][w] }; }; // сначала лава вдвое медленнее: есть время подумать. С каждой победой она быстрее и ближе
export function trekScore({ share, won, time, losses, sparks, all, spent, had, kinds, need = 5 }) {
  const k = v => Math.max(0, Math.min(1, v)), on = won ? 1 : 0, p = { road: 300 * k(share), light: 100 * on, quick: 250 * on * k((QUICK.last * need - time) / ((QUICK.last - QUICK.best) * need)), whole: Math.max(0, 150 - 50 * losses) * on, sparks: 100 * k(sparks / Math.max(1, all)), thrift: 50 * on * k(1 - spent / Math.max(1, had)), kinds: 50 * on * k((kinds - 1) / 3) };
  for (const q in p) p[q] = Math.round(p[q]); return { parts: p, points: Object.values(p).reduce((a, b) => a + b, 0) };
}
