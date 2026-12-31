// Правила счёта, рейтинг, награды и сохранение. Ни экрана, ни видеокарты здесь нет
import { STAGES } from './stages.js';
import { readQuest } from './maze/save.js';
import { readBook } from './book.js';
import { mergeTricks, readTricks } from './play/tricks.js';
import { readTrek } from './trek/save.js';
import { STAR2, STAR3, stars } from './stars.js';
import { gemsOf, known } from './skins.js';
export { STAR2, STAR3, stars };

export const START = 1000, KICK = .9;
export const TOOL_ORDER = ['hand', 'hammer', 'fire', 'cold', 'water', 'sand', 'salt', 'lava', 'steam', 'oil', 'powder', 'metal', 'spark', 'magnet', 'wind', 'stone', 'crate', 'ice', 'domino', 'barrel', 'sponge', 'iron'], IRON = 11; // железо за одиннадцать найденных способов
export const WAYS_TOTAL = STAGES.reduce((a, s) => a + s.tools.length, 0);

export const spentAll = spent => Object.values(spent).reduce((a, v) => a + v, 0);
export const points = (spent, kicks) => Math.max(1, Math.round(Math.max(0, START - spentAll(spent)) * KICK ** kicks));
export const usedTools = spent => Object.keys(spent).filter(k => spent[k] > 0).sort((a, b) => spent[b] - spent[a]); // чем пользовались, дорогое первым

export const emptySave = () => ({ v: 1, best: {}, ways: {}, all: false });
export const rating = save => STAGES.reduce((a, s) => a + (save.best[s.id] || 0), save.maze && save.maze.best ? save.maze.best.points : 0);
export const waysFound = save => STAGES.reduce((a, s) => a + (save.ways[s.id] || []).length, 0);
export const isOpen = (save, id) => { const i = STAGES.findIndex(s => s.id === id); return save.all || i <= 0 || !!save.best[STAGES[i - 1].id] || (save.seen || []).includes(id); }; // seen: этапы, открытые просмотром чужой записи
export function openTools(save) { // что уже заработано для песочницы
  const got = new Set(); for (const s of STAGES) if (save.all || save.best[s.id]) s.gives.forEach(t => got.add(t));
  if (save.all || waysFound(save) >= IRON) got.add('iron');
  return TOOL_ORDER.filter(t => got.has(t));
}

// ---------- FUN-режим и фантомные звёзды ----------
// FUN: те же острова, но другие уровни: вместо материалов этапа даны чужие (stage.fun, не больше двух, каждым этап и правда проходится). Рекорды, способы, записи и фантомные звёзды лежат отдельно, в save.fun, рейтинг они не меняют
const beaten = save => STAGES.every(s => save.best[s.id] > 0), extras = s => Object.keys(s.fun || {});
export const FUN_TOTAL = STAGES.reduce((a, s) => a + extras(s).length, 0);
export const funOpen = save => !!save.all || beaten(save), funOn = save => !!(save.fun && save.fun.on) && funOpen(save);
export const toolsOf = (s, fun) => fun && s.fun ? extras(s) : s.tools; // материалы двух режимов не смешиваются
export const recordsOf = (save, fun) => fun ? { best: {}, ways: {}, ...save.fun } : save; // рекорды, способы, записи и фантомные звёзды одного режима
export const FUN_STAGES = STAGES.filter(s => s.fun), funStars = save => FUN_STAGES.reduce((a, s) => a + stars(recordsOf(save, true).best[s.id]), 0);
export const canPlay = (save, id, fun) => fun ? funOpen(save) && FUN_STAGES.some(s => s.id === id) : isOpen(save, id);
export const madeInFun = rec => { const s = STAGES.find(s => s.id === rec.id), odd = t => !s.tools.includes(t); return !!s && !!s.fun && (Object.keys(rec.spent).some(t => rec.spent[t] > 0 && odd(t)) || rec.tools.length > 0 && rec.tools.every(odd)); }; // в каком режиме сделана запись
export const funFound = save => save.fun ? STAGES.reduce((a, s) => a + (save.fun.ways[s.id] || []).length, 0) : 0;
export const ghostsOpen = beaten; // фантомную звезду за проход без толчков дают всегда, а где искать остальные, мерцанием видит тот, кто прошёл всю игру. Где они бывают: stage.ghost, а в FUN-режиме stage.haunt
export const hasGhost = (id, fun = false) => { const s = STAGES.find(s => s.id === id); return !!s && (fun ? !!s.fun && !s.easy : !s.free); }; // free, а в FUN-режиме easy: способ и так обходится без толчков, звезда там досталась бы даром. Фантомная звезда это секрет и испытание

