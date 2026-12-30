// Ход лабиринта: шар катится по клавишам, находит элементы, умения и ключи, открывает двери, пройденная земля падает в перелёте, ошибка откатывает время
import '../lang.js';
import { G } from '../config.js';
import { M } from '../materials.js';
import { T } from '../stages/blocks.js';
import { P as INK } from '../world/paint.js';
import { hash } from '../world/build.js';
import { clamp, jitter } from '../math.js';
import { KEYS, SPEED, THINGS } from './lands.js';
import { CELL } from './plan.js';
import { fresh, questPoints, readQuest } from './save.js';
import { createRides } from './rides.js';

const LEAP = 1.45, COYOTE = .13, EARLY = .16, REACH = 11, FULL = { water: 3.4, sand: 3.4, fire: 6, cold: 6, powder: 4 }, REFILL = 7; // прыжок в блоках; прыгать можно чуть позже края и чуть раньше касания; докуда достают элементы; на сколько секунд хватает, за сколько набирается снова
const BOOST = { grow: .05, fade: 1.2, tap: .22 }; // пока держат Shift, скорость растёт на пять процентов в секунду, до двойной. Нажатие короче tap это рывок
const PUSH = { ground: 22, air: 9, wet: 9, grain: 34, ice: 1.7, brake: 15 }, MUDDY = { sink: .42, slow: 1.7 }, BURNS = { [INK.BRAMBLE]: { heat: .3, spread: .16, gone: .4 }, [INK.LAKEICE]: { heat: .5, spread: .25, gone: .5 } };
function wipe(map, [W, H], [cx, cz]) { for (let z = cz * CELL; z < (cz + 1) * CELL; z++) for (let y = 0; y < H; y++) map.fill(0, cx * CELL + W * (y + H * z), (cx + 1) * CELL + W * (y + H * z)); }

const shutter = p => { const [x0, x1, y0, y1, z0, z1] = p.gate, list = []; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) list.push([x, y, z, p.L.wall]); return list; }; // стена на входе в отрезок

