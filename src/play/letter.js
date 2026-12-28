// Запись строкой: прохождение копируют, отправляют другому игроку, и он смотрит его у себя. Ни экрана, ни видеокарты здесь нет.
// В строке только латинские буквы и цифры, мессенджеры её не портят. Вид: EW1, длина, проверочное число, дальше сама запись.
// Короткая она потому, что места округлены, лишние ключи выброшены, а числа пишет арифметический кодер, который подстраивается под данные
import { LIMIT, readRecord } from './recorder.js';

const MARK = 'EW', VERSION = 1, MOST = 60000, ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'; // MOST: длиннее строк, в байтах, не берём
const AIM = 2500, CAM = 1000, FAR = 100, PLACE = 100, TURN = 160, GEAR = 100, SPENT = 100; // на сколько делим единицу: взгляд и камера в радианах, места в блоках, поворот предмета, ворота, расход

// ---------- арифметический кодер ----------
const HALF = 32768, model = () => ({ p: HALF, n: 0 }), learn = (m, bit) => { const k = m.n < 24 ? m.n++ + 1.6 : 26; m.p = Math.max(48, Math.min(65488, m.p + Math.trunc(((bit ? 0 : 65536) - m.p) / k))); }; // p: насколько вероятен ноль. Первые числа учат быстро
export function packer() {
  let low = 0, range = 0xFFFFFFFF, held = 0, more = 0, first = true; const out = [];
  const shift = () => { if (low < 0xFF000000 || low > 0xFFFFFFFF) { const c = low > 0xFFFFFFFF ? 1 : 0; if (!first) out.push(held + c & 255); first = false; for (; more; more--) out.push(255 + c & 255); held = Math.floor(low / 0x1000000) & 255; } else more++; low = low % 0x1000000 * 256; };
  const put = (bit, bound) => { if (bit) { low += bound; range -= bound; } else range = bound; while (range < 0x1000000) { range = range * 256; shift(); } };
  return {
    bit: (m, bit) => { put(bit, Math.floor(range / 65536) * m.p); learn(m, bit); }, raw: (v, bits) => { for (let i = bits - 1; i >= 0; i--) put(v >>> i & 1, Math.floor(range / 2)); },
    done() { const end = low + range - 1; for (let k = 2 ** 32; k >= 1; k /= 256) { const v = Math.floor(end / k) * k; if (v >= low) { low = v; break; } } for (let i = 0; i < 5; i++) shift(); while (out.length && !out[out.length - 1]) out.pop(); return Uint8Array.from(out); }
  };
}
export function unpacker(bytes) {
  let at = 0, range = 0xFFFFFFFF, code = 0; const next = () => at < bytes.length ? bytes[at++] : (at++, 0); for (let i = 0; i < 4; i++) code = code * 256 + next();
  const take = bound => { let bit = 0; if (code >= bound) { code -= bound; range -= bound; bit = 1; } else range = bound; while (range < 0x1000000) { range *= 256; code = code * 256 + next(); } if (at > bytes.length + 8) throw new Error('строка кончилась'); return bit; };
  return { bit: m => { const b = take(Math.floor(range / 65536) * m.p); learn(m, b); return b; }, raw: bits => { let v = 0; for (let i = 0; i < bits; i++) v = v * 2 + take(Math.floor(range / 2)); return v; } };
}
// Числа. Сначала сколько в числе двоичных знаков, потом сами знаки; три старших кодер запоминает, остальные пишет как есть
function numbers(coder, reading) {
  const books = new Map(), book = name => { let b = books.get(name); if (!b) books.set(name, b = { size: new Map(), top: new Map(), sign: model() }); return b; }, of = (m, k) => { let v = m.get(k); if (!v) m.set(k, v = model()); return v; };
  const bit = reading ? (m => coder.bit(m)) : ((m, b) => { coder.bit(m, b); return b; });
  const count = (name, v = 0) => { // целое от нуля
    const b = book(name), L = reading ? 0 : 32 - Math.clz32(v + 1); let l = 1; while (bit(of(b.size, l), L > l ? 1 : 0)) if (++l > 25) throw new Error('число велико'); let q = 1; for (let i = l - 2; i >= 0; i--) { const d = reading ? 0 : v + 1 >>> i & 1; q = q * 2 + (l - 2 - i < 3 ? bit(of(b.top, l * 16 + (q & 15)), d) : reading ? coder.raw(1) : (coder.raw(d, 1), d)); } return q - 1;
  };
  const whole = (name, v = 0) => { const a = count(name, Math.abs(v)); return a && bit(book(name).sign, v < 0 ? 1 : 0) ? -a : a; }; // целое со знаком
  const word = (name, w = '') => { const n = count(name + 'l', w.length); if (n > 24) throw new Error('слово велико'); let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(97 + count(name, reading ? 0 : w.charCodeAt(i) - 97)); if (!/^[a-z]*$/.test(s)) throw new Error('не слово'); return s; };
  return { count, whole, word };
}

