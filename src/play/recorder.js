// Запись прохождения: что нажимал игрок, куда смотрел и где в это время были шар, предметы и ворота. Ни экрана, ни видеокарты здесь нет.
// Время считаем шагами мира. Места хранятся ключами: между двумя ключами предмет ехал почти по прямой
const EPS = .012, TURN = .012, WAIT = 40, STILL = 1e-4; // насколько прямая между ключами может отойти от настоящего пути, в блоках и в долях поворота; сколько точек ждут проверки
export const LIMIT = 36000; // десять минут: дольше не пишем
const GAP = 72, THINK = 170, AFTER = 50, BEFORE = 25, SWEEP = 18; // одинаковые нажатия не реже этого в ленте вместе; столько шагов покоя считаются раздумьем; сколько покоя показать после дела и перед новым; рука, которая гребёт, нажата не меньше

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
  let log = null, on = false; const me = { get on() { return on; }, get length() { return log ? log.n : 0; } };
  const blank = ({ id, S }) => ({ id, S, n: 0, tools: [], aims: [], cams: [], keys: [], pays: [], events: [], things: [], mechs: [[], []], live: new Map() });
  me.start = stage => { log = blank(stage); on = true; }; me.stop = () => { on = false; log = null; };
  me.mark = () => log && { log, n: log.n }; me.resume = m => { if (!m) { me.stop(); return; } log = m.log; on = m.n < LIMIT; cut(log, m.n); };
  const same = (row, v, eps) => row && v.every((q, i) => Math.abs(q - row[i + 1]) <= eps), step = (list, v, eps) => { if (!same(list[list.length - 1], v, eps)) list.push([log.n, ...v]); }; // пишем только перемены
  me.input = ({ eye, dir, cam, down, start, up, tool, slow, touch }) => {
    if (!on) return; if (log.n >= LIMIT) { on = false; return; } let k = log.tools.indexOf(tool); if (k < 0) k = log.tools.push(tool) - 1;
    step(log.aims, [...eye, ...dir], 1e-5); step(log.cams, cam, 1e-4); step(log.keys, [(down ? 1 : 0) | (start ? 2 : 0) | (up ? 4 : 0) | (slow ? 8 : 0) | (touch ? 16 : 0), k], 0);
  };
  me.pay = (tool, units) => { if (!on) return; const l = log.pays[log.pays.length - 1]; if (l && l[0] === log.n && l[1] === tool) l[2] += units; else log.pays.push([log.n, tool, units]); };
  me.event = (kind, more = {}) => { if (on) log.events.push([log.n, kind, more]); };
  me.frame = ({ things, mechs }) => { // после шага мира
    if (!on) return; const n = log.n;
    for (const [slot, kind, v] of things) { let r = log.live.get(slot); if (!r || r.kind !== kind || r.to !== n - 1) { r = { slot, kind, from: n, to: n, track: createTrack() }; log.live.set(slot, r); log.things.push(r); } r.to = n; r.track.add(n, v); }
    mechs.forEach((m, k) => { const v = [m.open, m.fill, m.on ? 1 : 0, m.angle, m.turned, m.spin], list = log.mechs[k], l = list[list.length - 1]; if (same(l, v, 1e-4)) return; if (l && l[0] < n - 1) list.push([n - 1, ...l.slice(1)]); list.push([n, ...v]); }); log.n++;
  };
  function cut(l, n) { // время пошло назад: всё, что было после, не случилось
    for (const list of [l.aims, l.cams, l.keys, l.pays, l.events, ...l.mechs]) while (list.length && list[list.length - 1][0] >= n) list.pop(); l.things = l.things.filter(r => r.from < n); l.live = new Map(); for (const r of l.things) { if (r.to >= n) { r.to = n - 1; r.track.cut(n); } if (r.to === n - 1) l.live.set(r.slot, r); } l.n = n;
  }
  me.skipTo = n => { log.n = n; }; // для проверки
  me.finish = ({ points, spent, kicks }) => { // готовая запись простыми массивами: такую можно хранить. null: попытка вышла слишком длинной
    if (!log || !on || !log.n) return null; const flat = list => Float32Array.from(list.flat()); return { v: 1, id: log.id, S: log.S, n: log.n, points, spent: { ...spent }, kicks, tools: [...log.tools], aims: flat(log.aims), cams: flat(log.cams), keys: Int32Array.from(log.keys.flat()), pays: log.pays.map(r => [...r]), events: log.events.map(r => [...r]), things: log.things.map(({ slot, kind, from, to, track }) => ({ slot, kind, from, to, ...track.pack() })), mechs: log.mechs.map(flat) };
  };
  return me;
}

