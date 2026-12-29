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
import { KEYS, SPEED } from '../../src/maze/lands.js';
import { emptySave, mergeSaves, readSave } from '../../src/score.js';
import { facesOf } from '../../src/view/faces.js';
import { createTools } from '../../src/play/tools.js';
import { createMeadow } from '../../src/view/rich/meadow.js';
import { MAZE } from '../../src/stages/maze.js';
import { runAt, walker } from './walker.js';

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
test('шар проходит весь лабиринт, и езды по коридорам меньше половины', { timeout: 600000 }, async () => { // робот знает дорогу и не ошибается, человеку в первый раз нужно вдвое больше
  const w = walker({ RAPIER, makeConfig, createBus, createBodies, createCamera, createGame, DT }); const r = w.all(W); console.log(r.log.join('\n')); assert.equal(r.stuck, '', r.stuck); assert.ok(r.time > 380, `всего ${r.time.toFixed(0)} с`);
  let lv = 0, roll = 0; for (const p of W.parts) { if (p.maze) roll += p.maze.length * 4 / SPEED[lv]; for (const t of p.take) if (t.what === 'speed') lv++; } assert.ok(roll < r.time * .42, `езды ${roll.toFixed(0)} из ${r.time.toFixed(0)} с`);
});

const lab = () => walker({ RAPIER, makeConfig, createBus, createBodies, createCamera, createGame, DT }), start = k => { const w = lab(); w.load(runAt(W, k)); return w; };
test('камера сама заходит за шар, но пока держат ту же клавишу, он катится прямо', () => {
  const w = start(5), p = W.parts[5]; w.go(p.org[0] + 5, p.org[2] + 5); w.own.look = true; w.step(2); const a = w.bodies.ball.rb.translation(), y0 = w.camera.goal.yaw; w.q.want = [1, 0]; w.step(110); const b = w.bodies.ball.rb.translation(); // D: вправо от взгляда на восток, то есть на юг
  assert.ok(b.z - a.z > 3, `проехал ${(b.z - a.z).toFixed(1)}`); assert.ok(Math.abs(b.x - a.x) < .4, `увело на ${(b.x - a.x).toFixed(2)}`); assert.ok(Math.abs(w.camera.goal.yaw - y0) > .4, 'камера не повернулась');
  w.q.want = [0, 1]; w.step(1); w.q.turned(-200, 0); w.step(30); const v = w.bodies.ball.rb.linvel(), s = -Math.sin(w.camera.goal.yaw), c = -Math.cos(w.camera.goal.yaw); assert.ok((v.x * s + v.z * c) / Math.hypot(v.x, v.z) > .93, 'повернули взгляд мышью: W ведёт туда, куда смотрим');
});
const left = (L, cells) => { let n = 0; for (const [cx, cz] of cells) for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) for (let y = 0; y < 96; y++) if (L.at(cx * 16 + x, y, cz * 16 + z)) n++; return n; }, cellsOf = land => W.parts.filter(p => p.land === land).flatMap(p => p.cells);
test('прошёл дверь: она закрылась, а пройденная комната стоит на месте, чтобы игра не тормозила', () => {
  const w = start(0), L = w.game.land, was = left(L, W.parts[0].cells); assert.ok(w.part(0), w.stuck); const [x0, , y0, , z0] = W.parts[1].gate; assert.ok(L.at(x0, y0, z0 + 1), 'дверь закрыта'); w.step(300); assert.ok(Math.abs(left(L, W.parts[0].cells) - was) < 12, 'комната цела'); assert.equal(w.game.save.maze.run.part, 1);
});
test('земля пройдена: она падает вся, но только в перелёте, и к посадке уже упала', () => {
  for (const k of [5, 28]) { const w = start(k), L = w.game.land, land = W.parts[k].land, cells = cellsOf(land), ahead = left(L, W.parts[k + 1].cells); w.step(60); const was = left(L, cells); assert.ok(left(L, W.parts.find(p => p.land === land).cells) > 0, 'начало земли на месте');
    w.q.launch(); w.step(20); assert.equal(left(L, cells), was, 'сначала взлетели'); for (let i = 0; i < 700 && w.q.state === 'flight'; i++) w.step(1); assert.equal(w.q.part, k + 1); assert.equal(left(L, cells), 0, land); assert.equal(left(L, W.parts[k + 1].cells), ahead, 'новая земля цела'); }
  assert.ok(at(W.parts[0].cells[0][0] * 16 + 3, W.parts[0].floor - 1, W.parts[0].cells[0][1] * 16 + 8), 'сам мир при этом цел: следующая игра начнётся с начала');
});
test('вернулся в лабиринт посреди земли: пройденные комнаты этой земли стоят, двери за спиной закрыты, прошлой земли нет', () => {
  const w = start(8), L = w.game.land; assert.equal(left(L, cellsOf('garden')), 0); for (const k of [6, 7]) assert.ok(left(L, W.parts[k].cells) > 0, W.parts[k].room); for (const k of [7, 8]) { const [x0, , y0, y1, z0, z1] = W.parts[k].gate; for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) assert.ok(L.at(x0, y, z), 'дверь закрыта'); }
});
test('блоки исчезли разом: трава на каждом лоскуте пересажена один раз, а на пустом месте её нет', () => {
  let n = 0; const map = new Uint8Array(W.map), land = { ...W, map, big: true, at: (x, y, z) => x < 0 || y < 0 || z < 0 || x >= 320 || y >= 96 || z >= 320 ? 0 : map[x + 320 * (y + 96 * z)] }, m = createMeadow({ stage: MAZE, land, rich: .8, make: () => ({}), write: () => { n++; } }), here = () => m.groups.find(s => s && s.x0 === 16 && s.z0 === 32); m.around(24, 40, 25); assert.ok(here().still + here().blades > 0); n = 0;
  const list = []; for (let x = 16; x < 32; x++) for (let z = 32; z < 48; z++) { for (let y = 0; y < 96; y++) map[x + 320 * (y + 96 * z)] = 0; list.push([x, 0, z]); } m.touch(list); assert.ok(n <= 10, `записей ${n}`); assert.equal(here().still + here().blades, 0);
});
test('упал с моста, утонул в трясине: один откат с причиной, а не много', () => {
  const w = start(8), p = W.parts[8]; w.go(p.org[0] + 6, p.org[2] + 8.5); w.bodies.ball.rb.setTranslation({ x: p.org[0] + 6, y: p.org[1] + 4.8, z: p.org[2] + 11.4 }, true); w.step(200); assert.equal(w.q.back.why, 'Шар упал вниз'); assert.equal(w.q.backs, 1);
  const m = start(12), q = W.parts[12]; m.go(q.org[0] + 2.4, q.org[2] + 8.3); m.bodies.ball.rb.setTranslation({ x: q.org[0] + 9.5, y: q.org[1] + 4.8, z: q.org[2] + 12.3 }, true); m.step(30); assert.equal(m.q.back, null, 'сразу не тонет'); m.step(150); assert.equal(m.q.back.why, 'Трясина затянула шар');
});
test('под стеной лабиринта пол дорисован: стены перед шаром тают, и дырка видна не должна быть', () => {
  const p = W.parts[4], [cx, cz] = p.cells[0], f = facesOf({ map: W.map, size: W.size, sills: W.sills }, [cx * 16, cx * 16 + 16, cz * 16, cz * 16 + 16]), y = p.floor - 1; let under = 0; for (let i = 0; i < f.data.length; i += 3) { const a = f.data[i], x = a & 511, h = a >>> 9 & 127, z = a >>> 16 & 511; if (h === y && (a >>> 25 & 7) === 2 && at(x, y + 1, z)) under++; } assert.ok(under > 40, `граней под стенами ${under}`);
  const flat = facesOf({ map: W.map, size: W.size }, [cx * 16, cx * 16 + 16, cz * 16, cz * 16 + 16]); assert.equal(f.count - flat.count, under);
});
test('вышел из лабиринта и вернулся: тот же подарок второй раз не взять', () => {
  const w = start(5), p = W.parts[5], gift = () => w.go(p.org[0] + 4.6, p.org[2] + 8.5, { near: .3 }); assert.equal(w.q.skills.speed, 0); gift(); assert.equal(w.q.skills.speed, 1); const run = JSON.parse(JSON.stringify(w.game.save.maze.run)); w.load(run); assert.equal(w.q.part, 5); assert.equal(w.q.skills.speed, 1); gift(); assert.equal(w.q.skills.speed, 1);
  const e = start(6), d = W.parts[6]; e.go(d.org[0] + 3.5, d.org[2] + 8.5, { near: .3 }); assert.ok(e.q.tools.includes('sand')); assert.equal(e.q.tools.filter(t => t === 'sand').length, 1);
});
test('прошёл лабиринт, начал заново: всё с начала, и в конце снова есть звезда', () => {
  const w = start(32); assert.ok(w.part(32), w.stuck); assert.equal(w.q.state, 'done'); assert.ok(w.game.save.maze.best.points > 0); assert.equal(w.game.save.maze.run, null);
  w.game.restart(); assert.equal(w.q.part, 0); assert.equal(w.q.state, 'play'); assert.deepEqual(w.q.tools, ['water']); w.load(runAt(W, 32)); assert.ok(w.part(32), w.stuck); assert.equal(w.q.state, 'done');
});
test('через стены большого лабиринта не перебраться, даже с прыжком и горкой: загадку с ключом не обойти', () => {
  const w = start(16), p = W.parts[16], L = w.game.land, [ex, , ez] = p.entry; const at0 = ex - .6; let top = 0; // болото: шар уже прыгает. Прижимаемся к стене и прыгаем, стоя на ступеньке в блок высотой
  for (const side of [-1, 1]) { const b = w.bodies.ball.rb, z = Math.floor(ez) + side; w.game.dig.edit([-1, 0, 1].map(a => [Math.floor(at0) + a, p.floor, z, 1])); b.setTranslation({ x: at0, y: p.floor + 1.8, z: ez + side * .6 }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); for (let k = 0; k < 6; k++) { w.q.want = [side, 0]; w.q.leap(true); w.step(2); w.q.leap(false); w.step(50); top = Math.max(top, Math.abs(b.translation().z - ez)); } }
  assert.ok(top < 1.6, `перелез через стену, ушёл на ${top.toFixed(1)}`); assert.equal(w.q.back, null);
});
test('без ключа дальше не пройти, даже если шар оказался за дверью', () => {
  const w = start(4), p = W.parts[4], q = W.parts[5]; w.bodies.ball.rb.setTranslation({ x: q.entry[0] + .6, y: q.entry[1], z: q.entry[2] }, true); w.step(6); assert.equal(w.q.part, 4); assert.match(w.q.back.why, /ключ/i);
});
test('к стене в два блока шар с прыжка не цепляется, а из воды на берег вылезает', () => {
  const w = start(13), p = W.parts[13]; w.go(p.org[0] + 4, p.org[2] + 8.5); w.q.want = [1, 0]; let top = 0; for (let k = 0; k < 5; k++) { w.q.leap(true); w.step(2); w.q.leap(false); w.step(55); top = Math.max(top, w.bodies.ball.rb.translation().z - p.org[2]); } assert.ok(top < 9.4, `ушёл за ограду: ${top.toFixed(1)}`);
});
test('стена между глазом и шаром тает, и курсор проходит сквозь неё, а сквозь соседние стены нет', () => {
  const w = start(4), p = W.parts[4], [ex, ey, ez] = p.entry; w.bodies.ball.rb.setTranslation({ x: ex + 2.6, y: ey, z: ez + 4 }, true); w.camera.update(1.6); const t = w.bodies.ball.rb.translation(); w.camera.eye = [t.x, t.y + 4, t.z - 8]; // глаз с севера: между ним и шаром стена
  const wall = [Math.floor(t.x), p.floor + 1, Math.floor(ez) + 2], side = [wall[0] + 3, wall[1], wall[2]]; w.game.dig.edit([[...wall, 1], [...side, 1]]); assert.ok(w.q.faded(...wall), 'стена перед шаром'); assert.ok(!w.q.faded(...side), 'стена в стороне'); assert.ok(!w.q.faded(wall[0], p.floor - 1, wall[2]), 'пол не тает');
  w.step(1); w.camera.eye = [t.x, t.y + 4, t.z - 8]; const eye = w.camera.eye, d = [t.x - eye[0], t.y + .5 - eye[1], t.z - eye[2]], l = Math.hypot(...d), dir = d.map(v => v / l), hit = w.bodies.ray(eye, dir, null, w.q.faded); assert.ok(hit.body === w.bodies.ball, 'луч упёрся в невидимую стену'); assert.ok(!w.bodies.ray(eye, dir).body);
});
test('шар стоит между глазом и целью: курсор его не замечает, и мороз ложится на воду за ним', () => {
  const w = start(19), p = W.parts[19], input = { x: 0, y: 0, down: true, start: true, up: false, over: true, used() { this.start = this.up = false; } }, seen = [], none = () => new Proxy({}, { get: () => () => { } }), tools = createTools({ cfg: makeConfig(3), matter: { pick: null, touch: {}, add() { }, alive: () => 0, origin: w.bodies.origin }, bodies: w.bodies, camera: w.camera, input, game: w.game, screen: none(), bus: createBus() });
  w.go(p.org[0] + 3.6, p.org[2] + 8.5); w.q.view(1); w.camera.update(1.6); const may = w.q.may; w.q.may = (id, at, dt, use) => { seen.push(at); return may(id, at, dt, use); }; const b = w.bodies.ball.rb.translation(), heat = []; w.bodies.heat = o => heat.push(o.kind); // целимся точно в шар: за ним яма
  const s = w.camera.project({ x: b.x, y: b.y + .1, z: b.z }); Object.assign(input, { x: s.x, y: s.y }); tools.choose('cold', true); tools.step(0, DT); const a = seen[0]; assert.ok(a, 'курсор пропал'); assert.ok(a.x - b.x > .9, `курсор остался на шаре: ${(a.x - b.x).toFixed(2)}`); assert.deepEqual(heat, [], 'мороз достался шару');
});

