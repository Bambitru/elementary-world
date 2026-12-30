// Запись прохождения: что нажимал игрок, куда смотрел и где в это время были шар, предметы и ворота. Ни экрана, ни видеокарты здесь нет.
// Время считаем шагами мира. Места хранятся ключами: между двумя ключами предмет ехал почти по прямой
const EPS = .012, TURN = .012, WAIT = 40, STILL = 1e-4; // насколько прямая между ключами может отойти от настоящего пути, в блоках и в долях поворота; сколько точек ждут проверки
import { KINDS } from '../objects.js';
export const LIMIT = 72000, RAW = 108000; // двадцать минут дела: длиннее не храним. Полчаса вместе с раздумьями: дольше не пишем
const EMPTY = 3600; // минуту с самого начала ничего не нажимали: пишем заново, терять нечего
const GAP = 72, SWEEP = 18, MOMENT = 14; // одинаковые нажатия не реже этого в ленте вместе; рука, которая гребёт, нажата не меньше; короче этого сила между двумя кнопками не в счёт
const LEAD = 60, AFTER = 45, TAIL = 20, SHORT = 30, GLIDE = 20, PULL = 40, HALF = 15; // секунда перед действием; сколько покоя оставить после дела и после движения; короче этого не вырезаем; за столько шагов курсор, камера и предметы переезжают через вырезанное; за сколько до толчка шар берут, если целились дольше; движение меряем за полсекунды

const mixed = (a, b, k) => { const s = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] < 0 ? -1 : 1, o = a.map((v, i) => i < 3 ? v + (b[i] - v) * k : v + (b[i] * s - v) * k), l = Math.hypot(o[3], o[4], o[5], o[6]) || 1; for (let i = 3; i < 7; i++) o[i] /= l; return o; };
const apart = (a, b) => { const s = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] < 0 ? -1 : 1; return [Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), Math.hypot(a[3] - b[3] * s, a[4] - b[4] * s, a[5] - b[5] * s, a[6] - b[6] * s)]; };
const before = (n, size, at) => { let a = 0, b = size - 1, k = -1; while (a <= b) { const m = a + b >> 1; if (at(m) <= n) { k = m; a = m + 1; } else b = m - 1; } return k; }; // последняя запись не позже n

export function createTrack() { // место одного предмета: [x, y, z, поворот]
  const t = [], p = [], me = { t, p, get size() { return t.length + (wait.length || still > last() ? 1 : 0); } }; let wait = [], still = -1; // still: до какого шага он стоит на последнем ключе
  const last = () => t[t.length - 1], key = (n, v) => { t.push(n); p.push(v); wait = []; still = n; };
  me.add = (n, v) => {
    if (!t.length) return key(n, v); const d = apart(p[p.length - 1], v); if (!wait.length && d[0] < STILL && d[1] < STILL) { still = n; return; } if (!wait.length && still > last()) key(still, p[p.length - 1]);
    const from = p[p.length - 1], a = last(); if (wait.length && (wait.length >= WAIT || wait.some(([m, q]) => { const e = apart(mixed(from, v, (m - a) / (n - a)), q); return e[0] > EPS || e[1] > TURN; }))) key(...wait[wait.length - 1]); wait.push([n, v]);
  };
  const tail = () => wait.length ? wait[wait.length - 1] : still > last() ? [still, p[p.length - 1]] : null;
  me.at = n => { if (!t.length) return null; const k = Math.max(0, before(n, t.length, i => t[i])), end = tail(), b = k + 1 < t.length ? [t[k + 1], p[k + 1]] : end; if (n <= t[k] || !b) return p[k]; return mixed(p[k], b[1], Math.min(1, (n - t[k]) / (b[0] - t[k]))); };
  me.cut = n => { if (!t.length || t[0] >= n) { t.length = p.length = 0; wait = []; still = -1; return; } const v = me.at(n - 1); while (last() >= n - 1 && t.length > 1) { t.pop(); p.pop(); } if (last() < n - 1) key(n - 1, v); wait = []; still = n - 1; }; // всё, что с шага n, забыть
  me.pack = () => { const end = tail(), T = end ? [...t, end[0]] : t, V = end ? [...p, end[1]] : p; return { t: Int32Array.from(T), p: Float32Array.from(V.flat()) }; };
  return me;
}