// ---------- печать на сохранении ----------
// Рекорды лежат в браузере открыто, их легко поправить руками. Печать это замечает. Прогресс при этом не трогаем: ошибиться тут нельзя, поэтому только знак «Читер?» и штрафной наряд, пока игрок не победит честно
const markOf = t => { let a = 0x811c9dc5, b = 0x5bd1e995; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c + i, 0x2f0b4c47) ^ b >>> 13; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
export const sealed = s => JSON.stringify({ ...s, seal: markOf(JSON.stringify(s)) });
export const forged = d => { if (!plain(d) || typeof d.seal !== 'string') return false; const { seal, ...rest } = d; return seal !== markOf(JSON.stringify(rest)); }; // без печати писала прежняя игра, это не обман
const parsed = t => { try { return JSON.parse(t); } catch { return null; } };

// Итог этапа. Возвращает новое сохранение, старое не меняет. Способ засчитан, только если работал один ресурс
export function finish(old, id, spent, kicks, fun = false) {
  const { doubt, ...save } = old; // победа честная: подозрение снято
  const p = points(spent, kicks), used = usedTools(spent), way = used.length === 1 ? used[0] : null, had = openTools(save), was = fun ? { on: true, best: {}, ways: {}, ...save.fun } : save, before = was.best[id] || 0;
  const more = { best: { ...was.best, [id]: Math.max(before, p) }, ways: way ? { ...was.ways, [id]: [...new Set([...(was.ways[id] || []), way])] } : was.ways }, ghost = !kicks && hasGhost(id, fun) && !(was.ghosts || []).includes(id); if (ghost) more.ghosts = [...(was.ghosts || []), id]; const next = { ...save, ...(fun ? { fun: { ...was, ...more } } : more) };
  return { save: next, points: p, stars: stars(p), way, used, fun, ghost, opened: !beaten(save) && beaten(next) /* пройден последний этап: открылись FUN-режим и фантомные звёзды */, before, cleared: !!doubt, rewards: openTools(next).filter(t => !had.includes(t)) };
}

