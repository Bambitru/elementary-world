// Запуск: видеокарта, память и стол, за которым сидят один или два игрока. Каждый играет в свою игру на своей половине экрана
import './lang.js';
import RAPIER from '@dimforge/rapier3d-compat';
import { FLOOR } from './config.js';
import { openGPU, secondGPU } from './engine/gpu.js';
import { launch } from './launch.js';
import { clean, createBox, webglOf } from './blackbox.js';
import { toSecure } from './secure.js';
import { WORDS, fault, hiddenOf } from './trouble.js';
import { createScreen } from './ui/screen.js';
import { createTable } from './ui/table.js';
import { createPlayer } from './player.js';
import { keysOf } from './play/keys.js';
import { mergeSaves } from './score.js';
import { openMemory, openVault } from './memory.js';
import { MODES, createSpeaker } from './sound/speaker.js';
import { createRace } from './race.js';

const query = new URLSearchParams(location.search), TEST = query.has('test'), LIVE = !TEST || query.get('test') === 'live', FLIGHT = !TEST || query.has('flight'), HARDWARE = 'elementary-world-gpu', SAVES = ['elementary-world', 'elementary-world-2'];
const TABLET = navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches; // главный указатель это палец
let store = { get: () => null, set() { }, lasting: false }; // в проверках без живого цикла ничего не помним
const hardware = () => { try { const h = JSON.parse(store.get(HARDWARE)); return h && typeof h === 'object' ? h : {}; } catch { return {}; } }, remember = o => store.set(HARDWARE, JSON.stringify({ ...hardware(), ...o }));
const box = createBox(); box.note('открыли страницу'); // если что-то сломается, отсюда возьмём данные об ошибке
addEventListener('error', e => { if (e.message) box.note(`ошибка: ${e.message} ${e.error && e.error.stack ? String(e.error.stack).split('\n').slice(1, 4).join(' ') : ''}`); }); addEventListener('unhandledrejection', e => box.note('ошибка: ' + (e.reason && (e.reason.stack || e.reason.message) || e.reason)));
const broken = (screens, kind, e) => { const [title, text, tips] = kind === 'hidden' ? hiddenOf(navigator, webglOf('high-performance')) : WORDS[kind] || WORDS.program, report = box.report(e, kind); for (const s of screens) s.fail(text, title, { tips, report, again: () => location.reload() }); }; // окно со словами, советами и данными, которые можно скопировать