export function createRecorder() {
  let log = null, on = false; const me = { get on() { return on; }, get length() { return log ? log.n : 0; }, get key() { return log ? log.key : ''; } /* ключ попытки: по нему она находит себя среди недавних */, get deeds() { return log ? log.pays.length + log.events.filter(e => e[1] === 'kick' || e[1] === 'grab').length : 0; } /* сколько дел в ней уже есть */ };
  const blank = ({ id, S }, key) => ({ id, S, key, busy: false, n: 0, tools: [], aims: [], cams: [], keys: [], pays: [], events: [], flows: [], things: [], mechs: [[], []], live: new Map() });
  me.start = (stage, key = '') => { log = blank(stage, key); on = true; }; me.fork = key => { if (log) log.key = key; }; /* дальше это уже другая попытка */ me.stop = () => { on = false; log = null; };
  me.mark = () => log && { log, n: log.n }; me.resume = m => { if (!m) { me.stop(); return; } log = m.log; on = m.n < RAW; cut(log, m.n); };
  const same = (row, v, eps) => row && v.every((q, i) => Math.abs(q - row[i + 1]) <= eps), step = (list, v, eps) => { if (!same(list[list.length - 1], v, eps)) list.push([log.n, ...v]); }; // пишем только перемены
  me.input = ({ eye, dir, cam, down, start, up, tool, slow, touch, force = 1, finish }) => {
    if (!on) return; if (down || finish) log.busy = true; else if (!log.busy && log.n >= EMPTY) log = blank(log, log.key); /* закладки держат прежнюю запись */ if (log.n >= RAW) { on = false; return; } let k = log.tools.indexOf(tool); if (k < 0) k = log.tools.push(tool) - 1;
    step(log.aims, [...eye, ...dir], 1e-5); step(log.cams, cam, 1e-4); step(log.keys, [(down ? 1 : 0) | (start ? 2 : 0) | (up ? 4 : 0) | (slow ? 8 : 0) | (touch ? 16 : 0) | (force === .5 ? 32 : force === 3 ? 64 : 0) | (finish ? 128 : 0), k], 0);
  };
  me.pay = (tool, units) => { if (!on) return; const l = log.pays[log.pays.length - 1]; if (l && l[0] === log.n && l[1] === tool) l[2] += units; else log.pays.push([log.n, tool, units]); };
  me.event = (kind, more = {}) => { if (on) { log.busy = true; log.events.push([log.n, kind, more]); } }; // kick, grab, return (вернули шар), lost (улетел), burn (сгорел)
  me.frame = ({ things, mechs, flow = 0 }) => { // после шага мира. flow: сколько блоков вещества течёт, сыплется и горит
    if (!on) return; const n = log.n; step(log.flows, [Math.round(flow * 20) / 20], 0);
    for (const [slot, kind, v] of things) { let r = log.live.get(slot); if (!r || r.kind !== kind || r.to !== n - 1) { r = { slot, kind, from: n, to: n, track: createTrack() }; log.live.set(slot, r); log.things.push(r); } r.to = n; r.track.add(n, v); }
    mechs.forEach((m, k) => { const v = [m.open, m.fill, m.on ? 1 : 0, m.angle, m.turned, m.spin], list = log.mechs[k], l = list[list.length - 1]; if (same(l, v, 1e-4)) return; if (l && l[0] < n - 1) list.push([n - 1, ...l.slice(1)]); list.push([n, ...v]); }); log.n++;
  };
  function cut(l, n) { // время пошло назад: всё, что было после, не случилось
    for (const list of [l.aims, l.cams, l.keys, l.pays, l.events, l.flows, ...l.mechs]) while (list.length && list[list.length - 1][0] >= n) list.pop(); l.things = l.things.filter(r => r.from < n); l.live = new Map(); for (const r of l.things) { if (r.to >= n) { r.to = n - 1; r.track.cut(n); } if (r.to === n - 1) l.live.set(r.slot, r); } l.n = n;
  }
  me.skipTo = n => { log.n = n; }; // для проверки
  me.finish = result => { return tidy(me.pack(result)); }; // готовая запись, без раздумий. null: попытка вышла слишком длинной
  me.pack = ({ points, spent, kicks }) => { // points: 0, если шар не дошёл. Всё, что записано, шаг за шагом, простыми массивами: такие можно хранить
    if (!log || !on || !log.n) return null; const flat = list => Float32Array.from(list.flat()); return { v: 1, id: log.id, S: log.S, n: log.n, points, spent: { ...spent }, kicks, tools: [...log.tools], aims: flat(log.aims), cams: flat(log.cams), keys: Int32Array.from(log.keys.flat()), pays: log.pays.map(r => [...r]), events: log.events.map(r => [...r]), things: log.things.map(({ slot, kind, from, to, track }) => ({ slot, kind, from, to, ...track.pack() })), mechs: log.mechs.map(flat), flows: flat(log.flows) };
  };
  return me;
}

