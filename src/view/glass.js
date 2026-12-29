// Стёкла для обоих художников: на вершину место и код грани (ось, сторона). Каркас рисуется вместе с землёй и украшениями
import { glassOf } from '../engine/ground.js';

export const PANE_BUF = [{ arrayStride: 16, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'uint32' }] }];
export function paneMesh(map, size) {
  const { panes } = glassOf(map, size), f = new Float32Array(panes.length * 24), u = new Uint32Array(f.buffer); let k = 0;
  for (const [x, y, z, a, s] of panes) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) { const p = [x, y, z]; if (s > 0) p[a]++; p[(a + 1) % 3] += i; p[(a + 2) % 3] += j; f.set(p, k); u[k + 3] = a | (s < 0 ? 4 : 0); k += 4; }
  return { data: f, count: panes.length * 6 };
}
