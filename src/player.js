// Одна игра целиком: свои вещества, предметы, картинка, экран и прогресс. За столом может сидеть один игрок или двое
import { createClip } from './ui/clip.js';
import './lang.js';
import { DT, FLOOR, LIMIT, makeConfig } from './config.js';
import { createBus } from './bus.js';
import { createMatter, TOOL } from './engine/matter.js';
import { createBodies } from './engine/bodies.js';
import { createRewind } from './engine/rewind.js';
import { createPace } from './engine/pace.js';
import { createCamera } from './view/camera.js';
import { createDraw } from './view/draw.js';
import { createMap } from './ui/map.js';
import { createTouch } from './ui/touch.js';
import { createTapes } from './ui/tapes.js';
import { copyText } from './ui/copy.js';
import { createInput } from './play/input.js';
import { createGame, firstOf } from './play/game.js';
import { createTools } from './play/tools.js';
import { createActor } from './play/actor.js';
import { createTips } from './play/tips.js';
import { createReplay } from './play/replay.js';
import { createTempo } from './play/tempo.js';
import { MAZE, SANDBOX, stageById } from './stages.js';
import { emptySave, funOn, isOpen, readSave, sealed } from './score.js';
import { readKeep } from './play/keepsake.js';
import { expose } from './testkit.js';
import { createEars } from './sound/ears.js';
import { MODES } from './sound/speaker.js';
import { ROUND, wordsOf } from './play/force.js';
import { CHANGES } from './materials.js';
import { jitter } from './math.js';
import { RELEASE } from './release.js';

