// Камера вокруг острова. Длины в блоках. to: куда игрок её повернул, at: где она сейчас, догоняет плавно
import { cross, dot, norm3, clamp } from '../math.js';

export function createCamera() {
  const to = { yaw: 0, pitch: .8, dist: 18, tx: 8, ty: 3, tz: 8 }, at = { ...to }, FOV = .72, tan = Math.tan(FOV / 2); let flight = 0;
  const me = { eye: [0, 0, 0], f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0], aspect: 1, tan };
  me.set = c => { Object.assign(to, c); Object.assign(at, to); flight = 0; };
  me.turn = (dx, dy) => { to.yaw -= dx * .006; to.pitch = clamp(to.pitch + dy * .005, .12, 1.45); flight = 0; };
  me.zoom = k => { to.dist = clamp(to.dist * k, 7, 40); flight = 0; };
  me.intro = () => { at.yaw = to.yaw - .85; at.pitch = Math.min(1.3, to.pitch + .22); at.dist = to.dist * 1.55; flight = 2.2; }; // короткий облёт в начале этапа
  me.update = (aspect, seconds) => { // без seconds камера сразу на месте
    if (seconds === undefined) Object.assign(at, to); else { flight = Math.max(0, flight - seconds); const k = 1 - Math.exp(-seconds / (flight ? .42 : .075)); for (const a in to) at[a] += (to[a] - at[a]) * k; }
    const c = Math.cos(at.pitch), dist = at.dist * (aspect < 1.25 ? Math.min(2.1, 1.25 / aspect * .84) : 1), d = [Math.sin(at.yaw) * c, Math.sin(at.pitch), Math.cos(at.yaw) * c]; // в узком окне отъезжаем
    me.aspect = aspect; me.eye = [at.tx + d[0] * dist, at.ty + d[1] * dist, at.tz + d[2] * dist]; me.f = d.map(v => -v); me.r = norm3(cross(me.f, [0, 1, 0])); me.u = cross(me.r, me.f);
  };
  me.ray = (x, y) => norm3([0, 1, 2].map(i => me.f[i] + me.r[i] * x * tan * me.aspect + me.u[i] * y * tan)); // x, y от −1 до 1
  me.project = p => { const v = [p.x - me.eye[0], p.y - me.eye[1], p.z - me.eye[2]], z = dot(v, me.f); return { x: dot(v, me.r) / z / tan / me.aspect, y: dot(v, me.u) / z / tan, z }; };
  // Матрица вида и всё, что нужно шейдерам. sun: сила солнца для дня, вулкана и зимы
  me.uniform = (S, { theme = 0, time = 0, mix = 1, heat = false, org = [0, 0, 0], far = 80 }) => { // org: начало окна физики, шейдеры считают от него
    const e = me.eye.map((v, i) => (v - org[i]) * S), n = .5 * S, f = far * S, t = 1 / tan, V = [me.r[0], me.u[0], -me.f[0], 0, me.r[1], me.u[1], -me.f[1], 0, me.r[2], me.u[2], -me.f[2], 0, -dot(me.r, e), -dot(me.u, e), dot(me.f, e), 1];
    const P = [t / me.aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, f / (n - f), -1, 0, 0, n * f / (n - f), 0], M = new Float32Array(60);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += P[k * 4 + r] * V[c * 4 + k]; M[c * 4 + r] = s; }
    M.set([...e, 0, theme, [1, .62, .95][theme], 0, 0, time, 0, mix, heat ? 1 : 0, ...me.r, 0, ...me.u, 0, ...me.f, 0], 16); return M;
  };
  return me;
}
