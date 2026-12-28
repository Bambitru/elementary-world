// Большая страна: места стоят на земле, игрушки не в стенах, окно едет за событиями
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { russia } from '../../src/world/russia.js';
import { PLACES, placeAt } from '../../src/world/places.js';
import { PAINT, P } from '../../src/world/paint.js';
import { chartOf } from '../../src/world/chart.js';
import { landOf } from '../../src/engine/land.js';
import { facesOf, facing } from '../../src/view/faces.js';
import { makeConfig } from '../../src/config.js';
import { createBus } from '../../src/bus.js';
import { createBodies } from '../../src/engine/bodies.js';
import { createCamera } from '../../src/view/camera.js';
import { createTravel, home, slide } from '../../src/play/travel.js';
import { SANDBOX, T } from '../../src/stages.js';

const R = russia(), land = landOf(R.map, R.size, { big: true }), known = new Set([...Object.values(T), ...PAINT.map(p => p.id)]);
before(async () => { const w = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = w; });
test('страна большая во все стороны, в ней только известные блоки, и строится она каждый раз одинаковой', () => { assert.ok(R.size[0] >= 300 && R.size[1] >= 90 && R.size[2] >= 300); const seen = new Set(R.map); for (const k of seen) assert.ok(!k || known.has(k), 'неизвестный блок ' + k); const again = russia(); assert.equal(Buffer.compare(Buffer.from(R.map), Buffer.from(again.map)), 0); });
test('у каждого места есть земля под камерой, название и подсказка', () => { assert.ok(PLACES.length >= 10); assert.equal(new Set(PLACES.map(p => p.id)).size, PLACES.length); for (const p of PLACES) { assert.ok(land.top(Math.floor(p.x), Math.floor(p.z)) > 10, p.id); assert.ok(p.name && p.full && p.note && !/[—–]/.test(p.name + p.full + p.note), p.id); assert.equal(placeAt(p.x, p.z) && Math.hypot(placeAt(p.x, p.z).x - p.x, placeAt(p.x, p.z).z - p.z) < p.r, true); } });
test('предметы и вещества мест стоят на земле, а не в стене и не в воздухе; шар на поле', () => {
  for (const p of PLACES) for (const [kind, x, y, z] of p.toys && p.toys.bodies || []) { assert.equal(land.at(Math.floor(x), Math.floor(y), Math.floor(z)), 0, `${p.id}: ${kind} в блоке ${x},${y},${z}`); let under = false; for (let d = 1; d <= 3; d++) if (land.at(Math.floor(x), Math.floor(y - d), Math.floor(z))) under = true; assert.ok(under, `${p.id}: ${kind} висит в ${x},${y},${z}`); }
  for (const p of PLACES) for (const [b] of [...(p.toys && p.toys.fills || []), ...(p.toys && p.toys.big || [])]) assert.equal(land.at(Math.floor((b[0] + b[3]) / 2), Math.floor((b[1] + b[4]) / 2), Math.floor((b[2] + b[5]) / 2)), 0, p.id + ': вещество в стене'); const [x, y, z] = SANDBOX.ball; assert.equal(land.at(Math.floor(x), Math.floor(y), Math.floor(z)), 0); assert.ok(land.at(Math.floor(x), Math.floor(y - 1.1), Math.floor(z)));
});
test('гейзеры открыты сверху и горячие снизу, ворота стоят у поля', () => { assert.ok(R.vents.length >= 4); for (const [x, y, z] of R.vents) { assert.equal(land.at(x, y, z), 0); assert.equal(land.at(x, y + 3, z), 0); assert.equal(land.at(x, y - 4, z), T.MAGMA); } for (const [x0, y0, z0, x1, , z1] of R.park.goals) { assert.equal(land.at(Math.floor((x0 + x1) / 2), y0, Math.floor((z0 + z1) / 2)), 0); } });
test('карта сверху: на озере синее, на стадионе светлое, за краем страны пусто', () => { const c = chartOf(land), px = (x, z) => [...c.data.subarray((x + c.w * z) * 4, (x + c.w * z) * 4 + 4)]; assert.equal(px(0, 0)[3], 0); const w = px(24, 46); assert.ok(w[2] > w[0] + 60, 'озеро ' + w); const s = px(84, 210); assert.ok(Math.min(...s.slice(0, 3)) > 150, 'крыша ' + s); });
test('окно стоит, пока точка рядом с серединой, и переезжает, когда она ушла', () => { const o = home([84.5, 20.7, 232.5]); assert.deepEqual(o, [77, 16, 225]); assert.equal(slide(o, [86, 21, 231]), null); const n = slide(o, [92, 21, 232]); assert.ok(n && n[0] > o[0] + 5 && Math.abs(n[1] - o[1]) < 2); assert.ok(slide(o, [85, 27, 232])[1] > o[1] + 4); });

