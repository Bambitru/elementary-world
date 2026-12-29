// Что запоминает лабиринт между запусками и как считает очки
import { KEYS, SPEED, THINGS } from './lands.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const fresh = () => ({ part: 0, tools: ['water'], skills: { speed: 0, jump: 0, spikes: 0, dash: 0, hover: 0 }, keys: [], gems: [], time: 0, backs: 0 });
export const readQuest = q => { // чужое и старое молча превращается в чистое начало
  const f = fresh(); if (!q || typeof q !== 'object' || !Number.isInteger(q.part) || q.part < 0) return null; const list = (a, ok) => Array.isArray(a) ? [...new Set(a.filter(ok))] : [];
  return { part: q.part, tools: ['water', ...list(q.tools, t => t !== 'water' && THINGS[t] && THINGS[t].kind === 'element')], skills: Object.fromEntries(Object.keys(f.skills).map(k => [k, clamp(Math.round(+(q.skills && q.skills[k]) || 0), 0, SPEED.length - 1)])), keys: list(q.keys, k => KEYS.includes(k)), gems: list(q.gems, g => typeof g === 'string').slice(0, 40), time: Math.max(0, +q.time || 0), backs: Math.max(0, Math.round(+q.backs || 0)) };
};
export const gearAt = (parts, k) => { // что шар уже нашёл бы к отрезку k, если бы прошёл всё до него
  const run = { ...fresh(), part: k, tools: ['water'] }; for (const p of parts.slice(0, k)) for (const { what } of p.take) { const { kind } = THINGS[what]; if (kind === 'skill') run.skills[what]++; else if (kind === 'element' && !run.tools.includes(what)) run.tools.push(what); else if (kind === 'key') run.keys.push(what); } return run;
};
export const questPoints = ({ backs, gems }, all) => Math.round(1000 * .985 ** backs * (.7 + .3 * Math.min(1, gems.length / Math.max(1, all)))); // каждый откат минус полтора процента, все кристаллы дают последние тридцать
