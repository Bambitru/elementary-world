// Ручки для робота: доступны только со страницы, открытой с ?test. Время идёт по команде, а не само
import { MATERIALS } from './materials.js';

export function expose(k) {
  const { cfg, gpu, matter, bodies, camera, input, game, tools } = k, { S } = cfg; let clock = 0; const heard = {}; k.bus.on('*', e => { heard[e.type] = (heard[e.type] || 0) + 1; });
  const idle = async () => { while (matter.busy()) await new Promise(r => setTimeout(r)); };
  const read = async (b, bytes) => { const U = GPUBufferUsage, d = gpu.dev.createBuffer({ size: bytes, usage: U.COPY_DST | U.MAP_READ }), en = gpu.dev.createCommandEncoder(); en.copyBufferToBuffer(b, 0, d, 0, bytes); gpu.dev.queue.submit([en.finish()]); await d.mapAsync(1); const a = d.getMappedRange().slice(0); d.destroy(); return a; };
  const KIT = {
    ...k, ready: true, heard, error: () => gpu.error,
    async run(n, speed = 1) { for (let i = 0; i < n; i++) { clock += 1000 / 60; k.step(clock, speed); k.frame(clock, 1 / 60, { lite: true }); await gpu.dev.queue.onSubmittedWorkDone(); await idle(); } },
    async back(n) { let last = null; for (let i = 0; i < n; i++) { if (k.goBack(1 / 60)) last = document.getElementById('rewindTime').textContent; k.frame(clock, 1 / 60, { lite: true }); await gpu.dev.queue.onSubmittedWorkDone(); await idle(); } k.stopBack(); await gpu.dev.queue.onSubmittedWorkDone(); return last; },
    aim(x, y, z) { k.draw.resize(); camera.update(k.draw.aspect); const p = camera.project({ x, y, z }); input.x = p.x; input.y = p.y; input.over = true; },
    down() { input.down = true; input.start = true; }, up() { input.down = false; input.up = true; },
    shot: () => new Promise(r => { k.setMix(1); k.frame(clock, 1 / 60, { shot: r }); }),
    ball: () => { const t = bodies.ball.rb.translation(), v = bodies.ball.rb.linvel(); return { x: t.x, y: t.y, z: t.z, v: Math.hypot(v.x, v.y, v.z) }; },
    async cubes() { // все кубики: вещество, размер, место на экране, температура
      const n = new Uint32Array(await read(matter.buf.cnt, 16))[0]; if (!n) return []; const P = new Float32Array(await read(matter.buf.pos, n * 16)), V = new Float32Array(await read(matter.buf.vel, n * 16)), D = new Float32Array(await read(matter.buf.dsp, n * 32)), out = [];
      for (let i = 0; i < n; i++) { const c = Math.round(P[i * 4 + 3]); if (c >= 9000) continue; out.push({ i, m: MATERIALS[c & 15].key, n: (c >> 4) + 1, p: [P[i * 4] / S, P[i * 4 + 1] / S, P[i * 4 + 2] / S], d: [D[i * 8 + 4] / S, D[i * 8 + 5] / S, D[i * 8 + 6] / S], T: V[i * 4 + 3] }); } return out;
    },
    async census() { const o = {}; for (const c of await KIT.cubes()) { const r = o[c.m] ||= { n: 0, cubes: 0, top: -9, T: 0 }; r.n += c.n; r.cubes++; r.top = Math.max(r.top, c.p[1]); r.T += c.T; } for (const r of Object.values(o)) { r.T = Math.round(r.T / r.cubes); r.top = +r.top.toFixed(2); } return o; }
  };
  globalThis.KIT = KIT;
}
