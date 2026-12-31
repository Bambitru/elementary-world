// Силовое поле у края: пока шар далеко, его не видно. Подъехал: проступает. Коснулся: вспыхивает, шар слабо отскакивает, поле гаснет
// rim(x, z): что за клетка. '' ехать можно (или там стена), иначе край: 'drop' пропасть, 'pit' яма, 'burn' лава, 'hot' раскалённый пол, 'cool' водоворот
import { FIELD_BYTES } from '../view/field.js';
const R = { drop: .74, pit: .62, burn: .62, hot: .7, cool: .7 }, SEE = 2.5, HIGH = 1.5, SOFT = new Set(['pit', 'burn']), INK = { drop: [.10, .56, 1], pit: [.10, .56, 1], burn: [1, .42, .08], hot: [1, .42, .08], cool: [.2, .75, 1] }; // R: на каком расстоянии от края стоит середина шара, когда он касается поля
const NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function createShield({ rim, bus, FLOOR }) {
  const out = new Float32Array(FIELD_BYTES / 4), me = { recoil: 0, normal: [0, 0], near: '', hits: 0 }; let flash = [], seen = new Map(), age = 0, shine = 0, last = [];
  const cell = (x, z) => { const k = x * 1000 + z; if (!seen.has(k)) seen.set(k, rim(x, z)); return seen.get(k); };
  me.reset = () => { flash = []; seen.clear(); me.recoil = 0; me.near = ''; shine = 0; };
  me.hold = (b, dt, { firm = true } = {}) => { // не пустить шар за край. firm: держать и у ям, иначе туда едут нарочно
    if (++age % 6 === 0) seen.clear(); me.recoil = Math.max(0, me.recoil - dt); me.near = ''; const t = b.translation(), v = b.linvel(), cx = Math.floor(t.x), cz = Math.floor(t.z), own = cell(cx, cz); let vx = v.x, vz = v.z, hit = 0, fix = false; if (own === 'drop' || t.y < FLOOR - .2 || t.y > FLOOR + 6) return;
    for (let x = cx - 1; x <= cx + 1; x++) for (let z = cz - 1; z <= cz + 1; z++) {
      const kind = cell(x, z); if (!kind || own && (SOFT.has(kind) || own === kind) || SOFT.has(kind) && !firm) continue; const qx = Math.max(x, Math.min(x + 1, t.x)), qz = Math.max(z, Math.min(z + 1, t.z)); let nx = t.x - qx, nz = t.z - qz; const d = Math.hypot(nx, nz), r = R[kind]; if (d < 1e-4) continue; nx /= d; nz /= d; const into = -(vx * nx + vz * nz); if (d - Math.max(0, into) * dt > r) { if (d < r + .12 && SOFT.has(kind)) me.near = 'pit'; continue; }
      if (SOFT.has(kind)) me.near = 'pit'; const back = into > .25 ? Math.min(1.7, .45 + into * .22) : Math.max(0, (r - d) * 5); if (into > -back) { vx += nx * (into + back); vz += nz * (into + back); fix = true; if (into > .25) { hit = Math.max(hit, into); me.normal = [nx, nz]; me.recoil = .22; flash.push({ x: qx, z: qz, k: Math.min(1, .55 + into * .12) }); if (flash.length > 6) flash.shift(); } }
    }
    if (fix) b.setLinvel({ x: vx, y: v.y, z: vz }, true); if (hit) { me.hits++; bus.emit('shield', { x: t.x, y: t.y, z: t.z, power: Math.min(1, hit / 6) }); }
  };
  me.edge = put => { for (const { x0, z0, x1, z1, p, kind } of last) if (p > .12) for (const k of [.25, .75]) for (const h of [.05, HIGH]) { const w = Math.min(1, p), c = INK[kind], white = h > 1 ? .15 : Math.max(0, p - .5) * .7; put(x0 + (x1 - x0) * k, FLOOR + h, z0 + (z1 - z0) * k, h > 1 ? .035 + .03 * w : .05 + .06 * w, [...c.map(v => v + (1 - v) * white), Math.min(1, w * 1.3)]); } }; // светлая черта по низу и по верху: поле видно и сбоку
  me.mesh = (t, seconds = 0) => { // стенки рядом с шаром, порезанные по полблока: чем ближе, тем ярче
    flash = flash.filter(f => (f.k -= seconds * 2.2) > 0); const cx = Math.floor(t.x), cz = Math.floor(t.z), list = [], up = t.y > FLOOR - 1 ? 1 : 0; shine += (up - shine) * (1 - Math.exp(-seconds / .12)); if (shine < .02 && !flash.length) { last = []; return null; }
    for (let x = cx - 3; x <= cx + 3; x++) for (let z = cz - 3; z <= cz + 3; z++) { const kind = cell(x, z); if (!kind) continue; for (const [a, c] of NEXT) { if (cell(x + a, z + c) || me.wall && me.wall(x + a, z + c)) continue; for (const h of [0, .5]) { const x0 = a ? x + (a > 0 ? 1 : 0) : x + h, z0 = c ? z + (c > 0 ? 1 : 0) : z + h, x1 = a ? x0 : x0 + .5, z1 = c ? z0 : z0 + .5, d = Math.hypot((x0 + x1) / 2 - t.x, (z0 + z1) / 2 - t.z); let p = Math.max(0, Math.min(1, (SEE - d) / 1.5)) * .62 * shine; for (const f of flash) p += f.k * Math.max(0, 1 - Math.hypot((x0 + x1) / 2 - f.x, (z0 + z1) / 2 - f.z) / 2.1) * 1.3; if (p > .03) list.push({ x0, z0, x1, z1, p: Math.min(1.5, p), kind }); } } }
    last = list; if (!list.length) return null; list.sort((p, q) => q.p - p.p); let k = 0; for (const { x0, z0, x1, z1, p, kind } of list.slice(0, FIELD_BYTES / 4 / 72)) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) { const x = i ? x1 : x0, z = i ? z1 : z0, white = Math.max(0, p - .7); out.set([x, FLOOR + j * HIGH, z, 60 + x + z, 60, j * HIGH, (1 - j) * HIGH, ...INK[kind].map(v => v + (1 - v) * white * .8), Math.min(1, p), 1], k); k += 12; }
    return { data: out.subarray(0, k), count: k / 12 };
  };
  return me;
}
