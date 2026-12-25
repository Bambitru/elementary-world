// Запуск: собирает части вместе и крутит кадры
import RAPIER from '@dimforge/rapier3d-compat';
import { DT, FLOOR, LIMIT, makeConfig } from './config.js';
import { createBus } from './bus.js';
import { openGPU } from './engine/gpu.js';
import { createMatter, TOOL } from './engine/matter.js';
import { createBodies } from './engine/bodies.js';
import { createRewind } from './engine/rewind.js';
import { createPace } from './engine/pace.js';
import { createCamera } from './view/camera.js';
import { createDraw } from './view/draw.js';
import { createScreen } from './ui/screen.js';
import { createMap } from './ui/map.js';
import { createInput } from './play/input.js';
import { createGame } from './play/game.js';
import { createTools } from './play/tools.js';
import { MAZE, SANDBOX } from './stages.js';
import { mergeSaves, readSave } from './score.js';
import { openMemory } from './memory.js';
import { expose } from './testkit.js';

const query = new URLSearchParams(location.search), TEST = query.has('test'), LIVE = !TEST || query.get('test') === 'live', FLIGHT = !TEST || query.has('flight'), SAVE = 'elementary-world', HARDWARE = 'elementary-world-gpu';
let store = { get: () => null, set() { }, lasting: false }; // в проверках без живого цикла ничего не помним
const hardware = () => { try { const h = JSON.parse(store.get(HARDWARE)); return h && typeof h === 'object' ? h : {}; } catch { return {}; } };

