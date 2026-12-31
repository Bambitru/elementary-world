// Механизмы этапа: чем нажать кнопку и что от этого движется. Описание лежит в этапе:
// press { by: 'steam' пар, 'weight' груз или 'power' ток, off: наоборот, когда ток пропал, zone: место в блоках, need: сколько блоков пара или веса в блоках воды, tare: сколько веса не в счёт, latch: нажатая остаётся нажатой, grate: плита решёткой, вещества проходят насквозь и не давят, against: чаша напротив, вес её предметов вычитается, at, face: кнопка на полу 'up' или на потолке 'down' }
// wheel { at, r, n, turns, dir } колесо вместо кнопки: его крутит то, что падает на лопасти, и ветер; dir: в какую сторону считать, 0 в любую
// moves { kind, at: места блоков, by: куда едут, sec, follow: идут вслед за давлением, а не рывком, counter: вторая чаша весов, едет навстречу }; gun { to: скорость шара, wait }; wire: провод от кнопки, по нему бежит огонёк
import { M } from '../materials.js';
import { clamp, jitter } from '../math.js';

const GRAB = 1.4 /* жидкая вода соскальзывает с лопасти раньше, чем на грубой сетке успевает отдать ей весь толчок: добавляем недостающее */, TRAVEL = .17, STEP = .36, OFF = [.30, .33, .42, .95], WARM = [1, .74, .22, 1], DONE = [.42, 1, .52, 1], TURN = { x: 0, y: 0, z: 1, w: 0 }, ease = t => t * t * (3 - 2 * t);

