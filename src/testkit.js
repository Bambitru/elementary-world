// Ручки для робота: доступны только со страницы, открытой с ?test. Время идёт по команде, а не само
import { bulkOf } from './config.js';
import { M, MATERIALS } from './materials.js';
import { T } from './stages.js';
import { PLACES } from './world/places.js';
import { wayOf } from './play/ways.js';
import { SKINS } from './skins.js';

export function expose(k, name = 'KIT') {
  const { cfg, gpu, matter, bodies, camera, input, game, tools } = k, { S } = cfg; let clock = 0; const heard = {}; k.bus.on('*', e => { heard[e.type] = (heard[e.type] || 0) + 1; });
  const idle = async () => { while (matter.busy()) await new Promise(r => setTimeout(r)); };
  const read = async (b, bytes) => { const U = GPUBufferUsage, d = gpu.dev.createBuffer({ size: bytes, usage: U.COPY_DST | U.MAP_READ }), en = gpu.dev.createCommandEncoder(); en.copyBufferToBuffer(b, 0, d, 0, bytes); gpu.dev.queue.submit([en.finish()]); await d.mapAsync(1); const a = d.getMappedRange().slice(0); d.destroy(); return a; };
  const KIT = {
    ...k, ready: true, heard, T, M, skins: SKINS, PLACES, wayOf, play: text => k.game.enter({ id: 'try', n: 0, name: 'Проба', theme: 0, tools: [], price: {}, gives: [], hint: '', pad: null, trap: null, kick: { max: 7.8, up: .1 }, help: () => '', bodies: [], fills: [], ball: [4.2, 4.76, 8], cam: { yaw: -.36, pitch: .78, dist: 18.5, tx: 7.9, ty: 3.2, tz: 8.2 }, ...(0, eval)(text) }), error: () => gpu.error,
    async run(n, slow) { for (let i = 0; i < n; i++) { clock += 1000 / 60; if (k.undo(1 / 60)) { k.frame(clock, 1 / 60, { lite: true }); await gpu.dev.queue.onSubmittedWorkDone(); await idle(); continue; } k.step(clock, slow); k.frame(clock, 1 / 60, { lite: true }); await gpu.dev.queue.onSubmittedWorkDone(); await idle(); } },
    async back1() { // один кадр с зажатой перемоткой: что показано на экране
      const ok = k.goBack(1 / 60); k.frame(clock, 1 / 60, { lite: true }); await gpu.dev.queue.onSubmittedWorkDone(); await idle(); return ok ? document.getElementById('rewindTime').textContent : null;
    },
    aim(x, y, z) { k.draw.resize(); camera.update(k.draw.aspect); const p = camera.project({ x, y, z }); input.x = p.x; input.y = p.y; input.over = true; },
    down() { input.down = true; input.start = true; }, up() { input.down = false; input.up = true; },
    shot: () => new Promise(r => { k.setMix(1); k.frame(clock, 1 / 60, { shot: r }); }),
    ball: () => { const t = bodies.ball.rb.translation(), v = bodies.ball.rb.linvel(); return { x: t.x, y: t.y, z: t.z, v: Math.hypot(v.x, v.y, v.z) }; },
    async cubes() { // все кубики: вещество, размер, место на экране, температура
      const n = new Uint32Array(await read(matter.buf.cnt, 16))[0]; if (!n) return []; const P = new Float32Array(await read(matter.buf.pos, n * 16)), V = new Float32Array(await read(matter.buf.vel, n * 16)), D = new Float32Array(await read(matter.buf.dsp, n * 32)), out = [];
      for (let i = 0; i < n; i++) { const c = Math.round(P[i * 4 + 3]); if (c >= 9000) continue; out.push({ i, m: MATERIALS[c & 15].key, n: bulkOf(c), p: [0, 1, 2].map(a => P[i * 4 + a] / S + matter.origin[a]), d: [0, 1, 2].map(a => D[i * 8 + 4 + a] / S + matter.origin[a]), T: V[i * 4 + 3] }); } return out;
    },
    async rest(frames) { // покой на экране, в размерах кубика за секунду: сколько ползёт (mean), самые беспокойные (worst) и сколько из этого дрожь туда-сюда (shake)
      const far = (a, b) => Math.hypot(...a.map((v, j) => v - b[j])) * S * 2, path = new Map(); let first = null, was = null;
      for (let k = 0; k <= frames; k++) { if (k) await KIT.run(1); const now = new Map((await KIT.cubes()).map(c => [c.i, c])); first ||= now; if (was) for (const [i, c] of now) { const p = was.get(i); if (p && p.m === c.m) path.set(i, (path.get(i) || 0) + far(c.d, p.d)); } was = now; }
      const by = {}; for (const [i, l] of path) if (was.has(i) && first.has(i)) (by[was.get(i).m] ||= []).push([l * 60 / frames, (l - far(was.get(i).d, first.get(i).d)) * 60 / frames]);
      const out = {}; for (const [m, a] of Object.entries(by)) { a.sort((x, y) => x[0] - y[0]); out[m] = { mean: a.reduce((x, y) => x + y[0], 0) / a.length, worst: a[Math.floor(a.length * .98)][0], shake: a.reduce((x, y) => x + y[1], 0) / a.length, n: a.length }; } return out;
    },
    async salt() { // сколько соли в мире, в крупинках: сухой и растворённой; солёность капель
      const n = new Uint32Array(await read(matter.buf.cnt, 16))[0], o = { dry: 0, wet: 0, brine: 0, water: 0, ice: 0, saltice: 0, low: 9, high: 0, stray: 0 }; if (!n) return o; const P = new Float32Array(await read(matter.buf.pos, n * 16)), A = new Float32Array(await read(matter.buf.aff, n * 48));
      for (let i = 0; i < n; i++) { const c = Math.round(P[i * 4 + 3]); if (c >= 9000) continue; const m = c & 15, k = bulkOf(c), s = A[i * 12 + 7]; if (m === M.salt) o.dry += k; if (m === M.steam || m === M.smoke) o.stray += k * s; if (m === M.water || m === M.brine) { o.wet += k * s; o.low = Math.min(o.low, s); o.high = Math.max(o.high, s); } if (MATERIALS[m].key in o) o[MATERIALS[m].key] += k; } o.all = o.dry + o.wet; return o;
    },
    async census() { const o = {}; for (const c of await KIT.cubes()) { const r = o[c.m] ||= { n: 0, cubes: 0, top: -9, T: 0 }; r.n += c.n; r.cubes++; r.top = Math.max(r.top, c.p[1]); r.T += c.T; } for (const r of Object.values(o)) { r.T = Math.round(r.T / r.cubes); r.top = +r.top.toFixed(2); } return o; }
  };
  globalThis[name] = KIT;
}
