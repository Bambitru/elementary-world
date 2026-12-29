// Наряды для шара. Каждый раскрашивает кубик по направлению от середины шара: d единичный вектор, вверх это y; h шум от 0 до 1; lon и lat долгота и широта.
// need: сколько звёзд за этапы или кристаллов лабиринта нужно, чтобы наряд открылся. look: блеск, металл и собственный свет
import './lang.js';
import { STAGES } from './stages.js';
import { stars } from './stars.js';
import { hash3 } from './math.js';

const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), tone = (c, k) => c.map(v => Math.max(0, Math.min(255, v + k))), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); };
const F = (1 + Math.sqrt(5)) / 2, FIVE = [[0, 1, F], [0, 1, -F], [0, -1, F], [0, -1, -F], [1, F, 0], [1, -F, 0], [-1, F, 0], [-1, -F, 0], [F, 0, 1], [F, 0, -1], [-F, 0, 1], [-F, 0, -1]].map(unit); // вершины икосаэдра: места чёрных пятен мяча
const at = (lat, lon) => { const a = lat * Math.PI / 180, b = lon * Math.PI / 180; return [Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b)]; };
const LANDS = [[4, 22, 27], [22, 6, 22], [-18, 25, 17], [50, 16, 15], [62, 42, 15], [58, 80, 24], [60, 112, 23], [36, 96, 23], [22, 79, 12], [16, 102, 9], [-25, 134, 17], [50, -102, 25], [64, -118, 17], [36, -92, 15], [17, -94, 6], [-10, -58, 18], [-34, -66, 10], [74, -42, 13], [2, 114, 7], [38, 140, 5]].map(([a, b, r]) => ({ d: at(a, b), k: Math.cos(r * Math.PI / 180) })), SAND = [[22, 8, 20], [25, 45, 11], [-25, 131, 10]].map(([a, b, r]) => ({ d: at(a, b), k: Math.cos(r * Math.PI / 180) }));
const PITS = [[30, 20, 22], [-20, 70, 17], [55, 120, 15], [5, 150, 19], [-45, -20, 20], [15, -60, 16], [-10, -120, 21], [60, -100, 14], [-60, 110, 17], [-35, 175, 13]].map(([a, b, r]) => ({ d: at(a, b), k: Math.cos(r * Math.PI / 180), rim: Math.cos((r + 8) * Math.PI / 180) }));
const SEEDS = Array.from({ length: 16 }, (_, i) => { const y = 1 - (i + .5) / 8, a = i * 2.39996 + hash3(i, 3, 7) * .9, r = Math.sqrt(1 - y * y); return [r * Math.cos(a), y, r * Math.sin(a)]; }); // куски остывшей корки
const SIDES = [0, 1, 2, 3, 4, 5].map(i => i * Math.PI / 3), turn = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export const SKINS = [
  { id: 'classic', name: I18N.t('Полосатый'), about: I18N.t('Тот самый шар'), need: {}, look: { gloss: .44 }, paint: ({ d, h, lon }) => Math.abs(d[1]) > .8 ? [250, 214, 70] : Math.floor((lon / Math.PI + 1) * 3) % 2 ? [226 + h * 16, 58 + h * 14, 52] : [246, 240 + h * 8, 230] },
  { id: 'mandarin', name: I18N.t('Мандарин'), about: I18N.t('Пахнет Новым годом'), need: { stars: 3 }, look: { gloss: .35 }, paint: ({ d, h, lon }) => d[1] > .95 ? [96, 74, 34] : d[1] > .8 && Math.cos(lon * 5) > -.15 ? [70 + h * 20, 142 + h * 16, 54] : tone([242, 130, 22], (h - .5) * 26 + Math.abs(Math.sin(lon * 5)) * 8 - (d[1] < -.93 ? 40 : 0)) },
  { id: 'snow', name: I18N.t('Снежок'), about: I18N.t('Не тает даже в лаве'), need: { stars: 9 }, look: { gloss: .2 }, paint: ({ d, h }) => h > .86 ? [178, 208, 246] : tone([232, 241, 254], -h * 22 + d[1] * 6) },
  { id: 'melon', name: I18N.t('Арбуз'), about: I18N.t('Спелый, если постучать'), need: { stars: 16 }, look: { gloss: .6 }, paint: ({ d, h, lon, lat }) => d[1] > .96 ? [150, 120, 60] : Math.cos(lon * 7 + Math.sin(lat * 6) * .7) > .1 ? tone([22, 82, 36], h * 14) : tone([104, 176, 74], h * 20 - 8) },
  { id: 'football', name: I18N.t('Футбольный мяч'), about: I18N.t('Просится на стадион'), need: { stars: 24 }, look: { gloss: .4 }, paint: ({ d, h }) => FIVE.some(v => dot(v, d) > .94) ? tone([30, 32, 40], h * 14) : tone([240, 241, 244], -h * 14) },
  { id: 'globe', name: I18N.t('Глобус'), about: I18N.t('Весь мир катится за вами'), need: { stars: 33 }, look: { gloss: .55 }, paint: ({ d, h, lat }) => { const ice = lat > 1.3 || lat < -1.2, land = LANDS.some(q => dot(q.d, d) > q.k); return ice ? tone([236, 244, 250], -h * 10) : land ? SAND.some(q => dot(q.d, d) > q.k) ? tone([222, 188, 112], h * 14) : tone([72, 148, 64], h * 26 - 6) : tone([34, 100, 188], h * 20 - 8); } },
  { id: 'khokhloma', name: I18N.t('Хохлома'), about: I18N.t('Золото, ягоды и чёрный лак'), need: { stars: 43 }, look: { gloss: .85, metal: .12 }, paint: ({ d, h, lon, lat }) => { const berry = SIDES.some(a => Math.hypot(turn(lon, a) * Math.cos(lat), lat) < .27), leaf = SIDES.some(a => { const u = turn(lon, a + Math.PI / 6) * Math.cos(lat); return Math.abs(u - lat * .55) < .13 && Math.abs(lat) < .5; }); return berry ? tone([206, 34, 28], h * 22) : Math.abs(Math.abs(lat) - .68) < .1 || leaf ? tone([238, 182, 52], h * 18 - 6) : Math.abs(lat) > 1.12 ? tone([190, 30, 26], h * 18) : tone([26, 20, 20], h * 10); } },
  { id: 'gzhel', name: I18N.t('Гжель'), about: I18N.t('Синие цветы на белом фарфоре'), need: { stars: 54 }, look: { gloss: .9 }, paint: ({ d, h }) => { const a = d.map(Math.abs), k = a[0] > a[1] && a[0] > a[2] ? 0 : a[1] > a[2] ? 1 : 2, u = d[(k + 1) % 3], v = d[(k + 2) % 3], r = Math.hypot(u, v), wave = .40 + .15 * Math.cos(Math.atan2(v, u) * 5); return r < .13 ? tone([250, 206, 92], -h * 10) : r < wave ? r < wave - .17 ? tone([92, 146, 224], h * 16) : tone([26, 66, 164], h * 18) : r > .70 && r < .77 ? [120, 164, 226] : tone([244, 247, 252], -h * 10); } },
  { id: 'disco', name: I18N.t('Дискошар'), about: I18N.t('Ловит всё небо сразу'), need: { gems: 4 }, look: { gloss: 1, metal: .85 }, paint: ({ lat, lon }) => { const row = Math.floor((lat / Math.PI + .5) * 9), n = Math.max(3, Math.round(16 * Math.cos((row + .5) / 9 * Math.PI - Math.PI / 2))), k = hash3(row, Math.floor((lon / Math.PI + 1) / 2 * n), 5); return k > .86 ? [255, 150, 226] : k > .72 ? [120, 214, 255] : k > .6 ? [255, 234, 150] : k > .3 ? [206, 212, 226] : k > .12 ? [134, 142, 164] : [84, 90, 112]; } },
  { id: 'moon', name: I18N.t('Луна'), about: I18N.t('С неё и правда всё легче'), need: { gems: 9 }, look: { gloss: .08 }, paint: ({ d, h }) => { let c = tone([176, 174, 168], (h - .5) * 26); for (const p of PITS) { const k = dot(p.d, d); if (k > p.k) c = tone([112, 110, 108], h * 16); else if (k > p.rim && c[0] > 140) c = tone([214, 212, 204], h * 10); } return c; } },
  { id: 'lava', name: I18N.t('Лавовый'), about: I18N.t('Остыл только снаружи'), need: { gems: 14 }, look: { gloss: .3, glow: 5 }, paint: ({ d, h }) => { const near = SEEDS.map(s => dot(s, d)).sort((a, b) => b - a), gap = near[0] - near[1]; return gap < .045 ? [255, 206, 92] : gap < .11 ? [246, 104, 22] : tone([44, 26, 24], h * 14); } },
  { id: 'gold', name: I18N.t('Золотой'), about: I18N.t('Для тех, кто собрал почти всё'), need: { stars: 75 }, look: { gloss: .95, metal: .8 }, paint: ({ d, h, lat }) => Math.abs(lat) < .1 ? [255, 226, 140] : tone([240, 166, 40], (h - .5) * 26 + d[1] * 8) }
];
const ASK = ['.####.', '##..##', '....##', '...##.', '..##..', '..##..', '......', '..##..']; // знак вопроса на каждом боку
export const PENALTY = { id: 'penalty', name: I18N.t('Штрафной'), about: I18N.t('Снимется после честной победы'), need: {}, look: { gloss: .3 }, paint: ({ d, h }) => { // кого поймали на подделке, тот катает этот
  const a = d.map(Math.abs), k = a[0] > a[1] && a[0] > a[2] ? 0 : a[1] > a[2] ? 1 : 2, u = k === 0 ? -d[2] * Math.sign(d[0]) : d[0] * (k === 2 ? Math.sign(d[2]) : 1), v = k === 1 ? -d[2] * Math.sign(d[1]) : d[1], col = Math.round(2.5 + u * 5.2), row = Math.round(3.5 - v * 5.2); return ASK[row] && ASK[row][col] === '#' ? [24, 20, 26] : tone([255, 206, 44], (h - .5) * 22); } };