// ---------- лишние ключи ----------
const before = (n, size, at) => { let a = 0, b = size - 1, k = -1; while (a <= b) { const m = a + b >> 1; if (at(m) <= n) { k = m; a = m + 1; } else b = m - 1; } return k; };
function thin(points, fits, most = 600) { // points: [шаг, числа]. Оставляет только те, без которых прямая между соседями уходит от пути дальше, чем можно
  const out = [points[0]]; let a = 0; while (a < points.length - 1) { let b = a + 1; for (let step = 1; b < points.length - 1;) { const c = Math.min(points.length - 1, b + step); if (points[c][0] - points[a][0] <= most && fine(a, c)) { b = c; step *= 2; } else if (step > 1) step = Math.max(1, step >> 2); else break; } out.push(points[b]); a = b; } return out;
  function fine(a, b) { const [m, p] = points[a], [n, q] = points[b]; for (let i = a + 1; i < b; i++) { const [k, v] = points[i], t = (k - m) / (n - m); if (!fits(k, v, p, q, t)) return false; } return true; }
}
const near = eps => (n, v, p, q, t) => v.every((x, i) => Math.abs(p[i] + (q[i] - p[i]) * t - x) <= (typeof eps === 'function' ? eps(n) : eps[i]));
const steady = (rows, w, end, of, marks = []) => { const out = []; let m = 0; for (let i = 0; i < rows.length; i += w) { const v = of(Array.from(rows.subarray(i + 1, i + w)), rows[i]), to = (i + w < rows.length ? rows[i + w] : end) - 1; out.push([rows[i], v]); for (; m < marks.length && marks[m] < to; m++) if (marks[m] > out[out.length - 1][0]) out.push([marks[m], [...v]]); if (to > out[out.length - 1][0]) out.push([to, [...v]]); } return out; }; // значение держится до следующей строки. marks: шаги, где важно попасть точно

// ---------- повороты ----------
const small3 = q => { let k = 0; for (let i = 1; i < 4; i++) if (Math.abs(q[i]) > Math.abs(q[k])) k = i; const s = q[k] < 0 ? -1 : 1; return [k, ...[0, 1, 2, 3].filter(i => i !== k).map(i => Math.round(q[i] * s * TURN))]; }, big4 = ([k, ...v]) => { const q = v.map(x => x / TURN), l = q.reduce((a, x) => a + x * x, 0), out = [...q]; out.splice(k, 0, Math.sqrt(Math.max(0, 1 - l))); const n = Math.hypot(...out) || 1; return out.map(x => x / n); }; // без самого большого числа: оно считается по остальным
const mixed = (a, b, t) => { const s = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] < 0 ? -1 : 1, o = a.map((v, i) => i < 3 ? v + (b[i] - v) * t : v + (b[i] * s - v) * t), l = Math.hypot(o[3], o[4], o[5], o[6]) || 1; for (let i = 3; i < 7; i++) o[i] /= l; return o; };
const follows = (n, v, p, q, t) => { const m = mixed(p, q, t), s = m[3] * v[3] + m[4] * v[4] + m[5] * v[5] + m[6] * v[6] < 0 ? -1 : 1; return Math.hypot(m[0] - v[0], m[1] - v[1], m[2] - v[2]) <= .022 && Math.hypot(m[3] - v[3] * s, m[4] - v[4] * s, m[5] - v[5] * s, m[6] - v[6] * s) <= .03; };