const NOW = { chain: { water: 'salt' }, lock: { cold: 'magnet' }, crane: { cold: 'water' } }; // раньше ток вела любая вода, теперь только солёная: найденный тогда способ засчитан как способ солью. А «Шлюз» одним морозом не пройти, поэтому вместо него магнит. «Кран» выключали морозом, теперь водой
const plain = o => o && typeof o === 'object' && !Array.isArray(o);
// Чужие записи: { k: ключ, id: этап, points, n: шагов, kicks }, новые сверху. Сами строки лежат в базе, см. player.js
export const GUESTS = 40, GONE = 80; /* сколько убранных ключей помнить */ const whole = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
export const readGuests = list => { const seen = new Set(); return (Array.isArray(list) ? list : []).filter(g => plain(g) && /^[0-9A-Za-z]{1,12}$/.test(g.k) && !seen.has(g.k) && STAGES.some(s => s.id === g.id) && whole(g.points, 0, START) && whole(g.n, 1, 1e5) && whole(g.kicks, 0, 1e4) && seen.add(g.k)).slice(0, GUESTS).map(({ k, id, points, n, kicks, fun }) => ({ k, id, points, n, kicks, ...(fun === true ? { fun } : {}) })); };
const readGone = list => [...new Set((Array.isArray(list) ? list : []).filter(k => typeof k === 'string' && /^[0-9A-Za-z]{1,12}$/.test(k)))].slice(0, GONE); // gone: чужие записи, которые игрок убрал
// Свои попытки: { k: ключ, id: этап, n: шагов, kicks, points: 0 без финиша, at: когда, lost: сколько раз шар улетел или сгорел, fun: из FUN-режима, keep: игрок сохранил }, новые сверху. Сами записи лежат в базе
export const TAKES = 30, KEPT = 40; // сколько недавних и сколько сохранённых
export const readTakes = list => { const seen = new Set(), left = [TAKES, KEPT]; return (Array.isArray(list) ? list : []).filter(t => plain(t) && /^[0-9A-Za-z]{1,12}$/.test(t.k) && !seen.has(t.k) && STAGES.some(s => s.id === t.id) && whole(t.points, 0, START) && whole(t.n, 1, 1e5) && whole(t.kicks, 0, 1e4) && whole(t.lost, 0, 1e4) && Number.isFinite(t.at) && seen.add(t.k) && left[t.keep === true ? 1 : 0]-- > 0).map(({ k, id, n, kicks, points, at, lost, fun, keep }) => ({ k, id, n, kicks, points, at, lost, ...(fun === true ? { fun } : {}), ...(keep === true ? { keep } : {}) })); };
export function readSave(text) { // чужое, старое и испорченное молча превращается в чистое
  let d; try { d = JSON.parse(text); } catch { return emptySave(); }
  if (!plain(d) || !plain(d.best) || !plain(d.ways)) return emptySave();
  const s = emptySave(), book = readBook(d.book); if (d.doubt === true || forged(d)) s.doubt = true; s.all = d.all === true; if (book.length) s.book = book; if (plain(d.maze)) { const b = d.maze.best, n = v => Number.isFinite(v) && v >= 0 ? v : 0; s.maze = { run: readQuest(d.maze.run), best: plain(b) && n(b.points) ? { points: Math.min(START, Math.round(b.points)), time: n(b.time), backs: n(b.backs), gems: n(b.gems) } : null }; }
  const tricks = readTricks(d.tricks); if (tricks) s.tricks = tricks;
  if (plain(d.trek)) s.trek = readTrek(d.trek);
  if (known(d.skin)) s.skin = d.skin; if (Number.isFinite(d.gems) && d.gems > 0) s.gems = Math.round(d.gems);
  const open = STAGES.filter(({ id }) => Array.isArray(d.seen) && d.seen.includes(id)).map(({ id }) => id), guests = readGuests(d.guests), takes = readTakes(d.takes), gone = readGone(d.gone).filter(k => !guests.some(q => q.k === k)); if (gone.length) s.gone = gone; if (open.length) s.seen = open; if (guests.length) s.guests = guests; if (takes.length) s.takes = takes;
  if (plain(d.tapes)) for (const { id } of STAGES) if (Number.isFinite(d.tapes[id]) && d.tapes[id] > 0) s.tapes = { ...s.tapes, [id]: Math.min(START, Math.round(d.tapes[id])) }; // у каких этапов есть запись и сколько в ней очков
  if (plain(d.fun)) { const f = s.fun = { on: d.fun.on === true, best: {}, ways: {} }, b = plain(d.fun.best) ? d.fun.best : {}, w = plain(d.fun.ways) ? d.fun.ways : {}; for (const q of STAGES) { if (Number.isFinite(b[q.id]) && b[q.id] > 0) f.best[q.id] = Math.min(START, Math.round(b[q.id])); const ok = extras(q).filter(t => Array.isArray(w[q.id]) && w[q.id].includes(t)); if (ok.length) f.ways[q.id] = ok; const p = plain(d.fun.tapes) ? d.fun.tapes[q.id] : 0; if (Number.isFinite(p) && p > 0) f.tapes = { ...f.tapes, [q.id]: Math.min(START, Math.round(p)) }; } const g = FUN_STAGES.filter(({ id }) => Array.isArray(d.fun.ghosts) && d.fun.ghosts.includes(id) && hasGhost(id, true)).map(({ id }) => id); if (g.length) f.ghosts = g; }
  const ghosts = STAGES.filter(({ id }) => hasGhost(id) && (Array.isArray(d.ghosts) && d.ghosts.includes(id) || takes.some(t => t.id === id && t.points > 0 && !t.kicks && !t.fun))).map(({ id }) => id); if (ghosts.length) s.ghosts = ghosts; // прежние выпуски фантомных звёзд не знали, но попытки помнят. Выпуски 17–26 давали звезду и там, где толкать не нужно: такая убирается. Этап 13 с выпуска 35 снова со звездой
  for (const { id, tools } of STAGES) {
    const p = d.best[id], w = Array.isArray(d.ways[id]) ? d.ways[id].map(t => NOW[id] && NOW[id][t] || t) : null;
    if (Number.isFinite(p) && p > 0) s.best[id] = Math.min(START, Math.round(p));
    if (w) { const ok = tools.filter(t => w.includes(t)); if (ok.length) s.ways[id] = w.filter((t, i) => ok.includes(t) && w.indexOf(t) === i); }
  }
  return s;
}

