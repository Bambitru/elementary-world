// Крупные предметы. Новый предмет это одна запись: из чего крошится, при чём плавится и бьётся, как раскрашен.
// rho плотность; crumb крошка; melt градусов; into во что плавится и с какой температурой; breaks скорость удара, от которой крошится; soft насколько быстро греется огнём; dust какая доля осколков исчезает под молотом
import { M } from './materials.js';
import { hash3 } from './math.js';

const NEVER = 1e9, rim = (x, y, z, n) => [x, y, z].filter(v => v === 0 || v === n - 1).length >= 2; // ребро предмета
export const KINDS = {
  ball: { name: 'шар', rho: .16, crumb: M.rock, melt: NEVER, breaks: NEVER, bounce: .55, friction: .7,
    paint(x, y, z, n, h) { const c = n / 2 - .5, k = Math.floor((Math.atan2(z - c, x - c) / Math.PI + 1) * 3) % 2; return Math.abs(y - c) > n * .4 ? [250, 214, 70] : k ? [226 + h * 16, 58 + h * 14, 52] : [246, 240 + h * 8, 230]; } },
  stone: { name: 'камень', rho: 2.3, crumb: M.rock, melt: 1120, into: [M.lava, 1230], breaks: 7.5, bounce: .12, friction: .4, soft: 2900,
    paint(x, y, z, n, h) { const g = (rim(x, y, z, n) ? 74 : 112) + h * 48 + (hash3(x >> 1, y >> 1, z >> 1) - .5) * 30; return [g, g, g + 6]; } },
  crate: { name: 'ящик', rho: .55, crumb: M.chips, melt: 330, into: [M.smoke, 820], breaks: 11, bounce: .2, friction: .45, soft: 2900, burns: 270,
    paint(x, y, z, n, h) { const p = y % 2 ? 10 : 0; return rim(x, y, z, n) ? [112 + h * 14, 76 + h * 10, 40] : [176 + h * 22 - p, 128 + h * 18 - p, 74 + h * 10]; } },
  ice: { name: 'лёд', rho: .92, crumb: M.ice, melt: 8, into: [M.water, 4], breaks: 5, bounce: .08, friction: .12, soft: 0, born: -12, scrap: .25, dust: .86,
    paint(x, y, z, n, h) { const g = h * 26 + (rim(x, y, z, n) ? 22 : 0); return [142 + g, 200 + g * .8, 224 + g * .6]; } },
  iron: { name: 'железо', rho: 5, crumb: M.rock, melt: NEVER, breaks: NEVER, bounce: .25, friction: .4, soft: 1400, spread: .15,
    paint(x, y, z, n, h) { const g = rim(x, y, z, n) ? 150 : 196 + h * 18; return [g - 14, g, g + 12]; } }
};
export const paintOf = (kind, x, y, z, n) => { const c = KINDS[kind].paint(x, y, z, n, hash3(x, y, z)); return (c[0] & 255) | (c[1] & 255) << 8 | (c[2] & 255) << 16; };
