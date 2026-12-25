// Камера вокруг острова, а в большом мире ещё и полёт над страной. Длины в блоках.
// to: куда игрок её повернул, at: где она сейчас, догоняет плавно
import { cross, dot, norm3, clamp } from '../math.js';

const NARROW = .72, WIDE = .92, ease = k => k * k * (3 - 2 * k); // угол зрения: у острова поуже, над страной пошире
export function createCamera() {
  const to = { yaw: 0, pitch: .8, dist: 18, tx: 8, ty: 3, tz: 8 }, at = { ...to }; let flight = 0, land = null, trip = null, room = 1;
  const me = { eye: [0, 0, 0], f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0], aspect: 1, tan: Math.tan(NARROW / 2), lift: 0, see: 900, // see: докуда рисуем страну, в блоках. Она вся ближе, поэтому ничего не отрезается
    target: at, goal: to, get free() { return !!land; }, get travelling() { return !!trip; } };
  me.set = ({ land: l = null, ...c }) => { land = l; trip = null; me.lift = 0; room = 1; me.tan = Math.tan((land ? WIDE : NARROW) / 2); Object.assign(to, c); if (land) to.ty = me.ground(to.tx, to.tz, 1e3) + 1; Object.assign(at, to); flight = 0; };
  const stop = () => { flight = 0; if (trip) { trip = null; Object.assign(to, at); if (land) me.lift = Math.max(0, at.ty - me.ground(at.tx, at.tz, at.ty) - 1); } };
  me.turn = (dx, dy) => { stop(); to.yaw -= dx * .006; to.pitch = clamp(to.pitch + dy * .005, land ? .04 : .12, 1.45); };
  me.zoom = k => { stop(); to.dist = clamp(to.dist * k, land ? 4 : 7, land ? 170 : 40); };
  me.intro = () => { if (land) return me.arrive(); at.yaw = to.yaw - .85; at.pitch = Math.min(1.3, to.pitch + .22); at.dist = to.dist * 1.55; flight = 2.2; }; // короткий облёт в начале этапа

  // ---------- полёт над страной ----------
  me.ground = (x, z, near = to.ty + 6) => { // высота земли под камерой: середина из девяти соседних, чтобы башни и заборы не подбрасывали. near: не выше этого, чтобы под крышей не выскакивать на крышу
    const a = []; for (const i of [-4, 0, 4]) for (const j of [-4, 0, 4]) a.push(land.floor(Math.floor(x + i), Math.floor(z + j), near)); a.sort((p, q) => p - q); return Math.max(a[4], 1);
  };
  me.fly = (right, ahead, up, seconds) => { // right, ahead, up от −1 до 1. Чем дальше камера, тем быстрее
    if (!land || !(right || ahead || up)) return false; stop(); const v = (6 + to.dist * .75) * seconds * (right || ahead ? Math.min(1, Math.hypot(right, ahead)) : 1), s = Math.sin(to.yaw), c = Math.cos(to.yaw), l = Math.hypot(right, ahead) || 1;
    to.tx = clamp(to.tx + (c * right - s * ahead) / l * v, -10, land.size[0] + 10); to.tz = clamp(to.tz + (-s * right - c * ahead) / l * v, -10, land.size[2] + 10); me.lift = clamp(me.lift + up * v * .8, 0, 130); to.ty = me.ground(to.tx, to.tz) + 1 + me.lift; return true;
  };
  me.look = (p, lift = 0) => { if (trip) return; to.tx = p.x; to.tz = p.z; to.ty = p.y; me.lift = lift; }; // следить за точкой
  const STEEP = 1.06; // так смотрим, пока ныряем сквозь отверстие в крыше
  me.go = (place, seconds) => { // перелёт дугой к месту { x, z, yaw, pitch, dist, dive }; dive: сверху, под крышу
    const end = { yaw: place.yaw ?? to.yaw, pitch: place.pitch ?? .6, dist: place.dist ?? 26, tx: place.x, tz: place.z, ty: place.y ?? me.ground(place.x, place.z, 1e3) + 1 }, far = Math.hypot(end.tx - at.tx, end.tz - at.tz); end.yaw = at.yaw + Math.atan2(Math.sin(end.yaw - at.yaw), Math.cos(end.yaw - at.yaw));
    trip = { from: { ...at }, to: place.dive ? { ...end, pitch: STEEP } : end, t: 0, T: seconds ?? clamp(.7 + far / 90, .7, 3.2), up: Math.max(place.dive ? 30 : 0, Math.min(95, far * .34)) }; me.lift = Math.max(0, end.ty - me.ground(place.x, place.z, end.ty) - 1); Object.assign(to, end);
  };
  me.arrive = () => { const end = { ...to, pitch: STEEP }; Object.assign(at, { yaw: to.yaw + 1.1, pitch: STEEP, dist: 165 }); trip = { from: { ...at }, to: end, t: 0, T: 3.4, up: 0 }; }; // первый раз прилетаем издалека
  const tight = p => { const a = p.map(v => Math.floor(v - .6)), b = p.map(v => Math.floor(v + .6)); for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) if (land.at(x, y, z)) return true; return false; };

  me.update = (aspect, seconds) => { // без seconds камера сразу на месте
    if (trip) {
      trip.t += seconds === undefined ? trip.T : seconds; const s = Math.min(1, trip.t / trip.T), k = ease(s), h = Math.sin(s * Math.PI) * trip.up; for (const a in to) at[a] = trip.from[a] + (trip.to[a] - trip.from[a]) * k; at.dist += h; at.pitch += (Math.min(1.1, at.pitch + .35) - at.pitch) * Math.min(1, h / 40); if (s >= 1) { Object.assign(at, trip.to); if (trip.to.pitch === STEEP && to.pitch < STEEP) flight = 1.8; trip = null; }
    } else if (seconds === undefined) Object.assign(at, to);
    else { flight = Math.max(0, flight - seconds); const k = 1 - Math.exp(-seconds / (flight ? .42 : .075)), slow = land ? 1 - Math.exp(-seconds / .22) : k; for (const a in to) at[a] += (to[a] - at[a]) * (a === 'ty' ? slow : k); } // над землёй высота меняется мягче
    const c = Math.cos(at.pitch), full = at.dist * (land ? Math.max(1, Math.min(1.55, 1.1 / aspect)) : aspect < 1.25 ? Math.min(2.1, 1.25 / aspect * .84) : 1), d = [Math.sin(at.yaw) * c, Math.sin(at.pitch), Math.cos(at.yaw) * c], eye = q => [at.tx + d[0] * q, at.ty + d[1] * q, at.tz + d[2] * q]; let dist = full; // в узком окне отъезжаем
    if (land) { while (dist > 2.5 && tight(eye(dist))) dist -= .5; const k = dist / full; room = k < room || seconds === undefined ? k : Math.min(k, room + (seconds || 0) * .9); dist = full * room; } // глаз не заходит внутрь горы или дома
    me.aspect = aspect; me.eye = eye(dist); me.f = d.map(v => -v); me.r = norm3(cross(me.f, [0, 1, 0])); me.u = cross(me.r, me.f);
  };
  me.ray = (x, y) => norm3([0, 1, 2].map(i => me.f[i] + me.r[i] * x * me.tan * me.aspect + me.u[i] * y * me.tan)); // x, y от −1 до 1
  me.project = p => { const v = [p.x - me.eye[0], p.y - me.eye[1], p.z - me.eye[2]], z = dot(v, me.f); return { x: dot(v, me.r) / z / me.tan / me.aspect, y: dot(v, me.u) / z / me.tan, z }; };
  // Матрица вида и всё, что нужно шейдерам. sun: сила солнца для дня, вулкана и зимы
  me.uniform = (S, { theme = 0, time = 0, mix = 1, heat = false, org = [0, 0, 0], far = land ? me.see : 80 } = {}) => { // org: начало окна физики, шейдеры считают от него
    const e = me.eye.map((v, i) => (v - org[i]) * S), n = (land ? .35 : .5) * S, f = far * S, t = 1 / me.tan, V = [me.r[0], me.u[0], -me.f[0], 0, me.r[1], me.u[1], -me.f[1], 0, me.r[2], me.u[2], -me.f[2], 0, -dot(me.r, e), -dot(me.u, e), dot(me.f, e), 1];
    const P = [t / me.aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, f / (n - f), -1, 0, 0, n * f / (n - f), 0], M = new Float32Array(60); me.near = n; me.far = f;
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += P[k * 4 + r] * V[c * 4 + k]; M[c * 4 + r] = s; }
    M.set([...e, 0, theme, [1, .62, .95][theme], 0, 0, time, land ? 1 : 0, mix, heat ? 1 : 0, ...me.r, me.tan * me.aspect, ...me.u, me.tan, ...me.f, 0], 16); return M; // у осей в четвёртом числе половина экрана: по ним картинка находит луч
  };
  return me;
}
