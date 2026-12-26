// Мелкие радости для глаз: конфетти за пройденный этап, пыль от ударов и толчков. Считается на процессоре, на игру не влияет
import { jitter } from '../../math.js';
const PARTY = [[1, .28, .24], [1, .75, .12], [.25, .8, .35], [.2, .62, 1], [.85, .35, 1], [1, .5, .75]], MANY = 420;

export function createEffects(bus) {
  const list = [], me = { list }; const add = o => { if (list.length < MANY) list.push(o); };
  for (const event of ['win', 'goal']) bus.on(event, e => { for (let i = 0; i < 230; i++) { const a = Math.random() * 6.283, v = 1.2 + Math.random() * 3.4, late = Math.random() * .5; add({ p: [e.x + jitter(.8), e.y + .4, e.z + jitter(.8)], v: [Math.cos(a) * v, 8 + Math.random() * 6.5, Math.sin(a) * v], g: 9.5, drag: .55, half: .05 + Math.random() * .045, flat: .22, c: PARTY[i % PARTY.length], life: 3.6 + Math.random(), t: -late, turn: [Math.random() * 6, Math.random() * 6], spin: [jitter(9), jitter(12)], self: 0 }); } });
  const dust = (e, n, c, up) => { for (let i = 0; i < n; i++) add({ p: [e.x + jitter(.35), e.y + .04, e.z + jitter(.35)], v: [jitter(1.9), Math.random() * up, jitter(1.9)], g: 3, drag: 3.2, half: .03 + Math.random() * .035, flat: 1, c, life: .45 + Math.random() * .3, t: 0, turn: [Math.random() * 6, Math.random()], spin: [jitter(5), 0], self: 0 }); };
  bus.on('hit', e => { if (e.power > 2.6) dust(e, Math.min(9, Math.round(e.power * 1.1)), [.74, .66, .52], 1.7); }); for (const push of ['kick', 'leap', 'dash']) bus.on(push, e => dust({ ...e, y: e.y - .7 }, 8, [.80, .74, .60], 2.1)); bus.on('crack', e => dust(e, 12, [.70, .70, .74], 2.6));
  me.step = dt => { for (let i = list.length - 1; i >= 0; i--) { const o = list[i]; o.t += dt; if (o.t < 0) continue; if (o.t > o.life || o.p[1] < -14) { list[i] = list[list.length - 1]; list.pop(); continue; } const k = Math.exp(-o.drag * dt); for (let a = 0; a < 3; a++) { o.v[a] *= a === 1 && o.v[1] > 0 && o.flat < 1 ? 1 : k; o.p[a] += o.v[a] * dt; } o.v[1] -= o.g * dt; o.turn[0] += o.spin[0] * dt; o.turn[1] += o.spin[1] * dt; } };
  me.clear = () => { list.length = 0; };
  me.write = (F, from, S, most, org = [0, 0, 0]) => { // 12 чисел на кубик: место и размер; цвет; повороты, свой свет, сплющен
    let n = 0; for (const o of list) { if (n >= most) break; if (o.t < 0) continue; const left = Math.min(1, (o.life - o.t) / (o.life * .35)); F.set([(o.p[0] - org[0]) * S, (o.p[1] - org[1]) * S, (o.p[2] - org[2]) * S, o.half * S * (o.flat === 1 ? left : 1), ...o.c, o.flat === 1 ? .85 : left, ...o.turn, o.self, o.flat], from + n++ * 12); } return n;
  };
  return me;
}