// ---------- готовая запись ----------
const rows = (a, w) => ({ n: a.length / w, at: (k, i) => a[k * w + i], find: n => before(n, a.length / w, k => a[k * w]) });
export function readRecord(r, id) { // чужое, старое и испорченное не берём
  const F = (a, w) => a instanceof Float32Array && a.length % w === 0, ok = r && typeof r === 'object' && r.v === 1 && r.id === id && r.n > 0 && r.n <= LIMIT && r.points > 0 && Array.isArray(r.tools) && F(r.aims, 7) && r.aims.length && F(r.cams, 7) && r.cams.length && r.keys instanceof Int32Array && r.keys.length % 3 === 0 && r.keys.length && Array.isArray(r.pays) && Array.isArray(r.events) && Array.isArray(r.mechs) && r.mechs.every(m => F(m, 7)) && Array.isArray(r.things) && r.things.every(t => t && t.t instanceof Int32Array && t.t.length && F(t.p, 7) && t.p.length === t.t.length * 7);
  return ok ? r : null;
}
export function tapeOf(r) { // что было на шаге n
  const aims = rows(r.aims, 7), cams = rows(r.cams, 7), keys = rows(r.keys, 3), mechs = r.mechs.map(m => rows(m, 7)), seven = (a, k) => Array.from(a.subarray(k * 7, k * 7 + 7));
  const track = (slot, kind, n) => r.things.find(t => t.slot === slot && t.kind === kind && t.from <= n && t.to >= n);
  return {
    n: r.n,
    input(n) { const a = Math.max(0, aims.find(n)), c = Math.max(0, cams.find(n)), k = Math.max(0, keys.find(n)), b = keys.at(k, 1), now = keys.at(k, 0) === n; return { eye: [1, 2, 3].map(i => aims.at(a, i)), dir: [4, 5, 6].map(i => aims.at(a, i)), cam: [1, 2, 3, 4, 5, 6].map(i => cams.at(c, i)), down: !!(b & 1), start: now && !!(b & 2), up: now && !!(b & 4), slow: !!(b & 8), touch: !!(b & 16), tool: r.tools[keys.at(k, 2)] }; },
    pose(slot, kind, n) { const t = track(slot, kind, n); if (!t) return null; const k = Math.max(0, before(n, t.t.length, i => t.t[i])); return k + 1 >= t.t.length || n <= t.t[k] ? seven(t.p, k) : mixed(seven(t.p, k), seven(t.p, k + 1), (n - t.t[k]) / (t.t[k + 1] - t.t[k])); },
    gone: (slot, kind, n) => !track(slot, kind, n) && r.things.some(t => t.slot === slot && t.kind === kind && t.to < n), // к этому шагу предмета уже нет
    mech(k, n) { const m = mechs[k]; if (!m || !m.n) return null; const a = Math.max(0, m.find(n)), b = Math.min(m.n - 1, a + 1), q = b > a ? Math.min(1, Math.max(0, (n - m.at(a, 0)) / (m.at(b, 0) - m.at(a, 0)))) : 0, v = i => m.at(a, i) + (m.at(b, i) - m.at(a, i)) * q; return { open: v(1), fill: v(2), on: !!m.at(a, 3), angle: v(4), turned: v(5), spin: v(6) }; }
  };
}

function presses(r) { // когда кнопка была нажата: [с какого шага, по какой, инструмент]
  const k = rows(r.keys, 3), out = []; let from = -1, tool = ''; for (let i = 0; i < k.n; i++) { const down = k.at(i, 1) & 1, n = k.at(i, 0), id = r.tools[k.at(i, 2)]; if (from >= 0 && (!down || id !== tool)) { out.push([from, n, tool]); from = -1; } if (down && from < 0) { from = n; tool = id; } } if (from >= 0) out.push([from, r.n, tool]); return out;
}
// Лента действий: { id: инструмент, 'kick' или 'return', from, to: шаги, secs: сколько держали, times: сколько нажатий, what: что взяла рука, power: сила толчка }
export function stepsOf(r) {
  const list = [], inside = (n, a, b) => n >= a && n <= b; for (const [n, kind] of r.events) if (kind === 'return') list.push({ id: 'return', from: n, to: n, secs: 0, times: 1 });
  for (const [a, b, id] of presses(r)) {
    const one = { id, from: a, to: b, secs: (b - a) / 60, times: 1 }, near = r.events.filter(([n]) => inside(n, a, b + 1)), kick = near.find(e => e[1] === 'kick'), grab = near.find(e => e[1] === 'grab'), units = r.pays.reduce((s, [n, tool, u]) => s + (tool === id && inside(n, a, b) ? u : 0), 0);
    if (kick) list.push({ ...one, id: 'kick', to: kick[0], power: kick[2].power }); else if (grab) list.push({ ...one, what: grab[2].what }); else if (units > 0) list.push({ ...one, units }); else if (id === 'hand' && b - a >= SWEEP) list.push({ ...one, what: 'sweep' });
  }
  list.sort((a, b) => a.from - b.from); const out = []; for (const s of list) { const l = out[out.length - 1]; if (l && l.id === s.id && s.units && l.units && s.from - l.to < GAP) { l.to = s.to; l.secs += s.secs; l.times++; l.units += s.units; } else out.push({ ...s }); } return out;
}
export function pausesOf(r) { // раздумья: ничего не нажато и всё стоит. Их при показе пропускаем: [с какого шага, на какой]
  const busy = presses(r).map(([a, b]) => [a, b]); for (const [n] of r.events) busy.push([n, n + 1]);
  for (const t of r.things) for (let i = 0; i + 1 < t.t.length; i++) { const d = apart(Array.from(t.p.subarray(i * 7, i * 7 + 7)), Array.from(t.p.subarray(i * 7 + 7, i * 7 + 14))); if (d[0] > .004 || d[1] > .004) busy.push([t.t[i], t.t[i + 1]]); }
  for (const m of r.mechs) { const w = rows(m, 7); for (let i = 0; i + 1 < w.n; i++) if ([1, 2, 4].some(k => Math.abs(w.at(i, k) - w.at(i + 1, k)) > .004)) busy.push([w.at(i, 0), w.at(i + 1, 0)]); }
  busy.sort((a, b) => a[0] - b[0]); const out = []; let end = 0; for (const [a, b] of busy) { if (a - end > THINK) out.push([end + AFTER, a - BEFORE]); end = Math.max(end, b); } return out;
}
