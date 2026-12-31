// Инструменты: что делает рука игрока с миром. Толчок шара работает с любым инструментом
import '../lang.js';
import { G } from '../config.js';
import { M } from '../materials.js';
import { T } from '../stages/blocks.js';
import { TOOL } from '../engine/matter.js';
import { dot, jitter, mixPose } from '../math.js';
import { FORCE } from './force.js';
import { FIELD_BYTES, fieldMesh, fieldOf } from '../view/field.js';
import { chosen, restingPlaces } from './drag.js';
import { spentAll } from '../score.js';

// что льётся: вещество, температура, радиус струи и скорость в блоках
const POUR = { water: [M.water, 20, .8, 3.4], sand: [M.sand, 20, .8, 3.4], lava: [M.lava, 1250, .8, 3.4], oil: [M.oil, 20, .5, 3], powder: [M.powder, 20, .3, 2.4], salt: [M.salt, 20, .3, 2.4], steam: [M.steam, 135, .5, 2.4], metal: [M.metal, 20, .3, 2.4] }, PLACE = { stone: 'stone', crate: 'crate', ice: 'ice', iron: 'iron', domino: 'domino', barrel: 'barrel', sponge: 'sponge' };
const RING = { hand: [1, 1, 1, .8], hammer: [1, 1, 1, .9], fire: [1, .55, .1, .95], cold: [.55, .9, 1, .95], water: [.4, .75, 1, .9], sand: [1, .88, .55, .9], lava: [1, .5, .15, .9], oil: [1, .75, .2, .9], powder: [.55, .55, .62, .9], salt: [.96, .97, 1, .95], steam: [.95, .97, 1, .9], spark: [.55, .95, 1, .95], magnet: [1, .36, .30, .95], wind: [.86, .96, 1, .95], metal: [.82, .87, .95, .95] }, PALE = [.85, .85, .9, .9];
const GLOW = { water: [.10, .56, 1], sand: [1, .70, .10], lava: [1, .32, .05], oil: [1, .58, .08], powder: [.50, .46, .86], salt: [.40, .82, 1], steam: [.45, .80, 1], metal: [.26, .30, .42] }; // цвет силового поля: гуще кольца, чтобы было видно и на белых облаках
const HOLD = 350, MOVED = .3; /* шар в яме, а в руке то, что льют: подержали на месте столько миллисекунд, и это уже не толчок, а струя; меньше чего рука не сдвинулась, в блоках */ const PULL = 3.4, MIN_PULL = .45, TWICE = 420, LOW = .15 /* на такой высоте над землёй едет ноша в руке */; // на сколько блоков тянут для полного толчка и меньше чего толчок не считается; два касания не дальше этого, мс, это одно двойное