// ---------- готовая запись ----------
export const tidy = raw => { const s = raw && squeeze(raw); return s && s.n <= LIMIT ? s : null; };
const rows = (a, w) => ({ n: a.length / w, at: (k, i) => a[k * w + i], find: n => before(n, a.length / w, k => a[k * w]), row: k => Array.from(a.subarray(k * w + 1, k * w + w)) }), seven = (a, k) => Array.from(a.subarray(k * 7, k * 7 + 7));
const placeOf = (t, n) => { const k = Math.max(0, before(n, t.t.length, i => t.t[i])); return k + 1 >= t.t.length || n <= t.t[k] ? seven(t.p, k) : mixed(seven(t.p, k), seven(t.p, k + 1), (n - t.t[k]) / (t.t[k + 1] - t.t[k])); }; // где предмет был на шаге n
const stateOf = (m, n) => { const a = Math.max(0, m.find(n)), b = Math.min(m.n - 1, a + 1), q = b > a ? Math.min(1, Math.max(0, (n - m.at(a, 0)) / (m.at(b, 0) - m.at(a, 0)))) : 0; return [1, 2, 3, 4, 5, 6].map(i => i === 3 ? m.at(a, i) : m.at(a, i) + (m.at(b, i) - m.at(a, i)) * q); }; // ворота, набралось, включено, угол, обороты, скорость
export function readRecord(r, id) { // чужое, старое и испорченное не берём
  const F = (a, w) => a instanceof Float32Array && a.length % w === 0, ok = r && typeof r === 'object' && r.v === 1 && r.id === id && r.n > 0 && r.n <= LIMIT && r.points >= 0 && Array.isArray(r.tools) && F(r.aims, 7) && r.aims.length && F(r.cams, 7) && r.cams.length && r.keys instanceof Int32Array && r.keys.length % 3 === 0 && r.keys.length && Array.isArray(r.pays) && Array.isArray(r.events) && Array.isArray(r.mechs) && r.mechs.every(m => F(m, 7)) && Array.isArray(r.things) && r.things.every(t => t && t.t instanceof Int32Array && t.t.length && F(t.p, 7) && t.p.length === t.t.length * 7);
  return ok ? r : null;
}
const forceOf = b => b & 64 ? 3 : b & 32 ? .5 : 1;
export function tapeOf(r) { // что было на шаге n
  const aims = rows(r.aims, 7), cams = rows(r.cams, 7), keys = rows(r.keys, 3), mechs = r.mechs.map(m => rows(m, 7));
  const track = (slot, kind, n) => r.things.find(t => t.slot === slot && t.kind === kind && t.from <= n && t.to >= n), kicks = actsOf(r).filter(q => q.kick && !q.key).map(q => [q.a, q.kick[0]]);
  return {
    n: r.n,
    input(n) { const a = Math.max(0, aims.find(n)), c = Math.max(0, cams.find(n)), k = Math.max(0, keys.find(n)), b = keys.at(k, 1), now = keys.at(k, 0) === n; return { eye: [1, 2, 3].map(i => aims.at(a, i)), dir: [4, 5, 6].map(i => aims.at(a, i)), cam: [1, 2, 3, 4, 5, 6].map(i => cams.at(c, i)), down: !!(b & 1), start: now && !!(b & 2), up: now && !!(b & 4), slow: !!(b & 8), touch: !!(b & 16), force: forceOf(b), finish: now && !!(b & 128), tool: r.tools[keys.at(k, 2)], kick: kicks.some(([a, b]) => n >= a && n <= b) }; }, // kick: шар оттянут, сейчас толкнут
    pose(slot, kind, n) { const t = track(slot, kind, n); return t ? placeOf(t, n) : null; },
    gone: (slot, kind, n) => !track(slot, kind, n) && r.things.some(t => t.slot === slot && t.kind === kind && t.to < n), // к этому шагу предмета уже нет
    mech(k, n) { const m = mechs[k]; if (!m || !m.n) return null; const [open, fill, on, angle, turned, spin] = stateOf(m, n); return { open, fill, on: !!on, angle, turned, spin }; }
  };
}

