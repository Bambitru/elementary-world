// Ход этапа: счёт расхода и толчков, победа, помощь застрявшему, смена этапов
import '../lang.js';
import { MAZE, SANDBOX, TREK, STAGES, groundOf, stageById } from '../stages.js';
import { gearAt } from '../maze/save.js';
import { progressOf } from '../race.js';
import { GONE, GUESTS, KEPT, TOOL_ORDER, emptySave, FUN_STAGES, canPlay, finish, funOn, funOpen, hasGhost, isOpen, madeInFun, openTools, points, readTakes, recordsOf, spentAll, toolsOf } from '../score.js';
import { G } from '../config.js';
import { M } from '../materials.js';
import { KINDS } from '../objects.js';
import { jitter } from '../math.js';
import { createMech } from './mech.js';
import { createGear } from './gear.js';
import { landOf } from '../engine/land.js';
import { russia } from '../world/russia.js';
import { labyrinth } from '../maze/plan.js';
import { createQuest } from '../maze/quest.js';
import { createTrek } from '../trek/trek.js';
import { trekWorld } from '../trek/plan.js';
import { createTravel, home } from './travel.js';
import { createDig } from './dig.js';
import { sparks } from './sparks.js';
import { createBook } from '../book.js';
import { PLACES } from '../world/places.js';
import { worth } from './keepsake.js';
import { join } from './afar.js';
import { createRecorder, readRecord, squeeze, stepsOf, tidy } from './recorder.js';
import { keyOf, readLetter, writeLetter } from './letter.js';
import { learn } from './tricks.js';
import { freshSkins, gemsOf, skinOf, wear } from '../skins.js';
import { GRIT } from '../engine/grit.js';

const WORLDS = { russia, maze: labyrinth, trek: trekWorld }, built = {}; // большие страны строятся один раз, при первом входе
const LONG = 20000; // строку длиннее этого, в знаках, проверяем: прочтёт ли её другой игрок
const UNDO = 10, KEEP = 12; // сколько секунд можно вернуть то, что стёрло «Заново»; раз во сколько секунд страна записывается, если в ней что-то делали
const PULL = G, WIN_STEPS = 14, STUCK = 1.6; // сколько шагов шар должен лежать на площадке; через сколько секунд в ловушке подсказать