// ---------- взгляд ----------
const angles = d => [Math.atan2(d[0], d[2]), Math.asin(Math.max(-1, Math.min(1, d[1])))], ray = ([a, b]) => [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], eyeOf = ([yaw, pitch, dist, x, y, z], k) => { const c = Math.cos(pitch); return [x + Math.sin(yaw) * c * dist * k, y + Math.sin(pitch) * dist * k, z + Math.cos(yaw) * c * dist * k]; }; // глаз стоит там, куда его поставила камера: k зависит от формы окна
const unwrap = list => { let was = null; for (const [, v] of list) { if (was !== null) v[0] += Math.round((was - v[0]) / Math.PI / 2) * Math.PI * 2; was = v[0]; } return list; };

export function writeLetter(r) { // r: готовая запись без раздумий
  const p = packer(), { count, whole, word } = numbers(p, false), N = r.n; word('id', r.id); count('S', r.S - 3); count('n', N); count('points', r.points); count('kicks', r.kicks); count('list', r.tools.length); r.tools.forEach(t => word('id', t));
  const spent = Object.entries(r.spent).filter(([, v]) => v > 0); count('list', spent.length); for (const [t, v] of spent) { word('id', t); count('spent', Math.round(v * SPENT)); }
  const keys = []; for (let i = 0; i < r.keys.length; i += 3) keys.push([r.keys[i], r.keys[i + 1], r.keys[i + 2]]); count('list', keys.length); let last = 0; for (const [n, bits, tool] of keys) { count('keyn', n - last); count('bits', bits); count('tool', tool); last = n; }
  const down = new Uint8Array(N + 1); keys.forEach(([n, bits], i) => { if (bits & 1) down.fill(1, n, (i + 1 < keys.length ? keys[i + 1][0] : N) + 1); });
  const sums = []; for (const [n, tool, u] of r.pays) { const l = sums[sums.length - 1]; if (l && l[1] === tool && down.subarray(l[0], n + 1).every(Boolean)) l[2] += u; else sums.push([n, tool, u]); } count('list', sums.length); last = 0; for (const [n, tool, u] of sums) { count('payn', n - last); count('tool', Math.max(0, r.tools.indexOf(tool))); count('spent', Math.round(u * SPENT)); last = n; } // одно нажатие, одна плата
  count('list', r.events.length); last = 0; for (const [n, kind, more] of r.events) { count('payn', n - last); word('id', kind); if (kind === 'kick') count('power', Math.round((more.power || 0) * 100)); if (kind === 'grab') word('id', more.what || ''); last = n; }
  const path = (name, list, scale) => { let n = 0, was = scale.map(() => 0); count(name + '#', list.length); for (const [k, v] of list) { count(name + 'n', k - n); n = k; const q = v.map((x, i) => Math.round(x * scale[i])); q.forEach((x, i) => whole(name + i, x - was[i])); was = q; } };
  const cams = thin(unwrap(steady(r.cams, 7, N, v => v)), near([.002, .002, .03, .03, .03, .03])); path('cam', cams, [CAM, CAM, FAR, FAR, FAR, FAR]);
  const camAt = n => { const k = Math.max(0, before(n, cams.length, i => cams[i][0])), a = cams[k], b = cams[k + 1]; return b && n > a[0] ? a[1].map((v, i) => v + (b[1][i] - v) * (n - a[0]) / (b[0] - a[0])) : a[1]; }, ks = []; for (let i = 0; i < r.aims.length; i += 7) { const c = camAt(r.aims[i]), k = Math.hypot(r.aims[i + 1] - c[3], r.aims[i + 2] - c[4], r.aims[i + 3] - c[5]) / (c[2] || 1), l = ks[ks.length - 1]; if ((!l || Math.abs(l[1][0] - k) > .003) && (!l || down.subarray(r.aims[i], i + 7 < r.aims.length ? r.aims[i + 7] : N).some(Boolean))) ks.push([r.aims[i], [k]]); } path('eye', ks, [1000]);
  path('aim', thin(unwrap(steady(r.aims, 7, N, v => angles(v.slice(3)), keys.flatMap(([n]) => [n - 1, n, n + 1]))), near(n => down[n] ? .002 : .01)), [AIM, AIM]);
  count('list', r.things.length); let ago = 0; for (const t of r.things) { word('id', t.kind); count('slot', t.slot); whole('from', t.from - ago); ago = t.from; count('to', N - 1 - t.to); const pts = thin(Array.from(t.t, (n, i) => [n, Array.from(t.p.subarray(i * 7, i * 7 + 7))]), follows); track(pts, t); }
  function track(pts, t) { let n = t.from, was = null, step = [0, 0, 0], turn = null; count('track', pts.length); for (const [k, v] of pts) { const dt = k - n; count('dt', dt); const q = [0, 1, 2].map(i => Math.round(v[i] * PLACE)), s = small3(v.slice(3)); if (!was) q.forEach((x, i) => whole('at' + i, x)); else q.forEach((x, i) => whole('go' + i, x - was[i] - Math.round(step[i] * dt))); count('axis', turn && s[0] === turn[0] ? 0 : s[0] + 1); s.slice(1).forEach((x, i) => whole(turn && s[0] === turn[0] ? 'spin' : 'face', turn && s[0] === turn[0] ? x - turn[i + 1] : x)); step = was && dt ? q.map((x, i) => (x - was[i]) / dt) : [0, 0, 0]; was = q; turn = s; n = k; } }
  count('list', r.mechs.length); for (const m of r.mechs) { const list = []; for (let i = 0; i < m.length; i += 7) { const v = Array.from(m.subarray(i + 1, i + 7)); if (!list.length || m[i] > list[list.length - 1][0]) list.push([m[i], v]); } path('gear', list.length ? thin(list, near([.006, .01, .01, .02, .02, .06])) : [], [GEAR, GEAR, 1, GEAR, GEAR, GEAR]); }
  return seal(p.done());
}

