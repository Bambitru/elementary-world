// Лабиринт: мир построен правильно, и шар проходит его целиком. Rapier настоящий, вещества и экран понарошку
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { makeConfig, DT } from '../../src/config.js';
import { createBus } from '../../src/bus.js';
import { createBodies } from '../../src/engine/bodies.js';
import { createCamera } from '../../src/view/camera.js';
import { createGame } from '../../src/play/game.js';
import { labyrinth } from '../../src/maze/plan.js';
import { KEYS } from '../../src/maze/lands.js';
import { emptySave, mergeSaves, readSave } from '../../src/score.js';
import { walker } from './walker.js';

let W; before(async () => { const w = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = w; W = labyrinth(); });
const at = (x, y, z) => W.map[Math.floor(x) + 320 * (Math.floor(y) + 96 * Math.floor(z))];

test('отрезки стыкуются: выход одного это вход следующего, клетки не заняты дважды', () => {
  const used = new Set(); for (const p of W.parts) for (const c of p.cells) { const k = c.join(); assert.ok(!used.has(k), `клетка ${k} занята дважды: ${p.room}`); used.add(k); }
  W.parts.forEach((p, i) => { const q = W.parts[i + 1]; if (!q || q.first) return; assert.equal(p.exit[0], q.org[0], p.room); assert.ok(Math.abs(p.exit[1] - q.entry[1]) < .01, `${p.room} → ${q.room}: высота ${p.exit[1]} и ${q.entry[1]}`); assert.equal(p.exit[2], q.entry[2]); });
});
test('на входе в каждый отрезок есть пол и место для шара', () => { for (const p of W.parts) { const [x, y, z] = p.entry; assert.ok(at(x, y - 1, z), `${p.land} ${p.room}: нет пола`); for (const a of [-.7, .7]) for (const c of [-.7, .7]) assert.equal(at(x + a, y, z + c), 0, `${p.land} ${p.room}: шар в стене`); } });
test('в каждой земле ключ лежит раньше двери, а элементы и умения раньше комнат, где нужны', () => {
  const got = new Set(['water']), need = { ford: ['sand'], dune: ['sand'], steam: ['fire', 'jump'], thorns: ['fire'], hole: ['cold', 'jump'], dam: ['fire'], blast: ['powder', 'fire'], escape: ['dash', 'jump'], cannon: ['fire'], jets: ['hover'], cubes: ['stone'] };
  for (const p of W.parts) { for (const t of p.take) got.add(t.what); if (p.door && p.door.key) assert.ok(got.has(p.door.key), p.land); for (const n of need[p.room] || []) assert.ok(got.has(n), `${p.room}: ещё нет «${n}»`); } for (const k of KEYS) assert.ok(got.has(k), k);
});
test('прогресс лабиринта переживает сохранение, испорченный не мешает', () => {
  const run = { part: 12, tools: ['water', 'sand', 'нет'], skills: { speed: 2, jump: 1 }, keys: ['bronze', 'gold', 'x'], gems: ['4:1'], time: 300, backs: 4 }, s = readSave(JSON.stringify({ ...emptySave(), maze: { run, best: { points: 812, time: 900, backs: 3, gems: 5 } } }));
  assert.equal(s.maze.run.part, 12); assert.deepEqual(s.maze.run.tools, ['water', 'sand']); assert.deepEqual(s.maze.run.keys, ['bronze', 'gold']); assert.equal(s.maze.best.points, 812); assert.equal(readSave(JSON.stringify({ ...emptySave(), maze: { run: { part: 'x' } } })).maze.run, null);
  const m = readSave(mergeSaves(JSON.stringify({ ...emptySave(), maze: { run: { ...run, part: 14 }, best: null } }), JSON.stringify({ ...emptySave(), maze: { run, best: { points: 700, time: 1, backs: 0, gems: 0 } } }))); assert.equal(m.maze.run.part, 14); assert.equal(m.maze.best.points, 700);
});
test('шар проходит весь лабиринт, и на это уходит больше десяти минут', { timeout: 600000 }, async () => {
  const w = walker({ RAPIER, makeConfig, createBus, createBodies, createCamera, createGame, DT }); const r = w.all(W); console.log(r.log.join('\n')); assert.equal(r.stuck, '', r.stuck); assert.ok(r.time > 600, `всего ${r.time.toFixed(0)} с`);
});
