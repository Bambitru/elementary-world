// Крупные предметы: положения, удары и столкновения считает Rapier, сколы, тепло и связь с веществами считаем здесь.
// Каждый предмет это куб из мелких кубиков (vox) со своей температурой в каждом (T). Длины в блоках
import { DT, G } from '../config.js';
import { KINDS, ROCK, flashOf, paintOf, warmUp, wickOf } from '../objects.js';
import { SKINS, skinIndex } from '../skins.js';
import { M } from '../materials.js';
import { P as INK } from '../world/paint.js';
import { SIPS, sipAt } from './wgsl/sponge.js';
import { boxesOf } from './boxes.js';
import { T as LAND } from '../stages.js';
import { cross, jitter, mixPose, norm3, qconj, qmul, hash3 } from '../math.js';

const KIND_ID = Object.keys(KINDS), AIR = 20, SIX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], ZERO = { x: 0, y: 0, z: 0 };
const ANY = 0xffffffff, HEAVY = 0x0001ffff, LAKE = 0x00020002; // гладь озёр держит только лёгкое: тяжёлое её не замечает и тонет до дна
const DRY = [0, 0, 0, 0, 0, 0], poseOf = o => ({ t: { ...o.rb.translation() }, q: { ...o.rb.rotation() } });

export function createBodies({ RAPIER, cfg, spit, bus }) {
  const { S, SUB, VB, BX, BY, BZ, MAXB, VSLOT } = cfg, S3 = S ** 3;
  let world = null, events = null, byCollider = new Map(), frame = 0, tick = DT;
  const me = { // newborn: места новых предметов, на видеокарте там ещё записаны силы прежних
    list: new Array(MAXB).fill(null), ball: null, held: null, newborn: [], get world() { return world; },
    origin: [0, 0, 0], pull: G, // начало окна физики: видеокарта считает от него; pull: притяжение, на Луне слабое
    skin: SKINS[0], // наряд шара
    buried: () => false, // засыпан ли шар: это знает игра
    lead: null, // показ записи: lead(o) говорит, где предмет должен быть в конце шага: [x, y, z, поворот], или null
  }, gone = [], near = new Map(); let puff = null, land = null, soon = []; // near: куски земли, которые сейчас есть у Rapier; soon: понадобятся скоро, строим по одному за шаг

  // ---------- появление и форма ----------
  const freeSlot = () => me.list.findIndex(o => !o);
  function whole(K, dim, round) { // какие кубики есть у целого предмета
    const vox = new Uint8Array(dim ** 3).fill(1); if (K.shape) for (let k = 0, c = 0; c < dim; c++) for (let b = 0; b < dim; b++) for (let a = 0; a < dim; a++, k++) vox[k] = K.shape(a, b, c, dim) ? 1 : 0;
    if (round) { const r = dim / 2; for (let k = 0, c = 0; c < dim; c++) for (let b = 0; b < dim; b++) for (let a = 0; a < dim; a++, k++) vox[k] = Math.hypot(a + .5 - r, b + .5 - r, c + .5 - r) <= r ? 1 : 0; } return vox;
  }
  function make(kind, x, y, z, { vox, rot, pinned = false, together = '', back = false, T = KINDS[kind].born ?? AIR } = {}) { // pinned: приколот к месту, пока цел; together: если тронуть один, остальные рядом треснут ('crack') или упадут ('fall'), а сцепленные льдом держатся друг за друга ('frozen'); back: упав с острова, вернётся на место; T: температура
    const slot = freeSlot(); if (slot < 0) return null; const K = KINDS[kind], isBall = kind === 'ball', round = isBall || !!K.round, dim = round ? 3 * S : VB, D = RAPIER.RigidBodyDesc; // шар: полтора блока в поперечнике
    const d = (K.fixed ? D.kinematicPositionBased() : pinned ? D.fixed() : D.dynamic()).setTranslation(x, y, z).setCanSleep(true).setCcdEnabled(true).setLinearDamping(.05).setAngularDamping(round ? .02 : .25); if (rot) d.setRotation(rot);
    const o = { rb: world.createRigidBody(d), kind, K, slot, dim, isBall, round, vox: vox || whole(K, dim, round), T: new Float32Array(dim ** 3).fill(T), avgT: T, hot: false, dirty: true, wet: 0, age: 0, now: null, mean: null, used: [], shared: false, fixed: !!K.fixed, pinned, together, back: back && [x, y, z], on: false, fuse: 0, laid: 0 /* сколько секунд фитилю гореть, если бочку поставил игрок */, wick: '', force: null };  if (K.soaks) { o.sip = [0, 0, 0]; o.damp = o.wring = 0; }
    o.full = many(o); o.p0 = o.rb.translation(); o.q0 = o.rb.rotation(); me.list[slot] = o; me.newborn.push(slot); if (isBall) me.ball = o; shape(o); return o;
  }
  function shape(o) { // форма столкновений по уцелевшим кубикам
    while (o.rb.numColliders() > 0) { const c = o.rb.collider(0); byCollider.delete(c.handle); world.removeCollider(c, true); }
    const n = o.dim, C = RAPIER.ColliderDesc, forms = o.round ? [C.ball(.75)] : boxesOf(n, n, n, (x, y, z) => o.vox[x + n * (y + n * z)]).map(b => box(b, 1 / n, -.5));
    for (const d of forms) { d.setCollisionGroups(o.K.rho > 1 ? HEAVY : ANY).setDensity(rhoOf(o) * S3).setFriction(o.K.friction).setRestitution(o.K.bounce).setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(60 * S3); byCollider.set(world.createCollider(d, o.rb).handle, o); }
    o.mass = o.fixed || o.pinned ? 1e9 : o.rb.mass() || 1; o.dirty = true; // для видеокарты неподвижное неподъёмно
  }
  // ---------- губка ----------
  const DRINKS = [M.water, M.brine, M.oil], WEIGH = [1, 1.08, .8], held = o => o.sip ? o.sip[0] + o.sip[1] + o.sip[2] : 0, rhoOf = o => o.sip ? (o.K.rho + o.sip.reduce((a, v, i) => a + v * WEIGH[i], 0)) : o.K.rho; let row = []; // row: какая губка под каким номером у видеокарты
  function soaked(o) { // выпила или отдала: другой вес и цвет
    for (let i = 0; i < o.rb.numColliders(); i++) o.rb.collider(i).setDensity(rhoOf(o) * S3); o.rb.recomputeMassPropertiesFromColliders(); if (!o.pinned) o.mass = o.rb.mass() || 1; const d = Math.min(5, Math.ceil(held(o) / o.K.soaks * 5 - .1)); if (d !== o.damp) { o.damp = Math.max(0, d); o.dirty = true; }
  }
  function drink(R) { row.forEach((o, i) => { if (!o || me.list[o.slot] !== o) return; let got = 0; o.sip = o.sip.map((v, k) => { const n = R[sipAt(i * 3 + k)] / 8 / S3; got += n; return v + n; }); if (!got) return; const l = held(o); if (l > o.K.soaks) o.sip = o.sip.map(v => v * o.K.soaks / l); soaked(o); if (l > 2) /* раньше «губка напилась» врала бы: плиту она ещё не продавит */ bus.emit('change', { id: 'sponge-drink', ...o.p0 }); }); }
  function wring(o, { x, y, z } = o.rb.translation()) { // выжать: всё выпитое выплёскивается вокруг
    const l = held(o); if (l < .02) return 0; o.sip.forEach((v, k) => { for (let n = Math.round(v * 8 * S3); n > 0; n--) { const a = Math.random() * Math.PI * 2, r = .35 + Math.random() * .75; spit((x + Math.cos(a) * r) * S, (y + .62 + Math.random() * 1.1) * S, (z + Math.sin(a) * r) * S, DRINKS[k], Math.cos(a) * 1.6 * S, .8 * S, Math.sin(a) * 1.6 * S, AIR); } });
    o.sip = [0, 0, 0]; o.wring = 100; soaked(o); bus.emit('splash', { x, y, z, power: 4 * l }); bus.emit('change', { id: 'sponge-wring', x, y, z }); return 1;
  }
  function dry(o) { // мокрая губка не горит: жар уходит на пар. Масло не вода, с ним горит ещё как
    if (o.sip[2] > o.sip[0] + o.sip[1] || held(o) < .02) return; o.sip = [...o.sip]; /* прежний список хранит снимок перемотки */ let extra = 0; for (let k = 0; k < o.T.length; k++) if (o.vox[k] && o.T[k] > 95) { extra += o.T[k] - 95; o.T[k] = 95; } if (!extra) return;
    const was = o.sip[0] + o.sip[1], out = Math.min(was, extra * 5e-6 * (4096 / (VB ** 3) / 8)), k = (was - out) / was, t = o.rb.translation(); o.steam = (o.steam || 0) + out * 8 * S3; for (; o.steam >= 1; o.steam--) spit((t.x + jitter(.8)) * S, (t.y + .7) * S, (t.z + jitter(.8)) * S, M.steam, 0, 2 * S, 0, 135); o.sip[0] *= k; o.sip[1] *= k; if (was - out < .02) { o.sip[0] = o.sip[1] = 0; bus.emit('change', { id: 'sponge-dry', ...o.p0 }); } soaked(o);
  }
  me.thirsty = () => { row = me.list.filter(o => o && o.sip).slice(0, SIPS); let n = 0; for (const o of row) { if (o.wring > 0) o.wring--; if (thirst(o)) n++; } return n; }; const thirst = o => o.wring > 0 || o.fire > 6 ? 0 : Math.max(0, o.K.soaks - .02 - held(o)); // сколько губок хотят пить
  const many = o => o.vox.reduce((a, v) => a + v, 0);
  function free(o) { if (!o.pinned) return; o.pinned = false; const how = o.together; o.together = ''; if (how === 'frozen') hang(); else if (how) collapse(o, how); o.rb.setBodyType(RAPIER.RigidBodyType.Dynamic, true); o.mass = o.rb.mass() || 1; o.age = 0; o.used = []; o.now = o.mean = null; me.newborn.push(o.slot); } // отколоть от места
  function move(o, [x, y, z], q) { o.rb.setNextKinematicTranslation({ x, y, z }); if (q) o.rb.setNextKinematicRotation(q); }
  function slick(o, on) { if (!!o.slick === on || me.list[o.slot] !== o) return; o.slick = on; for (let i = 0; i < o.rb.numColliders(); i++) { const c = o.rb.collider(i); c.setFriction(on ? .05 : o.K.friction); c.setFrictionCombineRule(on ? RAPIER.CoefficientCombineRule.Min : RAPIER.CoefficientCombineRule.Average); } } // под магнитом железо скользит, а не цепляется
  function dress(s) { me.skin = s; }
  function paint(o, on) { if (o.on !== on) { o.on = on; o.dirty = true; } }
  me.charge = live => { for (const o of me.list) if (o && (o.K.wire || o.K.fuse)) { const on = live[o.slot] > 2; if (o.K.wire) { if (on && !o.on) { const t = o.rb.translation(); bus.emit('change', { id: 'iron-live', x: t.x, y: t.y, z: t.z }); } paint(o, on); } else if (on && !o.fuse) o.fuse = .45; } }; // ток: железо светится, бочка загорается
  me.gravity = g => { me.pull = g; if (world) world.gravity = { x: 0, y: -g, z: 0 }; };
  const box = ([a, b, c, d, e, f], k, shift) => RAPIER.ColliderDesc.cuboid((d - a) * k / 2, (e - b) * k / 2, (f - c) * k / 2).setTranslation((a + d) * k / 2 + shift, (b + e) * k / 2 + shift, (c + f) * k / 2 + shift);
  function kill(o) { for (let i = 0; i < o.rb.numColliders(); i++) byCollider.delete(o.rb.collider(i).handle); world.removeRigidBody(o.rb); me.list[o.slot] = null; if (me.held === o) me.held = null; gone.push(o.slot); }
  const own = o => { if (o.shared) { o.vox = o.vox.slice(); o.T = o.T.slice(); o.shared = false; } }; // снимок перемотки хранит старые массивы, меняем копию
  const local = (o, p) => { const t = o.rb.translation(); return qmul(qconj(o.rb.rotation()), [p.x - t.x, p.y - t.y, p.z - t.z]); };
  const each = (n, fn) => { for (let k = 0, z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, k++) fn((x + .5) / n - .5, (y + .5) / n - .5, (z + .5) / n - .5, k); };

  // Отколоть кубики, для которых test верен. Отпавшие части становятся отдельными предметами, мелочь рассыпается
  const crumbler = (o, { push = [0, 0, 0], matter, temp, dust = 0 } = {}) => { // куда летит крошка от этого предмета
    const t = o.rb.translation(), q = o.rb.rotation(), v = o.rb.linvel(), w = o.rb.angvel(); return (k, x, y, z) => {
      if (dust && Math.random() < dust) return; const r = qmul(q, [x, y, z]), a = [v.x + w.y * r[2] - w.z * r[1], v.y + w.z * r[0] - w.x * r[2], v.z + w.x * r[1] - w.y * r[0]];
      spit((t.x + r[0]) * S, (t.y + r[1]) * S, (t.z + r[2]) * S, matter ?? o.K.crumb, (a[0] + jitter(2.2) + push[0]) * S, (a[1] + jitter(2.2) + push[1]) * S, (a[2] + jitter(2.2) + push[2]) * S, temp ?? o.T[k]);
    };
  };
  function pieces(o) { // какие куски предмета ещё держатся вместе
    const n = o.dim, seen = new Int32Array(n ** 3).fill(-1), parts = [];
    for (let s = 0; s < seen.length; s++) if (o.vox[s] && seen[s] < 0) {
      const id = parts.length, stack = [s]; let c = 0; seen[s] = id;
      while (stack.length) { const k = stack.pop(), x = k % n, y = (k / n | 0) % n, z = k / (n * n) | 0; c++; for (const d of SIX) { const X = x + d[0], Y = y + d[1], Z = z + d[2]; if (X < 0 || Y < 0 || Z < 0 || X >= n || Y >= n || Z >= n) continue; const m = X + n * (Y + n * Z); if (o.vox[m] && seen[m] < 0) { seen[m] = id; stack.push(m); } } }
      parts.push({ id, c });
    }
    return { seen, parts: parts.sort((a, b) => b.c - a.c) };
  }
  function piece(o, seen, id) { // кусок становится отдельным предметом
    const n = o.dim, t = o.rb.translation(), vox = new Uint8Array(n ** 3); for (let k = 0; k < vox.length; k++) if (seen[k] === id) { vox[k] = 1; o.vox[k] = 0; }
    const c = make(o.kind, t.x, t.y, t.z, { vox, rot: o.rb.rotation() }); c.T.set(o.T); c.hot = o.hot; c.avgT = o.avgT; c.byHand = o.byHand; c.hand = o.hand; c.rb.setLinvel(o.rb.linvel(), true); c.rb.setAngvel(o.rb.angvel(), true);
  }
  const least = (o, dust) => o.dim ** 3 * (dust ? .42 : o.K.scrap || .06), crumble = (o, seen, id, drop) => each(o.dim, (x, y, z, k) => { if (seen[k] === id) { o.vox[k] = 0; drop(k, x, y, z); } }); // после молота мелкие остатки рассыпаются
  function chip(o, test, how = {}) {
    own(o); const drop = crumbler(o, how); let cut = 0; each(o.dim, (x, y, z, k) => { if (o.vox[k] && test(x, y, z, k)) { o.vox[k] = 0; drop(k, x, y, z); cut++; } }); if (!cut) return 0;
    if (frozen(o)) { hang(how, o); return cut; } const { seen, parts } = pieces(o), min = least(o, how.dust);
    parts.forEach((p, i) => { if (p.c < min || i && freeSlot() < 0) crumble(o, seen, p.id, drop); else if (i) piece(o, seen, p.id); });
    if (!o.vox.some(v => v)) kill(o); else { shape(o); if (o.pinned && many(o) < o.full * .75) { free(o); } } return cut;
  }

  // ---------- сцепленный лёд ----------
  // Глыбы держатся друг за друга и за землю, как в иглу: снизу можно прожечь ход, а свод останется. Падает только то, что отрезали от всего
  const frozen = o => o.pinned && o.together === 'frozen' && me.list[o.slot] === o; let hanging = false;
  function grip() { // какие кубики сцепленных глыб держатся: касаются земли или кубика, который держится. [глыба, отметки]
    const all = me.list.filter(o => o && frozen(o)), n = VB, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; if (!all.length) return [];
    const cells = all.map(o => { const t = o.rb.translation(), c = [t.x, t.y, t.z].map(v => Math.round((v - .5) * n)); c.forEach((v, a) => { lo[a] = Math.min(lo[a], v); hi[a] = Math.max(hi[a], v + n); }); return c; }), [W, H, D] = hi.map((v, a) => v - lo[a]), ice = new Uint8Array(W * H * D), firm = new Uint8Array(W * H * D), queue = [];
    const walk = (i, fn) => { const [a, b, c] = cells[i].map((v, k) => v - lo[k]); for (let k = 0, z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, k++) fn(k, a + x + W * (b + y + H * (c + z)), x, y, z); }, rock = (i, x, y, z) => land.at(Math.floor((cells[i][0] + x) / n), Math.floor((cells[i][1] + y) / n), Math.floor((cells[i][2] + z) / n));
    all.forEach((o, i) => walk(i, (k, m, x, y, z) => { if (!o.vox[k]) return; ice[m] = 1; if (!x && rock(i, -1, y, z) || x === n - 1 && rock(i, n, y, z) || !y && rock(i, x, -1, z) || y === n - 1 && rock(i, x, n, z) || !z && rock(i, x, y, -1) || z === n - 1 && rock(i, x, y, n)) { firm[m] = 1; queue.push(m); } }));
    const add = m => { if (ice[m] && !firm[m]) { firm[m] = 1; queue.push(m); } }; while (queue.length) { const m = queue.pop(), x = m % W, y = (m / W | 0) % H, z = m / (W * H) | 0; if (x) add(m - 1); if (x < W - 1) add(m + 1); if (y) add(m - W); if (y < H - 1) add(m + W); if (z) add(m - W * H); if (z < D - 1) add(m + W * H); }
    return all.map((o, i) => { const held = new Uint8Array(n ** 3); walk(i, (k, m) => { held[k] = firm[m]; }); return [o, held]; });
  }
  function hang(how = {}, hit = null) { // hit: у этой глыбы кубиков стало меньше
    if (hanging) return; hanging = true; let again = true; for (let go = 0; again && go < 4; go++) { again = false; for (const [o, held] of grip()) {
      const { seen, parts } = pieces(o), firm = new Set(); for (let k = 0; k < held.length; k++) if (o.vox[k] && held[k]) firm.add(seen[k]); const loose = parts.filter(p => !firm.has(p.id)), tiny = parts.filter(p => firm.has(p.id) && p.c < o.dim ** 3 * .05), stays = parts.length > loose.length + tiny.length;
      if (!loose.length && !tiny.length) { if (o === hit && !go) o.vox.some(v => v) ? shape(o) : kill(o); continue; } own(o); const drop = crumbler(o, how), min = least(o, how.dust); for (const p of tiny) { crumble(o, seen, p.id, drop); again = true; } // за крошку никто не держится
      loose.forEach((p, i) => { if (p.c < min || (stays || i) && freeSlot() < 0) crumble(o, seen, p.id, drop); else if (stays || i) piece(o, seen, p.id); }); if (!o.vox.some(v => v)) kill(o); else { shape(o); if (!stays) free(o); }
    } } hanging = false;
  }
  function collapse(o, how) { // стенка держится вся или рушится вся
    const t = o.rb.translation(); if (how !== 'fall') bus.emit('crack', { x: t.x, y: t.y, z: t.z, power: 70, kind: 'hit', what: o.kind }); for (const c of [...me.list]) { if (!c || c.together !== how || me.list[c.slot] !== c) continue; const q = c.rb.translation(); if (Math.hypot(q.x - t.x, q.y - t.y, q.z - t.z) > 1.5) continue; if (how === 'fall') { free(c); continue; } const n = c.dim; chip(c, (x, y, z) => hash3(x * n | 0, y * n | 0, z * n | 0) < .8, { push: [0, .5, 0], dust: Math.max(.86, c.K.dust || 0) }); }
  }
  const byHand = o => { o.byHand = 12; o.hand = true; }; // предмет двигает рука: шар ему не сдвинуть, см. ниже
  function strike(p, R, dust, force = 1) { // молот бьёт по площади: крошит всё хрупкое рядом с местом удара
    let got = 0, what; for (const o of [...me.list]) {
      if (!o || me.list[o.slot] !== o || o.fixed || o.isBall) continue; const l = local(o, p); if (Math.max(...l.map(Math.abs)) > .5 + R) continue; what ||= o.kind; byHand(o);
      if (o.K.blast) { hurry(o, .12); got++; continue; } if (o.sip && wring(o)) { got++; continue; } if (o.K.breaks > 1e8) { got += knock(o, l, p, force); continue; } const q = o.rb.translation(), n = norm3([q.x - p.x, 0, q.z - p.z]); got += chip(o, (x, y, z) => Math.hypot(x - l[0], y - l[1], z - l[2]) < R + Math.random() * .14, { push: [n[0] * 2.4, 1.6, n[2] * 2.4], dust: Math.max(dust, o.K.dust || 0) });
    }
    if (got) bus.emit('crack', { ...p, power: got, kind: 'hammer', what }); return got;
  }
  function knock(o, l, p, force) { // небьющееся от молота отлетает: в сторону от той грани, по которой попали
    const n = o.dim, lo = [9, 9, 9], hi = [-9, -9, -9]; each(n, (x, y, z, k) => { if (o.vox[k]) [x, y, z].forEach((v, a) => { lo[a] = Math.min(lo[a], v - .5 / n); hi[a] = Math.max(hi[a], v + .5 / n); }); });
    if (l.some((v, a) => v < lo[a] - .1 || v > hi[a] + .1)) return 0; const mid = lo.map((v, a) => (v + hi[a]) / 2), half = lo.map((v, a) => (hi[a] - v) / 2), part = l.map((v, a) => (v - mid[a]) / half[a]), q = o.rb.rotation(), axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(e => qmul(q, e)); let best = 0, score = -1;
    axes.forEach((e, a) => { const v = Math.abs(part[a]) * (Math.abs(e[1]) > .7 ? 0 : 1) + (Math.abs(e[1]) > .7 ? -1 : 0) + (half[a] < .3 ? 2 : 0); if (v > score) { score = v; best = a; } }); // вниз не бьём, тонкое валим поперёк
    const side = e => me.list.some(c => { if (!c || c === o || !c.K.stand) return false; const a = c.rb.translation(), b = o.rb.translation(), v = [a.x - b.x, a.y - b.y, a.z - b.z], along = v[0] * e[0] + v[2] * e[2]; return along > .2 && along < 1.35 && Math.hypot(v[0] - e[0] * along, v[1], v[2] - e[2] * along) < .5; }), fwd = o.K.stand && side(axes[best]), rev = o.K.stand && side(axes[best].map(v => -v));
    const s = fwd !== rev ? fwd ? 1 : -1 : part[best] > .05 ? -1 : 1, d = axes[best].map(v => v * s), // костяшка падает к соседке, а если соседи с обеих сторон, то от места щелчка
      k = o.mass * (half[best] < .3 ? 2.6 : 4.5) * force; o.rb.applyImpulseAtPoint({ x: d[0] * k, y: 0, z: d[2] * k }, half[best] < .3 ? { x: o.rb.translation().x, y: Math.max(p.y, o.rb.translation().y + .25), z: o.rb.translation().z } : o.rb.translation(), true); return 1;
  }
  function blast(p, R, power) { // взрыв: хрупкое рядом крошит, остальное раскидывает, бочки поджигает
    const near = o => { const t = o.rb.translation(), d = [t.x - p.x, t.y - p.y, t.z - p.z]; return { k: 1 - Math.hypot(...d) / (R + .9), n: norm3([d[0], Math.max(d[1], 0) + .35, d[2]]) }; };
    for (const o of [...me.list]) { if (!o || me.list[o.slot] !== o || o.fixed || o.isBall) continue; const { k, n } = near(o); if (k <= 0) continue; if (o.K.blast) { hurry(o, .08 + Math.random() * .14); continue; } if (o.K.breaks > 1e8) continue; const c = local(o, p); chip(o, (x, y, z) => Math.hypot(x - c[0], y - c[1], z - c[2]) < R * (.94 + jitter(.2)), { push: n.map(v => v * power * .6 * k), dust: Math.max(.9, o.K.dust || 0) }); }
    for (const o of me.list) { if (!o || o.fixed || o.pinned) continue; const { k, n } = near(o); if (k <= 0) continue; const v = o.mass * power * k * (o.isBall ? .4 : 1); o.rest = 0; o.tied = false; o.byHand = 0; o.hand = false; /* дальше его несёт взрыв, а не рука */ o.rb.applyImpulse({ x: n[0] * v, y: n[1] * v, z: n[2] * v }, true); }
    for (let i = 0; i < 90; i++) { const a = norm3([jitter(1), jitter(1) + .25, jitter(1)]), r = Math.random() * .6, v = 3 + Math.random() * 6; spit((p.x + a[0] * r) * S, (p.y + a[1] * r) * S, (p.z + a[2] * r) * S, M.smoke, a[0] * v * S, a[1] * v * S, a[2] * v * S, 1250); }
    bus.emit('blast', { x: p.x, y: p.y, z: p.z, R, power });
  }
  const hurry = (o, sec) => { o.fuse = o.fuse > 0 ? Math.min(o.fuse, sec) : sec; }; // удар и соседний взрыв не ждут, пока фитиль догорит
  function light(o) { if (!o.K.fuse || o.fuse > 0) return; o.fuse = o.laid = o.K.fuse.laid; look(o); } // бочку поставил игрок: фитиль уже горит
  function look(o) { const left = o.fuse / o.laid, now = wickOf(left, o.dim).length + ' ' + flashOf(left); if (o.wick !== now) { o.wick = now; o.dirty = true; } } // фитиль укоротился или бочка мерцает: перекрасить
  function smoulder(o, dt) { // фитиль поставленной бочки: искры с кончика. В показе записи она ждёт своего взрыва из записи
    if (me.lead && o.fuse <= dt) return false; o.fuse -= dt; if (o.fuse <= 0) return true; look(o); if (frame % 4) return false;
    const t = o.rb.translation(), r = qmul(o.rb.rotation(), wickOf(o.fuse / o.laid, o.dim).pop().map(v => (v + .5) / o.dim - .5)); spit((t.x + r[0]) * S, (t.y + r[1] + .1) * S, (t.z + r[2]) * S, M.smoke, jitter(1.2) * S, 1.8 * S, jitter(1.2) * S, 1350); return false;
  }
  function burnDown(o, dt) { // горит фитиль: искры, потом взрыв
    if (o.laid) { if (smoulder(o, dt)) explode(o); return; }
    o.fuse -= dt; const t = o.rb.translation(), up = qmul(o.rb.rotation(), [0, .56, 0]); if (frame % 2) spit((t.x + up[0]) * S, (t.y + up[1]) * S, (t.z + up[2]) * S, M.smoke, jitter(2) * S, 2.5 * S, jitter(2) * S, 1350); if (o.fuse <= 0) explode(o);
  }
  function explode(o) { const t = o.rb.translation(); kill(o); blast({ x: t.x, y: t.y, z: t.z }, o.K.blast.R, o.K.blast.power); }
  function crack(o, l) { // раскалённый камень на холоде трескается по случайной плоскости
    const a = norm3([jitter(1), jitter(.7), jitter(1)]), c = (a[0] * l[0] + a[1] * l[1] + a[2] * l[2]) * .6, n = o.dim, w = Math.max(...a.map(Math.abs)), t = o.rb.translation();
    chip(o, (x, y, z) => Math.abs(x * a[0] + y * a[1] + z * a[2] - c) < (.54 * w + .22 * hash3(x * n | 0, y * n | 0, z * n | 0)) / n, { push: [0, .8, 0] }); bus.emit('crack', { x: t.x, y: t.y, z: t.z, power: n * n, kind: 'cold', what: o.kind });
  }

  // ---------- тепло ----------
  function heat(o, p, dt, mode) { // огонь или мороз у точки
    if (o.fixed) return; own(o); const l = local(o, p); let shock = false; o.hot = true;
    each(o.dim, (x, y, z, k) => { const r = Math.hypot(x - l[0], y - l[1], z - l[2]); if (r >= .55) return; const g = 1 - r / .55; if (mode === 'fire') o.T[k] += g * (o.K.soft || 330 * S) * dt; else { if (o.T[k] > 380) shock = true; o.T[k] += (-120 - o.T[k]) * g * 3.5 * dt; } });
    if (shock && o.K.breaks < 1e8 && Math.random() < 9 * dt) crack(o, l);
  }
  function spreadHeat(o) { // растекание внутри предмета, остывание с поверхности, плавление
    if (o.sip) { own(o); dry(o); }
    const n = o.dim, T = o.T, N = new Float32Array(T), cold = o.K.born !== undefined, c = o.K.spread || .05, air = cold ? .00002 : .0012, fire = o.K.burns || 0; let burning = 0, sum = 0, cnt = 0, top = cold ? -99 : AIR;
    for (let k = 0, z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, k++) {
      if (!o.vox[k]) continue; let s = 0, open = 0; let lit = false; const f = (ok, m) => { if (ok && o.vox[m]) { s += T[m] - T[k]; if (fire && T[m] > fire && Math.random() < o.K.catches) lit = true; } else open++; };
      f(x < n - 1, k + 1); f(x > 0, k - 1); f(y < n - 1, k + n); f(y > 0, k - n); f(z < n - 1, k + n * n); f(z > 0, k - n * n);
      let v = T[k] + c * s - (T[k] - AIR) * open * air; if (lit && v < fire) v = fire + 10; if (fire && v > fire) { v = Math.min(900, v + 12); burning++; } N[k] = v; sum += v; cnt++; if (v > top) top = v;
    }
    o.T = N; o.avgT = cnt ? sum / cnt : AIR; o.hot = top > (cold ? o.K.born + 1 : AIR + 4);
    if (o.K.fuse && top > o.K.fuse.at && !o.fuse) o.fuse = o.K.fuse.sec;
    o.fire = burning; if (burning > 6 && frame % 12 === o.slot % 12) for (const c of me.list) if (c && c !== o && c.K.burns && !c.fire) kindle(c, o); // огонь перекидывается на соседний ящик
    if (top > o.K.melt && (!fire || frame % 4 === o.slot % 4) && chip(o, (x, y, z, k) => o.T[k] > o.K.melt && (!fire || Math.random() < o.K.gone * 4), { push: [0, o.K.burns ? 1.5 : 0, 0], matter: o.K.into[0], temp: o.K.into[1] })) bus.emit('change', { id: o.kind + (fire ? '-burn' : '-melt'), ...o.p0 });
    return top;
  }

  function kindle(c, o) { // загорается ближняя к огню сторона
    const p = o.rb.translation(), q = c.rb.translation(); if (Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) > 1.3 || Math.random() < .5) return; const l = local(c, p), far = (x, y, z) => Math.hypot(x - l[0], y - l[1], z - l[2]); let d = 9; each(c.dim, (x, y, z, k) => { if (c.vox[k]) d = Math.min(d, far(x, y, z)); }); own(c); each(c.dim, (x, y, z, k) => { if (far(x, y, z) < d + .22) c.T[k] = Math.max(c.T[k], c.K.burns + 60); }); c.hot = true;
  }

  // ---------- силы от веществ ----------
  // Толчки, вращение и тепло, которые насчитала видеокарта за steps шагов: 16 чисел на предмет. С последнего из них прошло ещё behind шагов.
  // now: точная сила этого шага. Если ответ опаздывает, прикладываем спокойную догадку mean, а когда приходит настоящая сила, исправляем разницу:
  // и скорость, и путь, который предмет прошёл бы с правильной силой. То же самое видеокарта делает у себя, см. CATCHUP
  function push(react) {
    const { i: R, steps: n, behind = 0 } = react, need = react.behind === undefined ? 0 : n + behind; if (!n) return; // кадр без единого шага: сказать нечего
    drink(R); for (const o of [...me.list]) {
      if (!o || o.born === frame || o.age < need) continue; const { rb } = o, k = o.slot * 16, add = R[k + 6] / 1000 / (n * SUB); if (o.fixed) { o.force = { J: [0, 1, 2].map(a => R[k + a] / 1000 / S), L: [3, 4, 5].map(a => R[k + a] / 100 / S / S) }; /* весь толчок за n шагов, а не средний: колесо берёт его один раз за ответ, иначе при 30 кадрах в секунду мельница стоит */ continue; } if (o.pinned) { o.wet = add; warm(o, R, k); continue; }
      const m = rb.mass(), s = m / (m + add * .8), was = o.wet; o.wet = add; rb.setGravityScale(add > .01 ? s : 1, false); // вещество вокруг делает предмет тяжелее на разгон, иначе лёгкое дрожит
      if (add > .01) {
        const J = [0, 1, 2].map(a => R[k + a] / 1000 / S / n), L = [3, 4, 5].map(a => R[k + a] / 100 / S / S / n), t = rb.translation(), w = rb.worldCom(), X = cross([t.x - w.x, t.y - w.y, t.z - w.z], J), A = L.map((v, a) => v + X[a]), I = m * .3, l = Math.hypot(...J) * s, tl = Math.hypot(...A) * s, c = l > m * 9 ? m * 9 / l * s : s, tc = tl > I * 6 ? I * 6 / tl * s : s;
        const f = [...J.map(v => v * c), ...A.map(v => v * tc)], old = o.mean; o.now = f; o.mean = old ? old.map((v, a) => v + (f[a] - v) * .2) : f; const v = rb.linvel(), sp = Math.hypot(v.x, v.y, v.z), calm = sp < .35; const swims = o.isBall && R[13] <= R[14]; /* вокруг шара больше жидкости, чем песка: тормозит его сама жидкость, см. GLIDE в flow.js */ rb.setLinearDamping(swims ? .05 : calm ? 2.4 : .35); if (me.held !== o) rb.setAngularDamping(swims ? .05 : calm ? 3 : 1.2);
        if (was < .05 && sp > 2) bus.emit('splash', { x: t.x, y: t.y, z: t.z, power: sp * m });
      } else { o.now = o.mean = null; rb.setLinearDamping(.05); if (me.held !== o) rb.setAngularDamping(o.round ? .02 : .25); }
      const F = o.now || DRY, fix = [0, 0, 0, 0, 0, 0], way = [0, 0, 0]; for (let i = Math.max(0, behind - 1); i < behind - 1 + n && i < o.used.length; i++) for (let a = 0; a < 6; a++) { const d = F[a] - o.used[i][a]; fix[a] += d; if (a < 3) way[a] += d * (i + 1) * tick / m; }
      if (Math.hypot(...fix) > m * 1e-5) { rb.applyImpulse({ x: fix[0], y: fix[1], z: fix[2] }, true); rb.applyTorqueImpulse({ x: fix[3], y: fix[4], z: fix[5] }, true); const p = rb.translation(); rb.setTranslation({ x: p.x + way[0], y: p.y + way[1], z: p.z + way[2] }, true); } if (behind) o.now = null; warm(o, R, k);
    }
  }
  function warm(o, R, k) { // тепло от веществ, которые касаются предмета
      const q = R[k + 7] / 100, wt = R[k + 11]; if (Math.abs(q) <= 2 || wt <= 0) return;
      own(o); const c = qmul(qconj(o.rb.rotation()), [8, 9, 10].map(a => R[k + a] / wt / S)), got = []; let shock = 0;
      each(o.dim, (x, y, z, m) => { if (o.vox[m]) { const d = Math.hypot(x - c[0], y - c[1], z - c[2]); if (d < .5) got.push([m, 1 - d * 2]); } });
      const h = q * 7 / Math.max(20, got.length); for (const [m, g] of got) { if (h < -1 && o.T[m] > 420) shock++; o.T[m] += Math.max(-90, Math.min(90, h * g)); }
      if (got.length) o.hot = true; if (shock > 14 && o.K.breaks < 1e8 && Math.random() < .09) crack(o, c);
  }

  // ---------- шар на место ----------
  // Вернули шар: он сразу стоит, а не падает сверху и не отскакивает. Место залило: спокойно всплывает. Место засыпало: поднимается сквозь песок наверх. Под местом пусто: спокойно опускается
  const RISE = 1.4, SINK = 3, HOLD = 30; let form = null; // с какой скоростью всплывать и опускаться; сколько шагов стоять, пока вещества вокруг расступятся
  function seat(o, { x, y, z }, far = 1.1) { // far: на сколько ниже искать землю, чтобы встать точно на неё
    const rb = o.rb, busy = h => world.intersectionWithShape({ x, y: h, z }, { x: 0, y: 0, z: 0, w: 1 }, form ||= new RAPIER.Ball(.73), undefined, undefined, undefined, rb, c => byCollider.has(c.handle)); let h = y; while (h < y + 2.6 && busy(h)) h += .05; // место заняли предметом: встанет на него
    if (h === y) { const g = probe([x, y, z], [0, -1, 0], far); if (g) h = y + .752 - g.t; } rb.setTranslation({ x, y: h, z }, true); rb.setLinvel(ZERO, true); rb.setAngvel(ZERO, true); rb.setLinearDamping(.05); o.s1 = null;
    o.age = 0; o.used = []; o.now = o.mean = null; o.wet = 0; me.newborn.push(o.slot); /* силы с прежнего места сюда не приносим */ o.rest = HOLD; o.tied = true; o.lid = RISE; o.dig = o.air = 0; o.perch = me.guard && h > y + .1 ? [x, y, z] : null; /* место занято: стоит на предмете, пока не толкнут, иначе скатился бы к площадке сам */
  }
  function calm(o) { o.rest = HOLD; o.tied = true; o.lid = RISE; o.dig = o.air = 0; o.perch = null; } // этап начинается, а шар уже в воде
  function hush(o, wet) { // rest: сколько шагов ещё беречь его покой; tied: держим на месте, пока не толкнут; lid: быстрее вверх нельзя, даже если вещество выталкивает. wet: на него сейчас давит вещество
    if (me.held === o) { o.rest = 0; o.tied = false; return; } const v = o.rb.linvel(), up = o.tied && o.dig < 240 && o.wet > (o.dig ? .4 : 3) && me.buried(), over = !up && o.tied && o.air > 0, y = up ? o.lid : over ? me.pull * tick : Math.max(-SINK, Math.min(v.y, o.tied && !wet ? 0 : o.lid)); if (up) { o.dig++; o.air = 20; } else if (over && --o.air === 0) o.dig = 999; if (up || over) o.rest = Math.max(o.rest, 10); /* засыпан: сам песок не вытолкнет. Поднимаем, ждём, пока он сойдётся внизу, и опускаем на него */ if (o.tied) { if (o.perch) o.rb.setTranslation({ x: o.perch[0], y: o.rb.translation().y, z: o.perch[2] }, true); o.rb.setLinvel({ x: 0, y, z: 0 }, true); o.rb.setAngvel(ZERO, true); } else if (y < v.y) o.rb.setLinvel({ x: v.x, y, z: v.z }, true);
    if (--o.rest > 0) return; if (o.tied && (v.y < -.6 || wet && v.y > o.lid * .6 || !wet && o.perch != null && o.rb.translation().y > o.perch[1] + .1)) o.rest = 1; else { o.rest = 0; o.tied = false; }
  }

  // ---------- рука шар не толкает ----------
  // Предмет в руке, только что брошенный, железо под магнитом и всё, что они сдвинули, шару хода не дают: ни прямо, ни через другие предметы. Иначе этапы проходили бы без толчков.
  // Стоит шар: пока они его касаются, он неподвижен, как столб. Катится: они могут его только притормозить. byHand: сколько ещё шагов предмет считается движением руки.
  // hand: последней его двигала рука. Улёгся, а потом сам свалился или съехал: это всё ещё её движение. Вода, ветер, взрыв и механизмы отметку снимают
  const LATE = 12, SLOW = .6, BRAKE = .97, LINGER = 8, pace = v => Math.hypot(v.x, v.y, v.z); me.guard = false; // guard: этап с очками, рука честная
  function touching(o) { // кого предмет сейчас касается и насколько в него вошёл: Map предмет → просвет, меньше нуля, если вошёл
    const out = new Map(); for (let i = 0; i < o.rb.numColliders(); i++) { const c = o.rb.collider(i), close = []; world.contactPairsWith(c, d => { if (d) close.push(d); /* перед шагом в списке бывают уже убранные */ }); for (const d of close) { const b = byCollider.get(d.handle); if (!b || b === o) continue; let gap = 9; world.contactPair(c, d, m => { for (let k = 0; k < m.numContacts(); k++) if (m.contactDist(k) < .03 || m.contactImpulse(k) > 0) gap = Math.min(gap, m.contactDist(k)); }); if (gap < 9) out.set(b, Math.min(gap, out.get(b) ?? 9)); } } return out;
  }
  function even(o) { // кубик наклонён чуть-чуть, потому что оперся о шар: кладём ровно. Больше десяти градусов это уже не «чуть-чуть»
    const q = o.rb.rotation(), up = qmul(qconj(q), [0, 1, 0]), k = up.reduce((b, v, i) => Math.abs(v) > Math.abs(up[b]) ? i : b, 0), e = [0, 0, 0]; e[k] = Math.sign(up[k]); const [x, y, z] = qmul(q, e), w = 1 + y, tilt = Math.acos(Math.min(1, y)); if (o.round || tilt < .002) return true; if (tilt > .18) return false;
    const l = Math.hypot(z, x, w), r = { x: -z / l, y: 0, z: x / l, w: w / l }, t = o.rb.translation(); o.rb.setRotation({ w: r.w * q.w - r.x * q.x - r.z * q.z, x: r.w * q.x + r.x * q.w - r.z * q.y, y: r.w * q.y + r.z * q.x - r.x * q.z, z: r.w * q.z + r.z * q.w + r.x * q.y }, true); o.rb.setTranslation({ x: t.x, y: t.y - (Math.cos(tilt) + Math.sin(tilt) - 1) / 2, z: t.z }, true); return true;
  }
  function gapTo(o, b) { // просвет между кубиком и шаром
    const c = b.rb.translation(), l = local(o, c); return o.round ? 9 : Math.hypot(...l.map(v => Math.max(0, Math.abs(v) - .5))) - .75;
  }
  function part(o, b) { // предмет улёгся, рука его больше не двигает. Если он касается шара, выпрямляем, отодвигаем на волосок и ждём ещё: иначе он выдавит шар, и тот покатится сам. Шар в воде не держим
    if (touching(b).get(o) === undefined) { o.leans = 0; return; } if (!o.round && !(b.wet > 0)) { if (!even(o)) { o.byHand = LATE; return; } const g = gapTo(o, b); if (g < .01) { const t = o.rb.translation(), q = b.rb.translation(), l = Math.hypot(t.x - q.x, t.z - q.z) || 1, k = Math.min(.05, (.014 - g) * 1.5) / l; o.rb.setTranslation({ x: t.x + (t.x - q.x) * k, y: t.y, z: t.z + (t.z - q.z) * k }, true); o.rb.setLinvel(ZERO, true); o.rb.setAngvel(ZERO, true); if ((o.leans = (o.leans || 0) + 1) <= 6 || g < -.02 /* ещё внутри шара: отпустишь, и шар выстрелит */) { o.byHand = LATE; return; } } o.leans = 0; return; }
    const gap = touching(b).get(o); if (gap > .004 || (o.leans = (o.leans || 0) + 1) > (gap < -.02 ? 40 : 6)) { o.leans = 0; return; } const t = o.rb.translation(), q = b.rb.translation(), l = Math.hypot(t.x - q.x, t.z - q.z) || 1, k = (.006 - gap) / l; o.rb.setTranslation({ x: t.x + (t.x - q.x) * k, y: t.y, z: t.z + (t.z - q.z) * k }, true); o.rb.setLinvel(ZERO, true); o.rb.setAngvel(ZERO, true); o.byHand = LATE;
  }
  const goes = o => { const a = o.rb.translation(), b = o.rb.nextTranslation(); return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) > 1e-4; }, carried = b => [...touching(b).keys()].some(o => o.fixed && goes(o)); // шар везёт поршень или ворота
  function brace() { // перед шагом: держать ли шар на месте
    const b = me.ball; if (!b) return; b.rides = me.guard && (b.felt > 0 || b.tied) && carried(b); if (b.rides) { b.felt = 0; b.tied = false; } const on = me.guard && !me.lead && b.felt > 0 && b.calm >= LATE && pace(b.rb.linvel()) < SLOW; if (!!b.still !== on) { b.still = on; b.rb.lockTranslations(on, true); b.rb.lockRotations(on, true); } if (on) { b.rb.setLinvel(ZERO, true); b.rb.setAngvel(ZERO, true); }
  }
  function curb(dt) { // после шага: рука шару скорости не прибавляет
    const b = me.ball; if (!b) return; if (!me.guard || me.lead) { b.felt = 0; return; } if (me.held && me.held !== b) byHand(me.held);
    if (b.calm >= LATE) for (const o of me.list) if (o && o.hand && !(o.byHand > 0)) { if (o.wet > .01) o.hand = false; else if (!o.fixed && !o.pinned && pace(o.rb.linvel()) > .25) o.byHand = LATE; } // шар стоял, значит сдвинул не он
    let any = false; for (const o of [...me.list]) if (o && o.byHand > 0 && !o.isBall) { any = true; if (o !== me.held && pace(o.rb.linvel()) < .25) { if (--o.byHand <= 0) part(o, b); continue; } o.byHand = LATE; for (const q of touching(o).keys()) if (!q.isBall && !q.fixed && !q.pinned) byHand(q); } // сдвинутое рукой двигает следующее
    const felt = any && [...touching(b).keys()].some(o => o.byHand > 0); if (felt && !b.felt && me.held) bus.emit('fend', b.rb.translation()); /* felt: сколько ещё шагов помним касание. Предмет соскользнул, но ещё вплотную: не отпускаем шар сразу */
    if (felt && !b.still && !b.rides) { const { rb } = b, u = b.v0, q = b.p0, v = rb.linvel(), p = rb.translation(), rise = Math.max(u.y, 0);
      if (b.calm >= LATE && pace(u) < SLOW) { rb.setTranslation(q, true); rb.setLinvel(ZERO, true); rb.setAngvel(ZERO, true); }
      else { const top = Math.hypot(u.x, u.z) * BRAKE, now = Math.hypot(v.x, v.z), k = now > top ? top / now : 1, w = rb.angvel(); if (k < 1 || v.y > rise) { rb.setLinvel({ x: v.x * k, y: Math.min(v.y, rise), z: v.z * k }, true); rb.setAngvel({ x: w.x * k, y: w.y * k, z: w.z * k }, true); rb.setTranslation({ x: k < 1 ? q.x + v.x * k * dt : p.x, y: Math.min(p.y, q.y + rise * dt), z: k < 1 ? q.z + v.z * k * dt : p.z }, true); } } }
    b.felt = felt ? LINGER : Math.max(0, (b.felt || 0) - 1); b.calm = pace(b.rb.linvel()) < SLOW ? (b.calm || 0) + 1 : 0;
  }

  // ---------- качение ----------
  // Круглое под своим весом чуть проминает опору, и та тормозит его с постоянной силой: ROLL от силы, с которой шар прижат. Поэтому он не ползёт всё медленнее без конца, а встаёт,
  // и слабый толчок, меньше ROLL от веса, лежащий шар не сдвигает. Торможение, пропорциональное скорости, так не умеет: на малой скорости его почти нет
  // Стоит шар или едет, решаем по сглаженной силе (lean): вода толкает рывками, и каждый рывок по отдельности сдвигал бы его, хотя вместе они слабы
  const ROLL = .025, EASE = 1.4, CREEP = .15; // EASE: катящийся шар разгонять тяжелее, чем скользящий, ещё и потому, что его надо раскрутить; медленнее CREEP шар может прилипнуть к месту
  function roll(o) { // после шага: скорость и вращение убывают вместе, поэтому шар не проскальзывает
    if (!o.round || o.fixed || o.pinned || o.rb.isSleeping()) return; const free = () => { o.lean = o.spot = null; }; if (o.tied || o.still || me.lead || me.held === o) return free();
    const c = o.rb.collider(0), near = []; world.contactPairsWith(c, d => { if (d) near.push(d); }); let J = 0, n = null, on = null, alone = true; // alone: шар касается только земли
    for (const d of near) world.contactPair(c, d, m => { let j = 0; for (let k = 0; k < m.numContacts(); k++) j += m.contactImpulse(k); if (j > 0 && byCollider.get(d.handle)) alone = false; if (j > J) { J = j; n = m.normal(); on = byCollider.get(d.handle); } }); if (!n) return free();
    const M = EASE * o.rb.mass(), v = o.rb.linvel(), w = o.rb.angvel(), u = on ? on.rb.linvel() : ZERO, r = [v.x - u.x, v.y - u.y, v.z - u.z], up = r[0] * n.x + r[1] * n.y + r[2] * n.z, t = [r[0] - up * n.x, r[1] - up * n.y, r[2] - up * n.z]; // t: скорость вдоль опоры, сама опора тоже может ехать
    const pace = Math.max(Math.hypot(...t), Math.hypot(w.x, w.y, w.z) * .75), most = ROLL * J / M; if (!pace) return; let off = Math.min(1, most / pace);
    if (alone && Math.abs(n.y) > .999 && pace < CREEP) {
      const l = o.lean ||= { x: 0, z: 0, vx: t[0], vz: t[2], most }, p = o.rb.translation(); l.x += ((t[0] - l.vx) - l.x) * .05; l.z += ((t[2] - l.vz) - l.z) * .05; l.most += (most - l.most) * .05;
      if (Math.hypot(l.x, l.z) < l.most) { off = Math.max(off, .2); const s = o.spot; if (s && Math.hypot(s.x - p.x, s.z - p.z) < .03) { if (++s.n > 20) { off = 1; o.rb.setTranslation({ x: s.x, y: p.y, z: s.z }, false); o.rb.setRotation(s.q, false); } else if (s.n === 20) { s.x = p.x; s.z = p.z; s.q = o.rb.rotation(); } } else o.spot = { x: p.x, z: p.z, q: o.rb.rotation(), n: 0 }; } else o.spot = null;
      l.vx = t[0] * (1 - off); l.vz = t[2] * (1 - off);
    } else free();
    o.rb.setLinvel({ x: v.x - t[0] * off, y: v.y - t[1] * off, z: v.z - t[2] * off }, false); o.rb.setAngvel({ x: w.x * (1 - off), y: w.y * (1 - off), z: w.z * (1 - off) }, false);
  }

  // ---------- шаг ----------
  function step(dt) { // возвращает true, если шар улетел с острова
    if (land.big) { roam(); swim(dt); }
    for (const o of me.list) if (o && !o.fixed && !o.pinned) { const f = o.now || o.mean; o.now = null; o.used.unshift(f || DRY); if (o.used.length > 16) o.used.pop(); if (f) { o.rb.applyImpulse({ x: f[0], y: f[1], z: f[2] }, true); o.rb.applyTorqueImpulse({ x: f[3], y: f[4], z: f[5] }, true); } if (o.rest) hush(o, !!f); }
    if (me.lead) for (const o of me.list) if (o && o.led) place(o, o.led); // силы воды могли сдвинуть: возвращаем туда, где предмет стоит в записи
    brace(); for (const o of me.list) if (o) { o.p0 = o.rb.translation(); o.q0 = o.rb.rotation(); o.v0 = o.rb.linvel(); }
    world.timestep = tick = dt; world.step(events); frame++; for (const o of me.list) if (o) roll(o); curb(dt);
    const best = new Map(); events.drainContactForceEvents(e => {
      const h1 = e.collider1(), h2 = e.collider2(), a = byCollider.get(h1), b = byCollider.get(h2), v = a && a.v0 || ZERO, u = b && b.v0 || ZERO, D = e.maxForceDirection(), rel = Math.abs((v.x - u.x) * D.x + (v.y - u.y) * D.y + (v.z - u.z) * D.z);
      const id = (a ? a.slot : -1) * 100 + (b ? b.slot : -1), was = best.get(id); if (rel > 1.2 && (!was || rel > was.rel)) best.set(id, { h1, h2, a, b, rel }); // у обломка несколько коробок, удар один
    });
    for (const { h1, h2, a, b, rel } of best.values()) {
      const c1 = world.getCollider(h1), c2 = world.getCollider(h2); let p = null; if (!c1 || !c2) continue; world.contactPair(c1, c2, m => { if (!p && m.numSolverContacts() > 0) p = { ...m.solverContactPoint(0) }; }); if (!p) continue;
      bus.emit('hit', { ...p, power: rel, a: a ? a.kind : 'ground', b: b ? b.kind : 'ground' });
      for (const o of [a, b]) if (o && me.list[o.slot] === o && rel > ((a && a.isBall || b && b.isBall) && o.K.tough || o.K.breaks) && o.K.blast) hurry(o, .02); else if (o && me.list[o.slot] === o && rel > o.K.breaks && !o.K.blast) { const l = local(o, p), r = .16 + (rel - o.K.breaks) * .035, got = chip(o, (x, y, z) => Math.hypot(x - l[0], y - l[1], z - l[2]) < r + Math.random() * .1, { push: [0, 1, 0] }); if (got) bus.emit('crack', { ...p, power: got, kind: 'hit', what: o.kind }); }
    }
    for (const o of [...me.list]) if (o && (me.lead || o.led)) follow(o, dt);
    let lost = false; for (const o of [...me.list]) {
      if (!o || me.list[o.slot] !== o) continue; const p = o.rb.translation();
      if (p.y < (land.big ? -14 : -3) || p.x < -4 || p.z < -4 || p.x > land.size[0] + 4 || p.z > land.size[2] + 4) { if (o.isBall) lost = true; else if (o.back) { const [x, y, z] = o.back; if (me.held === o) me.held = null; o.rb.setTranslation({ x, y: y + .4, z }, true); o.rb.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true); o.rb.setLinvel(ZERO, true); o.rb.setAngvel(ZERO, true); continue; } else { kill(o); continue; } }
      const j = Math.hypot(p.x - o.p0.x, p.y - o.p0.y, p.z - o.p0.z); o.v1 = j > 2 ? ZERO : { x: (p.x - o.p0.x) / dt, y: (p.y - o.p0.y) / dt, z: (p.z - o.p0.z) / dt };
      if (o.hot && !o.isBall && spreadHeat(o) > 60 && frame % 3 === 0) o.dirty = true;
    }
    for (const o of [...me.list]) if (o && o.fuse > 0) burnDown(o, dt);
    for (const o of me.list) if (o) settle(o); return lost;
  }
  const place = (o, [x, y, z, a, b, c, w]) => { o.rb.setTranslation({ x, y, z }, true); o.rb.setRotation({ x: a, y: b, z: c, w }, true); };
  function follow(o, dt) { // показ записи: предмет едет туда, где был тогда, и со скоростью, с которой ехал
    const v = me.lead && !o.fixed && me.list[o.slot] === o ? me.lead(o) : null; if (!v) { o.led = null; return; } const p = o.p0, d = [v[0] - p.x, v[1] - p.y, v[2] - p.z]; if (o.pinned) { if (Math.hypot(...d) < .03) return; free(o); if (me.list[o.slot] !== o) return; }
    place(o, v); o.led = v; const q = qmul3([v[3], v[4], v[5], v[6]], o.q0), jump = Math.hypot(...d) > 2; o.rb.setLinvel(jump ? ZERO : { x: d[0] / dt, y: d[1] / dt, z: d[2] / dt }, true); o.rb.setAngvel(jump ? ZERO : { x: q[0] / dt, y: q[1] / dt, z: q[2] / dt }, true);
  }
  const qmul3 = ([x, y, z, w], b) => { const s = w * b.w + x * b.x + y * b.y + z * b.z < 0 ? -2 : 2; return [(x * b.w - w * b.x - y * b.z + z * b.y) * s, (y * b.w - w * b.y - z * b.x + x * b.z) * s, (z * b.w - w * b.z - x * b.y + y * b.x) * s]; }; // на какой угол повернулись от b, по осям: угол мал
  // Вода толкает неровно, а видеокарта отвечает с опозданием, поэтому место у процессора дрожит около настоящего. На экран идёт сглаженное место:
  // чем медленнее предмет плывёт, тем плавнее. go: скорость без дрожи; shown: что показали в прошлый раз, если показано другое, предмет переставили
  function smooth(o) {
    const c = poseOf(o), v = o.v1 || ZERO, was = o.near; if (!o.mean || me.held === o || !was || was.shown !== o.s1 || Math.hypot(c.t.x - was.t.x, c.t.y - was.t.y, c.t.z - was.t.z) > .5) { o.near = { ...c, go: v }; return c; }
    const m = (a, b) => a + (b - a) * .08, go = { x: m(was.go.x, v.x), y: m(was.go.y, v.y), z: m(was.go.z, v.z) }, q = Math.max(Math.hypot(go.x, go.y, go.z), Math.hypot(v.x, v.y, v.z) - 1.2); o.near = { ...mixPose(was, c, Math.min(1, .1 + Math.max(0, q - .2) * .6)), go }; return o.near;
  }
  function settle(o) { show(o); o.near.shown = o.s1; }
  function show(o) { // пока предмет качается меньше чем на волос, на экране он стоит. На воде волос потолще
    const { t, q } = smooth(o), c = { t, q }, a = o.s1; if (!a) { o.s0 = o.s1 = c; return; }
    const d = Math.hypot(c.t.x - a.t.x, c.t.y - a.t.y, c.t.z - a.t.z), w = 2 * Math.sqrt(Math.max(0, 2 - 2 * Math.abs(a.q.x * c.q.x + a.q.y * c.q.y + a.q.z * c.q.z + a.q.w * c.q.w))), soft = o.mean ? 3 : 1, k = Math.max(0, Math.min(1, (d + w * .5 - .006 * soft) / (.03 * soft)));
    o.s0 = d > 2 ? c : a; o.s1 = d > 2 ? c : k <= 0 ? a : mixPose(a, c, k);
  }

  // ---------- для видеокарты ----------
  const F = new Float32Array(MAXB * 44), W = new Uint32Array(F.buffer);
  function pack(mix, behind = 0) { // без mix: положения в начале шага, для расчёта; с ним: положения на экране. behind: сколько последних шагов сила была угадана
    F.fill(0); let nb = 0; for (const o of me.list) {
      if (!o) continue; nb = Math.max(nb, o.slot + 1); if (mix !== undefined && !o.s1) o.s0 = o.s1 = poseOf(o);
      const k = o.slot * 44, p = mix === undefined ? { t: o.p0, q: o.q0 } : mixPose(o.s0, o.s1, mix), v = o.v1 || ZERO, w = o.spin || o.rb.angvel(), e = o.round ? .75 * S : S / 2; if (mix === undefined) { o.age++; const I = o.mass * (o.round ? .225 : 1 / 6); for (let i = 0; i < behind && i < o.used.length; i++) for (let a = 0; a < 3; a++) { F[k + 36 + a] += o.used[i][a] / o.mass * S; F[k + 40 + a] += o.used[i][a + 3] / I; } }
      F.set([(p.t.x - me.origin[0]) * S, (p.t.y - me.origin[1]) * S, (p.t.z - me.origin[2]) * S, o.round ? e + 1 : e * 1.74 + .8, p.q.x, p.q.y, p.q.z, p.q.w, v.x * S, v.y * S, v.z * S, o.mass, w.x, w.y, w.z, o.avgT, e, e, e, o.isBall ? 1 + skinIndex(me.skin) : o.round ? ROCK : -KIND_ID.indexOf(o.kind)], k); // последнее: у круглых больше нуля, 1 и номер наряда, у валуна ROCK, у остальных номер вида для раскраски
      if (o.sip) { const i = row.indexOf(o); F[k + 39] = i < 0 ? 0 : thirst(o); F[k + 43] = i + 1; }
      if (!o.round) { const n = o.dim; for (let i = 0, z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i++) if (o.vox[i]) { const c = x + 8 * (y + 8 * z); W[k + 20 + (c >> 5)] |= 1 << (c & 31); } }
    }
    return { data: F, nb };
  }
  const ink = c => c[0] | c[1] << 8 | c[2] << 16;
  function shell(o) { // видимые кубики предмета. Круглые рисуются гладкой сферой, см. view/balls.js
    if (o.round) return new Uint32Array(VSLOT * 2);
    const n = o.dim, a = new Uint32Array(VSLOT * 2), has = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < n && y < n && z < n && o.vox[x + n * (y + n * z)], flash = o.laid ? flashOf(o.fuse / o.laid) : 0; let c = 0;
    for (let k = 0, z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, k++) {
      if (!o.vox[k] || c >= VSLOT || SIX.every(d => has(x + d[0], y + d[1], z + d[2]))) continue;
      a[c * 2] = (0x80000000 | x | y << 8 | z << 16) >>> 0; a[c * 2 + 1] = (paintOf(o.kind, x, y, z, n, o.sip ? o.damp : o.on) | (o.on ? 255 : Math.max(0, Math.min(250, o.T[k] / 6 | 0))) << 24) >>> 0; if (flash) a[c * 2 + 1] = (a[c * 2 + 1] & 0xff000000 | warmUp(a[c * 2 + 1] & 0xffffff, flash)) >>> 0; c++;
    }
    if (o.laid) wickOf(o.fuse / o.laid, n).forEach(([x, y, z], i, all) => { if (c >= VSLOT) return; const tip = i === all.length - 1; a[c * 2] = (0x80000000 | x | y << 8 | z << 16) >>> 0; a[c * 2 + 1] = (ink(tip ? [255, 176, 60] : i % 2 ? [226, 206, 160] : [188, 164, 118]) | (tip ? 255 : 0) << 24) >>> 0; c++; }); // фитиль торчит над крышкой, его видно, но он ничего не задевает; кончик тлеет
    return a;
  }
  function flush(put) { // отдать видеокарте то, что изменилось
    for (const slot of gone.splice(0)) if (!me.list[slot]) put(slot, new Uint32Array(VSLOT * 2)); for (const o of me.list) if (o && o.dirty) { put(o.slot, shell(o)); o.dirty = false; }
  }

  // ---------- перемотка ----------
  function save() {
    return { bytes: world.takeSnapshot(), near: [...near].map(([key, rb]) => [key, rb.handle]), list: me.list.map(o => { if (!o) return null; o.shared = true; const { K, rb, born, now, mean, used, ...rest } = o; return { ...rest, handle: rb.handle, pose: poseOf(o) }; }) };
  }
  function load(state, next) { // next: более поздний снимок, на экране предмет стоит между ними
    if (world) world.free(); world = RAPIER.World.restoreSnapshot(state.bytes); near.clear(); soon = []; for (const [key, h] of state.near) near.set(key, world.getRigidBody(h)); byCollider = new Map(); me.held = null; const old = me.list;
    me.list = state.list.map((s, i) => {
      if (!s) { if (old[i]) gone.push(i); return null; } const { handle, pose, ...rest } = s, o = { ...rest, K: KINDS[s.kind], rb: world.getRigidBody(handle), dirty: !old[i] || old[i].vox !== s.vox || old[i].T !== s.T || old[i].wick !== s.wick, s0: pose, s1: next && next.list[i] && next.list[i].kind === s.kind && Math.hypot(next.list[i].pose.t.x - pose.t.x, next.list[i].pose.t.y - pose.t.y, next.list[i].pose.t.z - pose.t.z) < 3 ? next.list[i].pose : pose, shared: true, now: null, mean: null, used: [], born: frame }; if (s.sip) { o.sip = [...s.sip]; o.dirty = true; }
      for (let c = 0; c < o.rb.numColliders(); c++) byCollider.set(o.rb.collider(c).handle, o); o.p0 = o.rb.translation(); o.q0 = o.rb.rotation(); return o;
    });
    me.ball = me.list[0]; me.gravity(me.pull);
  }

  // ---------- память страны: предметы простым списком, он переживает и закрытую игру ----------
  const pick = list => list.map(o => {
    const t = o.rb.translation(), q = o.rb.rotation(), all = whole(o.K, o.dim, o.round), here = [t.x, t.y, t.z].every((v, i) => v > me.origin[i] + 1 && v < me.origin[i] + [BX, BY, BZ][i] - 1);
    return { kind: o.kind, p: [t.x, t.y, t.z], q: [q.x, q.y, q.z, q.w], T: Math.round(o.avgT), vox: o.vox.every((v, i) => v === all[i]) ? null : o.vox.slice(), pinned: o.pinned, together: o.together, yard: o.yard || '', ...(o.laid && { fuse: o.fuse }), ...(o.sip ? { sip: [...o.sip] } : {}), parked: !!o.parked || !here && !o.pinned && o.wet > .01 }; // parked: держала вода, которая сейчас далеко
  });
  const fit = (vox, dim) => { const n = Math.round(Math.cbrt(vox.length)), out = new Uint8Array(dim ** 3), at = v => Math.min(n - 1, Math.floor((v + .5) * n / dim)); if (n === dim) return Uint8Array.from(vox); for (let k = 0, z = 0; z < dim; z++) for (let y = 0; y < dim; y++) for (let x = 0; x < dim; x++, k++) out[k] = vox[at(x) + n * (at(y) + n * at(z))]; return out; }; // сетка другая: кубиков у предмета больше или меньше
  function lay(list) {
    for (const s of list) { const K = KINDS[s.kind]; if (!K || K.fixed || s.kind === 'ball') continue; const [x, y, z, w] = s.q, o = make(s.kind, ...s.p, { rot: { x, y, z, w }, vox: s.vox ? fit(s.vox, K.round ? 3 * S : VB) : undefined, pinned: !!s.pinned, together: s.together || '', T: Number.isFinite(s.T) ? s.T : undefined }); if (!o) return; o.hot = Math.abs(o.avgT - AIR) > 4; if (s.fuse > 0) { light(o); if (o.laid) { o.fuse = Math.min(o.laid, s.fuse); look(o); } } if (s.yard) o.yard = s.yard; if (o.sip && Array.isArray(s.sip)) { o.sip = [0, 1, 2].map(i => +s.sip[i] || 0); soaked(o); } if (s.parked) { o.parked = true; o.rb.setEnabled(false); } }
  }

  function reset(l) { // l: карта блоков
    land = l;
    if (world) world.free(); world = new RAPIER.World({ x: 0, y: -me.pull, z: 0 }); events ||= new RAPIER.EventQueue(true); byCollider = new Map(); me.list.forEach((o, i) => { if (o) gone.push(i); }); me.list = new Array(MAXB).fill(null); me.ball = null; me.held = null;
    near.clear(); soon = []; around();
  }
  // Земля приходит кусками 16×16×16 вокруг окна физики. Стекло и лёд скользкие, в воду предмет погружается до половины блока
  const CUBE = 16, FEEL = [[.8, .2], [.2, .2], [.03, .05], [.5, .05]], feel = t => !t || t === INK.MUD ? -1 : t === LAND.GLASS || t === LAND.METAL ? 1 : t === INK.LAKEICE ? 2 : t === INK.WATER ? 3 : 0;
  const keyOf = (x, y, z) => x + 64 * (y + 64 * z);
  function around() { // вокруг окна и вокруг каждого предмета; дальние куски убираем не сразу, чтобы не строить их снова на обратном пути
    const n = land.size.map(v => Math.ceil(v / CUBE)), mark = (set, lo, hi) => { const a = lo.map(v => Math.max(0, Math.floor(v / CUBE))), b = hi.map((v, i) => Math.min(n[i] - 1, Math.floor(v / CUBE))); for (let z = a[2]; z <= b[2]; z++) for (let y = a[1]; y <= b[1]; y++) for (let x = a[0]; x <= b[0]; x++) set.add(keyOf(x, y, z)); };
    const want = new Set(), next = new Set(), keep = new Set(), O = me.origin, all = (p, q, set, r) => mark(set, p.map(v => v - r), q.map(v => v + r)); for (const [set, r] of [[want, 2], [next, 9], [keep, 22]]) { all(O, [O[0] + BX, O[1] + BY, O[2] + BZ], set, r); for (const o of me.list) if (o && !o.fixed) { const t = o.rb.translation(), p = [t.x, t.y, t.z]; o.cell = cellOf(t); all(p, p, set, r); } }
    for (const [key, rb] of near) if (!keep.has(key)) { world.removeRigidBody(rb); near.delete(key); } for (const key of want) build(key); soon = [...next].filter(key => !near.has(key));
  }
  const build = key => { if (!near.has(key)) near.set(key, chunk(key % 64, (key >> 6) % 64, key >> 12)); };
  const cellOf = t => (Math.floor(t.x / 4) + 512 * (Math.floor(t.y / 4) + 64) + 131072 * Math.floor(t.z / 4));
  const roam = () => { if (soon.length) build(soon.pop()); if (land.big && me.list.some(o => o && !o.fixed && o.cell !== cellOf(o.rb.translation()))) around(); }; // предмет укатился: земля нужна и там
  function swim(dt) { // озёра и реки большой страны: тормозят, а упавшее в них поднимает брызги
    for (const o of me.list) { if (!o || o.fixed || o.pinned || o.parked || o.rb.isSleeping()) continue; const t = o.rb.translation(), v = o.rb.linvel(), wet = land.at(Math.floor(t.x), Math.floor(t.y - .3), Math.floor(t.z)) === INK.WATER || land.at(Math.floor(t.x), Math.floor(t.y - .5), Math.floor(t.z)) === INK.WATER;
      if (wet) { const k = Math.max(0, 1 - 1.5 * dt); o.rb.setLinvel({ x: v.x * k, y: v.y, z: v.z * k }, false); } if (wet && !o.lake && v.y < -2.4) { const n = Math.min(60, 8 - v.y * 7); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = .5 + Math.random() * .3; spit((t.x + Math.cos(a) * r) * S, (Math.floor(t.y - .3) + 1.15) * S, (t.z + Math.sin(a) * r) * S, M.water, Math.cos(a) * 1.7 * S, (2 + Math.random() * 1.3 * Math.sqrt(-v.y)) * S, Math.sin(a) * 1.7 * S, 15); } bus.emit('splash', { x: t.x, y: t.y, z: t.z, power: -v.y * o.mass }); } o.lake = wet; }
  }
  function park() { // окно уехало: предмет, который держало вещество, ждёт его возвращения на месте
    for (const o of me.list) if (o && !o.fixed && !o.pinned) { const t = o.rb.translation(), here = [t.x, t.y, t.z].every((v, i) => v > me.origin[i] + 1 && v < me.origin[i] + [BX, BY, BZ][i] - 1); if (here && o.parked) { o.parked = false; o.rb.setEnabled(true); o.rb.wakeUp(); } else if (!here && !o.parked && o.wet > .01) { o.parked = true; o.rb.setEnabled(false); } }
  }
  function chunk(cx, cy, cz) {
    const rb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed()), x0 = cx * CUBE, y0 = cy * CUBE, z0 = cz * CUBE; let any = 0; const kinds = new Int8Array(CUBE ** 3); for (let z = 0, i = 0; z < CUBE; z++) for (let y = 0; y < CUBE; y++) for (let x = 0; x < CUBE; x++, i++) { let f = feel(land.at(x0 + x, y0 + y, z0 + z)); if (f < 0 && land.ghost && land.ghost(land.at, x0 + x, y0 + y, z0 + z)) f = 1; kinds[i] = f; if (f >= 0) any |= 1 << f; }
    FEEL.forEach(([friction, bounce], f) => { if (any & 1 << f) for (const [a, b, c, d, e, g] of boxesOf(CUBE, CUBE, CUBE, (x, y, z) => kinds[x + CUBE * (y + CUBE * z)] === f)) { const top = f === 3 ? e - .45 : e; const C = RAPIER.ColliderDesc.cuboid((d - a) / 2, (top - b) / 2, (g - c) / 2).setTranslation(x0 + (a + d) / 2, y0 + (b + top) / 2, z0 + (c + g) / 2).setFriction(friction).setRestitution(bounce); if (f === 2) C.setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min); if (f === 3) C.setCollisionGroups(LAKE); world.createCollider(C, rb); } }); return rb;
  }
  function dug(list) { for (const key of new Set(list.map(p => keyOf(...p.map(v => Math.floor(v / CUBE)))))) if (near.has(key)) { world.removeRigidBody(near.get(key)); near.set(key, chunk(key % 64, (key >> 6) % 64, key >> 12)); } for (const o of me.list) if (o && !o.fixed && !o.pinned) o.rb.wakeUp(); } // блоки земли изменились
  function hitLand(from, dir, far, skip, all) { // луч по блокам: точно и далеко, стекло не мешает. skip: какие блоки сейчас прозрачные; all: и стекло стена
    const p = from.map(Math.floor), st = dir.map(v => v > 0 ? 1 : -1), inv = dir.map(v => Math.abs(1 / (v || 1e-9))), t = p.map((v, i) => (dir[i] > 0 ? v + 1 - from[i] : from[i] - v) * inv[i]); let T = 0, a = 1, inside = true;
    while (T < far) { const k = land.at(...p); if (!k || k === LAND.GLASS && !all || skip && skip(p[0], p[1], p[2])) inside = false; else if (!inside) { const n = { x: 0, y: 0, z: 0 }; n['xyz'[a]] = -st[a]; return { t: T, normal: n, body: null, block: p, kind: k }; } a = t[0] < t[1] && t[0] < t[2] ? 0 : t[1] < t[2] ? 1 : 2; T = t[a]; t[a] += inv[a]; p[a] += st[a]; if (p[1] < -40 && dir[1] < 0) break; } return null;
  }
  function probe(from, dir, far, all) { // короткий луч от шара: на что он опирается. Трясина не опора; all: стекло опора
    const h = world.castRayAndGetNormal(new RAPIER.Ray({ x: from[0], y: from[1], z: from[2] }, { x: dir[0], y: dir[1], z: dir[2] }), far, true, undefined, undefined, undefined, me.ball.rb, c => byCollider.has(c.handle)), g = hitLand(from, dir, h ? h.timeOfImpact : far, null, all);
    return g && g.kind !== INK.MUD ? g : h ? { t: h.timeOfImpact, normal: h.normal, body: byCollider.get(h.collider.handle) } : null;
  }
  function lose(x, z, size) { // кусок страны отвалился: опоры там больше нет
    for (const [key, rb] of near) if ((key % 64) * CUBE >= x && (key % 64) * CUBE < x + size && (key >> 12) * CUBE >= z && (key >> 12) * CUBE < z + size) { world.removeRigidBody(rb); near.delete(key); }
  }
  function reach(from, dir, far) { // сколько пролетит ветер: до первого блока, хоть и стеклянного, или предмета. Шар не заслоняет
    const g = hitLand(from, dir, far, null, true), t = g ? g.t : far, h = world.castShape({ x: from[0], y: from[1], z: from[2] }, { x: 0, y: 0, z: 0, w: 1 }, { x: dir[0], y: dir[1], z: dir[2] }, puff ||= new RAPIER.Ball(.1), 0, t, true, undefined, undefined, undefined, me.ball && me.ball.rb, c => byCollider.has(c.handle)); return h ? h.time_of_impact ?? h.timeOfImpact ?? h.toi : t; // шариком, а не лучом: в щель между двумя камнями ветер не проходит
  }
  function ray(from, dir, except, skip) { // первый предмет или блок земли на луче
    const far = land.big ? 400 : 80, h = world.castRayAndGetNormal(new RAPIER.Ray({ x: from[0], y: from[1], z: from[2] }, { x: dir[0], y: dir[1], z: dir[2] }), far, true, undefined, undefined, undefined, except && except.rb, c => byCollider.has(c.handle)), g = hitLand(from, dir, h ? h.timeOfImpact : far, skip);
    return g || (h ? { t: h.timeOfImpact, normal: h.normal, body: byCollider.get(h.collider.handle) } : null);
  }
  return Object.assign(me, { probe, seat, calm, reach, slick, byHand, at: o => { const t = o.rb.translation(); return [t.x, t.y, t.z]; }, lose, reset, around, park, dug, dress, remove: kill, blocked: (x, y, z) => [-.6, .6].some(a => [-.6, .6].some(b => [-.6, .6].some(c => land.at(Math.floor(x + a), Math.floor(y + b), Math.floor(z + c))))), make, kill, free, move, paint, light, blast, chip, strike, heat, push, step, pack, flush, save, load, pick, lay, ray, local });
}
