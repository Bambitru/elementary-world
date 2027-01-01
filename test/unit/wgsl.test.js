// Программы видеокарты без видеокарты: собираем все до одной и ищем то, на чём спотыкаются строгие браузеры
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeConfig } from '../../src/config.js';
import { createBus } from '../../src/bus.js';
import { createMatter } from '../../src/engine/matter.js';
import { createRich } from '../../src/view/rich/index.js';
import { createSimple } from '../../src/view/simple.js';
import { createEffects } from '../../src/view/rich/effects.js';
import { createFaces } from '../../src/view/faces.js';
import { createBalls } from '../../src/view/balls.js';

const bits = names => new Proxy({}, { get: (o, k) => 1 << Math.max(0, names.indexOf(k)) }), USE = ['MAP_READ', 'MAP_WRITE', 'COPY_SRC', 'COPY_DST', 'INDEX', 'VERTEX', 'UNIFORM', 'STORAGE', 'INDIRECT', 'QUERY_RESOLVE'];
for (const k of ['GPUBufferUsage', 'GPUTextureUsage', 'GPUShaderStage', 'GPUMapMode', 'GPUColorWrite']) globalThis[k] ||= bits(USE);
const any = () => new Proxy(function () { }, { get: (o, k) => k === 'then' ? undefined : k === Symbol.toPrimitive ? () => 0 : k === 'length' ? 0 : any(), set: () => true, apply: () => any() }); // видеокарта понарошку: на всё согласна
async function programs(S) {
  const all = new Map(), gpu = { dev: any(), timing: true, weak: false, buffer: () => any(), attempt: async f => f(), module: (code, label) => { all.set(code, label); return {}; }, pipeline: () => ({ p: any() }) }, cfg = makeConfig(S), matter = createMatter(gpu, cfg); matter.wake('all');
  for (const paint of [createRich, createSimple]) for (const smooth of [true, false]) await paint(gpu, cfg, matter, { fmt: 'bgra8unorm', smooth, effects: createEffects(createBus()), faces: createFaces(gpu.dev, gpu.buffer), balls: createBalls(gpu.dev) }); return all;
}

for (const S of [3, 4]) test(`сетка ${S}: в программах нет склеенных минусов и плюсов, Safari и Firefox читают их как «уменьшить на один»`, async () => {
  const all = await programs(S); assert.ok(all.size > 60, `программ ${all.size}`);
  for (const [code, label] of all) for (const line of code.split('\n')) { const bad = /(--|\+\+)(?!\s*[;){])/.exec(line.replace(/\/\/.*/, '')); assert.ok(!bad, `«${label}»: …${bad && line.slice(Math.max(0, bad.index - 30), bad.index + 20)}…`); }
});
