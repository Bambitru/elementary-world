// Ход этапа: счёт расхода и толчков, победа, помощь застрявшему, смена этапов
import { SANDBOX, STAGES, groundOf, stageById } from '../stages.js';
import { emptySave, finish, isOpen, openTools, points, spentAll } from '../score.js';
import { M } from '../materials.js';
import { jitter } from '../math.js';
import { createMech } from './mech.js';
import { landOf } from '../engine/land.js';
import { russia } from '../world/russia.js';
import { createTravel, home } from './travel.js';
import { createDig } from './dig.js';
import { PLACES } from '../world/places.js';

const WORLDS = { russia }, built = {}; // большие страны строятся один раз, при первом входе
const WIN_STEPS = 14, STUCK = 1.6; // сколько шагов шар должен лежать на площадке; через сколько секунд в ловушке подсказать

export function createGame({ cfg, matter, bodies, draw, camera, screen, bus, save = emptySave(), onSave = () => { }, defer = null }) { // defer: показать заставку и построить страну чуть позже
  const { S } = cfg, g = { stage: null, save, spent: {}, kicks: 0, poured: { water: 0, sand: 0 }, won: 0, stuck: 0, burn: 0, free: false, tools: [], caught: false, aiming: false, onLoad: null }, mech = g.mech = createMech({ cfg, matter, bodies, bus }), travel = g.travel = createTravel({ cfg, matter, bodies, camera, screen, bus }), dig = g.dig = createDig({ cfg, matter, bodies, draw }); bus.on('blast', e => dig.hit([e.x, e.y - .6, e.z], 2.1, .12));
  g.points = () => points(g.spent, g.kicks);
  g.pay = (tool, units) => { const p = g.stage.price[tool]; if (p) g.spent[tool] = (g.spent[tool] || 0) + p * units; };
  g.priceOf = tool => g.stage.price[tool] || 0;

  function begin() { // всё с начала: вещества, предметы, счёт
    dig.reset(); matter.reset(); bodies.reset(g.land); g.spent = {}; g.kicks = 0; g.poured = { water: 0, sand: 0 }; g.won = 0; g.stuck = 0; g.burn = 0; g.caught = false; g.aiming = false;
    bodies.make('ball', ...g.stage.ball); for (const b of g.stage.bodies) bodies.make(...b); for (const [box, matterKey, temp] of g.stage.fills) matter.fill(box, M[matterKey], temp); mech.reset(g.stage); travel.enter(g.world);
    screen.closeWon(); screen.clearFx(); screen.pulse(false); screen.score(g.points(), 0); if (g.onLoad) g.onLoad();
  }
  g.load = (id, now) => { const w = stageById(id), s = w === SANDBOX && !openTools(g.save).length ? STAGES[0] : isOpen(g.save, w.id) ? w : STAGES[0]; if (defer && !now && s.world && !g.world) defer(() => g.enter(s)); else g.enter(s); };
  g.enter = s => {
    g.stage = s; g.free = g.stage === SANDBOX; g.tools = g.free ? openTools(g.save) : g.stage.tools; g.world = s.world ? built[s.world] ||= WORLDS[s.world]() : null; g.land = g.world ? g.world.land ||= landOf(g.world.map, g.world.size, { big: true }) : landOf(groundOf(s), [cfg.BX, cfg.BY, cfg.BZ]);
    matter.setGround(g.land, g.world ? home(s.ball) : undefined); draw.setGround(g.land, g.stage); camera.set({ ...g.stage.cam, land: g.world ? g.land : null }); dig.set(g.land); screen.world(!!g.world); g.daytime(0); begin(); g.menu(); screen.hint((g.free ? '' : `Этап ${g.stage.n}. ${g.stage.name}. `) + g.stage.hint, 9000);
  };
  g.menu = () => screen.stages(g.save, g.stage, id => { screen.panel(false); g.load(id); });
  g.daytime = step => { const t = g.stage.times; if (!t) return; g.time = ((g.time || 0) + step) % t.length; draw.setLight(t[g.time][0]); screen.time(t[g.time][1]); }; // день, закат, ночь
  g.restart = () => { begin(); if (travel.on) travel.call(); screen.hint(travel.on ? 'Всё убрано, шар перед вами' : g.stage.hint, 6000); };
  g.next = () => g.load(STAGES[g.stage.n] ? STAGES[g.stage.n].id : SANDBOX.id);
  g.first = () => (STAGES.find(s => isOpen(g.save, s.id) && !g.save.best[s.id]) || STAGES[0]).id; // с чего начать при запуске
  g.openAll = on => { g.save = { ...g.save, all: on }; onSave(g.save); if (g.free) { if (openTools(g.save).length) { g.tools = openTools(g.save); if (g.onLoad) g.onLoad(true); } else g.load(STAGES[0].id); } else if (!isOpen(g.save, g.stage.id)) g.load(g.first()); g.menu(); };

  g.returnBall = () => {
    if (travel.on) return travel.call(); // в большой стране шар прилетает туда, куда смотрит камера
    const [dx, dy, dz] = g.stage.rides ? mech.shift() : [0, 0, 0], at = g.stage.back || g.stage.ball, x = at[0] + dx, y = at[1] + dy, z = at[2] + dz, b = bodies.ball.rb; // шар на поршне возвращается на поршень
    b.setTranslation({ x, y: y + .4, z }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); b.setLinearDamping(.05); bodies.ball.s1 = null;
    g.caught = false; g.stuck = 0; if (g.won < WIN_STEPS) g.won = 0; screen.pulse(false);
  };
  function burnBall() {
    const t = bodies.ball.rb.translation(); for (let i = 0; i < 46; i++) matter.add((t.x + jitter(1.3)) * S, (t.y + jitter(1.3)) * S, (t.z + jitter(1.3)) * S, M.smoke, jitter(1.3) * S, 2.4 * S, jitter(1.3) * S, 1100);
    bus.emit('burn', { x: t.x, y: t.y, z: t.z }); g.returnBall(); g.burn = 0; screen.hint('Шар сгорел в лаве, вот новый. Сначала сделайте по ней дорогу', 5000);
  }
  g.lostBall = () => { if (travel.on) { const [x, y, z] = g.stage.ball; travel.put({ x, y: y + .4, z }); travel.go(PLACES[0]); screen.hint('Шар упал с края страны и вернулся на стадион', 4000); return; } g.returnBall(); screen.hint('Шар улетел с острова. Вот он снова', 3000); };

  function win() {
    screen.hint('', 0); const t = bodies.ball.rb.translation(), r = finish(g.save, g.stage.id, g.spent, g.kicks); g.save = r.save; onSave(g.save); g.menu(); bus.emit('win', { x: t.x, y: t.y, z: t.z, points: r.points });
    screen.won(r, { stage: g.stage, spent: spentAll(g.spent), kicks: g.kicks }); g.result = r;
  }
  g.watch = dt => { // после шага физики: не горит ли шар, не застрял ли, не дошёл ли
    travel.step(dt);
    const b = bodies.ball, t = b.rb.translation(), v = b.rb.linvel(), sp = Math.hypot(v.x, v.y, v.z);
    if (matter.touch.burn > 5 && !g.won) { g.burn += dt; if (g.burn > .12) burnBall(); } else g.burn = Math.max(0, g.burn - dt);
    if (g.stage.pad) {
      const [x0, x1, z0, z1] = g.stage.pad, top = g.stage.top ?? 4, over = t.x > x0 && t.x < x1 && t.z > z0 && t.z < z1 && t.y > top && t.y < top + 4; g.caught = over; // площадка ловит шар, даже если он летит над ней
      if (over && t.y < top + 2 && sp < 3.5) { if (++g.won === WIN_STEPS) win(); } else if (g.won < WIN_STEPS) g.won = 0;
    }
    const trap = g.stage.trap, inside = trap && t.x > trap[0] - .2 && t.x < trap[1] + .2 && t.z > trap[2] - .2 && t.z < trap[3] + .2 && t.y < (g.stage.trapTop ?? 4.6), was = g.stuck;
    g.stuck = inside && sp < .7 && !g.aiming ? g.stuck + dt : Math.max(0, g.stuck - dt * 2);
    if (g.stuck > STUCK && was <= STUCK) { const h = g.stage.help({ poured: g.poured, wet: b.wet > 1.5, y: t.y, open: mech.on }); if (h) { screen.pulse(!g.stage.back); screen.hint(h, 8000); } } if (g.stuck < .2) screen.pulse(false);
    if (!g.free) screen.score(g.points(), g.kicks);
  };
  g.done = () => g.won >= WIN_STEPS;

  // Для перемотки: счёт возвращается вместе с миром
  g.meta = () => ({ spent: { ...g.spent }, kicks: g.kicks, poured: { ...g.poured }, won: g.won, stuck: g.stuck, burn: g.burn, caught: g.caught, mech: mech.meta(), travel: travel.meta(), dug: dig.meta() });
  g.setMeta = ({ mech: was, travel: way, dug, ...m }) => { mech.setMeta(was); travel.setMeta(way); dig.setMeta(dug); Object.assign(g, { ...m, spent: { ...m.spent }, poured: { ...m.poured }, aiming: false }); screen.pulse(false); if (!g.free) screen.score(g.points(), g.kicks); };
  return g;
}