export function readLetter(text) { // { rec, line: сама строка без лишнего } или { bad: 'empty' | 'none' | 'torn' | 'newer' }. Чужому не верим: всё проверяем
  if (!String(text || '').trim()) return { bad: 'empty' }; const got = open(String(text)); if (got.bad) return got; let rec; try { rec = readBody(got.bytes); } catch { return { bad: 'torn' }; } return readRecord(rec, rec.id) && sound(rec) ? { rec, line: got.line } : { bad: 'torn' };
}
export const keyOf = line => line.slice(MARK.length + 4, MARK.length + 10); // проверочное число: у одинаковых записей одинаковое
function readBody(bytes) {
  const { count, whole, word } = numbers(unpacker(bytes), true); let left = 200000; const spend = n => { if ((left -= n) < 0) throw new Error('слишком много'); return n; }, some = most => { const n = count('list'); if (n > most) throw new Error('слишком много'); return spend(n); }, id = word('id'), S = count('S') + 3, N = count('n'), points = count('points'), kicks = count('kicks'), tools = Array.from({ length: some(24) }, () => word('id')); if (!N || N > LIMIT) throw new Error('длина'); const inside = n => { if (n < 0 || n > N) throw new Error('не в записи'); return n; };
  const spent = {}; for (let i = some(24); i > 0; i--) { const t = word('id'); spent[t] = count('spent') / SPENT; } const keys = []; let last = 0; for (let i = some(20000); i > 0; i--) { last += count('keyn'); keys.push(last, count('bits'), count('tool')); }
  const pays = []; last = 0; for (let i = some(20000); i > 0; i--) { last += count('payn'); const t = tools[count('tool')]; pays.push([last, t, count('spent') / SPENT]); } const events = []; last = 0; for (let i = some(5000); i > 0; i--) { last += count('payn'); const kind = word('id'); events.push([last, kind, kind === 'kick' ? { power: count('power') / 100 } : kind === 'grab' ? { what: word('id') } : {}]); }
  const path = (name, scale) => { const size = spend(count(name + '#')); let n = 0; const was = scale.map(() => 0), out = []; for (let i = 0; i < size; i++) { n = inside(n + count(name + 'n')); scale.forEach((_, k) => { was[k] += whole(name + k); }); out.push([n, was.map((v, k) => v / scale[k])]); } return out; };
  const fill = (list, make) => { const out = []; list.forEach(([n, v], i) => { const next = list[i + 1]; out.push(n, ...make(v, n)); if (next && next[1].some((x, k) => x !== v[k])) for (let q = n + 1; q < next[0]; q++) { const t = (q - n) / (next[0] - n); out.push(q, ...make(v.map((x, k) => x + (next[1][k] - x) * t), q)); } }); return Float32Array.from(out); };
  const cams = path('cam', [CAM, CAM, FAR, FAR, FAR, FAR]), full = fill(cams, v => v), ks = path('eye', [1000]), aims = path('aim', [AIM, AIM]), at = (a, w, n) => Math.max(0, before(n, a.length / w, k => a[k * w])), eye = n => { const k = at(full, 7, n) * 7; return eyeOf(Array.from(full.subarray(k + 1, k + 7)), ks[Math.max(0, before(n, ks.length, i => ks[i][0]))][1][0]); };
  const steps = new Set(aims.map(a => a[0])); for (let i = 0; i < full.length; i += 7) steps.add(full[i]); const look = fill(aims, v => v), view = Float32Array.from([...new Set([...steps, ...Array.from({ length: look.length / 3 }, (_, i) => look[i * 3])])].sort((a, b) => a - b).filter(n => n >= aims[0][0]).flatMap(n => { const k = at(look, 3, n) * 3; return [n, ...eye(n), ...ray([look[k + 1], look[k + 2]])]; }));
  const things = []; let ago = 0; for (let i = some(400); i > 0; i--) { const kind = word('id'), slot = count('slot'), from = ago += whole('from'), to = N - 1 - count('to'), t = [], p = []; let n = from, was = null, step = [0, 0, 0], turn = null; for (let j = spend(count('track')); j > 0; j--) { const dt = count('dt'); n = inside(n + dt); const q = [0, 1, 2].map(k => was ? was[k] + Math.round(step[k] * dt) + whole('go' + k) : whole('at' + k)), axis = count('axis'), s = axis ? [axis - 1, whole('face'), whole('face'), whole('face')] : [turn[0], ...[1, 2, 3].map(k => turn[k] + whole('spin'))]; if (s[0] > 3) throw new Error('поворот'); t.push(n); p.push(...q.map(v => v / PLACE), ...big4(s)); step = was && dt ? q.map((v, k) => (v - was[k]) / dt) : [0, 0, 0]; was = q; turn = s; } things.push({ slot, kind, from, to, t: Int32Array.from(t), p: Float32Array.from(p) }); }
  const mechs = Array.from({ length: some(4) }, () => Float32Array.from(path('gear', [GEAR, GEAR, 1, GEAR, GEAR, GEAR]).flatMap(([n, v]) => [n, ...v]))); return { v: 1, id, S, n: N, points, spent, kicks, tools, aims: view, cams: full, keys: Int32Array.from(keys), pays, events, things, mechs, tidy: true };
}
const sound = r => (r.S === 3 || r.S === 4) && r.points <= 1000 && r.tools.every(Boolean) && r.pays.every(q => q[1] && q[0] <= r.n) && r.events.every(e => e[0] <= r.n && ['kick', 'grab', 'return'].includes(e[1])) && r.things.length > 0 && r.things.every(t => t.from >= 0 && t.to >= t.from && t.to < r.n && t.slot < 48 && t.t.length) && [r.aims, r.cams, ...r.mechs, ...r.things.map(t => t.p)].every(a => a.every(v => Math.abs(v) < 1e5)) && r.keys.every(v => v >= 0) && r.keys.every((v, i) => i % 3 !== 2 || v < r.tools.length);