async function start() {
  const screen = createScreen(), memory = LIVE ? openMemory({ [SAVE]: mergeSaves, [HARDWARE]: null }) : store; let gpu; try { gpu = await openGPU(); } catch (e) { return screen.fail(e.message); }
  const quiet = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = quiet; // Rapier ругается на собственный запуск
  store = await memory; const hw = hardware(), S = hw.coarse ? 3 : +query.get('s') || (gpu.weak ? 3 : 4), cfg = makeConfig(S === 4 ? 4 : 3), canvas = screen.el('view'), bus = createBus(), camera = createCamera();
  gpu.progress = screen.loading; let matter, draw; const smooth = query.has('smooth') ? query.get('smooth') === '1' : undefined, rich = query.has('rich') ? query.get('rich') !== '0' : hw.rich !== false;
  try { matter = await gpu.attempt(() => createMatter(gpu, cfg)); draw = await createDraw(gpu, cfg, matter, canvas, { offscreen: !LIVE, smooth, rich, bus }); }
  catch (e) { return screen.fail('Видеокарта не приняла программу игры. Обновите браузер, а если не поможет, пришлите мне этот текст: ' + e.message.slice(0, 300)); }
  const bodies = createBodies({ RAPIER, cfg, spit: matter.add, bus }); bodies.origin = matter.origin; const input = createInput(canvas, camera);
  const game = createGame({ cfg, matter, bodies, draw, camera, screen, bus, save: LIVE ? readSave(store.get(SAVE)) : undefined, onSave: s => { if (LIVE) store.set(SAVE, JSON.stringify(s)); }, defer: LIVE ? build => { screen.wait(game.building || 'Строю страну…'); requestAnimationFrame(() => setTimeout(() => { build(); requestAnimationFrame(() => setTimeout(screen.ready, 60)); }, 40)); } : null });
  const map = createMap({ onGo: p => game.travel.go(p), onPoint: (x, z) => game.travel.go({ x, z, yaw: camera.goal.yaw, pitch: Math.max(.45, camera.goal.pitch), dist: Math.max(24, Math.min(70, camera.goal.dist)) }) });
  const tools = createTools({ cfg, matter, bodies, camera, input, game, screen, bus }), pace = createPace(), rewind = createRewind({ matter, bodies, snap: cfg.snap, meta: { get: game.meta, set: game.setMeta } });
  input.turn = (dx, dy) => game.quest.on ? game.quest.turned(dx, dy) : camera.turn(dx, dy); input.zoom = k => game.quest.on ? game.quest.zoom(k) : camera.zoom(k);
  matter.budget = Math.max(FLOOR, Math.min(LIMIT, +query.get('budget') || hw.budget || LIMIT));

  // ---------- сбой или слабая видеокарта: запомнить, на каком этапе были, и начать полегче ----------
  let dead = false; const remember = o => store.set(HARDWARE, JSON.stringify({ ...hardware(), ...o })), reload = ms => { if (LIVE) setTimeout(() => location.reload(), ms); };
  function rescue(why, lighter) {
    if (dead) return; dead = true; console.error('сбой', why); const now = Date.now(), again = now - (hardware().crash || 0) < 20000; remember({ crash: now, stage: game.stage && game.stage.id, ...(lighter ? { budget: Math.max(FLOOR, Math.round(matter.budget * .6)), ...(draw.rich ? { rich: false, sorry: true } : {}) } : {}) });
    if (again || !store.lasting) return screen.fail('Игра ' + (again ? 'дважды подряд ' : '') + 'не выдержала. Обновите страницу, а если повторится, пришлите мне этот текст: ' + why); screen.fail(lighter ? 'Видеокарта не справилась. Перезапускаю игру полегче…' : 'Игра споткнулась. Перезапускаю…', 'Минутку'); reload(1300);
  }
  function lighten() { // мелкая сетка не по силам: та же игра на крупной. Если запомнить негде, не перезапускаем по кругу
    remember({ coarse: true, stage: game.stage.id }); if (!store.lasting) return; dead = true; screen.fail('Делаю физику полегче, чтобы игра шла плавно…', 'Минутку'); reload(900);
  }
  gpu.dev.lost.then(i => { if (i.reason !== 'destroyed') rescue(i.message || 'видеокарта сбросилась', true); });

  // ---------- шаг и кадр ----------
  const view = { pause: false, slow: false, heat: false }; let mix = 1, holdBack = false;
  game.onLoad = (toolsOnly, found) => { if (!toolsOnly) { if (game.travel.on) map.set(game.land); map.toggle(false); rewind.clear(); tools.reset(); if (FLIGHT && tools.stage !== game.stage && !(game.world && game.world.maze)) camera.intro(); } screen.toolbar(game.tools, game.stage.price, tools.choose); if (found) { tools.choose(found, true); return; } if (game.tools.length && !(toolsOnly && game.tools.includes(tools.id))) tools.choose(game.tools.includes(tools.id) && !toolsOnly && tools.stage === game.stage ? tools.id : game.tools[0], true); else screen.picked(tools.id); tools.stage = game.stage; };
  function step(now, speed) {
    const dt = DT * speed, react = matter.takeReact(); if (react) { react.behind = matter.frame - react.last; bodies.push(react); matter.applied = react.last; } tools.step(now, dt); game.mech.step(dt); game.quest.drive(dt);
    if (game.caught) { bodies.ball.rb.setLinearDamping(5); bodies.ball.rb.setAngularDamping(5); } if (bodies.step(dt)) game.lostBall(); game.watch(dt);
    bodies.flush((slot, data) => matter.write(matter.buf.vox, data, slot * cfg.VSLOT * 8)); for (const slot of bodies.newborn.splice(0)) matter.forget(slot); const { data, nb } = bodies.pack(undefined, matter.frame - matter.applied), act = tools.act; if (act.tool === TOOL.FIRE || act.tool === TOOL.COLD) act.power *= speed;
    matter.step({ dt, bodies: data, nb, act }); if (game.quest.on && game.quest.fresh) { game.quest.fresh = false; rewind.clear(); } if (!game.quest.on || game.quest.state === 'play') rewind.tick();
  }
  bus.on('blast', matter.blast); const marks = now => { const out = rewind.active ? [] : tools.marks(now); const put = (x, y, z, k, c) => out.push([x, y, z, k, c]); game.quest.marks(put, now); game.mech.marks(put); return out; };
  function frame(now, seconds, opt) {
    draw.resize(); if (game.quest.on) game.quest.view(seconds); camera.update(draw.aspect, LIVE ? seconds : undefined); bodies.flush((slot, data) => matter.write(matter.buf.vox, data, slot * cfg.VSLOT * 8));
    draw.frame({ org: matter.origin, uniform: camera.uniform(S, { theme: game.stage.theme, time: matter.clock, mix, heat: view.heat, org: matter.origin }), cam: camera, time: now / 1000, seconds, mix, heat: view.heat, back: rewind.active, cut: game.quest.on, bodies: bodies.pack(mix), eye: camera.eye, dir: input.over ? camera.ray(input.x, input.y) : [0, 1, 0], blend: 1 - Math.exp(-seconds / .09), marks: marks(now) }, opt);
  }
  function goBack(seconds, aim) { const p = rewind.back(seconds, aim); if (!p) return false; tools.reset(); input.release(); mix = p.mix; screen.rewind(p.left); return aim === undefined || !p.done; }
  function undo(seconds) { // ошибка в лабиринте: время само идёт назад до места, где шар стоял спокойно
    const q = game.quest; if (!q.on || !q.back) return false; if (q.back.aim === undefined) q.back.aim = rewind.find(m => m.quest && m.quest.safe, 1); if (q.back.aim < 0) { q.returned(false); return false; } if (goBack(seconds, q.back.aim)) return true; stopBack(); q.returned(true); return false;
  }
  function stopBack() { if (rewind.active) { rewind.release(); tools.reset(); mix = 1; } screen.rewind(null); }

  // ---------- полёт над страной ----------
  const held = new Set(), KEY = { KeyW: [0, 1, 0], ArrowUp: [0, 1, 0], KeyS: [0, -1, 0], ArrowDown: [0, -1, 0], KeyA: [-1, 0, 0], ArrowLeft: [-1, 0, 0], KeyD: [1, 0, 0], ArrowRight: [1, 0, 0], KeyE: [0, 0, 1], PageUp: [0, 0, 1], KeyQ: [0, 0, -1], PageDown: [0, 0, -1] };
  function fly(seconds) { const v = [0, 0, 0]; for (const k of held) KEY[k].forEach((a, i) => { v[i] += a; }); if (game.quest.on) { game.quest.want = [Math.sign(v[0]), Math.sign(v[1])]; game.quest.spin = -Math.sign(v[2]); return; } if (!held.size || !game.travel.on) return; const fast = held.fast ? 2.4 : 1; if (camera.fly(...v.map(a => Math.sign(a)), seconds * fast)) game.travel.free(); }

  let last = 0, acc = 0, fpsAt = 0, frames = 0, begun = 0, drawn = false;
  function loop(now) {
    requestAnimationFrame(loop); draw.beat(now); begun ||= now; if (document.hidden || dead || now - last > 1000) { last = fpsAt = now; frames = 0; return; } if (matter.busy()) return; // видеокарта не успевает: не копим очередь
    const seconds = Math.min(.1, (now - last) / 1000 || 0); last = now; frames++;
    try {
      fly(0); if (undo(seconds) || holdBack && !screen.isWon() && goBack(seconds)) acc = 0; else {
        if (rewind.active) stopBack(); if (view.pause) { acc = 0; input.used(); } else { acc += seconds; let n = 0; while (acc >= DT - .0008 && n < 2) { step(now, view.slow ? .2 : 1); acc -= DT; n++; } if (n === 2) acc = Math.min(acc, DT); }
        mix = view.pause ? 1 : Math.min(1, Math.max(0, acc / DT)); if (!game.quest.on) fly(seconds);
      }
      frame(now, seconds); if (!drawn) { drawn = true; gpu.dev.queue.onSubmittedWorkDone().then(screen.ready); } // заставка уходит, когда остров уже виден
    } catch (e) { return rescue(String(e && e.message || e), false); }
    screen.tick(now); if (map.shown) { const b = bodies.ball.rb.translation(); map.tick(camera, b); } if (now - fpsAt > 500) { const fps = frames * 1000 / (now - fpsAt); fpsAt = now; frames = 0; every(now, fps); }
  }
  let tipped = false, tired = 0;
  function every(now, fps) { // дважды в секунду
    screen.fps(fps); draw.tune(fps); screen.canRewind(rewind.length > 1 || rewind.active); const t = matter.time;
    if (!view.pause && !view.slow && !rewind.active && now - begun > 6000) { const p = pace.tick({ fps, alive: matter.alive(), budget: matter.budget, ms: t.known && t.sim + Math.min(t.draw, 4) }); if (p.budget !== matter.budget) { matter.budget = p.budget; remember({ budget: Math.round(p.budget) }); } if (p.coarse && S > 3) lighten(); if (p.roomy && hardware().coarse) remember({ coarse: undefined }); }
    const n = v => Math.round(v).toLocaleString('ru-RU'); screen.info(gpu.error && !draw.refused ? 'Ошибка: ' + gpu.error.slice(0, 120) : `Кубиков: ${n(matter.alive())} из ${n(matter.budget)}\nПредметов: ${bodies.list.filter(Boolean).length}\n${t.known ? `Физика ${t.sim.toFixed(1)} мс, картинка ${t.draw.toFixed(1)} мс\n` : ''}Видеокарта: ${gpu.name}`);
    tired = draw.strained() && fps < 28 && !view.pause ? tired + 1 : 0; if (tired === 16) screen.hint('Красивая графика тяжела для этой видеокарты. Выключить её можно в меню «Ещё»', 10000);
    if (!tipped && gpu.windowsBuiltIn && fps < 45 && now - begun > 12000) { tipped = true; screen.hint('Игра идёт на встроенной видеокарте. Как включить мощную, написано в меню «Ещё»', 9000); }
  }

  // ---------- кнопки и клавиши ----------
  const refused = () => { screen.el('rich').disabled = true; console.warn('красивая графика не подошла:', draw.refused); screen.hint('Красивая графика не подошла этой видеокарте, рисую просто', 7000); };
  async function beauty() { const on = !draw.rich; await draw.choose(on); if (draw.refused) refused(); else remember({ rich: on }); screen.pressed('rich', draw.rich); } // выбор запоминается
  const toggle = (key, id = key) => { view[key] = !view[key]; screen.pressed(id, view[key]); };
  screen.on('maze', () => { screen.panel(false); game.load(MAZE.id); }); screen.on('return', game.returnBall); screen.on('again', game.restart); screen.on('more', () => { map.toggle(false); screen.panel(); }); screen.on('places', () => { screen.panel(false); map.toggle(); }); screen.on('sandbox', () => { screen.panel(false); game.load(SANDBOX.id); }); screen.on('openAll', () => game.openAll(!game.save.all));
  screen.on('pause', () => toggle('pause')); screen.on('slow', () => toggle('slow')); screen.on('heat', () => toggle('heat')); screen.on('rich', beauty); screen.on('next', game.next); screen.on('time', () => game.daytime(1)); screen.on('better', game.restart); screen.gpuTip(gpu.windowsBuiltIn);
  const back = screen.el('back'), hold = on => { holdBack = on; }; back.addEventListener('pointerdown', e => { back.setPointerCapture(e.pointerId); hold(true); }); for (const e of ['pointerup', 'pointercancel', 'lostpointercapture']) back.addEventListener(e, () => hold(false));
  back.addEventListener('keydown', e => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); hold(true); } }); back.addEventListener('keyup', () => hold(false)); back.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => {
    held.fast = e.shiftKey; if (game.quest.on && !screen.isWon() && !e.ctrlKey && !e.metaKey) { if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) game.quest.leap(true); return; } if (e.key === 'Shift' && !e.repeat) { game.quest.rush(); return; } } if (KEY[e.code] && (game.travel.on || game.quest.on) && !e.ctrlKey && !e.metaKey && !e.altKey) { held.add(e.code); e.preventDefault(); return; }
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; const d = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (d && game.tools[d[1] - 1]) return tools.choose(game.tools[d[1] - 1]);
    if (e.code === 'KeyZ') hold(true); if (screen.isWon()) return; // пока открыт итог, буквы не трогают этап
    if (e.code === 'KeyN') game.daytime(1); if (e.code === 'KeyM' && game.travel.on) { screen.panel(false); map.toggle(); } if (e.code === 'KeyR') game.restart(); if (e.code === 'KeyB') game.returnBall(); if (e.code === 'KeyF') toggle('slow'); if (e.code === 'KeyT') toggle('heat'); if (e.code === 'KeyG' && !screen.el('rich').disabled) beauty(); if (e.code === 'Space' && e.target === document.body) { e.preventDefault(); toggle('pause'); } if (e.code === 'Escape') { screen.panel(false); map.toggle(false); }
  });
  addEventListener('click', e => { if (e.detail) document.activeElement?.blur(); }); // после щелчка мышью пробел снова ставит паузу, а не жмёт ту же кнопку
  addEventListener('keyup', e => { if (e.code === 'Space' && game.quest.on) game.quest.leap(false); held.fast = e.shiftKey; held.delete(e.code); if (e.code === 'KeyZ') hold(false); }); addEventListener('blur', () => { held.clear(); hold(false); input.release(); game.quest.leap(false); });

  game.load(query.get('stage') || hw.stage || game.first(), true); if (hw.stage) remember({ stage: undefined }); camera.update(1.6, LIVE ? 0 : undefined); screen.pressed('rich', draw.rich); if (draw.refused) refused(); if (hw.sorry) { remember({ sorry: undefined }); screen.hint('Видеокарта не выдержала красивую графику, пока рисую просто. Включить её снова можно в меню «Ещё»', 12000); } if (!LIVE) screen.ready();
  if (TEST) expose({ store, cfg, gpu, matter, bodies, draw, camera, input, game, tools, rewind, screen, map, bus, step, frame, goBack, stopBack, undo, view, setMix: v => { mix = v; } }); if (LIVE) requestAnimationFrame(loop);
}
start().catch(e => { console.error(e); createScreen().fail('Игра не запустилась. Обновите страницу, а если не поможет, пришлите мне этот текст: ' + (e && e.message || e)); });