function presses(r) { // когда кнопка была нажата: [с какого шага, по какой, инструмент, части: [с какого, по какой, сила], пальцем ли]
  const k = rows(r.keys, 3), out = []; let from = -1, tool = '', parts = [], touch = false; const stop = n => { parts[parts.length - 1][1] = n; out.push([from, n, tool, joined(parts), touch]); from = -1; };
  for (let i = 0; i < k.n; i++) { const b = k.at(i, 1), n = k.at(i, 0), id = r.tools[k.at(i, 2)], f = forceOf(b); if (from >= 0 && (!(b & 1) || id !== tool)) stop(n); if (!(b & 1)) continue; if (from < 0) { from = n; tool = id; touch = !!(b & 16); parts = [[n, n, f]]; } else if (parts[parts.length - 1][2] !== f) { parts[parts.length - 1][1] = n; parts.push([n, n, f]); } } if (from >= 0) stop(r.n); return out;
}
function joined(parts) { // обе кнопки не нажать в один миг: короткий кусок между ними отходит соседу
  parts = parts.map(p => [...p]); while (parts.length > 1) { const i = parts.findIndex(([a, b]) => b - a < MOMENT); if (i < 0) break; const [a, b] = parts[i], to = i + 1 < parts.length ? parts[i + 1] : parts[i - 1]; to[0] = Math.min(to[0], a); to[1] = Math.max(to[1], b); parts.splice(i, 1); } return parts.reduce((out, p) => { const l = out[out.length - 1]; if (l && l[2] === p[2]) l[1] = p[1]; else out.push(p); return out; }, []);
}
function actsOf(r) { // нажатия и что из них вышло. kick и grab: события, units: сколько потрачено, sweep: рука гребла. Нажатие без последствий не дело: idle
  const k = rows(r.keys, 3), taps = r.events.filter(([n, kind]) => { if (kind !== 'kick') return false; const i = k.find(n); return i >= 0 && k.at(i, 0) === n && !!(k.at(i, 1) & 128); }), solo = taps.map(e => { const i = k.find(e[0]); return { a: e[0], b: e[0], id: r.tools[k.at(i, 2)], parts: [], kick: e, key: true, touch: !!(k.at(i, 1) & 16), grab: null, units: 0, sweep: false, idle: false }; }); // толчки клавишей C: у них нет нажатия
  return [...presses(r).map(([a, b, id, parts, touch]) => { const near = r.events.filter(e => e[0] >= a && e[0] <= b + 1 && !taps.includes(e)), kick = near.find(e => e[1] === 'kick') || null, grab = near.find(e => e[1] === 'grab') || null, units = r.pays.reduce((s, [n, tool, u]) => s + (tool === id && n >= a && n <= b ? u : 0), 0), sweep = id === 'hand' && !kick && !grab && b - a >= SWEEP; return { a, b, id, parts, touch, kick, grab, units, sweep, idle: !kick && !grab && !(units > 0) && !sweep }; }), ...solo].sort((p, q) => p.a - q.a);
}
// Лента действий: { id: инструмент, 'kick' или 'return', from, to: шаги, secs: сколько держали, times: сколько нажатий, what: что взяла рука, power: сила толчка,
// force: .5 вполсилы или 3 втрое, touch: пальцем, key: толчок клавишей C }. Ещё 'lost' и 'burn': шар улетел и сгорел
const FATE = ['return', 'lost', 'burn']; // что случалось с шаром
export const momentOf = s => ['kick', 'lost', 'burn'].includes(s.id) ? s.to : s.from; // когда это случилось. Толчок это миг, когда шар отпустили
export function stepsOf(r) {
  const list = []; for (const [n, kind] of r.events) if (FATE.includes(kind)) list.push({ id: kind, from: kind === 'return' ? n : Math.max(0, n - LEAD), to: n, secs: 0, times: 1 }); // улетел и сгорел: показываем с того, как он туда летел
  const paid = (id, a, b) => r.pays.reduce((s, [n, tool, u]) => s + (tool === id && n >= a && n < b ? u : 0), 0);
  for (const { a, b, id, parts, touch, key, kick, grab, units, sweep } of actsOf(r)) { const one = { id, from: a, to: b, secs: (b - a) / 60, times: 1, ...(touch ? { touch } : {}) }; if (kick) list.push({ ...one, id: 'kick', to: kick[0], power: kick[2].power, ...(key && !touch ? { key } : {}) }); else if (grab) list.push({ ...one, what: grab[2].what }); else if (units > 0) for (const [from, to, force] of parts) { const u = parts.length > 1 ? paid(id, from, to) : units; list.push({ ...one, from, to, secs: (to - from) / 60, units: u, ...(id === 'hand' ? { what: 'sweep' } : {}), ...(force !== 1 ? { force } : {}) }); } else if (sweep) list.push({ ...one, what: 'sweep' }); }
  list.sort((a, b) => momentOf(a) - momentOf(b)); const out = []; for (const s of list) { const l = out[out.length - 1]; if (l && l.id === s.id && l.force === s.force && s.units && l.units && s.from - l.to < GAP) { l.to = s.to; l.secs += s.secs; l.times++; l.units += s.units; } else out.push({ ...s }); } return out;
}

