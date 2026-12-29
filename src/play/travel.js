// Большая страна. Вещества живут только в окне 16×11×16 блоков, поэтому окно едет туда, где что-то происходит:
// где льют, жгут и бьют, потом за шаром, а если всё спокойно, туда, куда смотрит камера
import '../lang.js';
import { M } from '../materials.js';
import { jitter } from '../math.js';
import { PLACES, placeAt } from '../world/places.js';
import { P as INK } from '../world/paint.js';
import { T } from '../stages/blocks.js';
import { createAfar } from './afar.js';

const BOX = [16, 11, 16], LOW = 4.5, NEAR = 38, FAR = 74; // размер окна; на какой высоте в нём земля; когда игрушки места появляются и исчезают
const CALM = { act: [3.2, 2.4, 3.2], ball: [2.8, 2.2, 2.8], look: [4.5, 2.6, 4.5] };
export const home = p => [Math.round(p[0] - BOX[0] / 2), Math.round(p[1] - LOW), Math.round(p[2] - BOX[2] / 2)];
export function slide(org, p, calm = CALM.look) { // новое место окна, когда точка отошла от его середины дальше позволенного, иначе null
  const mid = [org[0] + BOX[0] / 2, org[1] + LOW, org[2] + BOX[2] / 2]; return p.some((v, i) => Math.abs(v - mid[i]) > calm[i]) ? home(p) : null;
}

