// Виды блоков земли и готовые куски островов
import { WORLD } from '../config.js';

const { BX, BY, BZ } = WORLD;
export const T = { GRASS: 1, DIRT: 2, STONE: 3, MAGMA: 4, SANDSTONE: 5, PAD: 6, TRUNK: 7, LEAF: 8, SNOW: 9, ASH: 10, FROST: 11, SPRUCE: 12, GLASS: 13, METAL: 14, DUNE: 15, PLANK: 16 }; // виды земли
export const CAM = { yaw: -.36, pitch: .78, dist: 18.5, tx: 7.9, ty: 3.2, tz: 8.2 }, KICK = { max: 7.8, up: .10 };
export const row = (kind, x, zs, o) => [0, 1].flatMap(y => zs.map(z => [kind, x, 4.5 + y, z, o]));

export function groundOf(stage) { // остров как массив блоков
  const map = new Uint8Array(BX * BY * BZ), at = (x, y, z) => x + BX * (y + BY * z);
  const set = (x0, x1, y0, y1, z0, z1, t) => { for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) map[at(x, y, z)] = t; };
  stage.ground({
    set,
    base(top, soil) { set(5, 10, 0, 0, 6, 9, T.STONE); set(3, 12, 1, 1, 4, 10, T.STONE); set(1, 14, 2, 2, 3, 12, soil); set(1, 14, 3, 3, 3, 12, top); },
    walls(z0, z1, t) { set(2, 13, 4, 4, z0, z0, t); set(2, 13, 4, 4, z1, z1, t); set(2, 2, 4, 4, z0, z1, t); set(13, 13, 4, 5, z0, z1, t); },
    tree(x, z, h, leaf) { set(x, x, 4, 3 + h, z, z, T.TRUNK); set(x - 1, x + 1, 4 + h, 4 + h, z, z + 1, leaf); set(x, x, 5 + h, 5 + h, z, z, leaf); }
  });
  return map;
}
