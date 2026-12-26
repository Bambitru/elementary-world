// Гонка вдвоём: общий старт, кто впереди, победитель и счёт. Экрана здесь нет: каждому игроку говорим, что показать.
// У игрока есть race: { ready(цель), progress() от 0 до 1, done(), same() он ещё в гонке, hold(стоять), leave() вернуться к своей игре, show(что показать), tell(событие) }
import { clamp } from './math.js';

const COUNT = 3, RIDE = .7; // секунд до старта; какую долю большого лабиринта занимает дорога до ключа
function along(path, x, z) { // какая доля ломаной пройдена
  let all = 0, best = 1e9, got = 0; for (let i = 1; i < path.length; i++) { const [p, q] = path[i - 1], [a, b] = path[i], u = a - p, w = b - q, l = Math.hypot(u, w) || 1, k = clamp(((x - p) * u + (z - q) * w) / l / l, 0, 1), d = Math.hypot(x - p - u * k, z - q - w * k); if (d < best) { best = d; got = all + l * k; } all += l; } return all ? got / all : 0;
}
export const progressOf = {
  stage(ball, from, pad) { const far = q => Math.hypot(pad.x - q.x, pad.z - q.z); return clamp(1 - far(ball) / (far(from) || 1), 0, 1); }, // насколько шар ближе к площадке, чем в начале
  land({ part, x, z, riding }, parts) { // part: какой по счёту отрезок земли; большой лабиринт весит как три комнаты
    const weight = p => p.path ? 3 : 1, all = parts.reduce((a, p) => a + weight(p), 0), p = parts[part]; if (!p) return part < 0 ? 0 : 1; const east = clamp((x - p.org[0]) / (p.size[0] * 16), 0, 1), k = !p.path ? east : riding ? RIDE + (1 - RIDE) * east : RIDE * along(p.path, x, z); return (parts.slice(0, part).reduce((a, q) => a + weight(q), 0) + weight(p) * k) / all;
  }
};

export function createRace(players) {
  const me = { phase: '', wins: [0, 0], goal: null, get on() { return me.phase === 'count' || me.phase === 'run'; } }; let since = 0, shown = 0; const each = fn => players.forEach((p, i) => fn(p.race, i)), swap = (a, i) => i ? [a[1], a[0]] : [...a];
  me.start = (goal, now) => { me.goal = goal; me.phase = 'count'; since = now; shown = 0; each(r => { r.ready(goal); r.hold(true); }); };
  me.again = now => { if (me.goal && me.phase === 'end') me.start(me.goal, now); };
  function stop(back) { me.phase = ''; each(r => { r.hold(false); r.show(null); if (back(r)) r.leave(); }); }
  me.finish = () => { if (!me.phase) return; stop(() => true); me.wins = [0, 0]; }; // закончили: каждый возвращается к своей игре
  me.tick = now => {
    if (!me.on || players.length < 2) return; if (players.some(p => !p.race.same())) { each(r => r.tell('stop')); stop(r => r.same()); return; } // кто-то ушёл на другой этап
    const t = (now - since) / 1000; if (me.phase === 'count') { const n = Math.ceil(COUNT - t); if (n > 0) { if (n !== shown) { shown = n; each(r => { r.show({ count: n, goal: me.goal }); r.tell('tick'); }); } return; } me.phase = 'run'; since = now; each(r => { r.hold(false); r.tell('go'); }); return; }
    const at = players.map(p => p.race.progress()), done = players.map(p => p.race.done()); if (!done.some(Boolean)) { each((r, i) => { const [a, b] = swap(at, i); r.show({ me: a, other: b, lead: Math.sign(Math.round((a - b) * 200)), time: t }); }); return; }
    me.phase = 'end'; if (done[0] !== done[1]) me.wins[done[0] ? 0 : 1]++; each((r, i) => { const [a, b] = swap(done, i), [x, y] = swap(at, i); r.hold(true); r.show({ end: a && b ? 'draw' : a ? 'win' : 'lose', time: t, score: swap(me.wins, i), me: a ? 1 : x, other: b ? 1 : y }); });
  };
  return me;
}