export function createTools({ cfg, matter, bodies, camera, input, game, screen, bus }) {
  const { S, NY } = cfg, me = { id: '', aim: null /* показ записи: { eye, dir, kick } откуда и куда смотрел игрок, взялся ли за шар */, act: { tool: 0, power: 0, radius: S, dir: [0, 0, 0] } }; let share = 1 /* во сколько раз это нажатие сильнее и дороже обычного */, took = false, hold = null, kick = null, cursor = null, sweep = null, gust = null, iron = null, lureY = null /* на какой высоте магнит взял жидкий металл */, lastHit = -1e9, hitWith = 0 /* с какой силой ударили в прошлый раз */, lastZap = -1e9, tapped = -1e9 /* когда шара коснулись и отпустили */, pourY = 4, drip = 0, owed = 0, ghost = null /* куда встанет предмет: { at, floor, bad } */, grabs = false /* нажатие сейчас возьмёт шар, а не инструмент */, bought = null /* во что обошлось это нажатие */;
  me.bends = (id = me.id) => !!FORCE[id]; /* меняется ли у инструмента сила */ me.over = () => !!matter.pick || !!bodies.ray(camera.eye, camera.ray(input.x, input.y)); // есть ли под курсором остров
  me.setForce = k => { input.mode = k; }; // сила, которую включили касанием инструмента
  me.choose = (id, quiet) => { if (id !== me.id) me.setForce(1); me.id = id; if (!POUR[id]) field.spot = null; /* струи у этого инструмента нет, а шага мира до кадра может и не быть */ gust = iron = null; drop(); screen.picked(id); if (!quiet) screen.hint(screen.toolPrice(id, game.priceOf(id), me.how ? me.how() : '', !!game.stage.pour && !!POUR[id])); };
  me.twice = false; me.reach = 0; me.reset = () => { me.reach = 0; bought = null; ghost = null; grabs = false; me.twice = false; tapped = -1e9; hold = null; kick = null; cursor = null; sweep = null; gust = iron = null; pourY = game.stage.pour ? game.stage.pour.y : 4; field.spot = null; /* место струи было на прежнем этапе: до первого шага его рисовать негде */ bodies.held = null; };
  input.onWheel = dy => { if (!hold) return false; hold.h = Math.max(LOW, Math.min(5, hold.h - dy * .003)); return true; };

  function upright(o) { // костяшку держим стоймя, лицом вдоль ближайшей стороны света
    const q = o.rb.rotation(), yaw = Math.round(2 * Math.atan2(q.y, q.w) / (Math.PI / 2)) * Math.PI / 4, k = mixPose({ t: { x: 0, y: 0, z: 0 }, q }, { t: { x: 0, y: 0, z: 0 }, q: { x: 0, y: Math.sin(yaw), z: 0, w: Math.cos(yaw) } }, .35).q; o.rb.setRotation(k, true); o.rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }
  function tap() { const { o, p } = hold, t = o.rb.translation(); drop(); if (o.K.stand) bodies.strike({ x: p.x, y: Math.min(p.y, t.y + .45), z: p.z }, .1, 0); } // быстрый щелчок рукой толкает костяшку
  const gone = o => bodies.list[o.slot] !== o; /* предмета больше нет: взорвался, растаял, сгорел. Трогать его нельзя, физика от этого падает */
  function drop() { if (!hold) return; if (gone(hold.o)) { hold = null; bodies.held = null; return; } const rb = hold.o.rb, v = rb.linvel(), l = Math.hypot(v.x, v.y, v.z); if (l > 20) rb.setLinvel({ x: v.x * 20 / l, y: v.y * 20 / l, z: v.z * 20 / l }, true); if (hold.o.K.stand) { upright(hold.o); rb.setLinvel({ x: 0, y: Math.min(0, v.y), z: 0 }, true); } rb.setAngularDamping(.25); hold = null; bodies.held = null; }
  // Ноша в руке. Место, за которое взяли, остаётся под курсором, а сам предмет едет у самой земли и толкает всё, что сдвинется. На стенку поднимается, далёкую точку берёт дугой. Упёрлась в то, что не сдвинуть: перелезает
  const size = o => o.round ? .75 : .5, loose = o => !o.fixed && !o.pinned && !o.isBall && !o.K.stand, CORNERS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  function under(d, o, H) { // что под курсором, кроме самой костяшки: точка и насколько это верх
    const pick = matter.pick && matter.pick.map(v => v / S), pt = pick && Math.max(...bodies.local(H, { x: pick[0], y: pick[1], z: pick[2] }).map(Math.abs)) >= .85 ? dot(pick.map((v, i) => v - o[i]), d) : 1e9, q = bodies.ray(o, d, H), qt = q ? q.t : 1e9, near = Math.min(pt, qt); if (near > 1e8) return null; const n = near === qt ? q.normal : { x: 0, y: 1, z: 0 }; return [o[0] + d[0] * near + n.x * .8, o[1] + d[1] * near + Math.max(0, n.y) * .5 + hold.h, o[2] + d[2] * near + n.z * .8];
  }
  function spotOf(H, o, d, at, foot, half, over) { // [x, на какой высоте стоять, z]
    const g = hold.grip, t = H.rb.translation(), boxes = []; for (const b of bodies.list) if (b && b !== H && (!b.fixed || b.kind === 'lift' /* на чашу весов и на поршень тоже можно поставить */) && !b.isBall) { const p = b.rb.translation(), y = p.y + size(b); if (over || !loose(b) || y < foot + .3) boxes.push([p.x, p.z, size(b), y]); } // на то, что ниже ноши, можно встать
    const flat = y => { const p = at(Math.min(Math.max((y + g[1] - o[1]) / (d[1] || -1e-3), 4), 34)); return [p.x - g[0], y, p.z - g[2]]; }, land = chosen(restingPlaces(game.land, o, d, g, half, boxes), [t.x, foot, t.z], hold.flies);
    hold.off = !H.mean || foot < hold.ride - .5 ? hold.off + 1 : 0; hold.lies = H.mean && Math.abs(H.rb.linvel().y) < .5 ? hold.lies + 1 : 0; if (hold.off > 6) hold.ride = -9; else if (hold.lies > 10 && hold.ride < 0) hold.ride = foot; // ride: на какой высоте ноша лежит на песке или плавает. Съехала оттуда: дальше решает земля
    if (land && land[1] > hold.ride - .3) { hold.level = land[1]; return land.slice(0, 3); } if (hold.ride > -9) hold.level = hold.ride; return flat(hold.level);
  }
  function floorOf(H, t, half, ux, uz, far) { // на чём ноша стоит или вот-вот упрётся: земля под углами и сразу впереди, предметы под ней
    const foot = t.y - half; let y = -9; for (const k of far > .2 ? [0, Math.min(far, .6)] : [0]) for (const [i, j] of CORNERS) { const f = game.land.floor(Math.floor(t.x + ux * k + i * half * .8), Math.floor(t.z + uz * k + j * half * .8), foot + .1); if (f - foot < 3 && (!k || f > foot)) y = Math.max(y, f); }
    for (const [i, j] of [[0, 0], ...CORNERS]) { const q = bodies.ray([t.x + i * half * .8, t.y, t.z + j * half * .8], [0, -1, 0], H); if (q && q.body && !q.body.isBall) y = Math.max(y, t.y - q.t); } return y;
  }
  const beside = (H, t, half, ux, uz, far) => bodies.list.some(b => { if (!b || b === H || !loose(b)) return false; const p = b.rb.translation(), r = half + size(b), x = p.x - t.x, z = p.z - t.z, k = x * ux + z * uz; return Math.abs(p.y - t.y) < r - .15 && k > 0 && k < r + (far < 2 ? Math.max(.35, far) : .35) && Math.abs(x * uz - z * ux) < r - .1; }); // впереди стоит то, что ноша сдвинет
  const laden = (H, t, half) => bodies.list.some(b => { if (!b || b === H || !loose(b)) return false; const p = b.rb.translation(), r = half + size(b); return p.y - t.y > r - .3 && p.y - t.y < r + .1 && Math.abs(p.x - t.x) < r - .15 && Math.abs(p.z - t.z) < r - .15; }); // на ней лежит другой предмет: тащим, не поднимая
  function carry(o, d, at, dt, now) {
    const H = hold.o, rb = H.rb, t = rb.translation(), v = rb.linvel(), half = size(H), over = now < hold.over; let a, still = false;
    if (H.K.stand) { a = under(d, o, H) || (p => [p.x, hold.y, p.z])(at(Math.min(Math.max((hold.y - o[1]) / (d[1] || -1e-3), 4), 34))); hold.y = a[1]; } // костяшку несём над остальными
    else {
      bodies.slick(H, true); /* скользит: нижний камень выезжает из-под верхних, а не тащит их за собой */ a = spotOf(H, o, d, at, t.y - half, half, over); const dx = a[0] - t.x, dz = a[2] - t.z, far = Math.hypot(dx, dz), ux = dx / (far || 1), uz = dz / (far || 1), h = over ? 1.1 : hold.h, load = laden(H, t, half); a[1] = floorOf(H, t, half, ux, uz, far) + half + (load ? .02 : h);
      const same = q => !!q && Math.hypot(a[0] - q[0], a[2] - q[1]) < .6, shut = !over && same(hold.shut); /* перелезть не вышло, туда не пройти: стоим спокойно, пока курсор не уйдёт в другое место */ const pushes = !over && far > .05 && beside(H, t, half, ux, uz, far); hold.flies = !pushes && !shut && (over || far > (hold.flies ? .5 : 2.4)); /* курсор рванул далеко вперёд: это взмах, ноша летит поверху и ляжет сверху */ still = !hold.flies; if (shut) { a[0] = t.x; a[2] = t.z; } if (!still) a[1] += Math.max(0, Math.min(1, (far - .5) / .8)) * Math.max(0, .95 - h);
      const went = hold.last ? Math.hypot(t.x - hold.last.x, t.z - hold.last.z) / dt : 9; hold.last = t; hold.stuck = !over && !load && far > .7 && went < .35 ? hold.stuck + dt : 0; if (hold.stuck > .45 && !shut) { if (same(hold.tried)) hold.shut = [a[0], a[2]]; else { hold.tried = [a[0], a[2]]; hold.over = now + 700; } hold.stuck = 0; }
    }
    if (!still) a[1] += Math.min(over ? 1 : 2.6, Math.max(0, Math.hypot(a[0] - t.x, a[2] - t.z) - .4) * .8); // далеко несём дугой, а толкаем низом
    const g = [a[0] - t.x, a[1] - t.y, a[2] - t.z], low = g[1] > .35; hold.jam = low && v.y < .8 ? (hold.jam || 0) + dt : 0; const side = low && hold.jam < .2 ? Math.max(0, 1 - (g[1] - .35) * 1.4) : 1; g[0] *= side; // над ношей потолок: тянем вбок
    g[2] *= side;
    const l = Math.hypot(...g), k = Math.min(11, 17 / Math.max(l, .001)), f = .32, eases = !H.K.stand && g[1] < -.05 && !!H.mean; rb.setLinvel({ x: v.x + (g[0] * k - v.x) * f, y: eases ? v.y > 0 ? v.y * .7 : Math.max(v.y, -1.2 - 6 * Math.min(1.2, -g[1])) : v.y + (g[1] * k - v.y) * f + G * dt, z: v.z + (g[2] * k - v.z) * f }, true); hold.at = a; // в воде и на песке рука вниз не давит: камень тонет, дерево плывёт, на куче лежит
    if (hold.o.K.stand) upright(hold.o); if (!input.down) { if (now - hold.since < 170) tap(); else drop(); }
  }
  function stuck(b, dx, dz) { // застрял ли шар: он в яме, впереди край, через который не перекатиться, или прошлый толчок упёрся в кучу. На ровном месте ни песок, ни вода его не подбрасывают
    if (b.y < (game.stage.hop || 0)) return false; /* в «Сосудах» через край прыгают, только когда вода уже подняла шар: иначе хватило бы двух толчков без воды */ const q = game.from; if (q && Math.hypot(b.x - q[0], b.z - q[1]) < q[2] * .3) return true; const t = game.stage.trap; if (t && b.x > t[0] - .2 && b.x < t[1] + .2 && b.z > t[2] - .2 && b.z < t[3] + .2 && (b.y < (game.stage.trapTop ?? 4.6) || !bodies.probe([b.x, b.y, b.z], [0, -1, 0], 1, true))) return true; /* в самой яме или на горке посреди неё, а не на твёрдом краю */ const h = bodies.probe([b.x, b.y - .7, b.z], [dx, 0, dz], 1.8); return !!h && Math.abs(h.normal.y) < .5;
  }
  function propped(ball, b) { // есть ли шару от чего оттолкнуться: под ним земля или предмет, он плывёт, лежит в песке, висит на струе вентилятора или застрял между камнями и не падает. Капля воды на лету не считается
    const h = bodies.probe([b.x, b.y, b.z], [0, -1, 0], 1.1, true), prop = !!h && !(h.body && h.body === bodies.held); /* предмет в руке не опора */ return ball.rest > 0 || game.steady > 2 && !(ball.felt > 0 && bodies.held) || ball.wet > 3 || matter.touch.grain > 60 || game.gear.lifted.includes(ball) || prop;
  }
  function push([dx, dz], pull) { // толчок: куда и насколько оттянули, от 0 до 1
    const ball = bodies.ball, b = ball.rb.translation(); if (!game.free && !me.aim && !propped(ball, b)) { screen.hint(I18N.t('В воздухе шар не толкнуть: ему не от чего оттолкнуться'), 2500); return; } /* иначе ямы перелетали бы частыми толчками. В показе решает запись */
    if (!game.free && !me.aim && (matter.touch.burn > 2 || game.burn > 0)) { screen.hint(I18N.t('В лаве шар не толкнуть: она слишком мягкая'), 2500); return; } // иначе лаву перепрыгивали бы двумя толчками, не успев сгореть
    const { up, wet = 1 } = game.stage.kick, max = game.fun && game.stage.kick.fun || game.stage.kick.max, w = ball.rb.linvel(), afloat = wet < 1 && ball.wet > .3 && matter.touch.wet > matter.touch.grain && !bodies.probe([b.x, b.y, b.z], [0, -1, 0], 1, true) /* под шаром вода, а не лёд и не дно. По высоте не судим: на скорости он скачет по воде, как камешек */, help = !afloat && !ball.rest && (ball.wet > 1.2 || matter.touch.grain > 6) && stuck(b, dx, dz), deep = help && ball.wet > 1.2, grain = help && matter.touch.grain > 6; // rest: шар только что вернули
    const v = max * (.3 + .7 * pull) * (grain ? 1.15 : deep ? 1.1 : 1) * (afloat ? wet : 1) /* wet: в озере на плаву толкаться не от чего, иначе его переплывают одними частыми толчками */, lift = Math.max(up, grain ? (deep ? .75 : .38) : deep ? .5 : 0); game.from = [b.x, b.z, v]; if (ball.rest) { ball.tied = false; ball.lid = lift * v; } // из песка и воды застрявший шар подпрыгивает
    const vx = w.x * .3 + dx * v, vz = w.z * .3 + dz * v, k = Math.min(1, v / (Math.hypot(vx, vz) || 1)); /* частые толчки разгоняют не быстрее одного полного */ ball.rb.setLinvel({ x: vx * k, y: Math.min(w.y, 0) * .3 + lift * v, z: vz * k }, true);
    game.kicks++; game.stir(); game.stuck = 0; bus.emit('kick', { ...b, power: v, pull }); game.travel.kicked(); if (!game.free) screen.pop('-10%', camera.project(b));
  }
  const sunk = () => { const T = game.stage.trap, b = bodies.ball.rb.translation(); return !!T && b.x > T[0] - .2 && b.x < T[1] + .2 && b.z > T[2] - .2 && b.z < T[3] + .2 && b.y < (game.stage.trapTop ?? 4.6); }; // шар в яме
  function toFinish() { const b = bodies.ball.rb.translation(), [x0, x1, z0, z1] = game.stage.pad, x = (x0 + x1) / 2 - b.x, z = (z0 + z1) / 2 - b.z, l = Math.hypot(x, z) || 1; push([x / l, z / l], 1); if (me.aim && !input.touch) screen.pop('C', camera.project({ x: b.x, y: b.y + 1.1, z: b.z }), 'cap'); } // прямо к середине площадки. В показе над шаром видна клавиша
  function aimKick(o, d, at, now) { // нажали на шар: тянем стрелку, отпускаем
    const ball = bodies.ball, b = ball.rb.translation(), k = (b.y - o[1]) / (d[1] || -1e-3), q = at(k > 0 && k < 60 ? k : 60), x = q.x - b.x, z = q.z - b.z, l = Math.hypot(x, z); kick.dir = [x / (l || 1), z / (l || 1)]; kick.pull = Math.min(l, 4); kick.p0 ||= [q.x, q.z]; kick.far = Math.max(kick.far || 0, Math.hypot(q.x - kick.p0[0], q.z - kick.p0[1])); /* нажали с краю шара и не повели: это не толчок */ if (kick.far < MOVED) kick.pull = 0;
    if (input.up) {
      if (kick.pull > MIN_PULL) {
        push(kick.dir, Math.min(1, kick.pull / PULL));
      } else { if (input.touch && now - tapped < TWICE) me.twice = true; /* два касания подряд: как клавиша C */ tapped = me.twice ? -1e9 : now; if (!me.twice) screen.hint(I18N.t('Потяните шар в сторону, куда он должен покатиться, и отпустите. Клавиша C толкнёт его прямо к финишу'), 5000); }
      kick = null;
    } else if (!input.down) kick = null;
  }

  // Чем работают по времени, за то и платят по времени, но не меньше чем за четверть секунды: иначе частые щелчки и касания на один кадр почти бесплатны
  let bill = null; const LEAST = .25; function meter(id, dt) {
    if (!bill || bill.id !== id) bill = { id, used: 0, top: 0, paid: 0 }; bill.used += dt * share; bill.top = Math.max(bill.top, share); const due = Math.max(bill.used, LEAST * bill.top) - bill.paid; bill.paid += due; if (due > 0) game.pay(id, due); else game.stir();
  }

  me.seat = () => ghost; /* контур для проверок */ me.bill = () => bought && { sum: spentAll(game.spent) - bought.was, on: input.down }; // сколько стоит нынешнее нажатие, пока держат и чуть после
  me.step = (now, dt) => {
    if (input.start) bought = { was: spentAll(game.spent) }; 
    if (input.start || !input.down) bill = null; if (!input.down) took = false; /* отпустили: следующее нажатие начинается заново, даже если его ведёт робот */
    share = me.bends() && input.force || 1; const act = me.act; act.tool = TOOL.NONE; act.power = 0; act.radius = S; act.dir = [0, 0, 0];
    const o = me.aim ? me.aim.eye : camera.eye, d = me.aim ? me.aim.dir : camera.ray(input.x, input.y), at = t => ({ x: o[0] + d[0] * t, y: o[1] + d[1] * t, z: o[2] + d[2] * t }), /* в лабиринте камера стоит за шаром, и курсор сквозь него видит то, что за ним */ hit = bodies.ray(o, d, game.quest.on ? bodies.ball : null, game.quest.on ? game.quest.faded : null), ht = hit ? hit.t : 1e9;
    const pick = matter.pick, pt = pick ? dot(pick.map((v, i) => v / S - o[i]), d) : 1e9, near = Math.min(ht, pt), body = hit && hit.body && ht < pt + .45 ? hit.body : null; cursor = near < 1e8 ? at(near) : null; if (cursor) me.reach = near; /* далеко ли от глаза то, на что показывают */
    field.spot = game.stage.pour && POUR[me.id] && input.over ? target(o, d, at, game.stage.pour.y) : null; if (hold && gone(hold.o)) drop(); if (hold) carry(o, d, at, dt, now); if (game.stage.pad && game.won) { drop(); kick = null; game.aiming = false; input.used(); return; } // шар на площадке: лишнего не тратим
    if (input.finish && game.stage.pad && !game.quest.on) { if (kick) { kick = null; input.down = input.up = false; } toFinish(); } // клавиша C
    grabs = false; if (!input.down && !input.touch && input.over && !me.aim && !game.quest.on && !hold) { const b = bodies.ball.rb.translation(), r = [b.x - o[0], b.y - o[1], b.z - o[2]], t = dot(r, d); grabs = Math.hypot(r[0] - d[0] * t, r[1] - d[1] * t, r[2] - d[2] * t) < .85 && t < near + 1.6; }
    if (input.start && !game.quest.on) { const b = bodies.ball.rb.translation(), r = [b.x - o[0], b.y - o[1], b.z - o[2]], e = !me.aim && input.from ? camera.ray(...input.from) : d, t = dot(r, e), miss = Math.hypot(r[0] - e[0] * t, r[1] - e[1] * t, r[2] - e[2] * t), front = e === d ? near : (bodies.ray(o, e, null, null) || { t: 1e9 }).t; kick = (me.aim ? me.aim.kick : !input.right && miss < (input.touch ? 1.15 : .85) && t < front + 1.6) ? { dir: [0, 0], pull: 0, since: now, far: 0 } : null; }
    if (kick && !me.aim && input.down && kick.far < MOVED && now - kick.since > HOLD && POUR[me.id] && sunk()) { kick = null; input.start = true; } /* из ямы шар толчком не вынуть, значит хотели налить */ game.aiming = !!kick; if (kick) { aimKick(o, d, at, now); input.used(); return; }

    const id = me.id, hp = hit ? at(ht) : null; me.far = false; if (game.quest.on) { if (!game.quest.may(id, cursor, dt * share, input.down)) { me.far = true; input.used(); return; } if (input.down && hit && hit.block && ht < pt + .3) game.quest.scorch(id, hit, dt * share); } if (input.down && cursor && (POUR[id] || id === 'fire' || id === 'cold' || id === 'spark' || id === 'hammer' || id === 'hand' && !hold)) game.travel.act(cursor); // окно физики едет к месту работы
    if (id === 'hand') {
      if (input.start) took = !!body && !body.fixed; /* нажали на предмет: пока не отпустят, рука не гребёт, даже если ноша пропала или шар уже на площадке */
      if (input.start && body && !body.fixed) { if (!body.isBall) { game.pay('hand', 1); game.rec.event('grab', { what: body.kind }); } bodies.free(body); game.stir(); const bt = body.rb.translation(); hold = { o: body, h: body.K.stand ? .5 : LOW, y: hp.y + 1, at: null, p: hp, since: now, over: 0, stuck: 0, level: bt.y - size(body), ride: body.mean ? bt.y - size(body) : -9, off: 0, lies: 0, grip: [hp.x - bt.x, hp.y - bt.y + size(body), hp.z - bt.z] /* место хвата от середины подошвы */ }; bodies.held = body; body.rb.setAngularDamping(6); }
      if (input.down && !took && !hold && bodies.guard && pick && bodies.ball.wet > 0 && Math.hypot(...bodies.at(bodies.ball).map((v, i) => v - pick[i] / S)) < 2.3) { sweep = null; bus.emit('fend', bodies.ball.rb.translation()); } // рядом с плывущим шаром вода понесла бы и его
      else if (input.down && !took && !hold && !(body && !body.fixed)) { // рука гребёт вещество. Секунда стоит как предмет
        if (matter.alive()) meter('hand', dt); act.tool = TOOL.SWEEP; act.radius = 1.1 * S; if (pick && sweep) { let v = pick.map((p, i) => (p - sweep[i]) / Math.max(dt, .004)); const l = Math.hypot(...v), top = 14 * S; if (l > top) v = v.map(q => q * top / l); act.dir = v; } sweep = pick && [...pick];
      } else sweep = null;
    }
    const more = share > hitWith && hitWith > 0 && now - lastHit < 170; /* вторую кнопку нажали чуть позже первой: это один сильный удар */ if (id === 'hammer' && input.down && (now - lastHit > 260 || more)) {
      const price = more ? share - hitWith : share; hitWith = share; lastHit = now; if (body && (body.isBall || body.fixed && !(pick && pt < ht - .03) /* на кнопке что-то лежит: бьём по нему */ || body.kind === 'iron')) screen.hint(body.isBall ? I18N.t('Шар молотом не разбить') : body.fixed ? I18N.t('Молот здесь не поможет, нужна кнопка') : I18N.t('Железо крепче молота'), 2500);
      else if (cursor) { const got = bodies.strike(body ? hp : cursor, (game.free ? .42 : .62) * (share < 1 ? .72 : share > 1 ? 1.42 : 1), .6, share); if (pick) { act.tool = TOOL.HAMMER; act.power = 7 * S * share; act.radius = .9 * S * (share < 1 ? .8 : share > 1 ? 1.3 : 1); } if (got || pick) game.pay('hammer', price); if (!got && !body && hit && ht < pt + .5) { const n = hit.normal, r = game.dig.hit([hp.x - n.x * .4, hp.y - n.y * .4, hp.z - n.z * .4], share < 1 ? .85 : share > 1 ? 1.65 : 1.15); if (r.got) bus.emit('crack', { ...hp, power: r.got * 8, kind: 'dig', what: hit.kind }); else if (r.hard && !pick) screen.hint(I18N.t('Постройки прочные. Молот берёт землю, скалы, снег, лёд и деревья'), 3000); } }
    }
    if ((id === 'fire' || id === 'cold') && input.down) {
      if (body && !body.fixed || pick || id === 'fire' && cursor || cursor && game.quest.on && game.quest.chills && game.quest.chills(cursor)) meter(id, dt); /* пламя греет всё вокруг, даже если под курсором пусто: горит, значит платим */ if (body) bodies.heat(body, hp, dt * share, id);
      if (pick && (!body || pt < ht + .6)) { act.tool = id === 'fire' ? TOOL.FIRE : TOOL.COLD; act.power = (id === 'fire' ? 26 : .10) * share; act.radius = 1.15 * S; }
      if (id === 'fire' && cursor) for (let i = 0; i < 2; i++) matter.add((cursor.x + jitter(.5)) * S, (cursor.y + .2 + jitter(.2)) * S, (cursor.z + jitter(.5)) * S, M.smoke, 0, 3 * S, 0, 1050);
    }
    if (id === 'spark' && input.down && cursor) { // ток бьёт в точку под курсором и бежит дальше сам
      act.tool = TOOL.SPARK; matter.zap = 100; act.radius = .8 * S; act.dir = [cursor.x, cursor.y, cursor.z].map((v, i) => (v - matter.origin[i]) * S); meter('spark', dt); if (now - lastZap > 260) { lastZap = now; bus.emit('zap', { ...cursor, power: .55 }); }
    }
    if (id === 'wind') blow(o, d, at, hit, dt); if (id === 'magnet') tug(o, d, at, dt);
    if (POUR[id]) pour(id, o, d, at, hp, dt);
    ghost = null; if (PLACE[id] && hp && input.over && !input.touch && !me.aim && !grabs) { const at = seatOf(o, d, hit, hp), b = bodies.ball.rb.translation(), q = bodies.ray(at, [0, -1, 0]); ghost = { at, floor: q ? at[1] - q.t : -9, bad: Math.hypot(at[0] - b.x, at[1] - b.y, at[2] - b.z) < 1.15 || !q || [-.4, .4].some(i => [-.4, .4].some(j => [-.4, .4].some(k => game.land.at(Math.floor(at[0] + i), Math.floor(at[1] + j), Math.floor(at[2] + k))))) }; } // куда встанет предмет
    if (PLACE[id] && input.start && hp) { game.travel.act(hp); game.stir(); const made = bodies.make(PLACE[id], ...seatOf(o, d, hit, hp)); if (!made) screen.hint(I18N.t('Больше 48 предметов не помещается'), 2500); else { bodies.light(made); bodies.byHand(made); /* внахлёст с шаром: отъедет блок, а не шар */ game.pay(id, 1); if (game.quest.on) game.quest.placed(made); } }
    input.used();
  };
  // Куда поставить блок. Стекло для курсора прозрачно, поэтому из стеклянной шахты луч ушёл бы наружу: в шахте он останавливается у дальней стенки. А если блок залез бы в стену, стекло или пол, сдвигаем его на ближайшее свободное место
  const shutIn = (x, y, z) => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, c]) => [1, 2, 3, 4].some(k => game.land.at(x + a * k, y, z + c * k)));
  function seatOf(o, d, hit, hp) {
    let p = [hp.x + hit.normal.x * .55, hp.y + hit.normal.y * .55 + .05, hp.z + hit.normal.z * .55], was = null; const cell = q => q.map(Math.floor), at = q => game.land.at(...cell(q)); if (hit.body || game.stage.pad == null) return p;
    for (let t = 0; t < hit.t; t += .05) { const q = o.map((v, i) => v + d[i] * t), k = at(q); if (k === T.GLASS && was && shutIn(...cell(was))) { p = was; break; } was = k ? null : q; }
    const fits = q => { for (const a of [-.42, .42]) for (const b of [-.42, .42]) for (const c of [-.42, .42]) if (at([q[0] + a, q[1] + b, q[2] + c])) return false; return true; }; if (fits(p)) return p;
    const ways = v => [v, Math.floor(v) + .5, Math.floor(v) - .5, Math.floor(v) + 1.5]; let best = null, least = 1.2; for (const x of ways(p[0])) for (const y of [...ways(p[1]), Math.floor(p[1]) + .55]) for (const z of ways(p[2])) { const q = [x, y, z], l = Math.hypot(x - p[0], (y - p[1]) * 1.2, z - p[2]); if (l < least && fits(q)) { least = l; best = q; } } return best || p;
  }
  const round = r => { const out = []; for (let a = -r; a <= r; a += .5) for (let c = -r; c <= r; c += .5) if (a * a + c * c <= r * r) out.push([a, c]); return out; }; // точки струи поперёк
  const plane = (o, d, at, y) => { const k = (y - o[1]) / (d[1] || -1e-3); return at(k > 0 && k < 90 ? k : 90); }; // куда смотрит курсор на высоте y
  function blow(o, d, at, hit, dt) { // нажали: отсюда дует; повели: туда
    if (!input.down) { gust = null; return; } if (!gust) { if (!cursor) return; const n = hit && hit.normal || { x: 0, z: 0 }; gust = { p: [cursor.x + n.x * .4, cursor.y, cursor.z + n.z * .4], dir: null }; }
    const q = plane(o, d, at, gust.p[1]), x = q.x - gust.p[0], z = q.z - gust.p[2], l = Math.hypot(x, z); if (l > .5) gust.dir = [x / l, 0, z / l]; if (!gust.dir) return; if (cursor) game.travel.act(cursor); game.gear.blow({ at: [gust.p[0], gust.p[1] + .72, gust.p[2]], dir: gust.dir, v: 9 * Math.sqrt(share) }); meter('wind', dt);
  }
  function tug(o, d, at, dt) { // железо едет за курсором на своей высоте: сквозь стекло, песок и воду
    if (!input.down) { iron = lureY = null; return; } if (iron && bodies.list[iron.slot] !== iron) iron = null; if (!iron && cursor) iron = game.gear.near([cursor.x, cursor.y, cursor.z]); /* поймали: теперь ведём, даже если курсор ушёл за край острова */ if (!iron && cursor && matter.kinds >> M.metal & 1) { const c = me.act; c.tool = TOOL.LURE; c.power = Math.sqrt(share); c.radius = 2.1 * S; if (lureY === null) lureY = cursor.y; const e = plane(o, d, at, lureY), under = game.land.floor(Math.floor(e.x), Math.floor(e.z), lureY + 1.3); /* высота та, на которой взяли: иначе лужа лезла бы вверх за курсором, а курсор за ней. Через край поднимаем */ c.dir = [e.x, Math.max(lureY, under + .3), e.z].map((v, i) => (v - matter.origin[i]) * S); meter('magnet', dt); return; } /* железа рядом нет: тянем жидкий металл */ if (!iron) { if (input.start) screen.hint(I18N.t('Магнит тянет только железо. Нажмите рядом с ним и ведите'), 3000); return; }
    const t = iron.rb.translation(), q = plane(o, d, at, t.y), x = q.x - t.x, z = q.z - t.z, k = Math.min(1, 3 / (Math.hypot(x, z) || 1)), p = [t.x + x * k, t.y, t.z + z * k]; /* курсор убежал: железо догоняет */ if (cursor) game.travel.act(cursor); game.gear.tug(p, share); meter('magnet', dt);
  }
  function target(o, d, at, y) { // над каким местом откроется струя. Если на этапе лить можно не везде, это ближайшее место внутри поля; out: насколько курсор снаружи
    if (d[1] >= -.02 && !cursor) return null; const P = game.stage.pour, q = d[1] < -.02 ? at(Math.min(60, (y - o[1]) / d[1])) : { ...cursor }; if (!P) return q;
    const x = Math.max(P.x[0], Math.min(P.x[1], q.x)), z = Math.max(P.z[0], Math.min(P.z[1], q.z)); q.out = Math.hypot(q.x - x, q.z - z); q.x = x; q.z = z; return q;
  }
  // Силовое поле: светится, пока выбрано то, что льют или сыплют только внутри него. Нажали мимо: вспыхивает
  const field = { box: null, key: '', color: GLOW.water, shine: 0, flash: 0, spot: null, mesh: new Float32Array(FIELD_BYTES / 4) };
  me.field = (seconds = 0) => {
    const P = game.stage.pour, on = !!P && !!POUR[me.id] && !game.won && !hold && !kick, ease = k => 1 - Math.exp(-seconds / k); if (on) { const key = game.stage.id + me.id; if (key !== field.key) { field.key = key; field.box = fieldOf(P, POUR[me.id][2], (x, y, z) => game.land.at(x, y, z)); } field.color = GLOW[me.id]; }
    if (!P) field.key = ''; field.shine += ((on ? 1 : 0) - field.shine) * ease(.14); field.flash += ((on && input.down && field.spot && field.spot.out > .5 ? 1 : 0) - field.flash) * ease(.09); if (!field.key || field.shine < .01) return null; return fieldMesh(field.box, field.color, field.shine * (.72 + .28 * field.flash), field.mesh);
  };
  function pour(id, o, d, at, hp, dt) { // широкая спокойная струя с высоты 2,5 блока
    const P = game.stage.pour; if (input.start) pourY = P ? P.y : hp ? hp.y : cursor ? cursor.y : 4; if (!input.down) return;
    if (matter.alive() > (matter.limit ? matter.limit() : matter.budget) * 1.3) { if (!screen.hinting()) screen.hint(I18N.t('Кубиков слишком много, кран закрыт. Сейчас они склеятся'), 2500); return; }
    const q = target(o, d, at, pourY); if (!q) return; const own = id === 'sand' && matter.grit, [m, temp, usual, pace] = POUR[id], wide = own ? own.wide : usual, fast = own ? own.fast : pace, r = (P && P.r || wide) * S, quick = share > 1 ? 1.5 : 1, /* втрое: вдвое шире и в полтора раза быстрее */ sp = fast * S * quick;
    const y = Math.min(P && P.top ? P.top * S : (pourY + 2.5) * S, matter.origin[1] * S + NY - (game.free ? 5.5 : 4)); let n = 0;
    drip += sp * dt; if (drip < .5) return; drip = Math.min(drip - .5, .5);
    let disc = round(r); if (share !== 1) { owed += disc.length * share / quick; const need = Math.floor(owed); owed -= need; disc = (share > 1 ? round(r * 1.5 + 1).filter(([a, c]) => !game.land.at(Math.floor(q.x + a / S), Math.floor(y / S), Math.floor(q.z + c / S))) : disc).sort((p, q) => Math.hypot(...p) - Math.hypot(...q)).slice(0, need); } // ровно столько крупинок, сколько положено этой силе, ближних к середине и не внутри стен
    const lag = own ? sp * dt : 0; // свой песок летит вразнобой, а не слоями
    for (const [a, c] of disc) { matter.add(q.x * S + a + jitter(.08), y + jitter(.08) + Math.random() * lag, q.z * S + c + jitter(.08), m, 0, -sp, 0, temp); n++; }
    if (id in game.poured) game.poured[id] += n; game.pay(id, n / (8 * S ** 3));
  }

  const EDGES = [0, 1, 2].flatMap(k => [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([p, q]) => [-1, 1].map(s => { const v = [p, q]; v.splice(k, 0, s); return v; }))); // двенадцать рёбер кубика
  me.marks = now => {
    const out = [], put = (x, y, z, k, c) => out.push([x, y, z, k, c]);
    if (me.act.tool === TOOL.SPARK && cursor) { const a = [cursor.x + jitter(1.6), cursor.y + 3.8, cursor.z + jitter(1.6)]; let p = a; for (let i = 1; i <= 7; i++) { const k = i / 7, q = [a[0] + (cursor.x - a[0]) * k + jitter(.7 * (1 - k)), a[1] + (cursor.y - a[1]) * k, a[2] + (cursor.z - a[2]) * k + jitter(.7 * (1 - k))]; for (let j = 0; j < 5; j++) put(...p.map((v, n) => v + (q[n] - v) * j / 5), .05, [.72, .96, 1, .95]); p = q; } } // молния из руки
    if (field.spot && field.shine > .3 && !kick && !grabs) { // откуда польётся: кольцо наверху поля и отвес до земли. Курсор может быть и снаружи
      const P = game.stage.pour, { x, z } = field.spot, r = P.r || POUR[me.id][2], y = P.top || P.y + 2.5, q = bodies.ray([x, y, z], [0, -1, 0]), l = Math.min(q ? q.t : 9, 9), n = r > .6 ? 14 : 8, c = [...RING[me.id].slice(0, 3), .95 * field.shine]; for (let i = 0; i < n; i++) { const a = (i / n + now / 9000) * Math.PI * 2; put(x + Math.cos(a) * r, y, z + Math.sin(a) * r, .045, c); } for (let s = .3; s < l; s += .3) put(x, y - s, z, .03, [...c.slice(0, 3), .8 * field.shine]);
    }
    if (ghost && !hold && !kick && !input.down) { const c = ghost.bad ? [1, .26, .18, 1] : [.42, 1, .5, 1]; for (const [a, b] of EDGES) for (let i = 0; i < 9; i++) put(...ghost.at.map((v, k) => v + (a[k] + (b[k] - a[k]) * i / 8) * .5), .034, c); for (let y = ghost.at[1] - .7; y > ghost.floor; y -= .3) put(ghost.at[0], y, ghost.at[2], .026, c); }
    if (hold && hold.at && !gone(hold.o)) { const t = hold.o.rb.translation(), q = bodies.ray([t.x, t.y, t.z], [0, -1, 0], hold.o), l = q ? q.t : 6; for (let y = .7; y < l; y += .3) put(t.x, t.y - y, t.z, .026, [1, 1, 1, .8]); if (q) for (const [a, c] of [[.5, .5], [-.5, .5], [.5, -.5], [-.5, -.5]]) put(t.x + a, t.y - l + .02, t.z + c, .045, [1, 1, 1, .95]); }
    else if (kick && kick.pull > .3) { // чем сильнее тянут, тем длиннее, толще и краснее
      const t = bodies.ball.s1 ? bodies.ball.s1.t : bodies.ball.rb.translation(), c = Math.min(1, kick.pull / PULL), [dx, dz] = kick.dir, n = Math.max(3, Math.round(kick.pull * 2.6)), col = [1, .86 - .62 * c, .12, .97], end = .85 + kick.pull;
      for (let i = 0; i < n; i++) { const s = .85 + i / n * (kick.pull - .25); put(t.x + dx * s, t.y + .1, t.z + dz * s, .038 + .034 * c * (i + 1) / n, col); } const w = .062 + .03 * c; put(t.x + dx * end, t.y + .1, t.z + dz * end, w, col); for (const k of [1, 2]) for (const e of [1, -1]) put(t.x + dx * (end - .17 * k) - dz * e * .17 * k, t.y + .1, t.z + dz * (end - .17 * k) + dx * e * .17 * k, w, col);
    }
    else if (grabs) { const t = bodies.ball.s1 ? bodies.ball.s1.t : bodies.ball.rb.translation(), a0 = now / 1600; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + a0; put(t.x + Math.cos(a) * 1.02, t.y + .1, t.z + Math.sin(a) * 1.02, .05, [1, .84, .18, .95]); } }
    else if (game.stage.n === 1 && !game.kicks && !game.save.best[game.stage.id]) { const t = bodies.ball.rb.translation(), f = now / 900 % 1; for (let i = 0; i < 6; i++) { const s = (i + f) / 6; put(t.x + 1 + s * 2.4, t.y, t.z, .034 + .034 * s, [1, .84, .18, Math.sin(s * Math.PI) * .95]); } }
    else if (gust && gust.dir) { const [x, y, z] = gust.p, [a, , c] = gust.dir; for (let i = 0; i < 6; i++) put(x + a * i * .24, y + .12, z + c * i * .24, .045, RING.wind); for (const k of [1, 2]) for (const e of [1, -1]) put(x + a * (1.3 - .15 * k) - c * e * .15 * k, y + .12, z + c * (1.3 - .15 * k) + a * e * .15 * k, .045, RING.wind); }
    else if (cursor && input.over && !kick) { const c = me.far ? [1, .25, .2, .55] : field.spot && field.spot.out > .5 ? [...RING[me.id].slice(0, 3), .35] : RING[me.id] || PALE, { r, u, f } = camera, force = me.bends() ? input.down ? share : input.mode : 1, ring = force < 1 ? .19 : force > 1 ? .42 : .28; /* по кольцу видно силу */ for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, p = [cursor.x, cursor.y, cursor.z].map((v, k) => v + (r[k] * Math.cos(a) + u[k] * Math.sin(a)) * ring - f[k] * .15); put(...p, .036, c); } }
    return out;
  };
  me.using = () => input.down && cursor && (me.id === 'fire' || me.id === 'cold' || me.id === 'spark' || me.id === 'wind' && gust && gust.dir || me.id === 'magnet' && iron) && !me.far ? { id: me.id, ...cursor } : null; /* чем сейчас греют или студят: это слышно */ me.target = () => hold && hold.at; me.grip = () => hold && !hold.o.K.stand ? hold.grip : [0, 0, 0]; /* за какое место держим, от середины подошвы */ me.holding = () => hold && !gone(hold.o) ? hold.o : null; me.kicking = () => !!kick;
  return me;
}