// ---------- конверт ----------
const crc = bytes => { let c = 0x811C9DC5; for (const b of bytes) { c = Math.imul(c ^ b, 0x01000193) >>> 0; c = (c ^ c >>> 15) >>> 0; } return Math.imul(c ^ c >>> 13, 0x5BD1E995) >>> 0; }, veil = (bytes, key) => { let x = key | 1; return bytes.map(b => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return b ^ x & 255; }); }; // завеса: у похожих записей строки совсем разные
const BLOCK = 32, sizeOf = n => Math.ceil(n * 8 / Math.log2(62)); // 32 байта это 43 знака
function letters(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += BLOCK) { const part = bytes.subarray(i, i + BLOCK); let v = 0n, t = ''; for (const b of part) v = v << 8n | BigInt(b); for (let k = sizeOf(part.length); k > 0; k--) { t = ABC[Number(v % 62n)] + t; v /= 62n; } s += t; } return s; }
function unletters(s, size) { const out = new Uint8Array(size); let at = 0; for (let i = 0; i < size; i += BLOCK) { const n = Math.min(BLOCK, size - i), k = sizeOf(n); let v = 0n; for (const c of s.slice(at, at + k)) v = v * 62n + BigInt(ABC.indexOf(c)); at += k; for (let j = n - 1; j >= 0; j--) { out[i + j] = Number(v & 255n); v >>= 8n; } if (v) return null; } return out; }
const digits = (v, k) => { let s = ''; for (; k > 0; k--) { s = ABC[v % 62] + s; v = Math.floor(v / 62); } return s; }, number = s => [...s].reduce((a, c) => a * 62 + ABC.indexOf(c), 0), lengthOf = n => Math.floor(n / BLOCK) * 43 + (n % BLOCK ? sizeOf(n % BLOCK) : 0);
export const seal = bytes => { const key = crc(bytes); return MARK + ABC[VERSION] + digits(bytes.length, 3) + digits(key, 6) + letters(veil(bytes, key)); };
function open(text) { // найти строку в любом тексте: вокруг слова, внутри пробелы и переносы
  const tight = text.replace(/[\s\u200b-\u200d\u2060\ufeff]+/g, ''); let torn = false; for (let i = tight.indexOf(MARK); i >= 0; i = tight.indexOf(MARK, i + 1)) { const s = tight.slice(i + MARK.length), m = /^([0-9A-Za-z])([0-9A-Za-z]{9})/.exec(s); if (!m) { torn ||= /^\d/.test(s); continue; } const v = ABC.indexOf(m[1]); if (v > VERSION && v < 10) return { bad: 'newer' }; if (v !== VERSION) continue; const size = number(m[2].slice(0, 3)), key = number(m[2].slice(3)), body = s.slice(10, 10 + lengthOf(size)); torn = true; if (!size || size > MOST || body.length < lengthOf(size) || !/^[0-9A-Za-z]*$/.test(body)) continue; const got = unletters(body, size); if (!got) continue; const bytes = veil(got, key); if (crc(bytes) === key) return { bytes, line: MARK + s.slice(0, 10 + lengthOf(size)) }; } return { bad: torn ? 'torn' : 'none' };
}
