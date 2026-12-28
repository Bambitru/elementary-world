// Прохождение словами: из записи делает рассказ по действиям. Нужен, чтобы понимать строки, которые присылают игроки
import { momentOf } from '../src/play/recorder.js';
export const TOOLS_RU = { hand: 'рука', hammer: 'молот', fire: 'огонь', cold: 'мороз', water: 'вода', sand: 'песок', salt: 'соль', lava: 'лава', steam: 'пар', oil: 'масло', powder: 'порох', spark: 'ток', magnet: 'магнит', wind: 'ветер', stone: 'камень', crate: 'ящик', ice: 'лёд', iron: 'железо', domino: 'домино', barrel: 'бочка' };
const POURS = ['water', 'sand', 'salt', 'lava', 'steam', 'oil', 'powder'], n1 = v => (Math.round(v * 10) / 10).toString().replace('.', ','), n2 = v => (Math.round(v * 100) / 100).toString().replace('.', ','), at = n => `${n1(n / 60)} с`, place = p => `x ${n1(p[0])}, z ${n1(p[2])}, высота ${n1(p[1])}`;
const HOW = { .5: 'правая кнопка, вполсилы', 3: 'обе кнопки, втрое' };

export function tell(r, { stage, steps, tape, count }) {
  const ball = n => tape.pose(0, 'ball', Math.max(0, Math.min(r.n - 1, n))) || [0, 0, 0], speed = n => { const a = ball(n), b = ball(n + 3); return b.map((v, i) => (v - a[i]) * 20); }, pad = stage && stage.pad, out = [], cost = Object.entries(r.spent).filter(([, v]) => v > 0).map(([t, v]) => `${TOOLS_RU[t] || t} ${n1(v)}`).join(', ');
  out.push(`Этап ${stage ? `${stage.n} «${stage.name}»` : r.id}: ${r.points ? `${r.points} очков${Math.abs(count - r.points) > 2 ? ` (по расходу и толчкам выходит ${count}!)` : ''}` : 'без финиша'}, толчков ${r.kicks}, расход ${cost || 'никакого'}, ${at(r.n)}, точность ${r.S}`);
  if (pad) out.push(`Шар начинает: ${place(ball(0))}. Площадка: x ${pad[0]}..${pad[1]}, z ${pad[2]}..${pad[3]}`);
  const under = (n, y) => { const { eye, dir } = tape.input(Math.max(0, Math.min(r.n - 1, n))), k = (y - eye[1]) / (dir[1] || -1e-6); return [eye[0] + dir[0] * k, y, eye[2] + dir[2] * k]; };
  for (const s of steps) {
    const how = [s.touch ? 'пальцем' : '', HOW[s.force] || '', s.key ? 'клавиша C' : ''].filter(Boolean).join(', '), tail = how ? ` (${how})` : ''; let text;
    if (s.id === 'kick') { const v = speed(s.to + 1), up = Math.max(...[2, 5, 8].map(k => speed(s.to + k)[1])); text = `толчок ${Math.round((s.power || 0) * 100)}%${tail}: шар у ${place(ball(s.to))}, полетел со скоростью ${n1(Math.hypot(v[0], v[2]))} в сторону x ${n1(v[0])}, z ${n1(v[2])}${up > 1.5 ? `, вверх ${n1(up)}` : ''}`; }
    else if (s.id === 'return') text = `вернул шар на начало`; else if (s.id === 'lost' || s.id === 'burn') text = `шар ${s.id === 'lost' ? 'улетел с острова' : 'сгорел'}, перед этим был у ${place(ball(s.to - 2))}`;
    else { const y = stage && stage.pour && POURS.includes(s.id) ? stage.pour.y : 4, a = under(s.from, y), b = under(Math.max(s.from, s.to - 1), y), moved = Math.hypot(a[0] - b[0], a[2] - b[2]) > .4; text = `${TOOLS_RU[s.id] || s.id}${tail}, ${n2(s.secs)} с${s.times > 1 ? `, нажатий ${s.times}` : ''}${s.what ? `, что: ${s.what}` : ''}${s.units ? `, потрачено ${n2(s.units)}` : ''}: ${moved ? `от x ${n1(a[0])}, z ${n1(a[2])} до x ${n1(b[0])}, z ${n1(b[2])}` : `в точке x ${n1(a[0])}, z ${n1(a[2])}`}. Шар в это время у ${place(ball(s.from))}`; }
    out.push(`${at(momentOf(s)).padStart(7)}  ${text}`);
  }
  const lull = []; for (let n = 0; n < r.n; n++) if (tape.input(n).slow) { const l = lull[lull.length - 1]; if (l && l[1] === n - 1) l[1] = n; else lull.push([n, n]); } if (lull.length) out.push('Медленное время: ' + lull.map(([a, b]) => `с ${at(a)} по ${at(b)}`).join(', '));
  let top = 0, high = 0; for (let n = 0; n < r.n; n++) { const b = ball(n); if (b[1] > top) { top = b[1]; high = n; } } if (pad) { let done = r.n; for (let n = 0; n < r.n; n++) { const [x, , z] = ball(n); if (x > pad[0] && x < pad[1] && z > pad[2] && z < pad[3]) { done = n; break; } } out.push(`Выше всего шар был на ${at(high)}: ${n1(top)}. ${done < r.n ? `Над площадкой с ${at(done)}, конец` : 'До площадки не дошёл, конец'}: ${place(ball(r.n - 1))}`); } return out;
}