// n: какой по счёту игрок; seat: его место на странице; room: общее для всех, что знает main.js
export function needOf(stage) { // что нужно этапу с первого шага: '' ничего, 'core' вещества, 'all' и соль, ток, насосы, переезд окна
  if (!stage || stage.world || stage.power || stage.gear) return 'all'; return !stage.fills.length ? '' : stage.fills.some(f => /salt|brine/.test(f[1])) ? 'all' : 'core';
}
export async function createPlayer({ n, seat, screen, gpu, rapier, room }) {
  const { query, TEST, LIVE, FLIGHT, hardware, remember, store } = room, hw = hardware(), S = hw.coarse || n ? 3 : +query.get('s') || (gpu.weak ? 3 : 4), cfg = makeConfig(S === 4 ? 4 : 3), canvas = screen.el('view'), bus = createBus(), camera = createCamera(), SAVE = room.saves[n];
  gpu.progress = screen.loading; const draft = TEST && query.has('draft') && query.get('draft') !== '0' /* черновая графика для проверок, игроку не достаётся */, smooth = draft ? false : query.has('smooth') ? query.get('smooth') === '1' : undefined, rich = draft ? false : query.has('rich') ? query.get('rich') !== '0' : hw.rich !== false;
  const save = LIVE ? readSave(store.get(SAVE)) : undefined, start = save || emptySave(), usual = firstOf(start, funOn(start)), opening = n ? usual : query.get('stage') || hw.stage || usual, awake = !LIVE || gpu.gentle ? 'all' : needOf(stageById(opening)); // с какого этапа начнём и какие программы ему нужны сразу
  const matter = await gpu.attempt(() => { const m = createMatter(gpu, cfg); if (awake) m.wake('core'); if (awake === 'all') m.wake('rest'); return m; }); matter.cold = !awake; const draw = await createDraw(gpu, cfg, matter, canvas, { offscreen: !LIVE, smooth, rich, draft, bus });
  const bodies = createBodies({ RAPIER: rapier, cfg, spit: matter.add, bus }); bodies.origin = matter.origin; const input = createInput(canvas, camera);
  const game = createGame({ cfg, matter, bodies, draw, camera, screen, bus, save, onSave: s => { if (LIVE) store.set(SAVE, sealed(s)); }, defer: LIVE ? build => { screen.wait(game.building || I18N.t('Строю страну…')); requestAnimationFrame(() => setTimeout(() => { build(); requestAnimationFrame(() => setTimeout(screen.ready, 60)); }, 40)); } : null, soon: LIVE ? fn => setTimeout(fn, 400) : null });
  const COUNTRY = SAVE + '-country'; if (LIVE) { const kept = await room.vault.get(COUNTRY); game.country = readKeep(kept); if (kept === undefined) room.vault.get(COUNTRY, 6e4).then(r => { if (!game.country && !game.travel.on) game.country = readKeep(r); }); /* диск проснулся поздно: постройки найдутся, пока игрок на этапах */ game.onKeep = r => room.vault.set(COUNTRY, r); game.onTape = (id, t) => room.vault.set(`${SAVE}-tape-${id}`, t); game.fetchTape = id => room.vault.get(`${SAVE}-tape-${id}`); game.haunted(); game.onGuest = (k, line) => room.vault.set(`${SAVE}-guest-${k}`, line); game.fetchGuest = k => room.vault.get(`${SAVE}-guest-${k}`); game.onTake = (k, t) => room.vault.set(`${SAVE}-take-${k}`, t); game.fetchTake = k => room.vault.get(`${SAVE}-take-${k}`); } // страна помнит постройку, этапы помнят лучшее прохождение, свои попытки и чужие записи лежат рядом
  const map = createMap(seat, { onGo: p => game.travel.go(p), onPoint: (x, z) => game.travel.go({ x, z, yaw: camera.goal.yaw, pitch: Math.max(.45, camera.goal.pitch), dist: Math.max(24, Math.min(70, camera.goal.dist)) }) });
  const tools = createTools({ cfg, matter, bodies, camera, input, game, screen, bus }), pace = createPace(), rewind = createRewind({ matter, bodies, snap: cfg.snap, meta: { get: game.meta, set: game.setMeta } });
  game.trek.onBack = () => { game.trek.on = false; game.enter(game.stage); }; const trekCold = () => tools.id === 'cold';
  game.trek.onStart = () => tools.choose(game.trek.tools[0], true); game.trek.input = input;
  input.steer = () => { const q = game.quest; if (!q.on || !q.trek) return null; q.input = input; input.cold = trekCold(); return q; }; screen.on('trekAgain', () => game.restart()); screen.on('trekOut', () => game.load(game.beforeTrek || 'pit')); screen.on('trek', () => { screen.panel(false); game.load('trek'); });
  input.turn = (dx, dy) => game.quest.on ? game.quest.turned(dx, dy) : camera.turn(dx, dy); input.zoom = k => game.quest.on ? game.quest.zoom(k) : camera.zoom(k);
  const voice = room.speaker.seat(), ears = createEars({ bus, speaker: voice, at: (x, y, z) => game.land.at(Math.floor(x), Math.floor(y), Math.floor(z)) });
  matter.budget = Math.max(FLOOR, Math.min(LIMIT, +query.get('budget') || hw.budget || LIMIT));

  // ---------- шаг и кадр ----------
  const me = {}, view = { pause: false, slow: false, heat: false, hold: false }; let mix = 1, holdBack = false, clock = 0; // clock: время по шагам мира, в миллисекундах. По нему работают инструменты, поэтому запись повторяется точно
  const tempo = createTempo({ get: () => view.slow, set: on => { if (view.slow !== on) toggle('slow'); } }), flying = () => game.travel.on && (held.size > 0 || fingers.stick.some(Boolean) || !!fingers.lift), slowly = () => view.slow || tempo.touch || tempo.hand || tempo.shift && (shown() || !game.quest.on && !flying()); // Shift в лабиринте разгоняет шар, а в стране на лету камеру. Везде, где он свободен, он замедляет время
  game.onLoad = (toolsOnly, found) => { if (!toolsOnly) { if (tools.stage !== game.stage) tools.setForce(1); if (view.pause && !busy() && !game.showing) toggle('pause'); /* на новом этапе сила снова обычная. А пауза осталась в прежней попытке, и после «Заново» тоже: иначе мир стоит, и не видно почему */ room.box.note(`${n ? 'второй игрок, ' : ''}этап ${game.stage.id}`); mine = ''; if (game.travel.on) map.set(game.land); map.toggle(false); if (!game.showing) rewind.clear(); tools.reset(); if (FLIGHT && !game.showing && tools.stage !== game.stage && !(game.world && game.world.maze)) camera.intro(); } screen.toolbar(game.tools, Object.fromEntries(game.tools.map(t => [t, game.priceOf(t)])), take, game.stage.tools); hands(); if (found) { tools.choose(found, true); return; } if (game.tools.length && !(toolsOnly && game.tools.includes(tools.id))) tools.choose(game.tools.includes(tools.id) && !toolsOnly && tools.stage === game.stage ? tools.id : game.tools[0], true); else screen.picked(tools.id); tools.stage = game.stage; };
  const actor = createActor({ game, tools, input, camera, bodies, bus }), tips = createTips({ game, screen, input, camera, tools, actor }), replay = createReplay({ game, screen, input, camera, tools, bodies }), shown = () => tips.on || replay.on; // подсказка по шагам и робот, который умеет проходить этапы
  screen.onTamper = () => { if (game.suspect()) screen.scold(I18N.t('Цифры на экране правили руками. Настоящие снова на месте, а шар в штрафном наряде: его снимет честная победа')); };
  game.onBack = () => { if (!game.showing) rewind.clear(); tools.reset(); input.release(); mix = 1; acc = 0; }; // мир вернули к закладке: лента про другое прошлое
  let mine = ''; /* инструмент, который игрок уже выбирал на этом этапе сам */ const taps = () => fingers.on || game.free, take = id => { // инструмент с панели. Пальцем и там, где правая кнопка занята, силу меняет новое касание: вполсилы, втрое, как обычно. Первое только рассказывает про инструмент, даже если он уже в руке
    const again = id === tools.id && id === mine; mine = id; if (!again || !taps() || !tools.bends(id)) return tools.choose(id); const k = ROUND[(ROUND.indexOf(input.mode) + 1) % ROUND.length], more = fingers.on ? I18N.t('касание') : I18N.t('щелчок'); tools.setForce(k); screen.hint(k === 1 ? I18N.t('Снова с обычной силой') : I18N.t('Теперь {0}. Ещё {1}: {2}', wordsOf(id, k), more, k === 3 ? I18N.t('как обычно') : wordsOf(id, 3)), 4000);
  }; tools.how = () => fingers.on ? 'touch' : game.free ? 'click' : 'right';
  input.light = () => { // правая кнопка над островом: вполсилы, если сила у инструмента меняется. В стране и лабиринте она поворачивает взгляд
    if (game.free || game.done() || tools.kicking() || !tools.bends() || !tools.over()) return false; if (LIVE && !room.hardware().force) { room.remember({ force: true }); screen.hint(I18N.t('Правая кнопка: {0}. Обе сразу: {1}. Повернуть остров: WASD, стрелки или правая кнопка мимо острова', wordsOf(tools.id, .5), wordsOf(tools.id, 3)), 9000); } return true;
  }; input.strong = () => !game.done() && !tools.kicking() && tools.bends() && tools.over(); // обе кнопки сразу: втрое сильнее, и в стране тоже
  const toGoal = () => { if (game.stage.pad && !game.quest.on && !game.done() && !view.pause) input.finish = true; }; // толкнуть шар к финишу изо всех сил: на ближайшем шаге мира
  input.second = e => { // на планшете держат ток одним пальцем, а вторым касаются шара: как клавиша C
    if (tools.id !== 'spark' || !game.stage.pad || game.free) return false; const t = bodies.ball.rb.translation(), q = camera.project(t), r = canvas.getBoundingClientRect(), s = input.flip ? -1 : 1; if (Math.hypot(e.clientX - r.left - (q.x * s + 1) / 2 * r.width, e.clientY - r.top - (1 - q.y * s) / 2 * r.height) > 60) return false; toGoal(); return true;
  };
  const hands = () => { const q = game.quest; fingers.actions({ roll: q.on && !q.trek, fly: game.travel.on, jump: q.on && q.skills.jump }); screen.byTaps(taps()); badge(); }, badge = () => screen.force(!shown() && tools.bends() ? input.down ? input.force : input.mode : 1); // на инструменте видно, какая сейчас сила
  function step(now, slow = !shown() && slowly()) { // slow: игрок просит медленное время. Робот ходит с обычным, а запись помнит своё
    tips.step(); replay.step(); if (replay.on) slow = replay.slow; clock += DT * 1000; const speed = tempo.step(slow), dt = DT * speed, react = matter.takeReact(); if (tools.twice) { tools.twice = false; toGoal(); } /* двойное касание шара */ if (react) { react.behind = matter.frame - react.last; bodies.push(react); matter.applied = react.last; if (matter.charged) bodies.charge(matter.charged); } if (game.rec.on) { const c = camera.target; game.rec.input({ eye: camera.eye, dir: camera.ray(input.x, input.y), cam: [c.yaw, c.pitch, c.dist, c.tx, c.ty, c.tz], down: input.down, start: input.start, up: input.up, tool: tools.id, slow, touch: input.touch, force: input.down && tools.bends() ? input.force : 1, finish: input.finish }); } tools.step(clock, dt); game.machines(dt); game.quest.drive(dt);
    if (game.caught) { bodies.ball.rb.setLinearDamping(5); bodies.ball.rb.setAngularDamping(5); } if (bodies.step(dt)) game.lostBall(); game.watch(dt); if (game.rec.on) game.rec.frame({ things: bodies.list.filter(o => o && !o.fixed).map(o => { const t = o.rb.translation(), q = o.rb.rotation(); return [o.slot, o.kind, [t.x, t.y, t.z, q.x, q.y, q.z, q.w]]; }), mechs: [game.mech, game.twin], flow: ['water', 'sand', 'fire'].reduce((s, k) => s + (matter.sounds[k] ? matter.sounds[k].n : 0), 0) });
    bodies.flush((slot, data) => matter.write(matter.buf.vox, data, slot * cfg.VSLOT * 8)); for (const slot of bodies.newborn.splice(0)) matter.forget(slot); matter.thirst = bodies.thirsty(); const { data, nb } = bodies.pack(undefined, matter.frame - matter.applied), act = tools.act; if (act.tool === TOOL.FIRE || act.tool === TOOL.COLD) act.power *= speed;
    matter.step({ dt, bodies: data, nb, act }); if (game.quest.on && game.quest.fresh) { game.quest.fresh = false; rewind.clear(); } if (!game.showing && (!game.quest.on || game.quest.state === 'play')) rewind.tick();
  }
  const ARROW = ['..kkkkk..', '..kyyyk..', '..kyyyk..', '..kyyyk..', 'kkkyyykkk', 'kyyyyyyyk', '.kyyyyyk.', '..kyyyk..', '...kyk...', '....k....'];
  function arrows(now, put) { // стрелки над местом, которое показывает подсказка
    for (const [i, [x, y, z]] of tips.spots().entries()) { const { r, u } = camera, up = .35 + Math.abs(Math.sin(now / 260 - i * .7)) * .4; ARROW.forEach((row, b) => [...row].forEach((ch, a) => { if (ch === '.') return; const h = (a - 4) * .1, v = (ARROW.length - 1 - b) * .1; put(x + r[0] * h + u[0] * v, y + up + r[1] * h + u[1] * v, z + r[2] * h + u[2] * v, .052, ch === 'k' ? [.12, .07, .02, .96] : [1, .82, .2, .98]); })); }
  }
  bus.on('blast', matter.blast); const marks = now => { const out = rewind.active ? [] : tools.marks(now); const put = (x, y, z, k, c) => out.push([x, y, z, k, c]); arrows(now, put); game.quest.marks(put, now); game.machines(0, put); return out; };
  function frame(now, seconds, opt) {
    draw.resize(); if (game.quest.on) game.quest.view(seconds); camera.update(draw.aspect, LIVE ? seconds : undefined); bodies.flush((slot, data) => matter.write(matter.buf.vox, data, slot * cfg.VSLOT * 8));
    draw.frame({ org: matter.origin, uniform: camera.uniform(S, { theme: game.stage.theme, time: matter.clock, mix, heat: view.heat, org: matter.origin }), cam: camera, time: now / 1000, seconds, mix, heat: view.heat, back: rewind.active, cut: game.quest.on, bodies: bodies.pack(mix), eye: tools.aim ? tools.aim.eye : camera.eye, dir: tools.aim ? tools.aim.dir : input.over ? camera.ray(input.x, input.y) : [0, 1, 0], blend: 1 - Math.exp(-seconds / .09), field: game.quest.on && game.quest.trek ? game.quest.field(seconds) : tools.field(seconds), marks: marks(now) }, opt); clip.frame(performance.now(), view.pause);
  }
  function goBack(seconds, aim) { if (game.quest.on && game.quest.trek) return false; /* в походе время назад не идёт: иначе лава не страшна */ if (!rewind.active && rewind.length > 1) game.take(); /* то, что сейчас сотрётся, тоже попытка */ const p = rewind.back(seconds, aim); if (!p) return false; tools.reset(); input.release(); mix = p.mix; screen.rewind(p.left); return aim === undefined || !p.done; }
  function undo(seconds) { // ошибка в лабиринте: время само идёт назад до места, где шар стоял спокойно
    const q = game.quest; if (!q.on || !q.back) return false; if (q.back.aim === undefined) q.back.aim = rewind.find(m => m.quest && m.quest.safe, 1); if (q.back.aim < 0) { q.returned(false); return false; } if (goBack(seconds, q.back.aim)) return true; stopBack(); q.returned(true); return false;
  }
  function stopBack() { if (rewind.active) { rewind.release(); game.branch(); tools.reset(); mix = 1; } screen.rewind(null); }

  // ---------- полёт над страной ----------
  const held = new Set(), KEY = { KeyW: [0, 1, 0], ArrowUp: [0, 1, 0], KeyS: [0, -1, 0], ArrowDown: [0, -1, 0], KeyA: [-1, 0, 0], ArrowLeft: [-1, 0, 0], KeyD: [1, 0, 0], ArrowRight: [1, 0, 0], KeyE: [0, 0, 1], PageUp: [0, 0, 1], KeyQ: [0, 0, -1], PageDown: [0, 0, -1] };
  const fingers = createTouch(seat, { onTouch: on => { screen.fingers(on); if (!on && !game.free) tools.setForce(1); }, onLeap: down => game.quest.leap(down), onHaste: down => game.quest.haste(down), onLull: down => { tempo.finger(down, performance.now()); if (down && LIVE && !hardware().lull) { remember({ lull: true }); screen.hint(I18N.t('Держите, пока нужно медленно. А если коснуться коротко, время останется медленным до следующего касания'), 8000); } } });
  function fly(seconds) { // клавиши и джойстик складываются
    const v = [0, 0, 0], [a, b] = fingers.stick; for (const k of held) KEY[k].forEach((q, i) => { v[i] += q; }); const go = [Math.sign(v[0]) || a, Math.sign(v[1]) || b, Math.sign(v[2]) || fingers.lift]; if (game.quest.on) { game.quest.want = [go[0], go[1]]; game.quest.spin = -Math.sign(v[2]); return; } if (!go.some(Boolean)) return; if (!game.travel.on) { camera.turn(-Math.sign(go[0] + go[2]) * seconds * 280, go[1] * seconds * 170); return; } /* на этапе те же клавиши поворачивают остров */ const fast = tempo.shift ? 2.4 : 1; if (camera.fly(...go, seconds * fast)) game.travel.free();
  }

  // ---------- что слышно в этом кадре ----------
  let from = null, turned = []; const still = { x: 0, y: 0, z: 0, v: 0, on: 0 }, HISS = CHANGES.findIndex(c => c.id === 'lava-rock'), DRIP = CHANGES.findIndex(c => c.id === 'steam-water');
  function sizzle() { // лава стынет с шипением, остывший пар капает
    const now = matter.turned, more = k => turned.length ? (now[k] - turned[k]) / 8 / S ** 3 : 0, a = more(HISS), b = more(DRIP), m = matter.sounds; if (a > .03 && m.lava) bus.emit('quench', { ...m.lava, power: Math.min(.6, .2 + a) }); if (b > 0 && m.steam && Math.random() < Math.min(.25, b * 4)) bus.emit('drop', { x: m.steam.x + jitter(4), y: m.steam.y, z: m.steam.z + jitter(4) }); turned = [...now];
  }
  function listen(seconds, quiet) {
    if (quiet || view.pause || view.hold || !seconds) return ears.hear({ quiet: true }); const q = game.quest, e = camera.eye, b = bodies.ball && bodies.ball.rb, back = rewind.active; let ball = still, wind = 0;
    if (b && !back) { const t = b.translation(), v = b.linvel(), h = Math.hypot(v.x, v.z), under = h > .25 && bodies.probe([t.x, t.y, t.z], [0, -1, 0], .9); ball = { x: t.x, y: t.y, z: t.z, v: h, on: under ? under.body ? under.body.kind : under.kind : 0 }; wind = Math.min(.7, Math.max(0, (Math.hypot(h, v.y) - 7) / 16)); }
    if (from && game.travel.on) wind = Math.max(wind, Math.min(.55, Math.hypot(e[0] - from[0], e[1] - from[1], e[2] - from[2]) / seconds / 60)); from = [...e]; if (q.on) wind = Math.max(wind, q.storm());
    if (!back) sizzle(); ears.hear({ seconds, eye: e, right: camera.r, slow: Math.max(tempo.part, shown() && slowly() ? 1 : 0), thin: bodies.pull < 8, ball, matter: back ? null : matter.sounds, tool: back ? null : tools.using(), gear: back ? null : game.gear.noise(), gate: back ? null : game.mech.gate(), rumble: back ? null : q.noise(), hum: back ? null : matter.sounds.hum, wind, rewind: back });
  }

  // ---------- остров уже на экране: спокойно собираем то, без чего он открылся ----------
  let woken = null, sleepy = false, done, failed; me.woke = new Promise((yes, no) => { done = yes; failed = no; }); me.woke.catch(() => { });
  const wake = () => woken ||= (async () => { gpu.progress = null; if (matter.cold) { await gpu.attempt(() => matter.wake('core')); matter.cold = false; begun = 0; } await gpu.attempt(() => matter.wake('rest')); done(); })().catch(failed);
  const waits = () => { const w = matter.waits(); if (w && !sleepy) screen.hint(I18N.t('Минутку'), 3000); if (!w && sleepy && !game.free) game.retell(); /* «Минутку» стёрла задание: вернём его */ sleepy = w; return w; }; // вещество уже просят, а программы ещё не готовы: мир ждёт

  let last = 0, acc = 0, fpsAt = 0, frames = 0, begun = 0, drawn = false, late = 0, rush = 4; // rush: сколько шагов за кадр, когда показ спешит к выбранному действию
  function loop(now, asleep) { // один кадр браузера. asleep: вкладка скрыта или игра перезапускается
    draw.beat(now); begun ||= now; if (asleep || now - last > 1000) { listen(0, true); last = fpsAt = now; frames = 0; return; } if (matter.busy()) { late++; return; } // видеокарта не успевает: не копим очередь
    const seconds = Math.min(.1, (now - last) / 1000 || 0); last = now; frames++;
    fly(0); if (undo(seconds) || holdBack && !shown() && !screen.isWon() && !view.hold && goBack(seconds)) acc = 0; else {
      if (rewind.active) stopBack(); if (replay.seeking) { rush = late > 1 ? Math.max(2, rush * .6) : Math.min(24, rush + 1); acc = 0; for (let k = 0; k < rush && replay.seeking; k++) step(now); } else if (view.pause || view.hold || waits()) { acc = 0; input.used(); } else { const pace = replay.on ? replay.speed : 1, most = Math.max(2, Math.ceil(pace * 2)); acc += (shown() && slowly() ? seconds * .25 : seconds) * pace; let k = 0; while (acc >= DT - .0008 && k < most) { step(now); /* робот и запись считают шаги, поэтому «медленно» там просто реже шагает */ acc -= DT; k++; } if (k === most) acc = Math.min(acc, DT); }
      mix = view.pause || view.hold ? 1 : Math.min(1, Math.max(0, acc / DT)); if (!game.quest.on) fly(seconds);
    }
    late = 0; frame(now, seconds); listen(seconds, replay.seeking); if (!drawn) { drawn = true; gpu.dev.queue.onSubmittedWorkDone().then(() => { screen.ready(); wake(); }); } // заставка уходит, когда остров уже виден
    tips.check(); replay.check(); if (replay.on) { replay.track(); screen.replayAt(replay.at()); } screen.ghost(shown() && !replay.over && !replay.seeking ? input : null, input.down, replay.on ? { force: input.force, touch: input.touch } : null); screen.cost(!shown() && !game.free && !screen.isWon() ? tools.bill() : null, input, now); if (frames % 4 === 0) screen.peek(input); badge(); screen.lull(slowly() || shown() && replay.slow); screen.tick(now); screen.spin(now); if (!view.pause && !view.hold) game.tickUndo(seconds); game.tickCountry(seconds); if (map.shown) { const b = bodies.ball.rb.translation(); map.tick(camera, b); } if (now - fpsAt > 500) { const fps = frames * 1000 / (now - fpsAt); fpsAt = now; frames = 0; every(now, fps); }
  }
  let tipped = false, tired = 0;
  let pace_ = 0; me.facts = () => [`точность ${S}, красивая графика ${draw.rich ? 'да' : draw.refused ? 'не подошла: ' + draw.refused.slice(0, 120) : 'нет'}, предел кубиков ${Math.round(matter.budget)}, картинка ${draw.size.join('×')}, буферы ${Math.round(gpu.taken / 1048576)} МБ`, `этап ${game.stage ? game.stage.id : 'не выбран'}, идёт ${Math.round(matter.frame / 60)} с, кубиков ${Math.round(matter.alive())}, предметов ${bodies.list.filter(Boolean).length}, кадров в секунду ${Math.round(pace_)}${matter.time.known ? `, физика ${matter.time.sim.toFixed(1)} мс, картинка ${matter.time.draw.toFixed(1)} мс` : ''}`, gpu.error && `ошибка видеокарты: ${gpu.error}`]; // для данных об ошибке
  function every(now, fps) { // дважды в секунду
    pace_ = fps; hands(); screen.fps(fps); if (!matter.cold) draw.tune(fps); screen.canRewind(!(game.quest.on && game.quest.trek) && (rewind.length > 1 || rewind.active || fresh())); const t = matter.time;
    if (!view.pause && !slowly() && !rewind.active && !matter.cold && now - begun > 6000) { const p = pace.tick({ fps, alive: matter.alive(), budget: matter.budget, ms: t.known && t.sim + Math.min(t.draw, 4) }); if (p.budget !== matter.budget) { matter.budget = p.budget; remember({ budget: Math.round(p.budget) }); } if (p.coarse && S > 3) room.lighten(); if (p.roomy && hardware().coarse) remember({ coarse: undefined }); }
    const n = v => Math.round(v).toLocaleString(I18N.tag); screen.info(gpu.error && !draw.refused ? I18N.t('Ошибка: ') + gpu.error.slice(0, 120) : I18N.t('Кубиков: {0} из {1}\nПредметов: {2}\n{3}Видеокарта: {4}\nВыпуск {5}', n(matter.alive()), n(matter.budget), bodies.list.filter(Boolean).length, t.known ? I18N.t('Физика {0} мс, картинка {1} мс\n', t.sim.toFixed(1), t.draw.toFixed(1)) : '', gpu.name, I18N.release(RELEASE)));
    tired = draw.strained() && fps < 28 && !view.pause ? tired + 1 : 0; if (tired === 16) screen.hint(I18N.t('Красивая графика тяжела для этой видеокарты. Выключить её можно в меню «Ещё»'), 10000);
    if (!tipped && gpu.windowsBuiltIn && fps < 45 && now - begun > 12000) { tipped = true; screen.hint(I18N.t('Игра идёт на встроенной видеокарте. Как включить мощную, написано в меню «Ещё»'), 9000); }
  }

  // ---------- кнопки и клавиши ----------
  const refused = () => { screen.el('rich').disabled = true; console.warn('красивая графика не подошла:', draw.refused); screen.hint(I18N.t('Красивая графика не подошла этой видеокарте, рисую просто'), 7000); };
  async function beauty() { const on = !draw.rich; await draw.choose(on); if (draw.refused) refused(); else remember({ rich: on }); screen.pressed('rich', draw.rich); } // выбор запоминается
  const tapes = createTapes(seat, { save: () => game.save, stage: () => game.stage, fun: () => game.fun, peek: game.peek, keep: game.keepGuest, drop: game.dropGuest, tape: game.tape, guest: game.guest, take: game.takeOf, keepTake: game.saveTake, dropTake: game.dropTake, running: game.running, line: game.letter, show: shelfShow, play: (id, fun) => { shut(); game.load(id, false, !!fun); } });
  const BOX = { book: [screen.reading, screen.openBook], skins: [screen.fitting, screen.openSkins], tapes: [() => tapes.on, on => { if (on) { game.take(); game.settle(); } tapes.open(on, fingers.on); }] }, busy = () => Object.keys(BOX).find(k => BOX[k][0]()); let halted = false; // книга, примерочная и записи: пока они открыты, игра стоит
  const open = (id, on) => { const [is, set] = BOX[id]; if (on === is()) return; if (on && busy()) open(busy(), false); screen.panel(false); map.toggle(false); if (on) { halted = !view.pause; if (halted) toggle('pause'); } else if (halted && view.pause) toggle('pause'); set(on); }, shut = () => { if (busy()) open(busy(), false); }, dressing = () => { if (!shown() && !view.hold) open('skins', true); }, shelves = () => { if (!shown() && !view.hold) open('tapes', true); }; screen.on('tapesOpen', shelves); screen.on('tapesClose', shut);
  screen.on('bookOpen', () => open('book', true)); screen.on('found', () => open(screen.foundOpens(), true)); screen.on('bookClose', shut); screen.on('skinsOpen', dressing); screen.on('skinsClose', shut); screen.onWear = id => { if (game.wear(id)) bus.emit('dress', { id }); };
  me.race = { ready: goal => { enough(); shut(); screen.panel(false); map.toggle(false); if (view.pause) toggle('pause'); game.race(goal); }, progress: () => game.raced().at, done: () => game.raced().done, same: () => game.raced().same, hold: on => { view.hold = on; letGo(); }, show: screen.race, tell: e => { if (e === 'stop') screen.hint(I18N.t('Гонка прервана: игроки на разных этапах'), 5000); else bus.emit(e, {}); }, leave: () => { const maze = game.stage === MAZE; if (maze) { game.racing = null; game.load(MAZE.id, true); } else { game.racing = null; game.touched = false; game.restart(); } } };
  me.sound = () => { screen.el('sound').textContent = I18N.t('Звук: ') + MODES[room.speaker.mode]; }; screen.on('sound', room.sound); me.sound(); me.retongue = () => { screen.retongue(); game.retongue(); map.retongue(); tapes.retongue(); me.sound(); }; // сменили язык: мир и попытка остаются как есть
  const toggle = (key, id = key) => { view[key] = !view[key]; screen.pressed(id, view[key]); };
  const roll = (t, opt) => { if (rewind.active) stopBack(); if (view.pause) toggle('pause'); if (view.slow) toggle('slow'); screen.panel(false); map.toggle(false); replay.start(t, opt); }; // пустить запись
  function shelfShow(t, whose) { // показать запись из окна и вернуться в него же. Чужую досмотрели до конца: её этап открыт
    const guest = whose === 'guest';
    if (shown()) return; if (game.racing) { tapes.news(I18N.t('Сначала закончите гонку')); return; } const won = screen.isWon() && !game.quest.on /* итог лабиринта: прежний итог этапа тут чужой */ && game.rewon, shut_ = !isOpen(game.save, t.id); let fresh = false; shut(); roll(t, { whose, whole: () => { fresh = guest && game.watched(t.id); if (fresh) screen.tapeEnd = I18N.t(', этап открыт'); }, after: () => { if (won) won(); open('tapes', true); if (guest) tapes.after(t.id, !shut_ ? '' : fresh ? 'open' : 'more'); } });
  }
  screen.on('tapeCopy', async () => { if (!replay.rec) return; const line = game.letter(replay.rec); screen.copied(!!line && await copyText(line), line); });
  async function watch() { // смотреть лучшее прохождение этого этапа
    if (shown() || !replay.may()) return; const { stage, fun } = game, won = screen.isWon(), t = await game.tape(stage.id, fun); if (game.stage !== stage || game.fun !== fun || shown()) return; if (!t) { screen.hint(I18N.t('Запись не нашлась. Она появится, когда вы снова пройдёте этап'), 5000); if (won) game.rewon(); return; }
    roll(t, { after: won ? game.rewon : null });
  }
  async function watchThis() { // смотреть попытку, итог которой на экране, даже если она хуже лучшей
    if (shown() || game.racing) return; const { stage, rewon } = game, t = await game.takeOf(screen.el('tapeThis').dataset.take); if (game.stage !== stage || !screen.isWon() || shown()) return; if (!t) { screen.hint(I18N.t('Запись не нашлась. Она появится, когда вы снова пройдёте этап'), 5000); return; }
    roll(t, { whose: 'take', after: rewon });
  }
  const goTo = go => { if (!replay.on) return; if (view.pause) toggle('pause'); go(); }, knob = () => { if (replay.over) goTo(() => replay.seek(-1)); else toggle('pause'); }; // к действию; в конце та же кнопка начинает сначала
  screen.on('maze', () => { screen.panel(false); game.load(MAZE.id); }); const enough = () => { if (!shown()) return; if (view.pause) toggle('pause'); if (view.slow) toggle('slow'); tips.stop(); replay.stop(); }, calm = fn => () => { shut(); if (shown()) enough(); else fn(); }, tip = () => { shut(); /* кнопки сверху видны и рядом с открытым окном: сначала закрываем его, иначе игра пойдёт под ним */ if (rewind.active) stopBack(); if (view.pause) toggle('pause'); tips.ask(); }; screen.on('tip', () => { if (replay.on) replay.stop(); else tip(); }); screen.on('showStop', enough); screen.on('tapeStop', enough); screen.on('tapeWon', watch); screen.on('tapeThis', watchThis); screen.on('tapePause', () => knob()); screen.on('tapeSlower', () => replay.faster(-1)); screen.on('tapeFaster', () => replay.faster(1)); screen.on('tapeCam', () => replay.home()); screen.onSeek = k => goTo(() => replay.seek(k)); screen.on('return', calm(game.returnBall)); screen.on('again', calm(game.restart)); screen.on('more', () => { shut(); map.toggle(false); screen.panel(); }); screen.on('places', () => { shut(); screen.panel(false); map.toggle(); }); screen.on('sandbox', () => { screen.panel(false); game.load(SANDBOX.id); }); screen.on('openAll', () => game.openAll(!game.save.all));
  screen.on('task', () => { if (!shown() && !busy()) game.retell(); }); screen.on('pause', () => toggle('pause')); screen.on('slow', () => toggle('slow')); screen.on('heat', () => toggle('heat')); screen.on('rich', beauty); screen.on('next', game.next); screen.on('time', () => game.daytime(1)); screen.on('better', game.restart); screen.gpuTip(gpu.windowsBuiltIn);
  const back = screen.el('back'), fresh = () => !!game.undo && !game.touched, hold = on => { if (on && fresh()) { game.undoRestart(); return; } if (on && !holdBack && LIVE && !shown() && !screen.isWon() && !view.hold && !rewind.active && rewind.length < 2) screen.hint(I18N.t('Мотать назад пока нечего'), 2500); holdBack = on; }; /* сразу после «Заново» перемотка возвращает стёртое */ screen.on('undo', game.undoRestart); back.addEventListener('pointerdown', e => { back.setPointerCapture(e.pointerId); hold(true); }); for (const e of ['pointerup', 'pointercancel', 'lostpointercapture']) back.addEventListener(e, () => hold(false));
  back.addEventListener('keydown', e => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); hold(true); } }); back.addEventListener('keyup', () => hold(false)); back.addEventListener('contextmenu', e => e.preventDefault());
  // Клавиша уже переведена на язык первого игрока: { code, shift, repeat, free, stop }. shift: нажат ли хоть один, для второго игрока неизвестно; free: не занята ли она кнопкой на экране
  if (!n) input.onBare = tempo.bare;
  function keydown(k) {
    fingers.show(false); screen.bubble.hide(); const { code } = k; if (code.startsWith('Shift')) tempo.key(code, true); else if (k.shift === false) tempo.bare(); if (shown()) { if (['Escape', 'KeyH', 'KeyR', 'KeyV', 'KeyP'].includes(code)) enough(); if (code === 'Space' && !k.repeat) { k.stop(); knob(); } if (code === 'KeyF' && !k.repeat) tempo.press(true, performance.now()); const hop = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[code]; if (hop && replay.on) { k.stop(); goTo(() => replay.hop(hop)); } return; } // показ: клавиши ждут, остаются пауза, медленно, прошлое и следующее действие и «хватит»
    if (busy()) { if (code === 'Escape' || code === { skins: 'KeyO', tapes: 'KeyL' }[busy()]) shut(); return; } if (game.quest.on && !screen.isWon()) { if (code === 'Space') { k.stop(); if (!k.repeat) game.quest.leap(true); return; } if (code.startsWith('Shift')) { if (!k.repeat) game.quest.haste(true); return; } } if (KEY[code]) { held.add(code); k.stop(); return; }
    if (k.repeat) return; const d = /^(?:Digit|Numpad)([1-9])$/.exec(code); if (d && game.tools[d[1] - 1]) return take(game.tools[d[1] - 1]);
    if (code === 'KeyZ') hold(true); if (code === 'KeyO') dressing(); if (code === 'KeyL') shelves(); if (code === 'KeyU') room.sound(); if (code === 'KeyV' || code === 'KeyR') { game.restart(); return; } if (code === 'KeyP') watch(); if (screen.isWon()) return; // пока открыт итог, остальные буквы не трогают этап
    if (code === 'KeyJ') { map.toggle(false); screen.flip(); } if (code === 'KeyC') toGoal(); if (code === 'KeyN') game.daytime(1); if (code === 'KeyM' && game.travel.on) { screen.panel(false); map.toggle(); } if (code === 'KeyH' && tips.may()) tip(); if (code === 'KeyB') game.returnBall(); if (code === 'KeyF') tempo.press(true, performance.now()); if (code === 'KeyT') toggle('heat'); if (code === 'KeyG' && !screen.el('rich').disabled) beauty(); if (code === 'Space' && k.free) { k.stop(); toggle('pause'); } if (code === 'Escape') { screen.panel(false); map.toggle(false); }
  }
  function keyup(k) { if (k.code === 'Space' && game.quest.on) game.quest.leap(false); if (k.code.startsWith('Shift')) { tempo.key(k.code, false); game.quest.haste(false); } if (k.code === 'KeyF') tempo.press(false, performance.now()); if (k.shift === false) tempo.bare(); held.delete(k.code); if (k.code === 'KeyZ') hold(false); }
  const letGo = () => { held.clear(); tempo.letGo(); hold(false); input.release(); game.quest.leap(false); game.quest.haste(null); }; // окно потеряло клавиатуру

  { const fun = funOn(game.save); game.load(n ? game.first(fun) : query.get('stage') || hw.stage || game.first(fun), true, fun); } camera.update(1.6, LIVE ? 0 : undefined); screen.pressed('rich', draw.rich); if (gpu.old) screen.el('rich').disabled = true; /* старой видеокарте красивая графика не по силам */ if (draw.refused) refused(); if (!LIVE) screen.ready();
  screen.known = () => game.save.tricks; const clipSay = screen.el('clipSay'), clip = createClip({ canvas: screen.el('view'), replay, say: text => { clipSay.textContent = text; clipSay.hidden = !text; }, busy: on => { screen.el('tapeClip').disabled = on; } }); screen.on('tapeClip', () => { const r = replay.rec; if (!r || clip.on) return; const s = stageById(r.id); if (view.slow) toggle('slow'); if (view.pause) toggle('pause'); clip.start({ title: s.name, score: r.points ? String(r.points) : '', name: `elementary-world-${s.n}`, restart: () => replay.seek(-1) }); });
  if (TEST) expose({ store, cfg, gpu, matter, bodies, draw, camera, input, game, tools, rewind, screen, map, bus, ears, listen, speaker: room.speaker, actor, tips, replay, tapes, clip, tempo, slowly, watch, step, frame, goBack, stopBack, undo, view, setMix: v => { mix = v; } }, n ? 'KIT2' : 'KIT');
  if (room.tablet) fingers.show(true); const flip = on => { input.flip = map.flip = fingers.flip = screen.bubble.flip = on; }; // вторая половина вверх ногами
  return Object.assign(me, { n, seat, screen, game, draw, matter, input, fingers, hands, flip, fly, loop, keydown, keyup, letGo, side: k => { ears.side = k; }, hide: () => { game.saveCountry(); game.take(); game.settle(); }, leave: () => { game.saveCountry(); game.take(); game.settle(); ears.leave(); voice.leave(); } });
}
