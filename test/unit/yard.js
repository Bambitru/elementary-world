// Двор для проверок руки: ровный пол или настоящий этап, настоящие предметы и инструменты, без видеокарты
import { before } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { DT, makeConfig } from '../../src/config.js';
import { createBus } from '../../src/bus.js';
import { createBodies } from '../../src/engine/bodies.js';
import { createGame } from '../../src/play/game.js';
import { createTools } from '../../src/play/tools.js';
import { createCamera } from '../../src/view/camera.js';
import { T } from '../../src/stages.js';

before(async () => { const w = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = w; });
const any = (o = {}) => new Proxy(o, { get: (q, k) => q[k] !== undefined ? q[k] : () => { } });
export function yard({ bodies: things = [], ball = [8, 4.76, 8], tools = ['hand', 'magnet'], free = false, stage = null, walls = null } = {}) { // stage: настоящий этап вместо ровного пола; walls(g): что на полу стоит
  const cfg = makeConfig(3), bus = createBus(), camera = createCamera(), hints = [], matter = { pick: null, air: [], pumps: [], zones: [], touch: { burn: 0, grain: 0 }, origin: [0, 0, 0], budget: 4e4, poured: [], alive: () => 0, reset() { }, fill() { }, add() { }, watch() { }, setGround() { }, keep: slot => ({ slot }), recall() { } }, bodies = createBodies({ RAPIER, cfg, bus, spit() { } }), input = { x: 0, y: 0, down: false, start: false, up: false, force: 1, right: false, finish: false, over: true, touch: false, used() { this.start = this.up = this.finish = false; } };
  const screen = any({ hinting: () => false, hint: t => hints.push(t) }), game = createGame({ cfg, matter, bodies, draw: any(), camera, screen, bus, save: { best: {}, ways: {}, all: true } }), kit = createTools({ cfg, matter, bodies, camera, input, game, screen, bus });
  if (stage) game.load(stage, true); else game.enter({ id: 'try', n: 0, name: 'Проба', theme: 0, tools, price: { hand: 40, magnet: 40 }, gives: [], hint: '', pad: [13, 15, 13, 15], trap: null, kick: { max: 7.8, up: .1 }, help: () => '', bodies: things, fills: [], ball, cam: { yaw: 0, pitch: 1.45, dist: 24, tx: 8, ty: 4, tz: 8 }, ground(g) { g.set(0, 15, 3, 3, 0, 15, T.STONE); if (walls) walls(g); } }); if (free) { bodies.guard = false; } kit.reset(); camera.update(1.6);
  let clock = 0; const pos = o => { const t = o.rb.translation(); return [t.x, t.y, t.z]; }, aim = p => { const q = camera.project({ x: p[0], y: p[1], z: p[2] }); input.x = q.x; input.y = q.y; }, run = (n, each) => { for (let i = 0; i < n; i++) { if (each) each(i); clock += 1000 / 60; kit.step(clock, DT); game.machines(DT); bodies.step(DT); } };
  const w = { matter, zones: matter.zones, game, tools: kit, bodies, input, aim, run, hints, pos, ball: () => pos(bodies.ball), speed: () => { const v = bodies.ball.rb.linvel(); return Math.hypot(v.x, v.y, v.z); }, thing: (kind, n = 0) => bodies.list.filter(o => o && o.kind === kind)[n], take(o) { kit.choose('hand', true); aim(pos(o)); run(2); input.down = input.start = true; run(1); assert.equal(bodies.held, o, 'не взял'); }, drop() { input.down = false; input.up = true; run(1); } };
  run(40); return w;
}
export const shove = (w, o, [dx, dz], n) => w.run(n, () => { if (w.bodies.list[o.slot] !== o) return; const p = w.pos(o); w.aim([p[0] + dx * .5, 4, p[2] + dz * .5]); }); // вести ношу по полу: курсор чуть впереди неё самой, тогда рука её не поднимает
export const off = (w, from) => { const b = w.ball(); return Math.hypot(b[0] - from[0], b[2] - from[2]); };