export function mergeSaves(newer, older) { // две копии памяти: рекорды лучшие, способы вместе, настройка из новой
  const p_ = forged(parsed(newer)), q_ = forged(parsed(older)); if (p_ !== q_) return JSON.stringify({ ...readSave(p_ ? older : newer), doubt: true }); /* одну копию правили руками, другая честная */ const a = readSave(newer), b = readSave(older), gems = Math.max(gemsOf(a), gemsOf(b)); if (b.doubt && !a.doubt) delete b.doubt; /* новее та, где подозрение уже снято */ if (!a.skin && b.skin) a.skin = b.skin; if (gems) a.gems = gems; const tricks = mergeTricks(a.tricks, b.tricks); if (tricks) a.tricks = tricks; const book = [...new Set([...(b.book || []), ...(a.book || [])])]; if (book.length) a.book = book; const seen = [...new Set([...(a.seen || []), ...(b.seen || [])])], mine = a.guests || [], less = a.gone || [], guests = readGuests([...mine, ...(b.guests || []).filter(q => !less.includes(q.k))]), gone = readGone([...less, ...(b.gone || [])]).filter(k => !guests.some(q => q.k === k)); if (gone.length) a.gone = gone; else delete a.gone; const order = [...(a.takes || [])]; for (const q of b.takes || []) if (!order.some(t => t.k === q.k)) { const i = order.findIndex(t => t.at < q.at); order.splice(i < 0 ? order.length : i, 0, q); } /* порядок новой копии остаётся: снятая с «Сохранённых» лежит сверху, чтобы не пропасть сразу */ const takes = readTakes(order); const ghosts = [...new Set([...(a.ghosts || []), ...(b.ghosts || [])])]; if (ghosts.length) a.ghosts = ghosts; if (a.fun || b.fun) { const p = a.fun || b.fun, q = b.fun || p, f = { on: p.on, best: { ...q.best }, ways: { ...q.ways } }; for (const k in p.best) f.best[k] = Math.max(p.best[k], f.best[k] || 0); for (const k in p.ways) f.ways[k] = [...new Set([...(f.ways[k] || []), ...p.ways[k]])]; const g = [...new Set([...(p.ghosts || []), ...(q.ghosts || [])])]; if (g.length) f.ghosts = g; if (p.tapes || q.tapes) { f.tapes = { ...q.tapes, ...p.tapes }; for (const k in q.tapes) f.tapes[k] = Math.max(f.tapes[k], q.tapes[k]); } a.fun = f; } if (seen.length) a.seen = seen; if (guests.length) a.guests = guests; if (takes.length) a.takes = takes; for (const { id } of STAGES) { const p = Math.max(a.best[id] || 0, b.best[id] || 0), w = [...new Set([...(b.ways[id] || []), ...(a.ways[id] || [])])]; if (p) a.best[id] = p; if (w.length) a.ways[id] = w; } if (a.tapes || b.tapes) { a.tapes = { ...b.tapes, ...a.tapes }; for (const k in b.tapes) a.tapes[k] = Math.max(a.tapes[k], b.tapes[k]); } if (a.trek || b.trek) { const p = readTrek(a.trek), q = readTrek(b.trek); a.trek = Object.fromEntries(Object.keys(p).map(k => [k, Math.max(p[k], q[k])])); } if (a.maze || b.maze) { const p = a.maze && a.maze.best, q = b.maze && b.maze.best; a.maze = { run: (a.maze || b.maze).run, best: !p || q && q.points > p.points ? q || null : p }; } return JSON.stringify(a);
}
