// Запуск: видеокарта, память и стол, за которым сидят один или два игрока. Каждый играет в свою игру на своей половине экрана
import RAPIER from '@dimforge/rapier3d-compat';
import { FLOOR } from './config.js';
import { openGPU } from './engine/gpu.js';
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

async function start() {
  const table = createTable(), screen = createScreen(document), memory = LIVE ? openMemory({ [SAVES[0]]: mergeSaves, [SAVES[1]]: mergeSaves, [HARDWARE]: null }) : store; let gpu; try { gpu = await openGPU(); } catch (e) { return screen.fail(e.message); }
  if (TABLET) gpu.weak = true; // планшету начинаем с картинки полегче, дальше чёткость подстроится сама
  const quiet = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = quiet; // Rapier ругается на собственный запуск
  store = await memory; const players = [], race = createRace(players); let dead = false;

  // ---------- сбой или слабая видеокарта: запомнить, на каком этапе были, и начать полегче ----------
  const reload = ms => { if (LIVE) setTimeout(() => location.reload(), ms); }, stage = () => players[0] && players[0].game.stage && players[0].game.stage.id;
  function rescue(why, lighter) {
    if (dead) return; dead = true; console.error('сбой', why); const now = Date.now(), again = now - (hardware().crash || 0) < 20000, p = players[0], two = players.length > 1; remember({ crash: now, stage: stage(), ...(lighter ? { ...(p ? { budget: Math.max(FLOOR, Math.round(p.matter.budget * .6)) } : {}), ...(two ? { two: undefined } : p && p.draw.rich ? { rich: false, sorry: true } : {}) } : {}) }); // вдвоём не потянула: сначала пробуем по одному
    for (const s of players.length ? players.map(q => q.screen) : [screen]) if (again || !store.lasting) s.fail('Игра ' + (again ? 'дважды подряд ' : '') + 'не выдержала. Обновите страницу, а если повторится, пришлите мне этот текст: ' + why); else s.fail(lighter ? 'Видеокарта не справилась. Перезапускаю игру полегче…' : 'Игра споткнулась. Перезапускаю…', 'Минутку'); if (!again && store.lasting) reload(1300);
  }
  function lighten() { // мелкая сетка не по силам: та же игра на крупной. Если запомнить негде, не перезапускаем по кругу
    for (const p of players) p.hide(); remember({ coarse: true, stage: stage() }); if (!store.lasting) return; dead = true; for (const p of players) p.screen.fail('Делаю физику полегче, чтобы игра шла плавно…', 'Минутку'); reload(900);
  }
  gpu.dev.lost.then(i => { if (i.reason !== 'destroyed') rescue(i.message || 'видеокарта сбросилась', true); });

  // ---------- звук ----------
  const speaker = createSpeaker({ mode: hardware().sound }), sound = () => { const list = Object.keys(MODES); speaker.volume(list[(list.indexOf(speaker.mode) + 1) % list.length]); remember({ sound: speaker.mode }); for (const p of players) p.sound(); };
  const touched = () => { const a = navigator.userActivation; if (!a || a.isActive) speaker.wake(); }; for (const t of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) addEventListener(t, touched, { capture: true, passive: true }); // браузер разрешает звук только после касания
  document.addEventListener('visibilitychange', () => { speaker.hide(document.hidden); if (document.hidden && !dead) for (const p of players) p.hide(); });

  // ---------- кто сидит за столом ----------
  const room = { query, TEST, LIVE, FLIGHT, tablet: TABLET, saves: SAVES, vault: openVault(), store, hardware, remember, lighten, speaker, sound }; let busy = false;
  async function sit(n) { const seat = n ? table.open() : document, own = n ? createScreen(seat) : screen, lent = gpu.lend(), p = await createPlayer({ n, seat, screen: own, gpu: lent, rapier: RAPIER, room }); p.gpu = lent; players[n] = p; own.on('two', () => two(players.length < 2)); own.on('raceOpen', () => { if (players.length > 1) { race.finish(); race.start(p.game.goal(), performance.now()); } }); own.on('raceAgain', () => race.again(performance.now())); own.on('raceStop', race.finish); own.on('turn', () => { table.flip(); remember({ facing: table.flipped }); p.flip(table.flipped); own.pressed('turn', table.flipped); }); if (document.fullscreenEnabled) { own.el('full').hidden = false; own.on('full', wide); } return p; }
  const wide = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => { }); }; document.addEventListener('fullscreenchange', () => { for (const p of players) p.screen.pressed('full', !!document.fullscreenElement); });
  async function two(on) { // второй игрок садится или уходит. Первый в это время играет дальше
    if (busy || dead || on === players.length > 1) return; race.finish(); busy = true; const say = () => { for (const p of players) { p.side(players.length > 1 ? p.n ? 1 : -1 : 0); p.screen.seat(players.length > 1 ? p.n : undefined); p.screen.pressed('two', players.length > 1); p.screen.el('raceOpen').hidden = players.length < 2; p.screen.el('turn').hidden = players.length < 2 || !p.n; } };
    try { if (on) { if (hardware().facing) table.flip(true); const p = await sit(1); p.flip(table.flipped); p.screen.pressed('turn', table.flipped); } else { const p = players.pop(); p.letGo(); p.leave(); p.gpu.free(); table.close(); } remember({ two: on || undefined }); }
    catch (e) { console.error(e); if (players.length > 1) players.pop(); table.close(); players[0].screen.hint('Видеокарта не потянула вторую игру', 7000); gpu.error = ''; } finally { busy = false; say(); }
  }

  // ---------- клавиши ----------
  const typing = a => !!a && a.tagName === 'TEXTAREA'; // клавиши в поле для строки игре не нужны
  const key = (e, down) => { // одному все клавиши, двоим поровну
    if (down && (e.ctrlKey || e.metaKey || e.altKey) || down && e.code !== 'Escape' && typing(table.active())) return; const { who, code } = keysOf(e.code, players.length > 1), p = players[who]; if (!p) return; const at = table.active();
    p[down ? 'keydown' : 'keyup']({ code, shift: who ? code.startsWith('Shift') && down : e.shiftKey, repeat: e.repeat, free: !at || at === document.body, stop: () => e.preventDefault() });
  };
  addEventListener('keydown', e => key(e, true)); addEventListener('keyup', e => key(e, false)); addEventListener('blur', () => { for (const p of players) p.letGo(); });
  for (const t of ['gesturestart', 'gesturechange', 'dblclick']) addEventListener(t, e => e.preventDefault(), { passive: false }); // Safari на iPad иначе увеличивает всю страницу
  addEventListener('click', e => { if (e.detail) { const a = table.active(); if (a && a.blur && !typing(a)) a.blur(); } }); // после щелчка мышью пробел снова ставит паузу, а не жмёт ту же кнопку

  const hw = hardware(); try { await sit(0); } catch (e) { return screen.fail('Видеокарта не приняла программу игры. Обновите браузер, а если не поможет, пришлите мне этот текст: ' + e.message.slice(0, 300)); }
  if (hw.stage) remember({ stage: undefined }); if (hw.sorry) { remember({ sorry: undefined }); screen.hint('Видеокарта не выдержала красивую графику, пока рисую просто. Включить её снова можно в меню «Ещё»', 12000); }
  if (hw.two || query.has('two')) await two(true); if (TEST) globalThis.TABLE = { table, players, two, race };
  function loop(now) { requestAnimationFrame(loop); try { race.tick(performance.now()); } catch (e) { console.error(e); race.finish(); } for (const p of players) try { p.loop(now, document.hidden || dead); } catch (e) { rescue(String(e && e.message || e), false); } } if (LIVE) requestAnimationFrame(loop);
}
start().catch(e => { console.error(e); createScreen(document).fail('Игра не запустилась. Обновите страницу, а если не поможет, пришлите мне этот текст: ' + (e && e.message || e)); });