// ---------- разгон ----------
const flat = (w, k) => { const p = W.parts[k], y = p.floor - 1, list = []; for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) { for (let h = y + 1; h < y + 5; h++) list.push([p.org[0] + x, h, p.org[2] + z, 0]); list.push([p.org[0] + x, y, p.org[2] + z, 1]); } w.game.dig.edit(list); w.bodies.ball.rb.setTranslation({ x: p.org[0] + 8, y: p.floor + .76, z: p.org[2] + 8 }, true); w.bodies.ball.rb.setLinvel({ x: 0, y: 0, z: 0 }, true); w.step(5); return p; };
const circle = (w, sec) => { const p = W.parts[w.q.part], n = Math.round(sec * 60); let top = 0; for (let i = 0; i < n; i++) { const t = w.bodies.ball.rb.translation(), a = Math.atan2(t.z - p.org[2] - 8, t.x - p.org[0] - 8) + .9, x = p.org[0] + 8 + Math.cos(a) * 4 - t.x, z = p.org[2] + 8 + Math.sin(a) * 4 - t.z, l = Math.hypot(x, z) || 1; w.q.want = [z / l, x / l]; w.step(1); const v = w.bodies.ball.rb.linvel(); top = Math.max(top, Math.hypot(v.x, v.z)); } return top; }; // катаемся по кругу на ровном месте
test('держим Shift: каждую секунду плюс пять процентов, до двухсот. Отпустили: снова обычная скорость', () => {
  const w = start(1); flat(w, 1); const usual = circle(w, 3); assert.equal(w.q.info().boost, 0); assert.ok(usual < 2.85, `обычная ${usual.toFixed(2)}`);
  w.q.haste(true); circle(w, 4); assert.ok(Math.abs(w.q.info().boost - .2) < .011, `через 4 с ${w.q.info().boost}`); const now = circle(w, 1); assert.ok(now > usual * 1.15 && now < usual * 1.35, `скорость ${now.toFixed(2)} против ${usual.toFixed(2)}`); circle(w, 17); assert.equal(w.q.info().boost, 1); const top = circle(w, 2); assert.ok(top > usual * 1.8 && top < usual * 2.15, `на пределе ${top.toFixed(2)}`);
  w.q.haste(false); circle(w, 1.5); assert.equal(w.q.info().boost, 0); assert.ok(circle(w, 1) < usual * 1.1);
});
test('стоим и держим Shift: разгон не копится, без Shift тоже', () => { const w = start(1); flat(w, 1); w.q.want = [0, 0]; w.q.haste(true); w.step(120); assert.equal(w.q.info().boost, 0); w.q.haste(false); circle(w, 2); assert.equal(w.q.info().boost, 0); });
test('рывок остался на коротком нажатии: на земле держим и разгоняемся, в прыжке рывок сразу', () => {
  const w = start(27), p = flat(w, 27), v = () => { const a = w.bodies.ball.rb.linvel(); return Math.hypot(a.x, a.z); }; assert.ok(w.q.skills.dash); circle(w, 1); w.q.haste(true); let top = circle(w, 1); assert.ok(top < 7.5, `удержание не должно дёргать: ${top.toFixed(1)}`); w.q.haste(false); top = circle(w, .3); assert.ok(top < 7.5, 'после долгого удержания рывка нет');
  circle(w, 1); w.q.haste(true); circle(w, .1); w.q.haste(false); top = circle(w, .1); assert.ok(top > 12, `короткое нажатие: ${top.toFixed(1)}`); circle(w, 1.5); w.q.leap(true); circle(w, .12); w.q.leap(false); w.q.haste(true); top = circle(w, .06); assert.ok(top > 12, `в прыжке сразу: ${top.toFixed(1)}`); w.q.haste(null); circle(w, 1.5); w.q.haste(true); circle(w, .05); w.q.haste(null); assert.ok(circle(w, .2) < 7.5, 'окно потеряло клавиатуру: рывка нет'); assert.ok(p);
});
test('разгон не теряется в дверях, а после ошибки начинается заново', () => {
  const w = start(0); w.q.haste(true); assert.ok(w.part(0), w.stuck); assert.equal(w.q.part, 1); assert.ok(w.q.info().boost > .2, `разгон ${w.q.info().boost}`); w.bodies.ball.rb.setTranslation({ x: W.parts[1].org[0] + 2, y: -20, z: W.parts[1].org[2] + 8.5 }, true); w.step(3); assert.ok(w.q.back); w.q.returned(true); assert.equal(w.q.info().boost, 0);
});
test('с разгоном большой лабиринт проходится заметно быстрее и без ошибок', () => {
  const plates = W.parts[16].plates; W.parts[16].plates = []; const time = fast => { const w = start(16); if (fast) w.q.haste(true); assert.ok(w.part(16), w.stuck); return w.q.time; }, a = time(false), b = time(true); W.parts[16].plates = plates; assert.ok(b < a * .85, /* плиты и грибы разгоняют всех одинаково, поэтому плиты здесь убраны */ `${a.toFixed(0)} с и ${b.toFixed(0)} с`);
});
test('проскочил мимо элемента: он всё равно достаётся шару, иначе дальше не пройти', () => {
  const w = start(18), q = W.parts[19]; w.bodies.ball.rb.setTranslation({ x: q.entry[0] + .6, y: q.entry[1], z: q.entry[2] }, true); w.step(6); assert.equal(w.q.part, 19); assert.equal(w.q.skills.spikes, 1); assert.equal(w.q.gems.length, 0, 'кристаллы только сам');
});
test('и на полном разгоне через стены большого лабиринта не перелететь', () => {
  for (const k of [16, 22, 27]) { const w = start(k), p = W.parts[k], [ex, , ez] = p.entry, b = w.bodies.ball.rb; w.q.haste(true); w.q.want = [1, 0]; w.step(21 * 60); assert.equal(w.q.info().boost, 1); let far = 0; // разбег вдоль дорожки, прыжок, удар в стену сбоку и спереди
    for (const [right, ahead] of [[1, 0], [-1, 0], [.7, .7], [-.7, .7], [.35, .94], [-.35, .94]]) { b.setTranslation({ x: ex + .4, y: p.floor + .76, z: ez }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); for (let j = 0; j < 4; j++) { w.q.want = [right, ahead]; w.step(9); w.q.leap(true); if (w.q.skills.dash) w.q.rush(); w.step(3); w.q.leap(false); w.step(40); const t = b.translation(); if (t.y > p.floor + 2.4) far = Math.max(far, t.y - p.floor); } }
    assert.ok(far < 3.2, `${p.land}: шар оказался на ${far.toFixed(1)} выше пола`); assert.equal(w.q.part, k); }
});
test('нажали рывок в перелёте: на новой земле шар сам не срывается с места', () => {
  const w = start(28), q = W.parts[29]; w.q.launch(); w.step(5); assert.equal(w.q.state, 'flight'); w.q.haste(true); w.step(2); w.q.haste(false); w.q.rush(); for (let i = 0; i < 700 && w.q.state === 'flight'; i++) w.step(1); assert.equal(w.q.part, 29); w.q.want = [0, 1]; let top = 0; for (let i = 0; i < 30; i++) { w.step(1); const v = w.bodies.ball.rb.linvel(); top = Math.max(top, Math.hypot(v.x, v.z)); } assert.ok(top < 7, `сорвался на ${top.toFixed(1)}`); assert.ok(q);
});
test('нажали R: комната собрана заново без двойников, и загадка решается', () => {
  for (const k of [1, 2, 3, 8, 14, 20, 21, 25, 28, 30]) { const w = start(k), count = () => { const c = {}; for (const o of w.bodies.list) if (o) c[o.kind] = (c[o.kind] || 0) + 1; return JSON.stringify(Object.entries(c).sort()); }; w.step(30); const was = count(); w.game.restart(); w.step(30); assert.equal(count(), was, W.parts[k].room); w.game.restart(); w.step(5); assert.ok(w.part(k), w.stuck); }
});
test('на Луне шар долго подпрыгивает: пробел, нажатый чуть раньше касания, всё равно срабатывает', () => {
  const w = start(29), b = w.bodies.ball.rb; w.step(20); const jump = early => { b.setTranslation({ x: W.parts[29].org[0] + 3, y: W.parts[29].floor + .77, z: W.parts[29].org[2] + 8.5 }, true); b.setLinvel({ x: 0, y: 2.4, z: 0 }, true); w.step(Math.round((1.2 - early) * 60)); w.q.leap(true); w.step(2); w.q.leap(false); let top = 0; for (let i = 0; i < 40; i++) { w.step(1); top = Math.max(top, b.linvel().y); } return top; }; // подскок длится 1,2 с
  assert.ok(jump(.3) > 5, 'нажали за треть секунды до касания'); assert.ok(jump(.65) < 2.5, 'нажали слишком рано: прыжка быть не должно');
});
test('«Открыть всё» в лабиринте не меняет сумку и не уводит из него', () => {
  for (const save of [emptySave(), { ...emptySave(), best: { pit: 900, rubble: 900 } }]) { const w = walker({ RAPIER, makeConfig, createBus, createBodies, createCamera, createGame, DT }); w.game.save = save; w.game.load('maze'); const was = [...w.game.tools]; for (const on of [true, false]) { w.game.openAll(on); assert.equal(w.game.stage.id, 'maze'); assert.deepEqual(w.game.tools, was, String(on)); } }
});