async function start() {
  if (LIVE && await toSecure() === 'moved') return;
  const table = createTable(), screen = createScreen(document), memory = LIVE ? openMemory({ [SAVES[0]]: mergeSaves, [SAVES[1]]: mergeSaves, [HARDWARE]: null }) : store; let gpu = null;
  const quiet = console.warn; console.warn = () => { }; if (navigator.gpu) await RAPIER.init(); /* без WebGPU играть нельзя, и предметы распаковывать незачем */ console.warn = quiet; // Rapier ругается на собственный запуск
  store = await memory; if (LIVE && I18N.use(hardware().lang)) screen.retongue(); /* память открылась позже страницы, а язык помнила она */ const players = [], race = createRace(players); let dead = false;
  box.more(() => { const { faults = [], ...h } = hardware(); return [...(players[0] ? players[0].facts() : ['остров не собран']), `помнит о компьютере: ${JSON.stringify(h)}`, ...faults.map(f => `прошлый сбой ${new Date(f.at).toLocaleString('ru-RU')}${f.stage ? `, этап ${f.stage}` : ''}: ${f.why}`)]; });

  // ---------- сбой или слабая видеокарта: запомнить, на каком этапе были, и начать полегче ----------
  const reload = ms => { if (LIVE) setTimeout(() => location.reload(), ms); }, stage = () => players[0] && players[0].game.stage && players[0].game.stage.id;
  const mark = (e, id) => { const { faults = [] } = hardware(); remember({ faults: [{ at: Date.now(), why: clean(e && e.message || e, 220), ...(id ? { stage: id } : {}) }, ...faults].slice(0, 3) }); }; // последние сбои тоже попадут в данные
  function rescue(e, lighter) {
    if (dead) return; dead = true; console.error('сбой', e); box.note('сбой: ' + (e && e.message || e)); const last = hardware().faults, now = Date.now(), again = now - (hardware().crash || 0) < 20000, p = players[0], two = players.length > 1; remember({ crash: now, stage: stage(), ...(lighter ? { gentle: true, ...(p ? { budget: Math.max(FLOOR, Math.round(p.matter.budget * .6)) } : {}), ...(two ? { two: undefined } : p && p.draw.rich ? { rich: false, sorry: true } : {}) } : {}) }); // вдвоём не потянула: сначала пробуем по одному
    const all = players.length ? players.map(q => q.screen) : [screen]; if (again || !store.lasting) broken(all, lighter ? 'tired' : 'play', e); else { for (const s of all) s.fail(lighter ? I18N.t('Видеокарта не справилась. Перезапускаю игру полегче…') : I18N.t('Игра споткнулась. Перезапускаю…'), I18N.t('Минутку')); reload(1300); } if (last === hardware().faults) mark(e, stage());
  }
  function lighten() { // мелкая сетка не по силам: та же игра на крупной. Если запомнить негде, не перезапускаем по кругу
    for (const p of players) p.hide(); remember({ coarse: true, stage: stage() }); if (!store.lasting) return; dead = true; for (const p of players) p.screen.fail(I18N.t('Делаю физику полегче, чтобы игра шла плавно…'), I18N.t('Минутку')); reload(900);
  }
  // ---------- звук ----------
  const speaker = createSpeaker({ mode: hardware().sound }), sound = () => { const list = Object.keys(MODES); speaker.volume(list[(list.indexOf(speaker.mode) + 1) % list.length]); remember({ sound: speaker.mode }); for (const p of players) p.sound(); };
  const touched = () => { const a = navigator.userActivation; if (!a || a.isActive) speaker.wake(); }; for (const t of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) addEventListener(t, touched, { capture: true, passive: true }); // браузер разрешает звук только после касания
  document.addEventListener('visibilitychange', () => { speaker.hide(document.hidden); if (document.hidden && !dead) for (const p of players) p.hide(); });

  // ---------- кто сидит за столом ----------
  const room = { query, TEST, LIVE, FLIGHT, tablet: TABLET, saves: SAVES, vault: openVault(), store, hardware, remember, lighten, speaker, sound, box }; let busy = false;
  const tough = e => { if (e.program) remember({ hard: [...new Set([...hardware().hard || [], e.program])].slice(-6) }); }; // на какой программе отключилась видеокарта
  async function sit(n) { const seat = n ? table.open() : document, own = n ? createScreen(seat) : screen, lent = gpu.lend(), p = await createPlayer({ n, seat, screen: own, gpu: lent, rapier: RAPIER, room }).catch(e => { lent.free(); throw e; }); p.gpu = lent; players[n] = p; p.woke.catch(e => { tough(e); rescue(e, true); remember({ coarse: true }); }); /* программы веществ собираются уже после показа острова */ own.on('two', () => two(players.length < 2)); own.on('raceOpen', () => { if (players.length > 1) { race.finish(); race.start(p.game.goal(), performance.now()); } }); own.on('raceAgain', () => race.again(performance.now())); own.on('raceStop', race.finish); own.on('turn', () => { turn(!table.flipped); remember({ face: table.flipped }); }); if (document.fullscreenEnabled) { own.el('full').hidden = false; own.on('full', wide); } return p; }
  const wide = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => { }); }; document.addEventListener('fullscreenchange', () => { for (const p of players) p.screen.pressed('full', !!document.fullscreenElement); });
  const tall = matchMedia('(orientation:portrait)'), facing = () => hardware().face ?? tall.matches; // пока игроки не выбрали сами: на вертикальном экране половины одна над другой, значит сидят напротив
  const turn = on => { table.flip(on); if (players[1]) players[1].flip(on); for (const p of players) p.screen.pressed('turn', on); }; tall.addEventListener('change', () => { if (players.length > 1) turn(facing()); });
  async function two(on) { // второй игрок садится или уходит. Первый в это время играет дальше
    if (busy || dead || on === players.length > 1) return; race.finish(); busy = true; const say = () => { for (const p of players) { p.side(players.length > 1 ? p.n ? 1 : -1 : 0); p.screen.seat(players.length > 1 ? p.n : undefined); p.screen.pressed('two', players.length > 1); p.screen.el('raceOpen').hidden = players.length < 2; p.screen.el('turn').hidden = players.length < 2; } };
    try { if (on) { table.flip(facing()); await sit(1); turn(facing()); } else { const p = players.pop(); p.letGo(); p.leave(); p.gpu.free(); table.close(); } remember({ two: on || undefined }); }
    catch (e) { console.error(e); if (players.length > 1) players.pop(); table.close(); players[0].screen.hint(I18N.t('Видеокарта не потянула вторую игру'), 7000); gpu.error = ''; } finally { busy = false; say(); }
  }

  // ---------- клавиши ----------
  const typing = a => !!a && a.tagName === 'TEXTAREA'; // клавиши в поле для строки игре не нужны
  const key = (e, down) => { // одному все клавиши, двоим поровну
    if (down && (e.ctrlKey || e.metaKey || e.altKey) || down && e.code !== 'Escape' && typing(table.active())) return; const { who, code } = keysOf(e.code, players.length > 1), p = players[who]; if (!p) return; const at = table.active();
    p[down ? 'keydown' : 'keyup']({ code, shift: who ? undefined : e.shiftKey, repeat: e.repeat, free: !at || at === document.body, stop: () => e.preventDefault() });
  };
  addEventListener('keydown', e => key(e, true)); addEventListener('keyup', e => key(e, false)); addEventListener('blur', () => { for (const p of players) p.letGo(); });
  for (const t of ['gesturestart', 'gesturechange', 'dblclick']) addEventListener(t, e => e.preventDefault(), { passive: false }); // Safari на iPad иначе увеличивает всю страницу
  addEventListener('click', e => { if (e.detail) { const a = table.active(); if (a && a.blur && !typing(a)) a.blur(); } }); // после щелчка мышью пробел снова ставит паузу, а не жмёт ту же кнопку

  // ---------- язык ----------
  const speak = id => { if (dead || busy || !players.length || !I18N.use(id)) return; remember({ lang: id }); for (const p of players) p.retongue(); }; // игра не перезапускается: каждый экран пишет свои слова заново
  addEventListener('click', e => { const b = e.composedPath().find(n => n.dataset && n.dataset.lang); if (b) speak(b.dataset.lang); });

  const got = await launch({ gentle: hardware().gentle, box, second: secondGPU, ease: () => { remember({ gentle: true, coarse: true, rich: false, sorry: true }); screen.building(I18N.t('Видеокарта споткнулась. Пробую полегче…')); }, make: async (how, watch) => {
    gpu = await openGPU({ ...how, watch, box, hard: hardware().hard }); if (TABLET) gpu.weak = true; /* планшету начинаем с картинки полегче, дальше чёткость подстроится сама */ try { await sit(0); if (gpu.lost) throw fault('lost', 'видеокарта сбросилась сразу после сборки'); } catch (e) { players.length = 0; tough(e); gpu.dev.destroy(); throw e; }
  } });
  if (!got.ok) { console.error('не открылась', got.error); mark(got.error); return broken([screen], got.error.kind, got.error); } gpu.dev.lost.then(i => { if (i.reason !== 'destroyed') rescue(fault('lost', i.message || 'видеокарта сбросилась'), true); }); const hw = hardware();
  if (hw.stage) remember({ stage: undefined }); if (hw.sorry) { remember({ sorry: undefined }); screen.hint(I18N.t('Видеокарта не выдержала красивую графику, пока рисую просто. Включить её снова можно в меню «Ещё»'), 12000); }
  if (hw.two || query.has('two')) await two(true); if (TEST) globalThis.TABLE = { table, players, two, race };
  function loop(now) { requestAnimationFrame(loop); try { race.tick(performance.now()); } catch (e) { console.error(e); race.finish(); } for (const p of players) try { p.loop(now, document.hidden || dead); } catch (e) { rescue(e, false); } } if (LIVE) requestAnimationFrame(loop);
}
start().catch(e => { console.error(e); broken([createScreen(document)], 'start', e); });
