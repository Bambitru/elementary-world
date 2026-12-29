// Ход аттракционов: пружины бросают шар точно на место, плиты разгоняют, потоки несут, валун и лава догоняют.
// Состояние лежит в r (toss, push, hunt) и меняется только целиком: перемотка хранит старые копии
import '../lang.js';
import { M } from '../materials.js';
import { T } from '../stages/blocks.js';
import { clamp, jitter } from '../math.js';

export const SWIFT = 10.5; // скорость на разгонной плите
const RADIUS = .75, STEP = .28; // радиус шара и валуна; столько секунд пружина не срабатывает второй раз

export function createRides({ S, matter, bodies, bus, dig }) {
  const me = {}, spray = (n, x, y, z, m, temp, v) => { for (let i = 0; i < n; i++) matter.add((x + jitter(1.5)) * S, (y + jitter(.5)) * S, (z + jitter(1.5)) * S, m, (v[0] + jitter(2)) * S, (v[1] + Math.random() * 1.5) * S, (v[2] + jitter(2)) * S, temp); };
  function toss({ b, r, g, t }, to, up) { // бросок по дуге: сколько лететь, считаем по притяжению
    const top = Math.max(t.y, to[1]) + up, vy = Math.sqrt(2 * g * (top - t.y)), sec = vy / g + Math.sqrt(2 * (top - to[1]) / g), v = [(to[0] - t.x) / sec, (to[2] - t.z) / sec]; b.setLinvel({ x: v[0], y: vy, z: v[1] }, true); r.toss = { t: 0, sec, v }; r.push = null; r.air = 9; r.leap = 0; bus.emit('spring', { x: t.x, y: t.y, z: t.z, power: vy });
  }
  // Точка на ломаной: ближайшая к шару и чуть дальше неё, туда поток и несёт
  function ahead(line, x, z, far) {
    let best = null; for (let i = 1; i < line.length; i++) { const [p, q] = line[i - 1], [a, b] = line[i], u = a - p, w = b - q, l2 = u * u + w * w, k = clamp(((x - p) * u + (z - q) * w) / l2, 0, 1), d = Math.hypot(x - p - u * k, z - q - w * k); if (!best || d < best.d) best = { d, i, k }; }
    let left = far, { i, k } = best; while (i < line.length) { const [p, q] = line[i - 1], [a, b] = line[i], l = Math.hypot(a - p, b - q), rest = l * (1 - k); if (rest >= left || i === line.length - 1) { const f = k + Math.min(rest, left) / l; return { d: best.d, x: p + (a - p) * f, z: q + (b - q) * f, end: i === line.length - 1 && best.i === i && best.k > .98 }; } left -= rest; k = 0; i++; }
  }

  // Перед шагом физики. q: { p отрезок, r, b тело, t место, v скорость, g притяжение, dir куда жмут, l сила нажатия, on опора, jump() }. Возвращает true, если шаром сейчас управляет аттракцион
  me.drive = (dt, q) => {
    const { p, r, b, t, v, on, dir, l } = q; r.sprung = (r.sprung ?? 9) + dt;
    if (r.toss) { const s = r.toss, now = s.t + dt; if (now > s.sec || now > .2 && on) r.toss = null; else { b.setLinvel({ x: s.v[0], y: v.y, z: s.v[1] }, true); r.toss = { ...s, t: now }; return true; } }
    for (const s of p.pads) {
      const d = Math.hypot(t.x - s.at[0], t.z - s.at[2]); if (d > (s.hold ? 1.75 : .7) || Math.abs(t.y - s.at[1] - RADIUS) > .4 || !on || r.sprung < STEP) continue; r.sprung = 0; if (s.camp) { r.riding = true; q.camp(); }
      if (!s.hold) { toss(q, s.to, s.up); return true; } const go = [s.to[0] - t.x, s.to[2] - t.z], h = Math.hypot(...go), high = r.wantLeap < .35; if (l > .2 && (dir[0] * go[0] + dir[1] * go[1]) / h > .3) { toss(q, s.to, s.up + (high ? 1.8 : 0)); r.wantLeap = 9; return true; } // гриб: держат вперёд, летим на следующий
      toss(q, [s.at[0], s.at[1] + RADIUS, s.at[2]], high ? 3.4 : 1.4); if (high) r.wantLeap = 9; return true; // иначе прыгаем на месте, и в воздухе с него не съехать
    }
    for (const s of p.plates) { const dx = t.x - s.at[0], dz = t.z - s.at[2], along = dx * s.dir[0] + dz * s.dir[1], side = Math.abs(dx * s.dir[1]) + Math.abs(dz * s.dir[0]); if (Math.abs(along) > .8 || side > 1.5 || Math.abs(t.y - s.at[1] - RADIUS) > .5 || v.x * s.dir[0] + v.z * s.dir[1] < .4 || r.push && r.push.id === s) continue; r.push = { id: s, dir: s.dir, left: s.len - along, t: 0, mid: [s.at[0], s.at[2]] }; bus.emit('swift', { x: t.x, y: t.y, z: t.z, power: SWIFT }); break; }
    if (r.push) { // плита: несёт по середине прохода, пока не кончится прямая. Прыгать при этом можно, а кто тянет назад, тот тормозит
      const s = r.push, [a, c] = s.dir, along = v.x * a + v.z * c, off = -(t.x - s.mid[0]) * c + (t.z - s.mid[1]) * a, back = l > .3 && dir[0] * a + dir[1] * c < -.5; if (s.left <= 0 || back || s.t > .15 && along < 2.5) r.push = null; else { const lat = clamp(-off * 6, -4, 4); b.setLinvel({ x: a * SWIFT - c * lat, y: v.y, z: c * SWIFT + a * lat }, true); r.push = { ...s, left: s.left - SWIFT * dt, t: s.t + dt }; q.jump(); return true; }
    }
    for (const f of p.flow) { // поток: несёт вдоль русла, стороны слушаются немного
      if (t.y < f.y0 || t.y > f.y1) continue; const a = ahead(f.line, t.x, t.z, 2.6); if (a.d > f.half || a.end) continue; const h = Math.hypot(a.x - t.x, a.z - t.z) || 1, u = [(a.x - t.x) / h, (a.z - t.z) / h], want = [u[0] * f.v + (l ? dir[0] * 2.6 : 0), u[1] * f.v + (l ? dir[1] * 2.6 : 0)], d = [want[0] - v.x, want[1] - v.z], e = Math.hypot(...d), k = Math.min(e, f.push * dt * (on ? 1 : .35)); if (e > 1e-4) b.setLinvel({ x: v.x + d[0] / e * k, y: v.y, z: v.z + d[1] / e * k }, true);
      if (f.wet && Math.random() < .8) spray(2, t.x - u[0] * .5, t.y - .3, t.z - u[1] * .5, M.water, 18, [v.x * .5, 2.6, v.z * .5]); if (f.ice && on && Math.random() < .5) spray(1, t.x - u[0] * .6, t.y - .6, t.z - u[1] * .6, M.ice, -8, [v.x * .3, 1.6, v.z * .3]); r.stream = .15; q.jump(); return true;
    }
    r.stream = Math.max(0, (r.stream || 0) - dt); return false;
  };

  // После шага физики: погоня. fail(почему) откатывает время
  const rock = p => bodies.list.find(o => o && o.kind === 'boulder' && o.part === p.id);
  me.step = (dt, { p, r, t, pace, fail }) => {
    const c = p.chase; if (!c) return; const h = r.hunt || { on: false, over: false, s: 0 };
    if (!h.on) { if (!h.over && r.riding && t.x > c.start) { r.hunt = { ...h, on: true, t: 0 }; if (c.kind === 'boulder') { const o = rock(p); if (o) bodies.free(o); } bus.emit('hunt', { kind: c.kind, x: t.x, y: t.y, z: t.z }); } return; }
    if (c.kind === 'boulder') {
      const o = rock(p); if (!o) { r.hunt = { ...h, on: false, over: true }; return; } const q = o.rb.translation(), v = o.rb.linvel(); if (q.x > c.end) { r.hunt = { ...h, on: false, over: true }; return; }
      const gap = t.x - q.x, want = clamp(pace * .86 + (gap - c.gap) * 1.15, 1.6, 9.2) * Math.min(1, .25 + h.t * 1.6); o.rb.setLinvel({ x: v.x + clamp(want - v.x, -9 * dt, 9 * dt), y: v.y, z: (c.z - q.z) * 3 }, true); o.rb.setAngvel({ x: 0, y: 0, z: -v.x / RADIUS }, true); r.hunt = { ...h, t: h.t + dt, s: q.x };
      const x = Math.floor(q.x + 1), y = Math.floor(q.y), list = []; for (const a of [-1, 0, 1]) { const z = Math.floor(c.z) + a; if (dig.at(x, y, z) === c.smash) list.push([x, y, z, 0]); } if (list.length) { dig.edit(list); spray(70, x + .5, y + .5, c.z, M.sand, 20, [v.x * .7, 3, 0]); bus.emit('crack', { x: x + .5, y: y + .5, z: c.z, power: 60, kind: 'dig', what: c.smash }); } // порог крошится
      if (Math.hypot(t.x - q.x, t.y - q.y, t.z - q.z) < RADIUS * 2 + .06) fail(I18N.t('Валун догнал шар')); return;
    }
    const n = c.rows.length, front = c.rows[0].x + h.s, gap = t.x - front, speed = clamp(pace * .62 + (gap - c.gap) * .6, .8, 8) * Math.min(1, .3 + h.t * .7), s = Math.min(n, h.s + speed * dt), list = []; for (let i = Math.floor(h.s); i < Math.floor(s); i++) { const q = c.rows[i]; for (let z = q.z0; z <= q.z1; z++) if (dig.at(q.x, q.y, z)) list.push([q.x, q.y, z, T.MAGMA]); spray(5, q.x + .5, q.y + 1.3, q.z0 + Math.random() * (q.z1 - q.z0 + 1), M.lava, 1240, [0, 3.4, 0]); spray(3, q.x + .5, q.y + 1.5, (q.z0 + q.z1) / 2, M.smoke, 900, [0, 2, 0]); }
    if (list.length) dig.edit(list); r.hunt = { ...h, t: h.t + dt, s, on: s < n, over: s >= n };
  };
  me.noise = ({ p, r, t }) => { const h = r.hunt, c = p.chase; if (!h || !h.on) return null; if (c.kind === 'boulder') { const o = rock(p), q = o && o.rb.translation(); return q && { n: clamp(Math.abs(o.rb.linvel().x) / 7, .2, 1), x: q.x, y: q.y, z: q.z }; } return { n: .8, x: c.rows[0].x + h.s, y: c.rows[0].y, z: (c.rows[0].z0 + c.rows[0].z1) / 2 }; };
  me.busy = r => !!(r.toss || r.push || r.stream > 0 || r.hunt && r.hunt.on); // место для отката отсюда не выбираем

  // Пружины искрят вверх, над грибами кольца не нужны: они и так яркие
  me.marks = (put, now, p, t) => { for (const s of p.pads) { if (s.hold || Math.hypot(s.at[0] - t.x, s.at[2] - t.z) > 22) continue; for (let i = 0; i < 7; i++) { const w = i / 7 * 6.283, f = (now / 620 + i / 7) % 1; put(s.at[0] + Math.cos(w) * 1.1, s.at[1] + f * 1.7, s.at[2] + Math.sin(w) * 1.1, .055 * (1 - f) + .015, [1, .66, .25, .95 * (1 - f)]); } } };
  return me;
}