function trip() { // шар, камера и окно настоящие, вещества понарошку
  const cfg = makeConfig(3), bus = createBus(), heard = [], said = [], matter = { origin: home(SANDBOX.ball), budget: 4e4, filled: [], n: 0, alive: () => 0, add() { this.n++; }, fill(b, m) { this.filled.push(m); }, moveTo(at) { this.origin.splice(0, 3, ...at); this.moves = (this.moves || 0) + 1; return true; } }; bus.on('*', e => heard.push(e.type));
  const bodies = createBodies({ RAPIER, cfg, bus, spit() { } }); bodies.origin = matter.origin; bodies.reset(land); bodies.make('ball', ...SANDBOX.ball); const camera = createCamera(); camera.set({ ...SANDBOX.cam, land }); camera.update(1.5); const t = createTravel({ cfg, matter, bodies, camera, screen: { hint: s => said.push(s), place: p => said.push(p.id) }, bus }); t.enter(R, land);
  const run = n => { for (let i = 0; i < n; i++) { bodies.step(1 / 60); t.step(1 / 60); camera.update(1.5, 1 / 60); } }, pos = () => { const p = bodies.ball.rb.translation(); return [p.x, p.y, p.z]; }, inside = () => pos().every((v, i) => v > matter.origin[i] + 1 && v < matter.origin[i] + [16, 11, 16][i] - 1); return { t, bodies, matter, camera, run, pos, inside, heard, said };
}
test('шар катится, окно едет за ним, камера тоже', () => { const w = trip(); w.run(30); w.bodies.ball.rb.setLinvel({ x: 0, y: 0, z: 13 }, true); w.t.kicked(); for (let i = 0; i < 150; i++) { w.run(1); assert.ok(w.inside(), 'шар вне окна на шаге ' + i + ': ' + w.pos() + ' окно ' + w.matter.origin); } assert.ok(w.pos()[2] > 238); assert.ok(Math.hypot(w.camera.target.tx - w.pos()[0], w.camera.target.tz - w.pos()[2]) < 3); });
test('гол: праздник, счёт и шар снова в центре', () => { const w = trip(); w.run(5); w.t.put({ x: 88, y: 20.76, z: 233.2 }); w.run(35); /* полсекунды после возврата шар стоит */ w.bodies.list.forEach(o => { if (o && !o.isBall) w.bodies.remove(o); }); w.bodies.ball.rb.setLinvel({ x: 14, y: 0, z: -.4 }, true); for (let i = 0; i < 120 && !w.t.goals; i++) w.run(1); assert.equal(w.t.goals, 1, 'шар в ' + w.pos()); w.t.put({ x: 81, y: 20.76, z: 232 }); w.run(170); assert.ok(w.heard.includes('goal')); w.run(170); assert.ok(Math.abs(w.pos()[0] - 84.5) < 1 && Math.abs(w.pos()[2] - 232.5) < 1, 'шар в ' + w.pos()); w.run(60); assert.equal(w.t.goals, 1); });
test('в стадион камера ныряет сквозь отверстие в крыше и не задевает её', () => { for (const from of ['square', 'elbrus', 'yard']) { const w = trip(); w.t.go(PLACES.find(p => p.id === from)); for (let i = 0; i < 260; i++) w.camera.update(1.5, 1 / 60); w.t.go(PLACES[0]); let last = [...w.camera.eye], jump = 0; for (let i = 0; i < 420; i++) { w.camera.update(1.5, 1 / 60); assert.ok(!land.at(...w.camera.eye.map(Math.floor)), 'глаз в крыше ' + w.camera.eye); const e = w.camera.eye; if (i > 200) jump = Math.max(jump, Math.hypot(...e.map((v, k) => v - last[k]))); last = [...e]; } assert.ok(jump < 1.2, `${from}: рывок ${jump}`); assert.ok(w.camera.eye[1] < 32 && Math.hypot(w.camera.eye[0] - 84.5, w.camera.eye[2] - 232.5) < 17, 'глаз ' + w.camera.eye); } });
test('прилетели на полигон: там всё разложено, улетели: убрано, вернулись: снова на месте', () => { const w = trip(), yard = PLACES.find(p => p.id === 'yard'), many = () => w.bodies.list.filter(o => o && o.yard === 'yard').length; w.run(20); assert.equal(many(), 0); w.t.go(yard); w.run(260); assert.equal(many(), yard.toys.bodies.length); assert.ok(w.matter.filled.length >= 3); assert.ok(w.said.includes('yard')); w.t.go(PLACES.find(p => p.id === 'square')); w.run(330); assert.equal(many(), 0); assert.ok(w.said.includes('square')); w.t.go(yard); w.run(330); assert.equal(many(), yard.toys.bodies.length); });
test('«Вернуть шар» ставит его туда, куда смотрим, на землю', () => { const w = trip(); w.run(5); w.t.go(PLACES.find(p => p.id === 'baikal')); w.run(300); w.t.call(); w.run(60); const p = w.pos(); assert.ok(Math.hypot(p[0] - w.camera.goal.tx, p[2] - w.camera.goal.tz) < 1.5, 'шар в ' + p); assert.ok(p[1] > 17 && p[1] < 24); });
test('на полигоне шар ставится на траву, а не в лаву', () => { const w = trip(); w.run(5); w.t.go(PLACES.find(p => p.id === 'yard')); w.run(200); w.t.call(); w.run(60); const p = w.pos(); assert.ok(p[1] > 18.5, 'шар внизу: ' + p); assert.notEqual(land.at(Math.floor(p[0]), 15, Math.floor(p[2])), T.MAGMA); w.t.go(PLACES.find(p => p.id === 'volcano')); w.run(300); w.t.call(); assert.notEqual(land.at(Math.floor(w.pos()[0]), land.top(Math.floor(w.pos()[0]), Math.floor(w.pos()[2])), Math.floor(w.pos()[2])), T.MAGMA); });
test('гейзер бьёт, когда мы рядом, и молчит вдали', () => { const w = trip(); w.run(60); assert.equal(w.matter.n, 0); w.t.go(PLACES.find(p => p.id === 'geysers')); w.run(300); w.matter.n = 0; w.run(600); assert.ok(w.matter.n > 200, 'вылетело ' + w.matter.n); });
test('грани куска лежат по сторонам, и ни одна, что смотрит на глаз, не пропущена', () => {
  const land = { map: russia().map, size: russia().size }, N = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (const area of [[96, 112, 112, 128], [48, 64, 32, 48], [256, 272, 256, 272], [80, 96, 224, 240]]) {
    const f = facesOf(land, area); assert.equal(f.runs[6], f.count);
    for (const eye of [[104, 40, 200], [30, 90, 30], [300, 25, 300], [104, 30, 120], [84, 25, 232]]) {
      const drawn = new Set(); let n = 0; for (const [a, many] of facing(f, eye)) for (let i = a; i < a + many; i++) { drawn.add(i); n++; } assert.equal(n, drawn.size, 'грань рисуется дважды');
      for (let i = 0; i < f.count; i++) { const a = f.data[i * 3], k = a >>> 25 & 7, p = [a & 511, a >>> 9 & 127, a >>> 16 & 511], ax = k >> 1, plane = p[ax] + (k & 1 ? 0 : 1); if (N[k][ax] * (eye[ax] - plane) > 0) assert.ok(drawn.has(i), `пропущена грань ${p} сторона ${k} для глаза ${eye}`); }
    }
  }
});
