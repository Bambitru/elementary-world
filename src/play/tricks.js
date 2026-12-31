// Приёмы: КАК прошли этап, а не сколько потратили. Узнаём по записи победы. Награда только за первый раз на этапе, у FUN-режима счёт свой
import '../lang.js';
import { STAGES } from '../stages.js';
import { squeeze, stepsOf, tapeOf } from './recorder.js';

const HIGH = 1.6, FAST = 14, CHEAP = 20, APART = 3; // выше старта на столько блоков; блоков в секунду; очков; через сколько шагов смотрим на шар
export const TRICKS = [ // icon: рисунок из icons.js
  { id: 'still', icon: 'clock', name: I18N.t('Без толчков'), text: I18N.t('Дойдите до площадки, ни разу не толкнув шар') },
  { id: 'once', icon: 'mouseL', name: I18N.t('Одним касанием'), text: I18N.t('Одно нажатие материалом и не больше одного толчка') },
  { id: 'flight', icon: 'jump', name: I18N.t('Полёт'), text: I18N.t('Поднимите шар заметно выше места, где он стоял') },
  { id: 'alloy', icon: 'livewater', name: I18N.t('Сплав'), text: I18N.t('Пройдите этап двумя материалами сразу') },
  { id: 'bullet', icon: 'speed', name: I18N.t('Пуля'), text: I18N.t('Разгоните шар до {0} блоков в секунду', FAST) },
  { id: 'half', icon: 'snail', name: I18N.t('Вполсилы'), text: I18N.t('Работайте материалами только вполсилы') },
  { id: 'cheap', icon: 'gem', name: I18N.t('Даром'), text: I18N.t('Потратьте меньше {0} очков, но не ноль', CHEAP) }
];
const ALL = TRICKS.map(t => t.id), REST = ['kick', 'return', 'lost', 'burn'], keyOf = (id, fun) => id + (fun ? ':fun' : ''), KEYS = STAGES.flatMap(s => [s.id, keyOf(s.id, true)]);
export function tricksOf(rec) { // какие приёмы видны в записи победы
  const s = STAGES.find(s => s.id === rec.id), short = squeeze(rec), tape = tapeOf(short), deeds = stepsOf(short).filter(d => !REST.includes(d.id)), balls = short.things.filter(t => t.kind === 'ball'), at = n => { const t = balls.find(t => t.from <= n && t.to >= n); return t ? tape.pose(t.slot, 'ball', n) : null; }, paid = Object.values(rec.spent).filter(v => v > 0), sum = paid.reduce((a, b) => a + b, 0); let top = 0, fast = 0;
  const breaks = short.events.filter(e => ['return', 'lost', 'burn'].includes(e[1])).map(e => e[0]); // шар переставили: это не полёт и не скорость
  for (let n = 0; n + APART < short.n; n += APART) { const a = at(n), b = at(n + APART); if (!a || !b || breaks.some(k => k >= n - 30 && k <= n + APART + 30)) continue; fast = Math.max(fast, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 60 / APART); if (s) top = Math.max(top, b[1] - s.ball[1]); }
  const is = { still: !rec.kicks, once: deeds.length === 1 && deeds[0].times === 1 && rec.kicks <= 1, flight: top > HIGH, alloy: paid.length > 1, bullet: fast > FAST, half: deeds.length > 0 && deeds.every(d => d.force === .5), cheap: sum > 0 && sum < CHEAP }; return ALL.filter(id => is[id]);
}
export const readTricks = d => { const out = {}; if (d && typeof d === 'object') for (const id of ALL) { const ok = Array.isArray(d[id]) ? KEYS.filter(k => d[id].includes(k)) : []; if (ok.length) out[id] = ok; } return Object.keys(out).length ? out : null; }; // из сохранения берём только знакомое
export const mergeTricks = (a, b) => readTricks(Object.fromEntries(ALL.map(id => [id, [...(a && a[id] || []), ...(b && b[id] || [])]])));
export function learn(save, rec, fun) { // победа: { save, fresh: приёмы, которых на этом этапе ещё не было }
  const key = keyOf(rec.id, fun), was = save.tricks || {}, fresh = tricksOf(rec).filter(id => !(was[id] || []).includes(key)); return { save: fresh.length ? { ...save, tricks: mergeTricks(was, Object.fromEntries(fresh.map(id => [id, [key]]))) } : save, fresh };
}