export function createMech({ cfg, matter, bodies, bus }) {
  const { S } = cfg, me = { lead: null /* показ записи: { open, fill, on, angle, turned, spin } */, spec: null, slot: 0 /* какое из отмеченных мест его: у второго механизма этапа второе */, fill: 0, on: false, open: 0, angle: 0, turned: 0, spin: 0, wait: 0, slide: 0, seen: false, parts: { plate: null, moves: [], wheel: [] } }; let dots = [], home = null, shown = '';
  const body = p => p && bodies.list[p.slot], put = (kind, at, rot) => { const o = bodies.make(kind, ...at, { rot }); return o && { slot: o.slot, at }; };
  me.wake = () => { const m = me.spec; matter.watch(m && m.press ? [m.press.zone] : []); };
  me.reset = (stage, quiet = false) => { // quiet: механизм следующей комнаты уже стоит, но давление меряем пока в этой
    const m = me.spec = stage.mech || null; Object.assign(me, { slot: 0, fill: 0, on: false, open: 0, angle: 0, turned: 0, spin: 0, nudge: 0, wait: 0, seen: false, parts: { plate: null, moves: [], wheel: [] } }); home = stage.ball; told = false; light = 0; dots = []; shown = ''; if (m && m.press && m.press.off && !m.press.latch) Object.assign(me, { fill: 1, on: true, open: 1, seen: true }); /* пока тока нет, такие ворота открыты */ if (!quiet) me.wake(); if (!m) return;
    if (m.press && m.press.at) me.parts.plate = put('plate', m.press.at, m.press.face === 'down' ? TURN : undefined);
    if (m.moves) me.parts.moves = m.moves.at.map(at => { const p = put(m.moves.kind, at.map((v, a) => v + m.moves.by[a] * me.open)); return p && { ...p, at }; }).filter(Boolean); if (m.moves && m.moves.counter) for (const at of m.moves.counter) { const p = put(m.moves.kind, at); if (p) me.parts.moves.push({ ...p, at, back: -1 }); }
    if (m.wheel) { me.parts.wheel = Array.from({ length: m.wheel.n }, (_, i) => { const { at, rot } = blade(i); return put('blade', at, rot); }).filter(Boolean); }
    if (m.wire) for (let i = 0, left = 0; i + 1 < m.wire.length; i++) { const a = m.wire[i], b = m.wire[i + 1], d = b.map((v, k) => v - a[k]), l = Math.hypot(...d); for (; left < l; left += STEP) dots.push(a.map((v, k) => v + d[k] * left / l)); left -= l; }
  };
  const blade = i => { const { at, r, n } = me.spec.wheel, a = me.angle + i / n * Math.PI * 2; return { at: [at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r, at[2]], rot: { x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) } }; };
  function load([x0, y0, z0, x1, y1, z1]) { let w = 0; for (const o of bodies.list) { if (!o || o.fixed || o.pinned || o === bodies.held) continue; const t = o.rb.translation(); if (t.x > x0 && t.x < x1 && t.y > y0 && t.y < y1 && t.z > z0 && t.z < z1) w += o.mass / S ** 3; } return w; } // вес предметов над плитой, в блоках воды
  function roll(dt) { // колесо: моменты сил от всего, что ударило по лопастям
    const { at, turns, dir = 1 } = me.spec.wheel; let push = 0; for (const p of me.parts.wheel) { const o = body(p); if (!o) continue; const t = o.rb.translation(), turn = J => (t.x - at[0]) * J[1] - (t.y - at[1]) * J[0]; if (o.gust) { push += turn(o.gust); o.gust = null; } if (o.force) { push += (turn(o.force.J) + o.force.L[2]) * GRAB; o.force = null; } }
    me.spin = clamp(me.spin + push / (3.4 * S ** 3), -5, 5); const drag = dt * (.18 + Math.abs(me.spin) * .45); me.spin = Math.abs(me.spin) <= drag ? 0 : me.spin - Math.sign(me.spin) * drag; if (me.nudge > 0) { me.nudge -= dt; if (Math.abs(me.spin) < 1.8) me.spin = (me.spin > .3 ? 1 : -1) * 1.8; } /* поход: льют на колесо, пусть и не по самому краю, значит крутится */ if (me.lead) me.spin = me.lead.spin;
    const d = me.lead ? me.lead.angle - me.angle : me.spin * dt, tooth = Math.PI * 2 / me.spec.wheel.n; if (Math.floor(me.angle / tooth) !== Math.floor((me.angle + d) / tooth)) bus.emit('creak', { x: at[0], y: at[1], z: at[2], power: .15 + Math.abs(me.spin) * .12 }); me.angle += d; me.turned = Math.max(me.turned, me.turned + (dir ? d * dir : Math.abs(d))); me.fill = Math.min(1, me.turned / (turns * Math.PI * 2)); if (!d) { for (const p of me.parts.wheel) { const o = body(p); if (o) o.spin = null; } return; }
    me.parts.wheel.forEach((p, i) => { const o = body(p), { at, rot } = blade(i); if (o) { bodies.move(o, at, rot); o.spin = { x: 0, y: 0, z: me.spin }; } });
  }
  function shoot() {
    const { to } = me.spec.gun, rb = bodies.ball.rb, t = rb.translation(); if (Math.hypot(t.x - home[0], t.y - home[1], t.z - home[2]) > .9) return; // ждём, пока шар снова окажется в стволе
    const mouth = me.spec.gun.from || home; bodies.ball.rest = 0; bodies.ball.tied = false; rb.setTranslation({ x: mouth[0], y: mouth[1], z: mouth[2] }, true); rb.setLinearDamping(.05); rb.setLinvel({ x: to[0], y: to[1], z: to[2] }, true); rb.setAngvel({ x: 0, y: 0, z: -4 }, true); const l = Math.hypot(...to);
    for (let i = 0; i < 120; i++) { const v = (4 + Math.random() * 7) * S / l; matter.add((home[0] + jitter(1.2)) * S, (home[1] + .3 + jitter(.6)) * S, (home[2] + jitter(1.2)) * S, M.steam, to[0] * v + jitter(4) * S, to[1] * v + jitter(3) * S, to[2] * v + jitter(4) * S, 130); }
    me.on = false; me.fill = 0; me.wait = 0; bus.emit('shot', { x: home[0], y: home[1], z: home[2], power: l });
  }
  me.step = (dt, pair = null) => { // pair: второй механизм шлюза. Его ворота едут первыми: пока одни не закрылись, другие не открываются
    const m = me.spec; if (!m) return;
    if (m.wheel) roll(dt); else if (m.press) {
      const z = matter.zones[me.slot], { by, zone, need, off, tare = 0, against } = m.press; let v = clamp(((!m.press.grate && z && z[by] || 0) + (by === 'weight' ? load(zone) : 0) - (against ? load(against) : 0) - tare) / need, 0, 1); if (off) { if (v >= 1) me.seen = true; v = me.seen ? 1 - v : 0; } const k = by === 'steam' ? [1.4, .8] : by === 'power' ? [5, 5] : [3, 3]; /* off: срабатывает, когда ток пропал */ if (!matter.blind && !(me.on && (m.press.latch || m.gun))) me.fill += clamp(v - me.fill, -dt * k[1], dt * k[0]);
    }
    const was = me.on; if (me.lead) { me.fill = me.lead.fill; me.turned = me.lead.turned; me.on = me.lead.on; } else if (!me.on && me.fill >= .999) me.on = true; else if (me.on && m.press && !m.press.latch && !m.gun && me.fill < .8) me.on = false;
    const at = m.press && (m.press.at || m.press.lamp) || m.wheel && m.wheel.at || home; if (me.on !== was) bus.emit(me.on ? 'press' : 'release', { x: at[0], y: at[1], z: at[2] });
    if (m.gun && me.on) { me.wait += dt; if (me.wait >= m.gun.wait) shoot(); }
    if (m.moves) { let to = m.moves.follow && !me.on ? me.fill : me.on ? 1 : 0; if (m.moves.wait && to && me.open < .02) { const [x0, x1, z0, z1] = m.moves.wait, t = bodies.ball.rb.translation(); if (!(t.x > x0 && t.x < x1 && t.z > z0 && t.z < z1)) to = 0; } if (pair && to > me.open && me.open < .02 && pair.open > .02) to = 0; const o = me.open; me.open += clamp(to - me.open, -dt / m.moves.sec, dt / m.moves.sec); if (me.lead) me.open = me.lead.open; me.slide = Math.abs(me.open - o) / dt * m.moves.sec; }
    const key = me.open.toFixed(4) + me.fill.toFixed(3) + me.on; if (key === shown) return; shown = key; const k = m.moves && !m.moves.follow ? ease(me.open) : me.open;
    for (const p of me.parts.moves) { const o = body(p); if (o) bodies.move(o, p.at.map((v, a) => v + m.moves.by[a] * k * (p.back || 1))); }
    const p = me.parts.plate, o = body(p); if (o) { bodies.move(o, [p.at[0], p.at[1] + (m.press.face === 'down' ? 1 : -1) * TRAVEL * me.fill, p.at[2]]); bodies.paint(o, me.on); }
  };
  me.gate = () => { const m = me.spec; if (!m || !m.moves || !(me.slide > .02)) return null; const [x, y, z] = m.moves.at[0]; return { v: me.slide, x, y, z }; }; // едут ли ворота или поршень
  me.shift = () => me.spec && me.spec.moves ? me.spec.moves.by.map(v => v * me.open) : [0, 0, 0]; // насколько уехал поршень
  let light = 0, told = false; const scant = (put, p) => { // губка на плите намокла, но ещё легка: над ней пять капель, полных столько, на сколько хватает веса
    if (!p || p.by !== 'weight' || me.on) { light = 0; return; } const [x0, y0, z0, x1, y1, z1] = p.zone; for (const o of bodies.list) { if (!o || !o.sip || o === bodies.held) continue; const t = o.rb.translation(), wet = o.sip[0] + o.sip[1] + o.sip[2]; if (!(t.x > x0 && t.x < x1 && t.y > y0 && t.y < y1 && t.z > z0 && t.z < z1)) continue;
      const full = Math.floor(me.fill * 5 + .01); for (let i = 0; i < 5; i++) for (const [a, b, k] of [[0, 0, .10], [0, .13, .055]]) put(t.x + (i - 2) * .30 + a, t.y + 1.0 + b, t.z, k, i < full ? [.25, .70, 1, 1] : [.30, .33, .42, .8]);
      if (wet > .1) { const v = Math.round(wet * 20); if (v !== light) { light = v; since = performance.now(); } else if (!told && performance.now() - since > 900) { told = true; bus.emit('scant', {}); } } }
  }; let since = 0;
  me.marks = put => { scant(put, me.spec && me.spec.press); const l = me.spec && me.spec.press && me.spec.press.lamp, z = matter.zones[me.slot]; if (l && z && z.power > .05) for (let i = 0; i < 9; i++) { const a = Math.random() * 6.283, h = Math.random(); put(l[0] + Math.cos(a) * .62, l[1] - .5 + h * 1.25, l[2] + Math.sin(a) * .62, .03 + Math.random() * .035, [.62, .95, 1, .95]); } /* приёмник под током искрит */ const R = me.spec && me.spec.ropes; if (R) { const h = 9.5, c = me.on ? DONE : WARM; for (const [x, z, y, dir] of R) for (let q = h; q > y + dir * me.spec.moves.by[1] * me.open; q -= .2) put(x, q, z, .07, c); for (let x = R[0][0]; x <= R[1][0]; x += .2) put(x, h, R[0][1], .07, c); } /* трос через балку: одна чаша вниз, другая вверх */ const n = Math.round(me.fill * dots.length); dots.forEach((p, i) => put(...p, i < n ? .075 : .06, me.on ? DONE : i < n ? WARM : OFF)); };
  me.meta = () => ({ fill: me.fill, on: me.on, open: me.open, angle: me.angle, turned: me.turned, spin: me.spin, wait: me.wait, seen: me.seen }); me.setMeta = v => { Object.assign(me, v); shown = ''; };
  return me;
}