export const firstOf = (save, fun = false) => fun && funOpen(save) ? (FUN_STAGES.find(s => !recordsOf(save, true).best[s.id]) || FUN_STAGES[0]).id : (STAGES.find(s => isOpen(save, s.id) && !save.best[s.id]) || STAGES[0]).id;
export function createGame({ cfg, matter, bodies, draw, camera, screen, bus, save = emptySave(), onSave = () => { }, defer = null, soon = null }) { // defer: показать заставку и построить страну чуть позже; soon: сделать, когда игра не занята
  const SUNK = 12; // столько секунд насос качает, а шар всё внизу. Честно он всплывает за 5-7
  const { S } = cfg, g = { stage: null, save, sunk: 0, spent: {}, kicks: 0, steady: 0 /* сколько шагов подряд шар не падает свободно: значит, на что-то опирается */, from: null /* откуда и с какой скоростью толкнули в прошлый раз */, poured: { water: 0, sand: 0 }, won: 0, stuck: 0, burn: 0, free: false, fun: false /* этап идёт в FUN-режиме: материалы, рекорды и звёзды свои */, tools: [], caught: false, aiming: false, onLoad: null, onBack: null, touched: false, undo: null, country: null, onKeep: null, showing: null /* робот или запись показывают этап: ничего не засчитываем */, onTape: null, fetchTape: null, onGuest: null, fetchGuest: null, onTake: null, fetchTake: null }, twin = createMech({ cfg, matter, bodies, bus }), own = createMech({ cfg, matter, bodies, bus }), gear = g.gear = createGear({ cfg, matter, bodies, bus }), travel = g.travel = createTravel({ cfg, matter, bodies, camera, screen, bus }), dig = g.dig = createDig({ cfg, matter, bodies, draw }), rec = g.rec = createRecorder(), tapes = new Map(); let mech = g.mech = own; const maze = createQuest({ cfg, matter, bodies, camera, screen, bus, dig, draw, mechs: [own, twin], onSave: run => { if (!g.racing) g.kept(run); /* гонка не трогает ваше прохождение */ } }), trek = createTrek({ cfg, matter, bodies, camera, screen, bus, dig, draw, mechs: [own, twin], onSave: t => put({ ...g.save, trek: t }) }); g.trek = trek; let quest = g.quest = maze; /* лабиринт или поход: чей сейчас мир */  bus.on('blast', e => { if (!quest.on) dig.hit([e.x, e.y - .6, e.z], 2.1, .12); });
  function put(next) { // новое сохранение: на диск, шару его наряд. Отдаёт наряды, которые открылись только что
    const was = g.save, gems = gemsOf(next), won = freshSkins(was, next); g.save = gems > (next.gems || 0) ? { ...next, gems } : next; onSave(g.save); if (bodies.skin !== skinOf(g.save)) bodies.dress(skinOf(g.save)); if (won.length || was.skin !== g.save.skin || was.all !== g.save.all) screen.skins(g.save); return won;
  }
  g.suspect = () => { if (g.save.doubt || g.racing) return false; put({ ...g.save, doubt: true }); g.menu(); return true; }; // цифры правили руками: штрафной наряд до честной победы
  g.wear = id => { const next = wear(g.save, id); if (next === g.save) return false; put(next); return true; }; // переодеть шар
  g.kept = run => { const won = put({ ...g.save, maze: { best: null, ...g.save.maze, run } }); if (won.length) screen.newSkins(won); };
  maze.onTools = found => { g.tools = quest.tools; if (g.onLoad) g.onLoad(true, found); };
  maze.onWin = r => { if (g.racing) return; const was = g.save.maze && g.save.maze.best, won = put({ ...g.save, maze: { run: null, best: !was || r.points >= was.points ? { points: r.points, time: r.time, backs: r.backs, gems: r.gems } : was } }); g.menu(); screen.mazeWon(r, was, g.save, won); };
  const book = createBook({ bus, has: () => g.save.book || [], onFound: p => { if (g.showing) return; g.save = { ...g.save, book: [...(g.save.book || []), p.id] }; onSave(g.save); screen.pages(g.save.book); screen.found(p, g.save.book.length); bus.emit('page', { id: p.id }); } }); // книга открытий
  g.points = () => points(g.spent, g.kicks);
  g.stir = () => { g.touched = true; stirred = 2; }; // игрок что-то сделал
  bus.on('kick', e => rec.event('kick', { power: e.pull })); bus.on('scant', () => screen.hint(I18N.t('Губка намокла, но ещё легка для плиты. Полейте ещё'), 5000)); let warned = 0; bus.on('fend', () => { if (warned <= 0) screen.hint(I18N.t('Рукой шар не сдвинуть. Потяните за сам шар'), 3500); warned = 12; }); // ношей шар не толкают: говорим об этом, но не на каждом касании
  g.priceOf = tool => g.stage.price[tool] || g.stage.fun && g.stage.fun[tool] || 0; // цена лишних материалов FUN-режима лежит отдельно
  g.pay = (tool, units) => { g.stir(); rec.pay(tool, units); if (quest.on && quest.trek) quest.paid(tool, units); const p = g.priceOf(tool); if (p) g.spent[tool] = (g.spent[tool] || 0) + p * units; };

  const newKey = () => Math.random().toString(36).slice(2, 10).padEnd(8, '0'), write = (to, k, v) => { if (to) Promise.resolve(to(k, v)).catch(e => console.warn('запись не сохранилась', e)); }; // ключ новой попытки; положить на диск, null: убрать
  let stirred = 0, since = 0, writing = null, lost = 0, fall = 0 /* скорость шара вниз на прошлом шаге */; const lands = {}; // копают каждый в своей стране
  const useMech = m => { mech = g.mech = m; };
  function begin(kept) { // всё с начала: вещества, предметы, счёт. kept: какой игрок оставил страну
    dig.reset(); matter.reset(); bodies.reset(g.land); g.spent = {}; g.kicks = 0; g.from = null; g.poured = { water: 0, sand: 0 }; g.won = 0; g.stuck = 0; g.sunk = 0; g.burn = 0; g.caught = false; g.aiming = false; g.touched = false;
    const ball = bodies.make('ball', ...g.stage.ball); if (g.stage.calm) bodies.calm(ball); useMech(own); maze.enter(null); trek.enter(null); bodies.guard = !g.free; bodies.gravity(PULL); matter.pull = PULL; matter.sky = !!g.stage.sky; matter.grit = g.stage.grit ? GRIT : null; for (const b of g.stage.bodies) bodies.make(...b); for (const [box, matterKey, temp, packed] of g.stage.fills) matter.fill(box, M[matterKey], temp, false, packed); own.reset(g.stage); twin.reset(g.stage.twin ? { ball: g.stage.ball, mech: g.stage.twin } : {}, true); if (g.stage.twin && g.stage.twin.press) { twin.slot = 1; matter.watch([g.stage.mech.press ? g.stage.mech.press.zone : g.stage.twin.press.zone, g.stage.twin.press.zone]); } matter.power = !!g.stage.power; travel.enter(g.world && !g.world.maze ? g.world : null, g.land); if (g.world && g.world.maze) { quest.enter(g.world, g.land); useMech(quest.mech); g.tools = quest.tools; } gear.reset(g.stage);
    if (g.showing || g.free || !g.stage.pad) rec.stop(); else rec.start({ id: g.stage.id, S }, newKey());
    if (kept) revive(kept); screen.closeWon(); screen.clearFx(); screen.pulse(false); screen.score(g.points(), 0); if (g.onLoad) g.onLoad();
  }
  g.load = (id, now, fun = g.fun) => { if (id === TREK.id && g.stage && g.stage !== TREK) g.beforeTrek = g.stage.id; const w = stageById(id), s = fun && canPlay(g.save, w.id, true) ? w : w === MAZE || w === TREK ? w : w === SANDBOX && !openTools(g.save).length ? STAGES[0] : isOpen(g.save, w.id) ? w : STAGES[0]; g.building = s === MAZE ? I18N.t('Строю лабиринт…') : ''; if (defer && !now && s.world && (!g.world || g.stage !== s)) defer(() => g.enter(s)); else g.enter(s, null, fun); };
  const say = () => g.fun ? I18N.t('Материалы здесь другие: {0}', screen.names(g.tools)) : g.stage.hint; // подсказка этапа говорит о своих материалах, в FUN-режиме их нет
  g.enter = (s, race = null, fun = g.fun) => { // race: гонка по этому этапу или по одной земле лабиринта
    g.take(); g.showing = null; if (inCountry()) g.saveCountry(); const kept = s === SANDBOX ? g.country : null; if (kept && kept.time !== undefined) g.time = kept.time; offer(null); place(s, race, kept, !race && fun); if (!race && !g.free && funOn(g.save) !== g.fun) put({ ...g.save, fun: { best: {}, ways: {}, ...g.save.fun, on: g.fun } }); /* с какой вкладки продолжать */
    if (!quest.on) greet(worth(kept));
  };
  const greet = kept => screen.hint(kept ? I18N.t('Здесь всё, как вы оставили. «Заново» уберёт постройки') : (g.free ? '' : g.fun ? I18N.t('FUN-этап {0}. {1}. ', g.stage.n, g.stage.name) : I18N.t('Этап {0}. {1}. ', g.stage.n, g.stage.name)) + say(), 9000);
  g.retell = () => greet(false); // задание этапа ещё раз
  g.retongue = () => { g.menu(); if (g.showing || g.done()) return; if (quest.on) quest.retell(); else greet(false); }; // сменили язык: меню на нём и ещё раз задача этапа, вдруг её не поняли
  const arm = fun => { g.fun = !!fun && !!g.stage.fun && (!!g.showing || funOpen(g.save)); /* чужую FUN-запись смотрят и до того, как режим открылся: панель показывает её материалы */ g.tools = toolsOf(g.stage, g.fun); }; // материалы режима
  function place(s, race = null, kept = null, fun = false) { // земля, камера и всё на своих местах
    lost = 0; g.racing = race; g.stage = s; g.free = g.stage === SANDBOX || g.stage === MAZE || g.stage === TREK; quest = g.quest = s === TREK ? trek : maze; arm(fun); if (g.stage === SANDBOX) g.tools = openTools(g.save); g.world = s.world ? built[s.world] ||= WORLDS[s.world]() : null; g.land = g.world ? g.world.maze ? landOf(quest.trek ? quest.prepare(g.world, g.save.trek) : quest.prepare(g.world, race ? gearAt(g.world.parts, g.world.parts.findIndex(p => p.land === race.land)) : g.save.maze && g.save.maze.run), g.world.size, { big: true, sills: g.world.sills, ghost: g.world.ghost }) : lands[s.world] ||= landOf(new Uint8Array(g.world.map), g.world.size, { big: true }) : landOf(groundOf(s), [cfg.BX, cfg.BY, cfg.BZ]);
    matter.setGround(g.land, g.world ? home(s.ball) : undefined); draw.setGround(g.land, g.stage); camera.set({ ...g.stage.cam, ...(kept && kept.cam), land: g.world ? g.land : null }); if (kept) { camera.goal.ty = camera.target.ty = kept.cam.ty; camera.lift = kept.lift || 0; } dig.set(g.land); screen.world(!!g.world && !g.world.maze, !!g.world && g.world.maze); screen.trekking(!!quest.trek); g.daytime(0); begin(kept); g.menu();
  }
  g.menu = () => { screen.task(g.free ? 0 : g.stage.n, g.stage.name); screen.doubt(!!g.save.doubt); screen.skins(g.save); screen.stages(g.save, g.stage, g.free ? funOn(g.save) : g.fun, (id, fun) => { screen.panel(false); g.load(id, false, fun); }); screen.pages(g.save.book || []); };
  g.daytime = step => { const t = g.stage.times; if (!t) return; g.time = ((g.time || 0) + step) % t.length; draw.setLight(t[g.time][0]); screen.time(t[g.time][1]); }; // день, закат, ночь
  // ---------- «Вернуть» после «Заново» ----------
  // ---------- память страны ----------
  const inCountry = () => travel.on && g.stage === SANDBOX, poseNow = rb => { const t = rb.translation(), q = rb.rotation(); return { p: [t.x, t.y, t.z], q: [q.x, q.y, q.z, q.w] }; };
  g.saveCountry = () => { // запомнить страну: копия на видеокарте сразу, на диск чуть позже
    if (!inCountry()) return null; const { yaw, pitch, dist, tx, ty, tz } = camera.goal, mark = matter.keep(1), k = g.country = { v: 1, S, mark, org: mark.org, things: bodies.pick(bodies.list.filter(o => o && !o.isBall && !o.fixed)), ball: poseNow(bodies.ball.rb), dug: dig.changes(), way: travel.save(), cam: { yaw, pitch, dist, tx, ty, tz }, lift: camera.lift || 0, time: g.time, n: matter.alive() };
    since = 0; stirred = Math.max(0, stirred - 1); if (!g.onKeep) return null; const bytes = matter.dump(mark), before = writing; return writing = (async () => { await before; const b = await bytes, { mark: _, way: { parts, ...way }, ...rest } = k; await g.onKeep({ ...rest, ...b, way: { ...way, afar: join(parts) } }); })().catch(e => { console.warn('страна не записалась', e); });
  };
  g.tickCountry = seconds => { if (!inCountry() || !stirred) return; since += seconds; if (since >= KEEP) g.saveCountry(); }; // после последнего дела записываем дважды: сразу и когда всё улеглось
  function revive(k) { // страна такая, какой её оставили
    dig.apply(k.dug); k.mark ||= matter.shelve(k, 1); matter.recall(k.mark); bodies.lay(k.things); const b = bodies.ball.rb, [x, y, z] = k.ball.p, [a, c, d, w] = k.ball.q; b.setTranslation({ x, y, z }, true); b.setRotation({ x: a, y: c, z: d, w }, true); travel.load(k.way, k.S); bodies.around(); bodies.park(); g.touched = worth(k);
  }
  g.bookmark = (slot, shelf = matter) => ({ matter: shelf.keep(slot), bodies: bodies.save(), dug: dig.save(), meta: g.meta() }); // точная копия мира и счёта. shelf: куда класть вещества
  g.shelf = n => matter.shelf ? matter.shelf(n) : null; g.again = () => begin(); // место под закладки показа; показ с самого начала
  g.putBack = (m, shelf = matter) => { dig.load(m.dug); shelf.recall(m.matter); bodies.load(m.bodies); g.setMeta(m.meta); g.stir(); if (g.onBack) g.onBack(); };
  g.startShow = (stage = g.stage, fun = g.fun) => { // мир в закладку, этап с начала. Показать можно и другой этап. Страна и лабиринт помнят себя сами
    const home = g.stage, away = stage !== home, m = away && g.free ? { home } : { ...g.bookmark(0), home, fun: g.fun, touched: g.touched, turned: [...matter.turned] }; offer(null); g.take(); /* вдруг из показа уйдут на другой этап */ if (away && inCountry()) g.saveCountry(); g.showing = {}; if (away) place(stage, null, null, fun); else { const turn = fun !== g.fun; if (turn) arm(fun); begin(); if (turn) g.menu(); } return m;
  };
  g.endShow = m => { if (!m.matter) return g.enter(m.home); m.fun = m.fun && funOpen(g.save); if (m.home !== g.stage) place(m.home, null, null, m.fun); else if (m.fun !== g.fun) { arm(m.fun); if (g.onLoad) g.onLoad(true); g.menu(); } g.putBack(m); matter.turned = m.turned; g.showing = null; g.touched = m.touched; g.stuck = 0; };
  const offer = m => { g.undo = m; screen.undo(m ? Math.ceil(m.left) : 0); };
  function remember() { // перед «Заново»: ничего не тронули, значит возвращать нечего, а прежняя закладка ещё нужна
    if (g.racing || g.done() || quest.on && (quest.state !== 'play' || quest.back)) return offer(null); if (g.touched) offer({ ...g.bookmark(0), left: UNDO }); else if (g.undo) offer({ ...g.undo, left: UNDO });
  }
  g.tickUndo = seconds => { const m = g.undo; if (!m) return; m.left -= seconds; if (m.left <= 0 || quest.on && m.meta.quest && m.meta.quest.part !== quest.part) offer(null); else screen.undo(Math.ceil(m.left)); };
  g.undoRestart = () => { const m = g.undo; if (!m) return false; g.take(); offer(null); g.putBack(m); screen.hint(I18N.t('Всё снова так, как было до «Заново»'), 3500); return true; };
  g.restart = () => { if (quest.trek) { const to = quest.again(); quest.on = false; g.enter(TREK); if (to === 'camp') { quest.again.at = quest.run().clock; screen.hint(I18N.t('Вы у последнего привала. Нажмите ещё раз, чтобы начать поход с начала'), 5000); } return; } g.take(); remember(); if (quest.on) { if (quest.state === 'done') { g.save = { ...g.save, maze: { ...g.save.maze, run: null } }; g.enter(MAZE); } else { quest.again(); g.touched = false; } return; } begin(); if (inCountry()) { stirred = 2; g.country = null; } if (travel.on) travel.call(); screen.hint(travel.on ? I18N.t('Всё убрано, шар перед вами') : say(), 6000); };
  g.next = () => g.fun ? g.load((STAGES.slice(g.stage.n).find(s => s.fun) || MAZE).id, false, true) : g.load(g.stage === MAZE ? SANDBOX.id : STAGES[g.stage.n] ? STAGES[g.stage.n].id : MAZE.id);
  g.first = (fun = false) => firstOf(g.save, fun); // с чего начать при запуске
  g.openAll = on => { put({ ...g.save, all: on }); if (quest.on) { /* в лабиринте своя сумка: этапы её не меняют */ } else if (g.free) { if (openTools(g.save).length) { g.tools = openTools(g.save); if (g.onLoad) g.onLoad(true); } else g.load(STAGES[0].id); } else if (!canPlay(g.save, g.stage.id, g.fun)) g.load(isOpen(g.save, g.stage.id) ? g.stage.id : g.first(), false, false); g.menu(); };

  g.returnBall = () => { rec.event('return'); ballHome(); };
  function ballHome() {
    if (quest.on) return quest.again();
    if (travel.on) return travel.call(); // в большой стране шар прилетает туда, куда смотрит камера
    const [dx, dy, dz] = g.stage.rides ? mech.shift() : [0, 0, 0], at = g.stage.back || g.stage.ball, x = at[0] + dx, y = at[1] + dy, z = at[2] + dz; bodies.seat(bodies.ball, { x, y, z }); // шар на поршне возвращается на поршень
    g.from = null; g.caught = false; g.stuck = 0; if (g.won < WIN_STEPS) g.won = 0; screen.pulse(false);
  }
  function burnBall() {
    const t = bodies.ball.rb.translation(); for (let i = 0; i < 46; i++) matter.add((t.x + jitter(1.3)) * S, (t.y + jitter(1.3)) * S, (t.z + jitter(1.3)) * S, M.smoke, jitter(1.3) * S, 2.4 * S, jitter(1.3) * S, 1100);
    bus.emit('burn', { x: t.x, y: t.y, z: t.z }); rec.event('burn'); ballHome(); g.burn = -.2; /* жар от видеокарты приходит с опозданием: не сжигать новый шар за старый */ screen.hint(I18N.t('Шар сгорел в лаве, вот новый. Сначала сделайте по ней дорогу'), 5000);
  }
  g.lostBall = () => { rec.event('lost'); if (quest.on) return quest.fail(I18N.t('Шар упал вниз')); if (travel.on) { const [x, y, z] = g.stage.ball; travel.put({ x, y: y + .4, z }); travel.go(PLACES[0]); screen.hint(I18N.t('Шар упал с края страны и вернулся на стадион'), 4000); return; } ballHome(); const again = ++lost === 2; screen.hint(I18N.t('Шар улетел с острова. Вот он снова') + (again ? I18N.t('. Не успеваете? Держите F или Shift, и время замедлится') : ''), again ? 8000 : 3000); };

  function win() {
    offer(null); screen.hint('', 0); const t = bodies.ball.rb.translation(), r = finish(g.save, g.stage.id, g.spent, g.kicks, g.fun), tape = rec.finish({ points: r.points, spent: g.spent, kicks: g.kicks }), had = g.save, key = rec.key; r.tricks = []; if (tape && !g.racing) { const l = learn(r.save, tape, g.fun); r.save = l.save; r.tricks = l.fresh; } g.save = r.save; if (tape && r.points >= g.taped()) keepTape(tape, g.fun); /* лучшая запись этапа, у каждого режима своя */ if (tape) stash(rec.key, tape, Date.now(), g.fun); rec.stop(); /* победа записана, дальше писать нечего */ r.skins = freshSkins(had, g.save); put(g.save); g.menu(); bus.emit('win', { x: t.x, y: t.y, z: t.z, points: r.points });
    g.result = r; const about = { stage: g.stage, spent: spentAll(g.spent), kicks: g.kicks, tape: g.taped(), take: g.takes().some(t => t.k === key) ? key : '' /* эта самая попытка среди недавних */ }; g.rewon = () => screen.won(r, about); if (!g.racing) g.rewon(); // в гонке итог показывает она
  }
  // ---------- запись лучшего прохождения ----------
  g.haunted = async () => { // проходы без толчков, которые были до появления фантомных звёзд, помнят лучшие записи
    if (g.save.ghosts || !g.fetchTape) return; const found = []; for (const id of Object.keys(g.save.tapes || {})) { let t = null; try { t = await g.fetchTape(id); } catch { /* не прочлась, и ладно */ } if (t && t.points > 0 && t.kicks === 0 && hasGhost(id)) found.push(id); } if (found.length) { put({ ...g.save, ghosts: [...new Set([...(g.save.ghosts || []), ...found])] }); g.menu(); }
  };
  const shelfOf = (id, fun) => fun ? 'fun-' + id : id, setTapes = (tapes, fun) => { g.save = fun ? { ...g.save, fun: { ...recordsOf(g.save, true), tapes } } : { ...g.save, tapes }; }; // под каким именем запись лежит на диске
  g.taped = (id = g.stage.id, fun = g.fun) => (recordsOf(g.save, fun).tapes || {})[id] || 0; // сколько очков у записи этапа, 0: записи нет
  function keepTape(t, fun) { const at = shelfOf(t.id, fun); tapes.set(at, t); setTapes({ ...recordsOf(g.save, fun).tapes, [t.id]: t.points }, fun); if (g.onTape) Promise.resolve(g.onTape(at, t)).catch(e => console.warn('запись не сохранилась', e)); }
  g.tape = async (id, fun = false) => { // запись этапа: из памяти или с диска. null: пропала, тогда о ней больше не напоминаем
    const at = shelfOf(id, fun); if (tapes.has(at)) return tapes.get(at); const raw = g.fetchTape ? await g.fetchTape(at) : null, t = readRecord(raw, id); if (t) tapes.set(at, t); else if (raw !== undefined /* база не ответила: запись, может быть, цела */ && g.taped(id, fun)) { const { [id]: _, ...rest } = recordsOf(g.save, fun).tapes; setTapes(rest, fun); onSave(g.save); g.menu(); } return t;
  };
  // ---------- все попытки подряд ----------
  // Та же попытка перезаписывает себя по ключу, поэтому забирать её можно когда угодно. Резать раздумья небыстро: это чуть позже
  const taken = new Map(), waiting = []; let last = null; g.takes = () => g.save.takes || []; g.running = () => rec.on ? rec.key : ''; // какая попытка идёт сейчас
  const setTakes = list => { const next = readTakes(list), { takes: _, ...rest } = g.save; for (const t of g.takes()) if (!next.some(q => q.k === t.k)) { taken.delete(t.k); write(g.onTake, t.k, null); } g.save = next.length ? { ...rest, takes: next } : rest; onSave(g.save); };
  function stash(k, t, at, fun) { // готовая запись в недавние
    if (!stepsOf(t).some(s => !['return', 'lost', 'burn'].includes(s.id))) return; taken.set(k, t); write(g.onTake, k, t); const lost = t.events.filter(e => e[1] === 'lost' || e[1] === 'burn').length; setTakes([{ k, id: t.id, n: t.n, kicks: t.kicks, points: t.points, at, lost, ...(fun ? { fun } : {}) }, ...g.takes().filter(q => q.k !== k)]);
  }
  g.take = () => { // попытка, какая она есть к этому мигу
    const raw = rec.on && rec.deeds ? rec.pack({ points: 0, spent: g.spent, kicks: g.kicks }) : null; if (!raw) return null; const k = rec.key; last = { k, deeds: rec.deeds }; for (let i = waiting.length - 1; i >= 0; i--) if (waiting[i].k === k) waiting.splice(i, 1); waiting.push({ k, raw, at: Date.now(), fun: g.fun }); if (soon) soon(g.settle); else g.settle(); return k;
  };
  g.settle = () => { for (const { k, raw, at, fun } of waiting.splice(0)) { const t = tidy(raw); if (t) stash(k, t, at, fun); } }; // всё, что ждало, в список
  g.branch = () => { if (last && last.k === rec.key && rec.deeds < last.deeds) rec.fork(newKey()); last = null; }; // время отмотали. Если назад ушло и сделанное, прежнее продолжение остаётся своей попыткой, а дальше идёт новая
  g.saveTake = k => { g.settle(); const t = g.takes().find(t => t.k === k); if (!t) return false; if (!t.keep && g.takes().filter(t => t.keep).length >= KEPT) return false; if (k === rec.key) rec.fork(newKey()); /* сохранённая больше не меняется */ setTakes(g.takes().map(q => q === t ? { ...t, keep: true } : q)); return true; };
  g.dropTake = k => { const t = g.takes().find(t => t.k === k); if (!t) return; const { keep: _, ...rest } = t; setTakes([rest, ...g.takes().filter(q => q !== t)]); }; // из сохранённых обратно в недавние
  g.takeOf = async k => { g.settle(); if (taken.has(k)) return taken.get(k); const e = g.takes().find(t => t.k === k), raw = e && g.fetchTake ? await g.fetchTake(k) : null, t = e && readRecord(raw, e.id); if (t) taken.set(k, t); else if (raw !== undefined) setTakes(g.takes().filter(t => t.k !== k)); return t || null; }; // null: пропала
  // ---------- чужие записи ----------
  const lent = new Map(), lines = new WeakMap(); g.guests = () => g.save.guests || []; g.letter = t => { if (!lines.has(t)) { const line = writeLetter(squeeze(t)); lines.set(t, line.length > LONG && readLetter(line).bad ? '' : line); } return lines.get(t); }; // строка для другого игрока. Чужую отдаём такой же, какой она пришла. Пусто: попытка так длинна, что её не прочтут
  g.peek = text => { // что в строке: { rec, line, guest } или { bad: почему её не взять }
    const got = readLetter(text); if (got.bad) return got; const { rec, line } = got; lines.set(rec, line); if (!STAGES.some(s => s.id === rec.id)) return { bad: 'stage' }; const kind = k => Object.hasOwn(KINDS, k); if (rec.points && Math.abs(points(rec.spent, rec.kicks) - rec.points) > 2 || rec.events.filter(e => e[1] === 'kick').length !== rec.kicks) return { bad: 'fake' }; /* строка целая, а счёт не сходится с делами */ if (!rec.tools.every(t => TOOL_ORDER.includes(t)) || !rec.things.every(t => kind(t.kind)) || !rec.events.every(e => e[1] !== 'grab' || kind(e[2].what))) return { bad: 'torn' }; return { rec, line, guest: { k: keyOf(line), id: rec.id, points: rec.points, n: rec.n, kicks: rec.kicks, ...(madeInFun(rec) ? { fun: true } : {}) } };
  };
  const setGuests = (list, less = null) => { const { guests: _, gone: was = [], ...rest } = g.save, gone = [...(less ? [less] : []), ...was.filter(k => k !== less && !list.some(q => q.k === k))].slice(0, GONE); g.save = { ...rest, ...(list.length ? { guests: list } : {}), ...(gone.length ? { gone } : {}) }; onSave(g.save); }; // less: эту убрали. Помним убранные: иначе их вернула бы запасная копия сохранения
  g.keepGuest = ({ rec, line, guest }) => { lent.set(guest.k, rec); write(g.onGuest, guest.k, line); const list = [guest, ...g.guests().filter(q => q.k !== guest.k)]; for (const q of list.slice(GUESTS)) { lent.delete(q.k); write(g.onGuest, q.k, null); } setGuests(list.slice(0, GUESTS)); return guest; };
  g.dropGuest = k => { lent.delete(k); write(g.onGuest, k, null); setGuests(g.guests().filter(q => q.k !== k), k); };
  g.guest = async k => { if (lent.has(k)) return lent.get(k); const raw = g.fetchGuest ? await g.fetchGuest(k) : '', got = readLetter(raw); if (got.rec) { lent.set(k, got.rec); lines.set(got.rec, got.line); return got.rec; } if (raw !== undefined) g.dropGuest(k); return null; }; // null: пропала
  g.watched = id => { if (isOpen(g.save, id)) return false; put({ ...g.save, seen: [...(g.save.seen || []), id] }); g.menu(); return true; }; // чужую запись досмотрели: в этот этап теперь можно играть
  g.watch = dt => { // после шага физики: не горит ли шар, не застрял ли, не дошёл ли
    if (matter.turned) book.look(matter.turned);
    if (quest.on) { if (quest.want[0] || quest.want[1]) g.stir(); quest.step(dt); if (g.mech !== quest.mech) useMech(quest.mech); return; } travel.step(dt);
    const b = bodies.ball, t = b.rb.translation(), v = b.rb.linvel(), sp = Math.hypot(v.x, v.y, v.z); g.steady = v.y - fall > -.5 * PULL * dt ? Math.min(9, g.steady + 1) : 0; fall = v.y;
    if (matter.touch.burn > 2 && !g.won) { g.burn += dt; if (g.burn > .07) burnBall(); } else g.burn = Math.max(0, g.burn - dt * .25); // остывает медленно: иначе по корке от сгоревшего шара лаву проскакивают, касаясь жара урывками
    if (g.stage.pad) {
      const [x0, x1, z0, z1] = g.stage.pad, top = g.stage.top ?? 4, over = t.x > x0 && t.x < x1 && t.z > z0 && t.z < z1 && t.y > top && t.y < top + 4; g.caught = over; // площадка ловит шар, даже если он летит над ней
      if (over && t.y < top + 2 && sp < 3.5) { if (++g.won === WIN_STEPS && !g.showing) win(); } else if (g.won < WIN_STEPS) g.won = 0;
    }
    const trap = g.stage.trap, inside = trap && t.x > trap[0] - .2 && t.x < trap[1] + .2 && t.z > trap[2] - .2 && t.z < trap[3] + .2 && t.y < (g.stage.trapTop ?? 4.6), was = g.stuck;
    g.stuck = inside && sp < (g.stage.n === 1 ? 2.5 : .7) && !g.aiming && g.touched /* ещё не начал: пусть читает задание */ ? g.stuck + dt : Math.max(0, g.stuck - dt * 2);
    const late = g.stage.n === 1 && !g.save.best.pit ? .5 : STUCK; /* первая яма в жизни: совет сразу */ if (g.stuck > late && was <= late && !g.showing) { const h = g.fun ? screen.who === undefined && I18N.t('Шару нужна помощь. Нажмите лампочку, она подскажет') : g.stage.help({ poured: g.poured, wet: b.wet > 1.5, y: t.y, open: mech.on }); if (h || g.fun) screen.pulse(!g.stage.back && Math.hypot(t.x - g.stage.ball[0], t.z - g.stage.ball[2]) > .8 /* шар и так на старте: возвращать некуда */); if (h) screen.hint(h, 8000); /* вдвоём лампочки нет: только мигает возврат шара */ } if (g.stuck < .2) screen.pulse(false);
    if (g.stage.rise && !g.showing) { const low = mech.on && !g.won && t.x < 6.6 && t.y < g.stage.rise, had = g.sunk || 0; g.sunk = low ? had + dt : 0; if (had <= SUNK && g.sunk > SUNK) screen.hint(I18N.t('Насос работает, а шар не всплывает: в колодце что-то мешает. Нажмите «Заново»'), 9000); } // колодец забит предметами: сам этап уже не пройти, говорим об этом
    if (!g.free) screen.score(g.points(), g.kicks);
  };
  g.done = () => g.won >= WIN_STEPS; bodies.buried = () => matter.touch.grain > 6; bodies.dress(skinOf(g.save));
  g.twin = twin; g.machines = (dt, put) => { if (!put && warned > 0) warned -= dt; const two = g.stage.twin && g.stage.twin.moves; for (const m of g.stage.twin ? [own, twin] : [mech]) if (put) m.marks(put); else m.step(dt, two ? m === own ? twin : own : null); if (put) gear.marks(put); else gear.step(dt, { mech, twin }); if (put) sparks(bodies.list, g.land.at, put); }; // у шлюза механизмов два

  // ---------- гонка вдвоём ----------
  g.goal = () => { const s = quest.on ? null : g.free ? stageById(g.first()) : g.stage; return s ? { kind: 'stage', id: s.id, name: s.name } : { kind: 'land', land: quest.info().id, name: quest.info().land }; }; // по чему гоняться: этап или земля, где сейчас игрок
  g.race = goal => g.enter(goal.kind === 'land' ? MAZE : stageById(goal.id), goal);
  const course = () => g.world.parts.filter(p => p.land === g.racing.land);
  g.raced = () => { // { same: ещё в гонке, at: доля пути, done: дошёл }
    const r = g.racing; if (!r) return { same: false, at: 0, done: false }; const t = bodies.ball.rb.translation(); if (r.kind === 'stage') { const [x0, x1, z0, z1] = g.stage.pad, [x, , z] = g.stage.ball; return { same: g.stage.id === r.id, at: g.done() ? 1 : progressOf.stage(t, { x, z }, { x: (x0 + x1) / 2, z: (z0 + z1) / 2 }), done: g.done() }; }
    const list = course(), k = quest.part - list[0].id, done = !!quest.done || quest.state === 'flight' && k >= list.length - 1 || k >= list.length; return { same: quest.on, at: done ? 1 : progressOf.land({ part: k, x: t.x, z: t.z, riding: quest.meta().r.riding }, list), done };
  };

  // Для перемотки: счёт возвращается вместе с миром
  g.meta = () => ({ spent: { ...g.spent }, kicks: g.kicks, from: g.from, poured: { ...g.poured }, won: g.won, stuck: g.stuck, burn: g.burn, caught: g.caught, mech: mech.meta(), twin: g.stage.twin ? twin.meta() : null, gear: gear.meta(), travel: travel.meta(), dug: dig.meta(), quest: quest.on ? quest.meta() : null, rec: rec.mark() });
  g.setMeta = ({ mech: was, twin: pair, gear: wheels, travel: way, dug, quest: q, rec: mark, ...m }) => { rec.resume(mark); /* что отмотали, того не было и в записи */ if (q) quest.setMeta(q); mech.setMeta(was); if (pair) twin.setMeta(pair); gear.setMeta(wheels); travel.setMeta(way); dig.setMeta(dug); Object.assign(g, { ...m, spent: { ...m.spent }, poured: { ...m.poured }, aiming: false }); screen.pulse(false); if (!g.free) screen.score(g.points(), g.kicks); };
  return g;
}