const by = id => id === PENALTY.id ? PENALTY : SKINS.find(s => s.id === id);
export const skinIndex = s => s === PENALTY ? SKINS.length : SKINS.indexOf(s);
export function paintSkin(s, x, y, z, n) { // цвет кубика x, y, z у шара в n кубиков
  const d = unit([x + .5 - n / 2, y + .5 - n / 2, z + .5 - n / 2]), c = s.paint({ d, h: hash3(x, y, z), lat: Math.asin(Math.max(-1, Math.min(1, d[1]))), lon: Math.atan2(d[2], d[0]) }); return c.map(v => Math.max(0, Math.min(255, Math.round(v))));
}

// ---------- за что открываются ----------
export const starsOf = save => STAGES.reduce((a, s) => a + stars(save.best[s.id]), stars(save.maze && save.maze.best && save.maze.best.points));
export const gemsOf = save => { const m = save.maze || {}; return Math.max(save.gems || 0, m.run && m.run.gems ? m.run.gems.length : 0, m.best && m.best.gems || 0); };
export const lack = (save, s) => save.all ? 0 : Math.max(0, (s.need.stars || 0) - (s.need.stars ? starsOf(save) : 0), (s.need.gems || 0) - (s.need.gems ? gemsOf(save) : 0)); // сколько ещё не хватает
export const isMine = (save, id) => { const s = by(id); return s === PENALTY ? !!save.doubt : !!s && lack(save, s) === 0; };
export const skinOf = save => save.doubt ? PENALTY : save.skin && isMine(save, save.skin) ? by(save.skin) : SKINS[0]; // что на шаре. doubt: поймали на подделке
export const wear = (save, id) => !save.doubt && isMine(save, id) ? { ...save, skin: id } : save;
export const known = id => SKINS.some(s => s.id === id);
export const freshSkins = (was, now) => now.all ? [] : SKINS.filter(s => isMine(now, s.id) && !isMine(was, s.id)); // что открылось только что
