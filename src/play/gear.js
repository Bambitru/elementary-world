// Ветер, магнит, насос и гейзер: то, что дует, тянет, качает и пыхтит. Предметы толкаем здесь, вещества по тем же струям двигает видеокарта, см. engine/wgsl/air.js.
// Приборы этапа лежат в его описании, gear: список. on: от чего работает: 'mech' или 'twin' когда механизм сработал, '!mech' когда нет, без on всегда;
// born: работает с самого начала и ждёт первого тока: он бежит по проводу не сразу
//   fan { at: середина струи, dir: куда дует, r: полширины струи, len: докуда, v: скорость, face и size: где и какого размера винт, если он больше струи } вентилятор
//   magnet { at: полюс, r: докуда достаёт, pull: с какой силой } электромагнит: поднимает и держит железо
//   pump { from: [x0, y0, z0, x1, y1, z1] откуда берёт, to: куда льёт, dir, r, v, pipe: ломаная, по которой видно воду }
//   vent { at, r, rate: блоков пара в секунду, T: жар, other: откуда пойдёт пар, если жерло заткнуть чем-нибудь тяжёлым }
import { G } from '../config.js';
import { M } from '../materials.js';
import { clamp, dot, jitter, qmul } from '../math.js';

export const JETS = 4, PUMPS = 2;
const RAYS = [-.66, 0, .66], DRAG = .042, SAIL = { ball: [.75, 1.77], domino: [.5, .8] }, WARM = .5; // DRAG: сила ветра на блок площади при скорости в один блок; SAIL: полразмера и парусность; WARM: за сколько секунд прибор набирает силу
const REACH = 3.4, TUG = 46, LIFT = 9, HOLD = 64; // магнит игрока: докуда достаёт, какое даёт ускорение вбок и вверх (меньше притяжения: не поднимает); HOLD: электромагнит
const fall = (x, len) => (1 - .55 * (x / len) ** 2) * Math.min(1, (1 - x / len) * 6);

export function jetOf({ at, dir, r = .75, len = 6, v = 9 }) { // струя: квадратная труба, a и b поперёк неё; reach: докуда долетают девять лучей
  const l = Math.hypot(...dir) || 1, d = dir.map(q => q / l), h = Math.hypot(d[0], d[2]), a = h > .3 ? [-d[2] / h, 0, d[0] / h] : [1, 0, 0], b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]]; return { at: [...at], dir: d, a, b, r, len, v, reach: new Float32Array(9).fill(len) };
}
export function gustAt(j, p) { // скорость ветра в точке
  const q = p.map((v, i) => v - j.at[i]), x = dot(q, j.dir), u = dot(q, j.a), w = dot(q, j.b); if (x < -.1 || x >= j.len || Math.abs(u) > j.r || Math.abs(w) > j.r) return 0; const i = clamp(Math.round(u / j.r / .66) + 1, 0, 2), k = clamp(Math.round(w / j.r / .66) + 1, 0, 2); return x > j.reach[i + 3 * k] ? 0 : j.v * fall(Math.max(0, x), j.len);
}
export function airOf(jets, pumps, org, S) { // для видеокарты: по двадцать чисел на струю, потом по шестнадцать на насос, всё в клетках окна
  const f = new Float32Array(JETS * 20 + PUMPS * 16), put = (k, p, w) => { f.set([(p[0] - org[0]) * S, (p[1] - org[1]) * S, (p[2] - org[2]) * S, w], k); };
  jets.slice(0, JETS).forEach((j, n) => { const k = n * 20; put(k, j.at, j.v * S); f.set([...j.dir, j.r * S], k + 4); f.set([...j.reach].map(v => v * S), k + 8); f[k + 17] = j.len * S; f[k + 18] = 0; });
  pumps.slice(0, PUMPS).forEach((p, n) => { const k = JETS * 20 + n * 16; put(k, p.box, p.n); put(k + 4, p.box.slice(3), p.r * S); put(k + 8, p.to, p.seed); f.set([...p.dir.map(v => v * p.v * S), 0], k + 12); }); return f;
}

