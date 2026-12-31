// Крупные предметы. Новый предмет это одна запись: из чего крошится, при чём плавится и бьётся, как раскрашен.
// rho плотность; crumb крошка; melt градусов; into во что плавится и с какой температурой; breaks скорость удара, от которой крошится; soft насколько быстро греется огнём; burns от скольких градусов горит само, catches как легко огонь переходит на соседний кубик, gone какая доля горящего сгорает за шаг; dust какая доля осколков исчезает под молотом;
// wire проводит ток; magnetic тянется к магниту; thaws тает от соли; round катится шаром в полтора блока, как шар игрока; shape какие кубики есть у целого предмета; fixed стоит и ездит, как велит этап, силы его не двигают; fuse { at, sec, laid } от такого жара загорается фитиль; laid: сколько секунд он горит у бочки, которую поставил игрок; blast { R, power } взрыв;
// look: блеск, металл и собственный свет для красивой графики. Последний аргумент paint: включён ли предмет (нажатая кнопка светится)
import './lang.js';
import { M } from './materials.js';
import { hash3 } from './math.js';
import { PENALTY, SKINS } from './skins.js';

const NEVER = 1e9, rim = (x, y, z, n) => [x, y, z].filter(v => v === 0 || v === n - 1).length >= 2; // ребро предмета
const HARD = { rho: 5, crumb: M.rock, melt: NEVER, breaks: NEVER, bounce: .1, friction: .5, soft: 0 }; // не плавится и не бьётся
export const KINDS = {
  ball: { name: I18N.t('шар'), rho: .16, crumb: M.rock, melt: NEVER, breaks: NEVER, bounce: .55, friction: .7, look: { gloss: .44 },
    paint(x, y, z, n, h) { const c = n / 2 - .5, k = Math.floor((Math.atan2(z - c, x - c) / Math.PI + 1) * 3) % 2; return Math.abs(y - c) > n * .4 ? [250, 214, 70] : k ? [226 + h * 16, 58 + h * 14, 52] : [246, 240 + h * 8, 230]; } },
  stone: { name: I18N.t('камень'), rho: 2.3, crumb: M.rock, melt: 1120, into: [M.lava, 1230], breaks: 7.5, bounce: .12, friction: .4, soft: 2900,
    paint(x, y, z, n, h) { const g = (rim(x, y, z, n) ? 74 : 112) + h * 48 + (hash3(x >> 1, y >> 1, z >> 1) - .5) * 30; return [g, g, g + 6]; } },
  boulder: { name: I18N.t('валун'), rho: 2.6, crumb: M.rock, melt: NEVER, breaks: NEVER, bounce: .1, friction: .8, soft: 0, round: 1,
    paint(x, y, z, n, h) { const c = n / 2 - .5, k = hash3(x >> 1, y >> 1, z >> 1), s = Math.abs(Math.sin((x + y * 1.7 + z * .6) * .55 + k * 2)) < .16 ? -34 : 0, g = 128 + (k - .5) * 46 + h * 22 + s + (y - c) * 2; return [g + 14, g, g - 22]; } },
  crate: { name: I18N.t('ящик'), rho: .55, crumb: M.chips, melt: 330, into: [M.smoke, 820], breaks: 11, look: { gloss: .16 }, bounce: .2, friction: .45, soft: 2900, burns: 270, catches: .03, gone: .022, spread: .02,
    paint(x, y, z, n, h) { const p = y % 2 ? 10 : 0; return rim(x, y, z, n) ? [112 + h * 14, 76 + h * 10, 40] : [176 + h * 22 - p, 128 + h * 18 - p, 74 + h * 10]; } },
  ice: { name: I18N.t('лёд'), thaws: 1, rho: .92, crumb: M.ice, melt: 8, into: [M.water, 4], breaks: 5, look: { gloss: .92 }, bounce: .08, friction: .12, soft: 0, born: -12, scrap: .25, dust: .86,
    paint(x, y, z, n, h) { const g = h * 26 + (rim(x, y, z, n) ? 22 : 0); return [142 + g, 200 + g * .8, 224 + g * .6]; } },
  iron: { name: I18N.t('железо'), wire: 1, magnetic: 1, rho: 5, crumb: M.rock, melt: NEVER, breaks: NEVER, bounce: .25, friction: .4, soft: 1400, spread: .15, look: { gloss: .9, metal: .55 },
    paint(x, y, z, n, h, on) { const nail = [x, y, z].filter(v => v === 1 || v === n - 2).length >= 2 && !rim(x, y, z, n), g = nail ? 226 : rim(x, y, z, n) ? 92 + h * 10 : 146 + h * 16; return on ? rim(x, y, z, n) || h > .86 ? [170, 245, 255] : [96 + h * 30, 178 + h * 30, 236] : [g - 5, g, g + 7]; } },
  gate: { name: I18N.t('ворота'), fixed: 1, ...HARD, look: { gloss: .5 },
    paint(x, y, z, n, h) { const m = n >> 1; return rim(x, y, z, n) ? [66 + h * 10, 70 + h * 10, 82 + h * 10] : y === 1 || y === n - 2 ? (z === 1 || z === n - 2 ? [250, 206, 92] : [96 + h * 12, 100 + h * 12, 114 + h * 12]) : [(z % 2 ? 142 : 168) + h * 18, (z % 2 ? 84 : 102) + h * 12, 46 + h * 8]; } },
  plate: { name: I18N.t('кнопка'), fixed: 1, ...HARD, look: { gloss: .6, glow: 1 }, shape: (x, y, z, n) => y < 2 && x > 0 && z > 0 && x < n - 1 && z < n - 1,
    paint(x, y, z, n, h, on) { return on ? [92 + h * 20, 236, 116 + h * 16] : [232, 66 + h * 18, 52 + h * 12]; } },
  lift: { name: I18N.t('поршень'), fixed: 1, ...HARD, look: { gloss: .8, metal: .6 }, shape: (x, y, z, n) => y >= n - 2,
    paint(x, y, z, n, h) { return y === n - 1 && (x === 0 || z === 0 || x === n - 1 || z === n - 1) ? (x + z & 2 ? [248, 200, 46] : [44, 44, 52]) : [168 + h * 16, 176 + h * 16, 190 + h * 16]; } },
  blade: { name: I18N.t('лопасть'), fixed: 1, ...HARD, look: { gloss: .2 }, shape: (x, y, z, n) => y === n / 2 || y === n / 2 - 1,
    paint(x, y, z, n, h) { return x === n - 1 || z === 0 || z === n - 1 ? [104 + h * 14, 68 + h * 10, 38] : [(z % 2 ? 186 : 168) + h * 20, (z % 2 ? 134 : 118) + h * 16, 74 + h * 10]; } },
  domino: { name: I18N.t('домино'), ...HARD, rho: 1.5, stand: 1, bounce: .05, friction: .35, look: { gloss: .55 }, shape: (x, y, z, n) => (x === n / 2 || x === n / 2 - 1) && z > 0 && z < n - 1,
    paint(x, y, z, n, h) { const a = z - 1, w = n - 3, dot = (y === 1 && (a === 0 || a === w)) || (y === n - 2 && (a === 0 || a === w)) || (n > 6 && (y === 3 || y === n - 4) && a === w >> 1); return dot ? [40, 44, 60] : [246 - h * 8, 240 - h * 8, 224 - h * 10]; } },
  barrel: { name: I18N.t('бочка'), ...HARD, rho: .9, breaks: 7.6, tough: 8.5 /* от удара шаром: иначе его разгоняют толчками и ломают стену без ресурсов */, bounce: .1, friction: .6, soft: 2400, look: { gloss: .3 }, feel: .72, fuse: { at: 120, sec: .55, laid: 2 }, blast: { R: 3.3, power: 9 }, shape: (x, y, z, n) => Math.hypot(x - n / 2 + .5, z - n / 2 + .5) <= n * .46,
    paint(x, y, z, n, h) { const c = n / 2 - .5, k = Math.floor((Math.atan2(z - c, x - c) / Math.PI + 1) * 4) % 2; return y === n - 1 && Math.hypot(x - c, z - c) < 1 ? [255, 226, 150] : y === 1 || y === n - 2 ? [92 + h * 10, 96 + h * 10, 108 + h * 10] : y === n / 2 || y === n / 2 - 1 ? [250, 188, 48] : [(k ? 190 : 164) + h * 16, 48 + h * 10, 38 + h * 8]; } },
  sponge: { name: I18N.t('губка'), rho: .3, crumb: M.chips, melt: 330, into: [M.smoke, 820], breaks: NEVER, bounce: .3, friction: .8, soft: 2900, burns: 180 /* сухая вспыхивает легче ящика: она лёгкая и почти не погружается в лаву */, catches: .05, gone: .03, spread: .02, soaks: 2.6 /* сколько блоков жидкости помещается */, look: { gloss: .06 },
    paint(x, y, z, n, h, damp = 0) { const hole = hash3(x * 3 + 1, y * 5 + 2, z * 7 + 3) < .2, k = 1 - damp * .115, g = hole ? .62 : 1; return [(250 - h * 16) * g * k, (206 - h * 18) * g * k, (70 + h * 14) * g * k + damp * 14]; } }
};
// Фитиль поставленной бочки: кубики от крышки к кончику, [в сторону, вверх]. left: какая доля ещё не сгорела. За вторую половину времени бочка один раз мягко светлеет
const WICK = [[0, 0], [0, 1], [0, 2], [1, 2], [1, 3], [2, 3], [2, 4], [3, 4]], FLASH = [.6, .88], WARM = [255, 238, 196];
export const wickOf = (left, n) => WICK.slice(0, Math.max(1, Math.ceil(left * WICK.length - 1e-6))).map(([a, y]) => [n / 2 + a, n + y, n / 2]);
export const flashOf = left => { const k = (1 - left - FLASH[0]) / (FLASH[1] - FLASH[0]); return k > 0 && k < 1 ? Math.round(Math.sin(k * Math.PI) * 6) / 6 : 0; };
export const warmUp = (c, k) => k ? [0, 8, 16].reduce((a, s, i) => a | Math.round((c >> s & 255) + (WARM[i] - (c >> s & 255)) * k * .35) << s, 0) : c;
export const paintOf = (kind, x, y, z, n, on) => { const c = KINDS[kind].paint(x, y, z, n, hash3(x, y, z), on); return (c[0] & 255) | (c[1] & 255) << 8 | (c[2] & 255) << 16; };
// Блеск, металл и собственный свет предметов для шейдеров; номер вида как в KINDS, за ними наряды шара
export const FIRST_SKIN = Object.keys(KINDS).length;
const f = v => { const s = String(v); return /[.e]/.test(s) ? s : s + '.0'; }, list = Object.values(KINDS);
const looks = [...list, ...SKINS, PENALTY];
export const bodyLooksWGSL = () => ['gloss', 'metal', 'glow'].map(k => `fn ${k}B(k:u32)->f32{ var a=array<f32,${looks.length}>(${looks.map(K => f(K.look?.[k] ?? (k === 'gloss' ? .22 : 0))).join(',')}); return a[min(k,${looks.length - 1}u)]; }`).join('\n') + `
fn lookB(w:f32)->u32{ return select(u32(max(-w,0.0)+0.5),u32(${FIRST_SKIN}.0+w-0.5),w>0.5); }\n`; // w: четвёртое число размеров предмета
// Что делает с предметом ток: 1 проводит, 2 чует и загорается
export const wireWGSL = () => `fn wireB(k:u32)->f32{ var a=array<f32,${list.length}>(${list.map(K => f(K.wire ? 1 : K.fuse ? 2 : 0)).join(',')}); return a[min(k,${list.length - 1}u)]; }\n`;
export const thawWGSL = () => `fn thawB(k:u32)->f32{ var a=array<f32,${list.length}>(${list.map(K => f(K.thaws || 0)).join(',')}); return a[min(k,${list.length - 1}u)]; }\n`; // кого топит соль
// На каком расстоянии предмет чувствует тепло: меньше единицы значит и рядом с собой
export const feelWGSL = () => `fn feelB(k:u32)->f32{ ${list.map((K, i) => K.feel ? `if(k${i === list.length - 1 ? '>' : '='}=${i}u){return ${f(K.feel)};} ` : '').join('')}return 1.0; }\n`;