export function createTravel({ cfg, matter, bodies, camera, screen, bus }) {
  const { S } = cfg, me = { on: false, follow: false, goals: 0, place: null, yards: new Set(), been: new Set(), stash: {}, afar: createAfar() }; /* yards: чьи игрушки сейчас выложены; been: где мы уже были; stash: игрушки мест, от которых улетели */ let world = null, spot = null, kind = 'look', calm = 0, clock = 0, moved = 0, scored = 0, was = null, age = [];
  me.enter = (w, land) => { world = w && { ...w, land }; me.on = !!w; me.follow = false; me.goals = 0; me.place = w ? placeAt(camera.goal.tx, camera.goal.tz) : null; // там, где начали, сначала подсказка про управление
    me.yards = new Set(); me.been = new Set(); me.stash = {}; me.afar.parts = []; spot = null; clock = moved = scored = calm = 0; was = null; age = w ? w.vents.map(() => 0) : []; };
  me.act = p => { if (!me.on) return; spot = [p.x, p.y, p.z]; kind = 'act'; calm = 1.1; }; // инструмент работает в этой точке
  me.kicked = () => { if (me.on) me.follow = true; };
  me.free = () => { me.follow = false; };
  function shift(at) { if (!matter.moveTo(at, FAR, false, me.afar.leave)) return; moved = clock; bodies.around(); bodies.park(); }
  const mid = () => [matter.origin[0] + BOX[0] / 2, matter.origin[1] + LOW, matter.origin[2] + BOX[2] / 2];

  function look() { // за чем следит окно
    const b = bodies.ball, t = b.rb.translation(), v = b.rb.linvel(), sp = Math.hypot(v.x, v.y, v.z), c = camera.goal; if (calm > 0) return; // только что работал инструмент: даём веществу долиться
    if (bodies.held && bodies.held !== b) { const h = bodies.held.rb.translation(); spot = [h.x, h.y, h.z]; kind = 'act'; calm = .3; was = [c.tx, c.tz]; return; } // несут предмет: у цели может быть вода
    if (me.follow || bodies.held === b || sp > .7 && Math.hypot(t.x - camera.target.tx, t.z - camera.target.tz) < 60) { spot = [t.x + v.x * .22, t.y, t.z + v.z * .22]; kind = 'ball'; was = [c.tx, c.tz]; return; }
    if (!camera.travelling && (!was || Math.hypot(c.tx - was[0], c.tz - was[1]) > 2.5)) { was = [c.tx, c.tz]; spot = [c.tx, Math.min(c.ty, camera.ground(c.tx, c.tz) + 1), c.tz]; kind = 'look'; } // камеру увели на новое место
  }
  me.step = dt => {
    if (!me.on) return; clock += dt; calm = Math.max(0, calm - dt); look(); if (spot && (kind !== 'look' || clock - moved > .25)) { const at = slide(matter.origin, spot, CALM[kind]); if (at) shift(at); }
    if (me.follow) { const b = bodies.ball.rb, t = b.translation(), v = b.linvel(); camera.look({ x: t.x + v.x * .25, y: t.y + .6, z: t.z + v.z * .25 }); }
    if (Math.floor(clock * 4) !== Math.floor((clock - dt) * 4)) { const back = me.afar.take(mid(), S); if (back.length) matter.drop(back); yards(); name(); } breathe(dt); goal(dt);
  };

  // ---------- игрушки мест ----------
  function yards() {
    const m = mid(); for (const p of PLACES) { if (!p.toys) continue; const d = Math.max(Math.abs(p.x - m[0]), Math.abs(p.z - m[2])); if (d < NEAR && !me.yards.has(p.id)) lay(p); else if (d > FAR + 12 && me.yards.has(p.id)) { // к этому времени и вещества места уже забыты, см. moveTo
      me.yards.delete(p.id); const own = bodies.list.filter(o => o && o.yard === p.id); me.stash = { ...me.stash, [p.id]: bodies.pick(own) }; for (const o of own) bodies.remove(o); } }
  }
  function lay(p) { // первый раз выкладываем игрушки места, а потом возвращаем их такими, какими оставили
    const { [p.id]: own = [], ...rest } = me.stash; if (own.length > bodies.list.filter(o => !o).length) return; /* предметов и так полно: игрушки подождут, а не пропадут */ me.yards.add(p.id); if (me.been.has(p.id)) { me.stash = rest; bodies.lay(own); return; } me.been = new Set(me.been).add(p.id); for (const b of p.toys.bodies || []) { const o = bodies.make(...b); if (o) o.yard = p.id; } for (const [box, m, T] of p.toys.fills || []) matter.fill(box, M[m], T); for (const [box, m, T] of p.toys.big || []) matter.fill(box, M[m], T, true); }
  function name() { const t = camera.target, p = placeAt(t.tx, t.tz); if (p === me.place || camera.travelling) return; me.place = p; if (p) screen.place(p); }

  // ---------- гейзеры, трубы, ворота ----------
  function breathe(dt) {
    const o = matter.origin, near = ([x, y, z]) => x > o[0] + 2 && x < o[0] + 14 && z > o[2] + 2 && z < o[2] + 14 && y > o[1] + 1 && y < o[1] + 7; if (matter.alive() > matter.budget * .8) return;
    world.vents.forEach((v, i) => { // прилетели к гейзеру: через секунду он бьёт, потом отдыхает
      if (!near(v)) { age[i] = 0; return; } age[i] += dt; const t = age[i] % 7.5 - 1; if (t < 0 || t > 2.8) return; const k = Math.min(1, t * 2, (2.8 - t) * 2), put = (m, T, n, up) => { for (let q = 0; q < n * k; q++) matter.add((v[0] + .5 + jitter(.5)) * S, (v[1] + .3 + Math.random() * .3) * S, (v[2] + .5 + jitter(.5)) * S, m, jitter(.8) * S, up * (.85 + Math.random() * .3) * S, jitter(.8) * S, T); }; put(M.steam, 170, 5, 7.5); if (Math.random() < .5) put(M.water, 92, 3, 9);
    });
    if (Math.random() < dt * 9) for (const v of world.smoke) if (near(v)) matter.add((v[0] + .5) * S, (v[1] + .3) * S, (v[2] + .5) * S, M.smoke, jitter(.3) * S, 1.2 * S, jitter(.3) * S, 160);
  }
  function goal(dt) {
    if (scored > 0) { scored -= dt; if (scored <= 0) { const [x, y, z] = world.park.field; me.put({ x, y: y + .8, z }); } return; }
    const t = bodies.ball.rb.translation(); if (!world.park.goals.some(([x0, y0, z0, x1, y1, z1]) => t.x > x0 && t.x < x1 && t.y > y0 && t.y < y1 + .4 && t.z > z0 && t.z < z1)) return; me.goals++; scored = 2.4; bus.emit('goal', { x: t.x, y: t.y, z: t.z, n: me.goals }); screen.hint(me.goals === 1 ? I18N.t('Гол! Шар вернётся на центр поля') : I18N.t('Гол! Уже {0}', me.goals), 4000);
  }
  me.put = p => { const b = bodies.ball.rb; b.setEnabled(true); bodies.ball.parked = false; bodies.seat(bodies.ball, p, 2.5); };
  const firm = (x, z) => { const l = world.land, g = camera.ground(x, z), y = l.floor(Math.floor(x), Math.floor(z), g + 1), k = l.at(Math.floor(x), y - 1, Math.floor(z)); return y > 0 && k !== T.MAGMA && k !== INK.WATER && Math.abs(y - g) < 1.5 && !bodies.blocked(x, y + .8, z) ? y + .8 : 0; };
  me.call = () => { // шар туда, куда смотрим: на ближайшую твёрдую землю, не в лаву и не в воду
    const t = camera.goal; me.follow = false; for (let r = 0; r < 14; r += .75) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, x = t.tx + Math.cos(a) * r, z = t.tz + Math.sin(a) * r, y = firm(x, z); if (y) return me.put({ x, y, z }); if (!r) break; }
    me.put({ x: t.tx, y: camera.ground(t.tx, t.tz) + 1.5, z: t.tz });
  };
  me.go = p => { me.follow = false; camera.go(p); };
  // память страны
  me.save = () => { me.afar.trim(); return { goals: me.goals, yards: [...me.yards], been: [...me.been], stash: me.stash, parts: me.afar.parts }; }; // parts: часть кубиков может быть ещё в пути, поэтому запоминаем сами части, а не их содержимое
  me.load = (k, from) => { me.goals = k.goals || 0; me.yards = new Set(k.yards || []); me.been = new Set(k.been); me.stash = k.stash; if (k.parts) me.afar.parts = k.parts; else me.afar.load(k.afar, from, S); };
  me.meta = () => ({ on: me.on, goals: me.goals, yards: [...me.yards], been: me.been, stash: me.stash, parts: me.afar.parts, scored }); me.setMeta = m => { if (!m) return; me.goals = m.goals; me.yards = new Set(m.yards); me.been = m.been; me.stash = m.stash; me.afar.parts = m.parts; scored = m.scored; spot = mid(); kind = 'look'; was = [camera.goal.tx, camera.goal.tz]; };
  return me;
}