// ---------- без раздумий ----------
// Шаги, которые нужны: секунда перед каждым действием, само действие и всё, что от него движется, течёт и срабатывает. Остальное время игрок думал или целился
function needed(r, acts, back) {
  const N = r.n, need = new Uint8Array(N), mark = (a, b) => { a = Math.max(0, a); b = Math.min(N, b); if (b > a) need.fill(1, a, b); }, first = Math.min(N, ...acts.map(q => q.kick ? q.kick[0] : q.a), ...back); if (first >= N) return null;
  const begin = first > LEAD ? first - LEAD : 0, span = (t, n) => apart(placeOf(t, Math.max(t.from, n - HALF)), placeOf(t, Math.min(t.to, n + HALF)));
  for (const t of r.things) { const fuse = KINDS[t.kind]?.fuse; if (fuse && t.from > begin && t.to - t.from < fuse.laid * 60 + 5) mark(t.from, t.to); /* горел фитиль: это не раздумья, иначе в показе он не догорит */ if (t.from > begin) mark(t.from, t.from + TAIL); if (t.to < N - 1) mark(t.to - TAIL, t.to + TAIL); for (let n = Math.max(begin, t.from); n <= t.to; n += 5) { const d = span(t, n); if (d[0] > .08 || d[1] > .18) mark(n - 5, n + TAIL); } } // едет, падает, крутится. Качка на воде не в счёт
  const mechs = r.mechs.map(m => rows(m, 7)).filter(m => m.n); for (const m of mechs) { for (let n = begin; n < N; n += 5) { const a = stateOf(m, n - HALF), b = stateOf(m, n + HALF); if (Math.abs(a[0] - b[0]) > .06 || Math.abs(a[1] - b[1]) > .06) mark(n - 5, n + TAIL); } for (let i = 1; i < m.n; i++) if (m.at(i, 3) !== m.at(i - 1, 3)) mark(m.at(i, 0) - 5, m.at(i, 0) + TAIL); }
  if (r.flows && r.flows.length) { const f = rows(r.flows, 2), usual = f.at(Math.max(0, f.find(begin)), 1); let top = 0; for (let i = 0; i < f.n; i++) top = Math.max(top, f.at(i, 1)); for (let i = 0; i < f.n; i++) if (f.at(i, 1) > Math.max(usual * 1.5 + .15, top * .08)) mark(f.at(i, 0), (i + 1 < f.n ? f.at(i + 1, 0) : N) + TAIL); } // льётся больше, чем лилось до первого действия, и это не последние капли
  for (const q of acts) { if (q.kick) { mark(q.kick[0] - LEAD, q.kick[0] + TAIL); continue; } mark(q.a - LEAD, q.a + AFTER); mark(q.b - (q.grab ? LEAD / 2 : 1), q.b + TAIL); if (q.sweep) mark(q.a, q.b + AFTER); }
  for (const [n] of r.pays) mark(n, n + AFTER); for (const n of back) mark(n - LEAD, n + TAIL); mark(N - TAIL, N); need.fill(0, 0, begin);
  const far = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]) > 1.2 || Math.abs(p[1] - q[1]) > .5, drift = (a, b) => r.things.some(t => t.from <= a && t.to >= b && far(placeOf(t, a), placeOf(t, b))) || mechs.some(m => { const p = stateOf(m, a), q = stateOf(m, b); return Math.abs(p[0] - q[0]) > .2 || Math.abs(p[1] - q[1]) > .2; }); // медленно, но уехал: значит, ждали не зря
  for (let n = begin, last = -1; n < N; n++) if (need[n]) { if (last >= 0 && n - last > 1 && (n - last <= SHORT || drift(last, n))) need.fill(1, last + 1, n); last = n; }
  return need;
}
const ease = k => k * k * (3 - 2 * k), line = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), aim = (a, b, k) => { const v = line(a, b, k), l = Math.hypot(v[3], v[4], v[5]) || 1; return [v[0], v[1], v[2], v[3] / l, v[4] / l, v[5] / l]; };
function quick(r) { // целился долго: курсор едет к шару, берёт его и сразу тянет туда, куда игрок толкнул. На всё это секунда
  const long = actsOf(r).filter(q => q.kick && !q.key && q.kick[0] - q.a > LEAD); if (!long.length) return r; const aims = [], keys = [], a = rows(r.aims, 7), k = rows(r.keys, 3), at = n => a.row(Math.max(0, a.find(n)));
  const cut = long.map(q => { const end = q.kick[0], from = end - PULL; return { a: q.a, from, lead: end - LEAD, free: from + GLIDE, ball: at(q.a) }; }), aimed = n => { const c = cut.find(c => n >= c.lead && n < c.free); return !c ? at(n) : n <= c.from ? aim(at(n), c.ball, ease((n - c.lead) / (c.from - c.lead))) : aim(c.ball, at(n), ease((n - c.from) / GLIDE)); };
  const steps = new Set(); for (let i = 0; i < a.n; i++) steps.add(a.at(i, 0)); for (const c of cut) for (let n = c.lead; n <= c.free; n++) steps.add(n); for (const n of [...steps].sort((x, y) => x - y)) aims.push(n, ...aimed(n));
  const free = n => cut.some(c => n >= c.a && n < c.from); for (let i = 0; i < k.n; i++) { const n = k.at(i, 0); keys.push([n, free(n) ? k.at(i, 1) & ~7 : k.at(i, 1), k.at(i, 2)]); } for (const c of cut) { const i = k.find(c.from), bits = k.at(i, 1) & ~(7 | 128), tool = k.at(i, 2); for (const [n, more] of [[c.from, 3], [c.from + 1, 1]]) { const j = keys.findIndex(q => q[0] === n); if (j >= 0) keys.splice(j, 1); keys.push([n, bits | more, tool]); } }
  return { ...r, aims: Float32Array.from(aims), keys: Int32Array.from(keys.sort((x, y) => x[0] - y[0]).flat()) };
}
export function squeeze(r) { // запись без раздумий: шаги идут подряд, время в ленте считается по ним. Место разреза сглажено
  if (r.tidy) return r; r = quick(r); const { flows: _, ...rest } = r, all = actsOf(r), idle = all.filter(q => q.idle), need = needed(r, all.filter(q => !q.idle), r.events.filter(e => FATE.includes(e[1])).map(e => e[0])); if (!need) return { ...rest, tidy: true };
  const N = r.n, to = new Int32Array(N + 1), parts = []; for (let n = 0; n < N; n++) { to[n + 1] = to[n] + need[n]; if (!need[n]) continue; const l = parts[parts.length - 1]; if (l && l[1] === n) l[1]++; else parts.push([n, n + 1]); } // [с какого, по какой)
  const smooth = (list, w, mix) => { // курсор и камера: в начале куска плавно доезжают оттуда, где были до разреза
    const src = rows(list, w), out = [], at = n => src.row(Math.max(0, src.find(n))); let last = null; for (const [a, b] of parts) { let from = a; if (last && b - a > 1) { const g = Math.min(GLIDE, b - a - 1), now = at(a); if (now.some((v, i) => Math.abs(v - last[i]) > 1e-4)) { for (let i = 0; i < g; i++) out.push(to[a + i], ...mix(last, at(a + i), ease((i + 1) / (g + 1)))); from = a + g; } } out.push(to[from], ...at(from)); for (let i = src.find(from) + 1; i < src.n && src.at(i, 0) < b; i++) out.push(to[src.at(i, 0)], ...src.row(i)); last = at(b - 1); } return Float32Array.from(out);
  };
  const cam = (a, b, k) => line([a[0] + Math.round((b[0] - a[0]) / (Math.PI * 2)) * Math.PI * 2, ...a.slice(1)], b, k); // камера поворачивается короткой дорогой
  const keys = [], k = rows(r.keys, 3); for (const [a, b] of parts) for (let i = Math.max(0, k.find(a)); i < k.n && k.at(i, 0) < b; i++) { const n = Math.max(a, k.at(i, 0)); let bits = k.at(i, 1); if (k.at(i, 0) < a) bits &= ~(6 | 128); if (idle.some(q => n >= q.a && n <= q.b)) bits &= ~7; keys.push(to[n], bits, k.at(i, 2)); } // нажатие и отпускание бывают только на своём шаге; пустых нажатий нет
  const things = r.things.map(t => { // дорожка предмета, сшитая из кусков
    const lo = to[t.from], hi = to[Math.min(N - 1, t.to) + 1] - 1, T = [], P = []; if (hi < lo) return null; let last = null; const key = (n, v) => { if (T.length && T[T.length - 1] >= to[n]) return; T.push(to[n]); P.push(...v); };
    for (const [start, stop] of parts) { const a = Math.max(start, t.from), b = Math.min(stop - 1, t.to); if (b < a) continue; const now = placeOf(t, a), d = last ? apart(last, now) : [0, 0]; let from = a; if (d[0] > .015 || d[1] > .03) { key(a, last); if (b === a) continue; from = Math.min(b, a + Math.max(GLIDE, Math.min(50, Math.round(d[0] * 45)))); } key(from, placeOf(t, from)); for (let i = before(from, t.t.length, q => t.t[q]) + 1; i < t.t.length && t.t[i] < b; i++) key(t.t[i], seven(t.p, i)); key(b, placeOf(t, b)); last = placeOf(t, b); }
    return { slot: t.slot, kind: t.kind, from: lo, to: hi, t: Int32Array.from(T), p: Float32Array.from(P) };
  }).filter(Boolean);
  const mechs = r.mechs.map(list => { const m = rows(list, 7), out = []; if (m.n) for (const [a, b] of parts) { out.push(to[a], ...stateOf(m, a)); for (let i = m.find(a) + 1; i < m.n && m.at(i, 0) < b - 1; i++) out.push(to[m.at(i, 0)], ...m.row(i)); if (b - 1 > a) out.push(to[b - 1], ...stateOf(m, b - 1)); } return Float32Array.from(out); });
  const kept = list => list.filter(([n]) => need[n]).map(([n, ...more]) => [to[n], ...more]); return { ...rest, tidy: true, n: to[N], aims: smooth(r.aims, 7, aim), cams: smooth(r.cams, 7, cam), keys: Int32Array.from(keys), pays: kept(r.pays), events: kept(r.events), things, mechs };
}