export function createGear({ cfg, matter, bodies, bus }) {
  const { S } = cfg, S3 = S ** 3, me = { list: [], wind: null, pull: null, tugged: [], lifted: [] /* кого сейчас держит струя снизу */, lead: null }; let gust = null, target = null, force = 1, turn = 0, seed = 0;
  me.reset = stage => { me.list = (stage.gear || []).map(spec => ({ spec, jet: spec.kind === 'fan' ? jetOf(spec) : null, k: spec.on && !spec.born ? 0 : 1, seen: !spec.born, drip: 0, busy: false })); gust = target = me.wind = me.pull = null; me.tugged = []; matter.air = []; matter.pumps = []; turn = 0; };
  me.blow = j => { gust = j; }; me.tug = (p, k = 1) => { target = p; force = k; }; // ветер и магнит игрока на этот шаг
  const runs = (on, { mech, twin }) => !on || (on[0] === '!') !== !!(on.endsWith('twin') ? twin.on : mech.on), at = o => { const t = o.rb.translation(); return [t.x, t.y, t.z]; };
  function look(j) { // девять лучей: камень, стекло и предметы заслоняют, шар нет
    for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) j.reach[i + 3 * k] = bodies.reach(j.at.map((v, q) => v + (j.a[q] * RAYS[i] + j.b[q] * RAYS[k]) * j.r + j.dir[q] * .02), j.dir, j.len);
  }
  function push(j, k, dt) { // ветер давит на предметы: чем больше площадь и меньше вес, тем заметнее
    look(j); for (const o of bodies.list) {
      if (o && o.kind === 'blade') { const p = at(o), q = o.rb.rotation(), face = Math.abs(dot(qmul(q, [0, 1, 0]), j.dir)), arm = qmul(q, [.34, 0, 0]); let f = 0; for (const u of [-1, 0, 1]) f += (gustAt(j, p.map((v, i) => v + arm[i] * u - j.dir[i] * .45)) * k) ** 2 / 3; if (f > .5) { const F = DRAG * 2.6 * face * f * S3 * dt; o.gust = (o.gust || [0, 0, 0]).map((v, i) => v + j.dir[i] * F); } continue; } // лопасть ветряка: чем прямее к ветру, тем сильнее
      if (!o || o.fixed || o.pinned || o === bodies.held) continue; const p = at(o), x = dot(p.map((v, i) => v - j.at[i]), j.dir); if (x < -.2 || x > j.len + 1) continue; const [half, area] = SAIL[o.kind] || (o.round ? SAIL.ball : [.5, 1.05]), v = o.rb.linvel(), along = dot([v.x, v.y, v.z], j.dir), s = half * .62; let f = 0, hit = 0;
      for (const [u, w] of [[0, 0], [s, 0], [-s, 0], [0, s], [0, -s]]) { const g = gustAt(j, p.map((q, i) => q + j.a[i] * u + j.b[i] * w - j.dir[i] * (half + .06))) * k; if (g > along) { f += (g - along) ** 2 / 5; hit += .2; } }
      if (!(f > .5)) continue; o.hand = false; const F = Math.min(DRAG * area * f * S3, o.mass * 90) * dt, I = j.dir.map(q => q * F); if (o.K.stand) { o.rb.applyImpulseAtPoint({ x: I[0], y: I[1], z: I[2] }, { x: p[0], y: p[1] + .3, z: p[2] }, true); continue; }
      if (Math.abs(j.dir[1]) > .7) { const q = p.map((v, i) => j.at[i] - v), c = o.mass * dt * hit ** 3; I[0] += (q[0] * 4 - v.x * .8) * c; I[2] += (q[2] * 4 - v.z * .8) * c; me.lifted.push(o); } // струя снизу держит шар посередине
      o.rb.applyImpulse({ x: I[0], y: I[1], z: I[2] }, true);
    }
  }
  me.near = p => { let best = null, far = REACH; for (const o of bodies.list) if (o && o.K.magnetic && !o.fixed && !o.pinned) { const l = Math.hypot(...at(o).map((v, i) => v - p[i])); if (l < far) { far = l; best = o; } } return best; }; // какое железо магнит достанет отсюда
  function tug([x, y, z], dt) { // магнит игрока: тянет вбок, вверх только помогает
    me.tugged = []; for (const o of bodies.list) { if (!o || !o.K.magnetic || o.fixed || o.pinned || o === bodies.held) continue; const p = at(o), d = [x - p[0], y - p[1], z - p[2]], l = Math.hypot(...d); if (l > REACH) { bodies.slick(o, false); continue; } bodies.slick(o, true); bodies.byHand(o); /* шар железом под магнитом не толкают */ const v = o.rb.linvel(), h = Math.hypot(d[0], d[2]), most = TUG * force * Math.sqrt(1 - (l / REACH) ** 2), go = Math.min(5 * force, h * 6) / (h || 1), a = [(d[0] * go - v.x) * 14, (d[2] * go - v.z) * 14], q = Math.hypot(...a), c = q > most ? most / q : 1, m = o.mass * dt; me.tugged.push(p); o.rb.applyImpulse({ x: a[0] * c * m, y: clamp(d[1] * 20 - v.y * 4, 0, LIFT * Math.min(1, force)) * m, z: a[1] * c * m }, true); }
  }
  function hold(g, dt) { // электромагнит этапа: поднимает и держит
    const { at: pole, r = 2.5, pull = HOLD } = g.spec; g.busy = false; for (const o of bodies.list) { if (!o || !o.K.magnetic || o.fixed || o.pinned || o === bodies.held) continue; const p = at(o), d = [pole[0] - p[0], pole[1] - .5 - p[1], pole[2] - p[2]], l = Math.hypot(...d); if (l > r) continue; g.busy = true; o.hand = false; const v = o.rb.linvel(), a = [d[0] * 60 - v.x * 12, d[1] * 60 - v.y * 12 + G, d[2] * 60 - v.z * 12], q = Math.hypot(...a), most = pull * g.k * (1 - .5 * l / r), c = q > most ? most / q : 1, m = o.mass * dt; o.rb.applyImpulse({ x: a[0] * c * m, y: a[1] * c * m, z: a[2] * c * m }, true); }
  }
  const plugs = (q, p) => Math.hypot(q[0] - p[0], q[2] - p[2]) < .55 && q[1] > p[1] - 1 && q[1] < p[1] + .75; // предмет сидит в жерле
  function drip(g, dt, speed) { g.drip += speed * S * dt; const n = Math.floor(g.drip / .5); g.drip -= n * .5; return n; } // сколько слоёв струи пора вылить
  me.step = (dt, state) => {
    const jets = [], pumps = []; me.lifted = []; turn += dt; if (gust) { const j = me.wind = jetOf(gust); push(j, 1, dt); jets.push(j); } else me.wind = null; me.pull = target; if (target) tug(target, dt); else { me.tugged = []; for (const o of bodies.list) if (o && o.slick && o !== bodies.held) bodies.slick(o, false); /* ноша в руке тоже скользит */ } gust = target = null;
    for (const g of me.list) { const { kind, on } = g.spec, live = runs(on, state), was = g.k; if (live) g.seen = true; const go = live || !g.seen; g.k = clamp(g.k + (go ? dt : -dt) / WARM, 0, 1); if (was < .5 !== g.k < .5) bus.emit(g.k > was ? 'gearon' : 'gearoff', { x: (g.spec.at || g.spec.to)[0], y: (g.spec.at || g.spec.to)[1], z: (g.spec.at || g.spec.to)[2] });
      if (kind === 'fan' && g.k > .02) { push(g.jet, g.k, dt); jets.push({ ...g.jet, v: g.jet.v * g.k }); } if (kind === 'magnet' && g.k > .3) hold(g, dt); else if (kind === 'magnet') g.busy = false;
      if (kind === 'pump' && g.k > .9) { const { from, to, dir = [0, -1, 0], r = .4, v = 3.4 } = g.spec, n = drip(g, dt, v); if (n) pumps.push({ box: from, to, dir, r, v, n: n * Math.round(Math.PI * (r * S) ** 2 * 4), seed: seed = (seed + 1) % 997 }); }
      if (kind === 'vent' && g.k > .5) { const { at: mouth, r = .4, rate = 1, T = 300, other } = g.spec, shut = !!other && bodies.list.some(o => o && !o.isBall && !o.fixed && o !== bodies.held && plugs(at(o), mouth)); if (shut !== !!g.shut) { g.shut = shut; bus.emit(shut ? 'gearon' : 'gearoff', { x: mouth[0], y: mouth[1], z: mouth[2] }); } const p = shut ? other : mouth; g.drip += rate * 8 * S3 * dt; for (; g.drip >= 1; g.drip--) matter.add((p[0] + jitter(r)) * S, (p[1] + .1 + jitter(.1)) * S, (p[2] + jitter(r)) * S, M.steam, jitter(.6) * S, 3.2 * S, jitter(.6) * S, T); }
    }
    matter.air = jets; matter.pumps = pumps;
  };
  // ---------- что видно ----------
  function streaks(j, k, put) { // белые штрихи летят вместе с ветром
    for (let i = 0; i < 9; i++) { const h = (i * .618 + .13) % 1, w = (i * .381 + .37) % 1, f = (turn * j.v / j.len * .8 + i * .291) % 1, u = (h * 2 - 1) * .8, q = (w * 2 - 1) * .8, n = clamp(Math.round(u / .66) + 1, 0, 2) + 3 * clamp(Math.round(q / .66) + 1, 0, 2), far = Math.min(j.len, j.reach[n]); for (const [b, size] of [[0, .05], [.17, .04], [.32, .028]]) { const x = f * j.len - b; if (x < 0 || x > far) continue; put(...j.at.map((v, c) => v + j.dir[c] * x + (j.a[c] * u + j.b[c] * q) * j.r), size, [1, 1, 1, .9 * k * Math.sin(Math.PI * Math.min(1, x / far))]); } }
  }
  const BLADE = [.74, .79, .87, 1], TIP = [.95, .72, .16, 1], WATER = [.30, .68, .98, .95];
  function rotor(p, a, b, r, spin, put) { put(...p, .1, TIP); for (let n = 0; n < 4; n++) for (let i = 1; i <= 3; i++) { const t = spin + n * Math.PI / 2 + i * .1, l = r * i / 3.2; put(...p.map((v, c) => v + (a[c] * Math.cos(t) + b[c] * Math.sin(t)) * l), .075, i === 3 ? TIP : BLADE); } } // винт вентилятора
  me.marks = put => {
    if (me.wind) streaks(me.wind, 1, put); if (me.pull) for (const p of me.tugged) { const d = me.pull.map((v, i) => v + (i === 1 ? .3 : 0) - p[i]), l = Math.hypot(...d), n = Math.min(8, Math.round(l * 3)); for (let i = 0; i < n; i++) { const t = (i + turn * 3 % 1) / n; put(...p.map((v, c) => v + d[c] * t + (c === 1 ? Math.sin(t * Math.PI) * .35 : 0)), .034, i % 2 ? [1, .28, .22, .9] : [.32, .56, 1, .9]); } }
    for (const g of me.list) { const { spec, k } = g; if (spec.kind === 'fan') { g.spin = (g.spin || 0) + k * .24; rotor((spec.face || spec.at).map((v, i) => v + g.jet.dir[i] * .1), g.jet.a, g.jet.b, spec.size || g.jet.r * .95, g.spin, put); if (k > .1) streaks(g.jet, k, put); }
      if (spec.kind === 'magnet' && k > .1) for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + turn * 1.5, h = (turn * 1.4 + i * .37) % 1, r = .25 + h * .5; put(spec.at[0] + Math.cos(a) * r, spec.at[1] - .1 - h * 1.3, spec.at[2] + Math.sin(a) * r, .03, i % 2 ? [1, .3, .24, .8 * k * (1 - h)] : [.34, .58, 1, .8 * k * (1 - h)]); }
      if (spec.kind === 'pump' && spec.pipe) { const path = spec.pipe; g.spin = (g.spin || 0) + (k > .9 ? .055 : 0); for (let i = 0, left = 0, n = 0; i + 1 < path.length; i++) { const a = path[i], d = path[i + 1].map((v, c) => v - a[c]), l = Math.hypot(...d); for (; left < l; left += .45, n++) { const x = left + g.spin * 1.0 % .45; if (x < l) put(...a.map((v, c) => v + d[c] * x / l), k > .9 ? .085 : .05, k > .9 ? WATER : [.30, .36, .46, .9]); } left -= l; } } }
  };
  me.noise = () => ({ wind: me.wind ? { at: me.wind.at, k: 1 } : null, fans: me.list.filter(g => g.spec.kind === 'fan' && g.k > .1).map(g => ({ at: g.spec.at, k: g.k })), pumps: me.list.filter(g => g.spec.kind === 'pump' && g.k > .9).map(g => ({ at: g.spec.to, k: g.k })), magnets: [...me.list.filter(g => g.spec.kind === 'magnet' && g.k > .3).map(g => ({ at: g.spec.at, k: g.k * .6 })), ...(me.pull && me.tugged.length ? [{ at: me.pull, k: 1 }] : [])] });
  me.meta = () => me.list.map(({ k, drip, seen }) => ({ k, drip, seen })); me.setMeta = v => { if (v) v.forEach((m, i) => { if (me.list[i]) Object.assign(me.list[i], m); }); };
  return me;
}