export function createQuest({ cfg, matter, bodies, camera, screen, bus, dig, draw, mechs, onSave = () => { } }) {
  const { S } = cfg, me = { on: false, state: 'off', part: 0, parts: [], want: [0, 0], held: false, back: null, camp: null, mech: mechs[0], ...fresh() }, rides = createRides({ S, matter, bodies, bus, dig }); let world = null, land = null, r = null, spawned = new Set(), falling = [], clock = 0, look = { idle: 9, dist: 9.5, held: false, ang: 0, base: 0 }, told = '', ready = 0, boost = 0, press = null, trail = [];
  const calm = () => ({ air: 9, leap: 9, wantLeap: 9, wantDash: false, soak: 9, dash: 0, cool: 0, sink: 0, hot: 0, firm: 0, wind: 0, vents: 0, charge: {}, crumb: [], heat: [], fire: [], stones: [], icicles: [], flight: null, open: false, shut: false, toss: null, push: null, hunt: null, riding: false, stream: 0, sprung: 9 });
  const ball = () => bodies.ball.rb, at = () => ball().translation(), speed = () => SPEED[Math.min(me.skills.speed, SPEED.length - 1)] * (1 + boost), part = () => me.parts[me.part], kindAt = (x, y, z) => land.at(Math.floor(x), Math.floor(y), Math.floor(z));

  // ---------- начало, сохранение ----------
  me.prepare = (w, saved) => { // земля на этот раз: прошлых земель уже нет, а в нынешней двери за спиной закрыты
    const q = readQuest(saved) || fresh(); if (q.part >= w.parts.length) Object.assign(q, fresh()); const map = new Uint8Array(w.map); const now = w.parts[q.part].land; for (const p of w.parts.slice(0, q.part)) if (p.land !== now) for (const c of p.cells) wipe(map, w.size, c);
    for (const p of w.parts.slice(0, q.part + 1)) if (p.land === now && !p.first) for (const [x, y, z, t] of shutter(p)) map[x + w.size[0] * (y + w.size[1] * z)] = t; Object.assign(me, q); return map;
  };
  me.enter = (w, l) => {
    me.on = !!w; me.state = w ? 'play' : 'off'; me.back = null; me.done = false; boost = 0; press = null; trail = []; if (!w) return; world = w; land = l; me.parts = w.parts; me.total = w.parts.reduce((a, p) => a + p.take.filter(t => t.what === 'gem').length, 0); spawned = new Set(); falling = []; clock = 0; told = ''; look = { idle: 9, dist: 9.5, held: false, ang: 0, base: 0 }; r = calm(); start(me.part, true);
  };
  const keepsake = () => ({ part: me.part, tools: [...me.tools], skills: { ...me.skills }, keys: [...me.keys], gems: [...me.gems], time: me.time, backs: me.backs });
  function start(k, quiet) { // отрезок начинается: запомнили, поставили вещи, включили свет и притяжение
    me.part = k; const p = part(), L = p.L; Object.assign(r, calm(), { charge: r.charge }); me.mech = mechs[k % 2]; spawn(p); me.mech.wake(); settle(true);
    const pull = L.gravity || G; bodies.gravity(pull); matter.pull = pull; if (quiet || me.lit !== L.id) { me.lit = L.id; draw.setLight(L.light); screen.land(L.name); } if (p.hint) screen.hint(p.hint, 9000); onSave(keepsake()); screen.quest(me.info());
    if (quiet) { put(p.entry); camera.goal.yaw = -Math.PI / 2; camera.goal.pitch = L.pitch || .5; follow(0, true); }
  }
  me.retell = () => { if (me.state === 'play' && part().hint) screen.hint(part().hint, 9000); screen.quest(me.info()); }; // сменили язык: что делать в этой комнате
  function spawn(p) {
    if (spawned.has(p.id)) return; spawned.add(p.id); const mine = o => { if (o) o.part = p.id; return o; }; for (const [k, x, y, z, more] of p.bodies) mine(bodies.make(k, x, y, z, more)); for (const [box, m, t] of p.fills) matter.fill(box, M[m], t);
    const before = new Set(bodies.list.filter(Boolean)), m = mechs[p.id % 2]; m.reset({ mech: p.mech, ball: p.cannon || p.entry }, true); for (const o of bodies.list) if (o && !before.has(o)) o.part = p.id;
    for (const [x, y, z] of p.icicles) for (const d of [-1, 0, 1]) { const o = mine(bodies.make('ice', x, y, z + d, { pinned: true, T: -6 })); if (o) o.icicle = x; }
  }
  const put = p => { const b = ball(); b.setEnabled(true); b.setTranslation({ x: p[0], y: p[1], z: p[2] }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); bodies.ball.s1 = null; };
  me.again = soft => { // комната с начала; soft: ошибка на аттракционе возвращает к его началу, а не ко входу в лабиринт
    if (!me.on || me.state !== 'play') return; const p = part(); dig.setMeta(r.floor || 0); drop(p.id); matter.clear(); r = { ...calm(), floor: r.floor }; spawned.delete(p.id); spawn(p); me.mech.wake(); const camp = soft === true && me.camp && me.camp.part === me.part; put(camp ? me.camp.at : p.entry); if (!camp) screen.hint(p.hint || I18N.t('Комната с начала'), 6000);
  };
  const drop = id => { for (const o of [...bodies.list]) if (o && o.part === id) bodies.remove(o); };

  // ---------- окно физики стоит на клетке, где шар ----------
  function settle(force) {
    const t = at(), p = part(), o = matter.origin, e = force ? 0 : .7; let cx = Math.floor(t.x / CELL) * CELL, cz = Math.floor(t.z / CELL) * CELL; if (!force && t.x > o[0] - e && t.x < o[0] + CELL + e) cx = o[0]; if (!force && t.z > o[2] - e && t.z < o[2] + CELL + e) cz = o[2];
    if (matter.moveTo([cx, p.org[1], cz], 60, true)) { bodies.around(); bodies.park(); }
  }

  // ---------- движение ----------
  function under() { // на чём стоит шар: пять коротких лучей вниз, чтобы край блока тоже держал
    const t = at(); let best = null; for (const [a, c, l] of [[0, 0, .86], [.42, 0, .78], [-.42, 0, .78], [0, .42, .78], [0, -.42, .78]]) { const h = bodies.probe([t.x + a, t.y, t.z + c], [0, -1, 0], l); if (h) { best = h; best.mid = !a && !c; if (best.mid) break; } } return best && { ...best, kind: best.body ? 0 : kindAt(t.x, t.y - .9, t.z) };
  }
  me.drive = dt => { // перед шагом физики: клавиши превращаются в толчки
    if (!me.on) return; const b = ball(), t = at(), v = b.linvel(), m = b.mass(), g = bodies.pull, low = kindAt(t.x, t.y - .6, t.z); if (me.state === 'flight') return fly(dt); if (me.state !== 'play') return;
    const on = under(), touch = matter.touch, wet = bodies.ball.wet > .6 || touch.wet > 40, grain = touch.grain > 6, mud = !on && (low === INK.MUD || kindAt(t.x, t.y - .8, t.z) === INK.MUD), ice = on && on.kind === INK.LAKEICE && !me.skills.spikes; r.on = on; r.wet = wet; r.mud = mud;
    const steady = grain && Math.abs(v.y) < 1.6; r.air = on || steady ? 0 : r.air + dt; r.leap += dt; r.wantLeap += dt; r.soak = wet || grain ? 0 : r.soak + dt; r.cool = Math.max(0, r.cool - dt); r.dash = Math.max(0, r.dash - dt);
    const [right, ahead] = me.want, far = Math.hypot(right, ahead), l = Math.min(1, far), ang = Math.atan2(right, ahead), off = ang - look.ang; if (l < .1) look.held = false; else if (!look.held || Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > .6) { look.held = true; look.ang = ang; look.base = camera.goal.yaw; }
    if (press) press.t += dt; boost = !press ? Math.max(0, boost - BOOST.fade * dt) : l ? Math.min(1, boost + BOOST.grow * dt) : boost;
    const s = Math.sin(look.base), c = Math.cos(look.base), dir = far ? [(c * right - s * ahead) / far, (-s * right - c * ahead) / far] : [0, 0]; if (l) r.face = dir;
    const jump = () => { const ease = Math.sqrt(G / g); if (!(r.wantLeap < EARLY * ease && r.air < COYOTE * ease && r.leap > .25 && me.skills.jump && !mud)) return; const w = b.linvel(); r.leap = 0; r.wantLeap = 9; r.air = 9; b.setLinvel({ x: w.x, y: Math.max(w.y, 0) * .2 + (g < G * .5 ? 6.2 : Math.sqrt(2 * g * LEAP) + .35), z: w.z }, true); bus.emit('leap', { x: t.x, y: t.y, z: t.z, power: 4 }); };
    if (rides.drive(dt, { p: part(), r, b, t, v, g, dir, l, on, jump, camp: () => { me.camp = { part: me.part, at: part().camp }; } })) { r.wantDash = false; return; } // шаром управляет пружина, плита или поток
    const top = mud ? MUDDY.slow : speed(), h = Math.hypot(v.x, v.z), k = r.dash > 0 ? 0 : ice ? PUSH.ice : on ? (l ? PUSH.ground : PUSH.brake) * (1 + boost * .8) : grain ? PUSH.grain : wet ? PUSH.wet : l ? PUSH.air * (g < G * .5 ? .8 : 1) : 0; // скользкий лёд, вода, воздух слушаются хуже
    let dx = dir[0] * top * l - v.x, dz = dir[1] * top * l - v.z; if (!l && !on && !grain && !wet) dx = dz = 0; const d = Math.hypot(dx, dz), a = Math.min(d, k * dt); if (d > 1e-4 && a > 0) b.applyImpulse({ x: dx / d * a * m, y: 0, z: dz / d * a * m }, true);
    if (l && grain && h < top * .5 && v.y < 1.8) b.applyImpulse({ x: 0, y: (2.6 - Math.max(0, v.y)) * m * .3, z: 0 }, true); // по песку шар взбирается, даже если насыпали слишком круто
    if (l && h < top * .6 && v.y < 2.2 && (wet || grain || !on && r.soak < 1.5)) { const n = [t.x + dir[0] * .95, t.z + dir[1] * .95], reach = wet || grain ? .62 : -.05; for (const up of [-.55, .05, .5]) { const y = Math.floor(t.y + up); if (kindAt(n[0], y + .5, n[1]) && !kindAt(n[0], y + 1.5, n[1]) && y + 1 - t.y < reach) { b.applyImpulse({ x: 0, y: (3.6 - Math.max(0, v.y)) * m * .35, z: 0 }, true); break; } } } // у берега шар выбирается сам, даже если вода его уже почти не держит
    jump();
    if (r.wantDash && me.skills.dash && r.cool <= 0 && r.face) { r.dash = .2; r.cool = 1; b.setLinvel({ x: r.face[0] * 14.5, y: Math.max(v.y, 1.2), z: r.face[1] * 14.5 }, true); bus.emit('dash', { x: t.x, y: t.y, z: t.z, power: 9 }); for (let i = 0; i < 26; i++) matter.add((t.x - r.face[0] * .8 + jitter(.6)) * S, (t.y + jitter(.6)) * S, (t.z - r.face[1] * .8 + jitter(.6)) * S, M.smoke, -r.face[0] * 5 * S, jitter(1) * S, -r.face[1] * 5 * S, 700); } r.wantDash = false;
    if (r.dash <= 0 && r.cool > .72 && h > speed() * 1.25) b.setLinvel({ x: v.x * .9, y: v.y, z: v.z * .9 }, true);
    if (me.skills.hover && me.held && r.air > .22 && (r.charge.hover ?? 1) > 0) { r.charge.hover = Math.max(0, (r.charge.hover ?? 1) - dt / 3.6); if (v.y < 5.2) b.applyImpulse({ x: 0, y: (g + 9) * dt * m, z: 0 }, true); for (let i = 0; i < 3; i++) matter.add((t.x + jitter(.4)) * S, (t.y - .85) * S, (t.z + jitter(.4)) * S, M.steam, jitter(.8) * S, -6 * S, jitter(.8) * S, 160); }
    if (mud) { const sunk = Math.ceil(t.y - .75) - (t.y - .75); r.sink += dt; b.setLinvel({ x: clamp(v.x, -MUDDY.slow, MUDDY.slow), y: -MUDDY.sink, z: clamp(v.z, -MUDDY.slow, MUDDY.slow) }, true); if (l) { const n = [t.x + dir[0] * .95, t.z + dir[1] * .95], q = kindAt(n[0], t.y - .72, n[1]); if (q && q !== INK.MUD && !kindAt(n[0], t.y + .38, n[1])) b.setLinvel({ x: dir[0] * 2, y: 3.4, z: dir[1] * 2 }, true); } if (mudTop(t) - t.y > .3) me.fail(I18N.t('Трясина затянула шар')); if (sunk < 0) r.sink = 0; } else r.sink = Math.max(0, r.sink - dt * 2);
    blow(dt, b, t, m); erupt(dt, b, t);
  };
  const mudTop = t => { let y = Math.floor(t.y - .8); while (kindAt(t.x, y, t.z) === INK.MUD) y++; return y; };
  me.leap = down => { me.held = down; if (down) r.wantLeap = 0; }; me.rush = () => { r.wantDash = true; };
  me.haste = down => { // одна клавиша на разгон и рывок: держат, и шар разгоняется; коротко нажали, и он рвётся вперёд; в прыжке рывок сразу. null: клавиатуру отняли
    if (!me.on) { press = null; return; } if (down) { const now = me.skills.dash && r.air > .05; press = { t: 0, used: now }; if (now) r.wantDash = true; return; }
    if (down === false && press && !press.used && press.t < BOOST.tap && me.skills.dash) r.wantDash = true; press = null;
  };

  // ---------- гейзеры и ветер ----------
  function blow(dt, b, t, m) {
    const w = part().wind; if (!w) { r.gust = 0; return; } r.wind += dt; const c = r.wind % (w.calm + w.blow), gust = c > w.calm ? Math.min(1, (c - w.calm) * 5) : 0; r.gust = gust; r.warn = c > w.calm - .7 && !gust;
    if (gust && !w.safe.some(([x0, x1]) => t.x > x0 && t.x < x1)) b.applyImpulse({ x: w.dir[0] * w.push * gust * dt * m, y: 0, z: w.dir[1] * w.push * gust * dt * m }, true);
  }
  function erupt(dt, b, t) {
    const list = part().vents; if (!list.length) return; r.vents += dt; for (const v of list) {
      const c = (r.vents + v.shift) % (v.rest + v.on) - v.rest; if (c < 0) continue; for (let i = 0; i < 5; i++) matter.add((v.at[0] + jitter(v.r)) * S, (v.at[1] + .3) * S, (v.at[2] + jitter(v.r)) * S, M.steam, jitter(.7) * S, (8 + Math.random() * 3) * S, jitter(.7) * S, 170);
      if (Math.hypot(t.x - v.at[0], t.z - v.at[2]) < v.r + .3 && t.y - v.at[1] < 1.3 && t.y > v.at[1] && b.linvel().y < v.up * .6) { const q = b.linvel(); b.setLinvel({ x: q.x, y: v.up, z: q.z }, true); r.air = 9; }
    }
  }

  // ---------- перелёт ----------
  const soar = (from, to) => { const far = Math.hypot(to[0] - from[0], to[2] - from[2]); return { t: 0, T: clamp(2.6 + far / 60, 3.2, 6.4), from, to, up: Math.max(16, Math.abs(to[1] - from[1]) * .6 + far * .16) }; };
  function fly(dt) {
    const f = r.flight, b = ball(); f.t += dt; const k = Math.min(1, f.t / f.T), e = k * k * (3 - 2 * k) * .5 + k * .5, q = [0, 1, 2].map(i => f.from[i] + (f.to[i] - f.from[i]) * e); q[1] += f.up * 4 * e * (1 - e); const o = f.last || q; f.last = q;
    b.setTranslation({ x: q[0], y: q[1], z: q[2] }, true); b.setLinvel({ x: (q[0] - o[0]) / dt * .02, y: 0, z: (q[2] - o[2]) / dt * .02 }, true); b.setAngvel({ x: 0, y: 0, z: -6 }, true); if (k > .42 && !f.lit) { f.lit = true; const L = me.parts[me.part + 1].L; me.lit = L.id; draw.setLight(L.light); screen.land(L.name); } if (k >= 1) { me.state = 'play'; put(f.to); r.flight = null; pass(false); }
  }
  me.storm = () => me.state === 'flight' ? .8 : Math.max((r.gust || 0) * .9, boost * .3); // насколько громко свистит ветер
  me.launch = () => { // взлетели: назад уже не перемотать, вся пройденная земля падает кусок за куском, от площадки под нами к началу, и до посадки успевает
    if (me.state !== 'play' || !me.parts[me.part + 1]) return; const t = at(), next = me.parts[me.part + 1]; r.flight = soar([t.x, t.y, t.z], next.entry); me.state = 'flight'; me.fresh = true; const cells = me.parts.filter(p => p.land === part().land).reverse().flatMap(p => p.cells), pause = Math.min(.3, (r.flight.T - 1.2) / cells.length); cells.forEach((c, i) => falling.push({ cell: c, wait: .7 + i * pause })); spawnSoon(next); screen.hint(I18N.t('Летим: {0}', next.L.name), 3500); bus.emit('shot', { x: t.x, y: t.y, z: t.z, power: 12, quest: true }); };
  bus.on('shot', e => { if (me.on && !e.quest && part().gun) { me.launch(); } });
  const spawnSoon = p => { if (!p.fills.length) spawn(p); };

  // ---------- двери, находки, обвал ----------
  const lacking = d => !d ? [] : d.keys ? KEYS.filter(k => !me.keys.includes(k)) : me.keys.includes(d.key) ? [] : [d.key];
  function pass(shut = true) { // шар вошёл в следующий отрезок: дверь закрылась, прошлое стоит до перелёта: ломать землю на ходу дорого, игра дёргалась
    if (lacking(part().door).length) return me.fail(I18N.t('Сначала найдите ключ')); const old = part(), next = me.parts[me.part + 1]; if (shut) dig.edit(shutter(next));
    for (const q of old.take) if (!has(q) && ['element', 'skill'].includes(THINGS[q.what].kind)) gain(q); // проскочил мимо нужного: оно всё равно с шаром, иначе дальше не пройти
    drop(old.id); start(me.part + 1); dig.forget(); r.floor = 0; me.fresh = true; if (next.L === old.L) bus.emit('press', { x: next.entry[0], y: next.entry[1], z: next.entry[2] });
  }
  function crumble(dt) { // пройденные куски падают один за другим
    for (let i = falling.length - 1; i >= 0; i--) { const f = falling[i]; f.wait -= dt; if (f.wait > 0) continue; falling.splice(i, 1); const [cx, cz] = f.cell; draw.tumble(cx * CELL, cz * CELL); bus.emit('fall', { x: (cx + .5) * CELL, y: part().floor, z: (cz + .5) * CELL }); wipe(land.map, land.size, f.cell); draw.bare(cx * CELL, cz * CELL); bodies.lose(cx * CELL, cz * CELL, CELL); }
  }
  function door(t) {
    const d = part().door; if (!d || r.open) return; const [x0, x1, y0, y1, z0, z1] = d.box; if (t.x < x0 - 2.6 || t.x > x1 + 2.6 || t.z < z0 - 1.5 || t.z > z1 + 2.5) { r.asked = false; return; }
    const lack = lacking(d); if (lack.length) { if (!r.asked) screen.hint(I18N.t('Дверь заперта. Нужен {0}', I18N.lower(THINGS[lack[0]].name)), 4000); r.asked = true; return; }
    const list = []; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) list.push([x, y, z, 0]); dig.edit(list); r.open = true; screen.hint(d.keys ? I18N.t('Все пять ключей подошли!') : I18N.t('{0} подошёл, дверь открыта', THINGS[d.key].name), 4000); bus.emit('goal', { x: x0 + .5, y: y0 + 1, z: (z0 + z1 + 1) / 2 });
  }
  const has = t => ({ gem: () => me.gems.includes(t.id), key: () => me.keys.includes(t.what), element: () => me.tools.includes(t.what), skill: () => me.skills[t.what] > t.before, end: () => !!me.done })[THINGS[t.what].kind]();
  function gain(q) { const thing = THINGS[q.what]; if (thing.kind === 'element') { me.tools = [...me.tools, q.what]; me.onTools(q.what); } else me.skills = { ...me.skills, [q.what]: Math.min(SPEED.length - 1, me.skills[q.what] + 1) }; screen.news(q.what, thing, thing.about); }
  function pick(t) {
    for (const q of part().take) {
      if (has(q) || Math.hypot(t.x - q.at[0], (t.y - q.at[1]) * .8, t.z - q.at[2]) > 1.35) continue; const thing = THINGS[q.what]; bus.emit('goal', { x: q.at[0], y: q.at[1], z: q.at[2], small: thing.kind === 'gem' });
      if (thing.kind === 'end') { finish(q); return; } if (thing.kind === 'gem') { me.gems = [...me.gems, q.id]; screen.hint(I18N.t('Кристалл! Уже {0} из {1}', me.gems.length, me.total), 2600); } else if (thing.kind === 'key') { me.keys = [...me.keys, q.what]; screen.news(q.what, thing, I18N.t('Лежит в сумке и откроет дверь этой земли')); }
      else gain(q); screen.quest(me.info()); onSave({ ...keepsake(), part: me.part });
    }
  }
  function finish(q) { me.done = true; me.state = 'done'; const p = questPoints(me, me.total); bus.emit('win', { x: q.at[0], y: q.at[1], z: q.at[2], points: p }); for (const c of part().cells) falling.push({ cell: c, wait: 1e9 }); me.onWin({ points: p, time: me.time, backs: me.backs, gems: me.gems.length, all: me.total }); }

  // ---------- огонь по колючкам и ледяным стенкам, камни ----------
  const near6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  me.scorch = (id, hit, dt) => { if (!me.on || id !== 'fire' || !hit.block) return; const b = BURNS[hit.kind]; if (!b || hit.kind === INK.LAKEICE && hit.block[1] < part().floor) return; const k = hit.block.join(), h = r.heat.find(q => q[0] === k); if (h) { h[1] += dt; if (h[1] > b.heat) light(hit.block, hit.kind); } else r.heat = [...r.heat, [k, dt]]; };
  const light = (p, kind) => { const k = p.join(); if (!r.fire.some(f => f.k === k)) r.fire = [...r.fire, { k, p, kind, t: 0 }]; };
  function burning(dt) {
    if (!r.fire.length) return; const out = [], keep = [], was = r.fire, low = part().floor; for (const f of was) {
      const b = BURNS[f.kind], t = f.t + dt; if (land.at(...f.p) !== f.kind) continue; const c = f.p.map(v => v + .5); if (f.kind === INK.BRAMBLE && Math.random() < .7) matter.add((c[0] + jitter(1)) * S, (c[1] + jitter(1)) * S, (c[2] + jitter(1)) * S, M.smoke, jitter(.8) * S, 2.6 * S, jitter(.8) * S, 1200);
      if (b.spread && f.t <= b.spread && t > b.spread) for (const n of near6) { const q = f.p.map((v, i) => v + n[i]); if (q[1] >= low && land.at(...q) === f.kind) light(q, f.kind); }
      if (t > b.gone) { out.push([...f.p, 0]); for (let i = 0; i < (f.kind === INK.LAKEICE ? 2 * S ** 3 : 6); i++) matter.add((f.p[0] + Math.random()) * S, (f.p[1] + Math.random()) * S, (f.p[2] + Math.random()) * S, f.kind === INK.LAKEICE ? M.water : M.smoke, jitter(1) * S, jitter(1) * S, jitter(1) * S, f.kind === INK.LAKEICE ? 6 : 900); } else keep.push({ ...f, t });
    } r.fire = [...keep, ...r.fire.filter(f => !was.includes(f))]; if (out.length) dig.edit(out);
  }
  function tiles(dt, t) { // плиты моста: коснулся, дрожит, падает
    const y = Math.floor(t.y - .9); if (r.on) for (const a of [-.3, .3]) { const x = Math.floor(t.x + a); if (land.at(x, y, Math.floor(t.z)) === INK.CRUMBLE && !r.crumb.some(c => c[0] === x)) r.crumb = [...r.crumb, [x, y, Math.floor(part().entry[2]), 0]]; }
    if (!r.crumb.length) return; const out = [], keep = []; for (const [x, h, z, a] of r.crumb) if (a >= 0 && a + dt > .7) { for (const c of [-1, 0, 1]) { out.push([x, h, z + c, 0]); for (let i = 0; i < 10; i++) matter.add((x + Math.random()) * S, (h + Math.random()) * S, (z + c + Math.random()) * S, M.rock, 0, -1 * S, 0, 20); } keep.push([x, h, z, -1]); } else keep.push([x, h, z, a < 0 ? a : a + dt]); r.crumb = keep; if (out.length) dig.edit(out);
  }
  function drip(dt, t) { // сосулька сначала крошится, потом падает: на полном ходу проскочишь, а кто остановился раньше, тот цел
    for (const [x, y, z] of part().icicles) { let q = r.icicles.find(a => a[0] === x); if (!q) { if (Math.abs(x - t.x) > 2.6) continue; q = [x, 0]; } const was = q[1], now = was + dt; r.icicles = [...r.icicles.filter(a => a[0] !== x), [x, now]]; if (was < .45) for (let i = 0; i < 2; i++) matter.add((x + jitter(1)) * S, (y - .7) * S, (z + jitter(3)) * S, M.ice, 0, -2 * S, 0, -8); if (was < .45 && now >= .45) for (const o of bodies.list) if (o && o.icicle === x && o.pinned) bodies.free(o); }
  }
  const dry = (id, p) => ['water', 'sand', 'powder'].includes(id) && [0, 2].some(i => { const v = (i ? p.z : p.x) - matter.origin[i]; return v < 1.05 || v > CELL - 1.3; }); // за краем окна физики струя не родится: запас не тратим
  me.may = (id, p, dt, use) => { // достаёт ли элемент и осталось ли его
    if (me.state !== 'play') return false; if (use) look.idle = 0; const t = at(); if (!p || Math.hypot(p.x - t.x, p.y - t.y, p.z - t.z) > REACH || dry(id, p)) { if (use) screen.hint(I18N.t('Слишком далеко: подкатите шар ближе'), 1800); return false; } const full = FULL[id]; if (!full) return true; const c = r.charge[id] ?? 1; if (c <= 0 || r.dry === id) { r.dry = id; if (use && !screen.hinting()) screen.hint(I18N.t('{0}: запас кончился, отпустите кнопку', THINGS[id].name), 1800); return false; } if (use) { r.charge[id] = Math.max(0, c - dt / full); r.spent = id; } return true;
  };
  me.placed = o => { o.part = me.part; r.stones = [...r.stones, o.slot]; if (r.stones.length > 4) { const s = r.stones[0], q = bodies.list[s]; r.stones = r.stones.slice(1); if (q && q.kind === 'stone') bodies.remove(q); } };
  function refill(dt, using) { for (const k of [...me.tools, 'hover']) { if (using === k) continue; const c = r.charge[k] ?? 1; if (k !== 'hover' || r.air < .1) r.charge[k] = Math.min(1, c + dt / REFILL * (k === 'hover' ? 4 : 1)); if (r.dry === k && r.charge[k] > .12) r.dry = ''; } }

  // ---------- ошибка: время идёт назад само ----------
  me.fail = why => { if (me.state !== 'play' || me.back) return; me.backs++; me.back = { why, t: 0 }; screen.oops(why); bus.emit('oops', {}); };
  me.returned = ok => { me.back = null; boost = 0; trail = []; r.hot = 0; r.sink = 0; ready = clock; screen.oops(''); if (!ok) me.again(true); screen.quest(me.info()); };
  bus.on('hit', e => { if (me.on && me.state === 'play' && e.power > 6.5 && (e.a === 'ball' && e.b === 'ice' || e.a === 'ice' && e.b === 'ball') && part().icicles.length) me.fail(I18N.t('Сосулька попала в шар')); });
  bus.on('blast', e => { if (!me.on || me.state !== 'play') return; const t = at(); if (Math.hypot(t.x - e.x, t.y - e.y, t.z - e.z) < 3.4) me.fail(I18N.t('Шар стоял слишком близко к бочке')); });

  // ---------- шаг ----------
  me.step = dt => { // после шага физики
    if (!me.on) return; clock += dt; if (me.state !== 'done') me.time += dt; crumble(dt); if (me.state !== 'play') { if (r.flight && r.flight.t > .4 && !r.flight.left) { r.flight.left = true; } hud(dt); return; }
    const p = part(), t = at(), next = me.parts[me.part + 1]; settle(false); if (boost > .1 && Math.floor(clock * 24) !== Math.floor((clock - dt) * 24)) trail.push([t.x, t.y, t.z, clock]); while (trail.length && clock - trail[0][3] > .5) trail.shift(); const using = r.spent; r.spent = ''; refill(dt, using);
    if (r.on && r.on.kind === T.MAGMA || matter.touch.burn > 5) { r.hot += dt; if (r.hot > .14) return me.fail(p.chase && p.chase.kind === 'lava' && r.hunt ? I18N.t('Лава догнала шар') : I18N.t('Шар сгорел в лаве')); } else r.hot = Math.max(0, r.hot - dt);
    if (t.y < Math.min(p.low, floorNear(t) - 5)) return me.fail(I18N.t('Шар упал вниз'));
    rides.step(dt, { p, r, t, pace: SPEED[Math.min(me.skills.speed, SPEED.length - 1)], fail: me.fail }); if (me.back) return; door(t); pick(t); if (me.state !== 'play') return; burning(dt); if (p.room === 'escape') tiles(dt, t); if (p.icicles.length) drip(dt, t);
    if (p.port && r.on && Math.hypot(t.x - p.port.at[0], t.z - p.port.at[1]) < p.port.r) return me.launch();
    if (next && !next.first && t.x > next.org[0] + 2.1 && t.y > next.floor - 1 && Math.abs(t.z - next.entry[2]) < 3) return pass(true); if (next && !spawned.has(next.id) && Math.hypot(next.entry[0] - t.x, next.entry[2] - t.z) < 26 && !next.first) spawnSoon(next); if (next && !next.first && !spawned.has(next.id) && t.x > next.org[0] - 1.2) spawn(next);
    r.firm = r.on && r.on.mid && !r.mud && !r.on.body && r.on.kind !== T.MAGMA && r.on.kind !== INK.CRUMBLE && r.on.kind !== INK.VENT && Math.hypot(ball().linvel().x, ball().linvel().z) < speed() * 1.2 ? r.firm + dt : 0; hud(dt);
  };
  bus.on('hunt', e => { if (me.on) screen.hint(e.kind === 'boulder' ? I18N.t('Валун сорвался! Не останавливайтесь') : I18N.t('Пол плавится! Вперёд, не останавливайтесь'), 3200); }); me.noise = () => me.on && me.state === 'play' ? rides.noise({ p: part(), r, t: at() }) : null;
  const floorNear = t => { const p = part(); return p.out === undefined ? p.floor : Math.min(p.floor, p.out); };
  function hud(dt) { ready += dt; if (Math.floor(clock * 4) !== Math.floor((clock - dt) * 4)) screen.quest(me.info()); }
  me.info = () => ({ id: part().L.id, land: part().L.name, part: me.part, parts: me.parts.length, time: me.time, backs: me.backs, keys: me.keys, skills: me.skills, gems: me.gems.length, all: me.total, charge: Object.fromEntries(me.tools.map(k => [k, r.charge[k] ?? 1])), hover: r.charge.hover ?? 1, boost });

  // ---------- взгляд ----------
  function follow(seconds, jump) { const t = bodies.ball.s1 ? bodies.ball.s1.t : at(), f = r.flight, d = f ? 24 : look.dist * (1 + boost * .22) * (r.hunt && r.hunt.on ? 1.35 : r.toss || r.stream > 0 ? 1.2 : 1); // на скорости видно дальше
    camera.goal.dist = jump ? d : camera.goal.dist + (d - camera.goal.dist) * (1 - Math.exp(-seconds * 3)); camera.look({ x: t.x, y: t.y + .5, z: t.z }); if (jump) Object.assign(camera.target, camera.goal); }
  const swing = d => { camera.goal.yaw += d; look.base += d; look.idle = 0; }; // игрок сам повернул взгляд: клавиши поворачиваются вместе с ним
  me.turned = (dx, dy) => { const y = camera.goal.yaw; camera.turn(dx, dy); look.base += camera.goal.yaw - y; look.idle = 0; }; me.zoom = k => { look.dist = clamp(look.dist * k, 5, 20); };
  me.view = seconds => { // камера едет сзади и сама доворачивает за шаром, если её не трогают мышью. Пока держат те же клавиши, шар катится в ту же сторону
    if (!me.on) return; look.idle += seconds; const v = ball().linvel(), h = Math.hypot(v.x, v.z), f = r.flight; if (me.spin) swing(me.spin * 2.1 * seconds);
    const way = f ? f.t > f.T * .55 ? [1, 0] : [f.to[0] - f.from[0], f.to[2] - f.from[2]] : h > 1 && look.idle > 1.1 && me.want[1] >= 0 && (me.want[0] || me.want[1] || rides.busy(r)) ? [v.x, v.z] : null; if (way) { const to = Math.atan2(-way[0], -way[1]), d = Math.atan2(Math.sin(to - camera.goal.yaw), Math.cos(to - camera.goal.yaw)); camera.goal.yaw += d * (1 - Math.exp(-seconds * (f ? 1.6 : 1.7 * Math.min(1, h / 3)))); }
    follow(seconds);
  };

  me.faded = (x, y, z) => { // стена между глазом и шаром тает: курсор её тоже не замечает. Та же мера, что в картинке
    const t = at(), e = camera.eye, v = [t.x - e[0], t.y - e[1], t.z - e[2]], c = [x + .5 - e[0], y + .5 - e[1], z + .5 - e[2]], k = (c[0] * v[0] + c[1] * v[1] + c[2] * v[2]) / (v[0] ** 2 + v[1] ** 2 + v[2] ** 2); return y + 1 > t.y - .4 && k > 0 && k < .95 && Math.hypot(...c.map((q, i) => q - v[i] * k)) < 1.55;
  };

  // ---------- значки в мире ----------
  me.marks = (put, now) => {
    if (!me.on) return; const t = at(), a = now / 700, spin = (p, shape, k, c, at2) => { const s = Math.sin(a), q = Math.cos(a), bob = Math.sin(now / 420) * .1; for (const [x, y, z] of shape) put(at2[0] + (x * q + z * s) * k, at2[1] + y * k + bob, at2[2] + (z * q - x * s) * k, k * .52, c); };
    for (const p of [part(), me.parts[me.part + 1]]) { if (!p) continue; for (const q of p.take) if (!has(q)) { const th = THINGS[q.what], far = Math.hypot(q.at[0] - t.x, q.at[2] - t.z); if (far < 30) spin(p, SHAPES[th.kind], th.kind === 'gem' ? .12 : .15, th.color, q.at); if (th.kind === 'key' || th.kind === 'end') for (let i = 0; i < 16; i++) { const f = (i + now / 700) % 16; put(q.at[0], q.at[1] + 1 + f * .6, q.at[2], .075 * (1 - f / 18), [...th.color.slice(0, 3), .85 * (1 - f / 16)]); } } } // над ключом столб искр: его видно через весь лабиринт
    for (const [i, [x, y, z, b]] of trail.entries()) { const f = 1 - (clock - b) / .5, w = .3 + boost * .7; if (f > 0) for (const c of [0, 1]) put(x + (hash(i + c * 7, 3) - .5) * .9, y - .45 + hash(i, c + 5) * .8, z + (hash(c + i * 3, 9) - .5) * .9, .085 * f * w, [1, .74 + .24 * f, .3 + .5 * boost * f, .85 * f]); } // след за разогнавшимся шаром
    const p = part(); rides.marks(put, now, p, t); if (p.port) for (let i = 0; i < 14; i++) { const w = i / 14 * 6.283 + a, f = (now / 900 + i / 14) % 1; put(p.port.at[0] + Math.cos(w) * 1.5, p.floor + f * 2.4, p.port.at[1] + Math.sin(w) * 1.5, .06 * (1 - f) + .02, [.45, .9, 1, .9 * (1 - f)]); }
    if (p.wind && (r.gust || r.warn)) for (let i = 0; i < 30; i++) { const f = (now / (r.gust ? 420 : 1100) + hash(i, 3)) % 1, x = p.org[0] + 2 + hash(i, 5) * 12; put(x, p.floor + .3 + hash(i, 9) * 2.6, p.org[2] + 1 + f * 14, r.gust ? .05 : .025, [1, .9, .66, .75 * Math.sin(f * 3.14)]); }
  };

  // ---------- для перемотки ----------
  me.meta = () => ({ part: me.part, state: me.state === 'flight' ? 'play' : me.state, tools: me.tools, skills: me.skills, keys: me.keys, gems: me.gems, r: { ...r, charge: { ...r.charge }, on: null, flight: null }, safe: me.state === 'play' && r.firm > .3 && !me.back && !rides.busy(r), fresh: me.fresh });
  me.setMeta = m => { if (!m) return; Object.assign(me, { part: m.part, tools: m.tools, skills: m.skills, keys: m.keys, gems: m.gems }); r = { ...m.r, charge: { ...m.r.charge } }; me.onTools(); };
  me.onTools = () => { }; me.onWin = () => { };
  return me;
}
// Находки рисуются кубиками: место в долях, y вверх
const SHAPES = {
  key: [[0, 3, 0], [-1, 2, 0], [1, 2, 0], [0, 1, 0], [0, 0, 0], [0, -1, 0], [0, -2, 0], [1, -2, 0], [0, -3, 0], [1, -3, 0]].map(p => p.map(v => v * 1.02)), element: [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0, 2, 0]],
  skill: [[0, 2, 0], [-1, 1, 0], [0, 1, 0], [1, 1, 0], [0, 0, 0], [0, -1, 0], [0, -2, 0]], gem: [[0, 1.6, 0], [0, 0, 0], [1, .4, 0], [-1, .4, 0], [0, .4, 1], [0, .4, -1], [0, -1.4, 0]], end: [[0, 2, 0], [0, 1, 0], [-2, 1, 0], [-1, 1, 0], [1, 1, 0], [2, 1, 0], [-1, 0, 0], [0, 0, 0], [1, 0, 0], [-1, -1, 0], [1, -1, 0], [-2, -2, 0], [2, -2, 0]]
};
