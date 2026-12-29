// Место ноши под курсором: точка, за которую взяли, остаётся на луче, а предмет стоит на земле
import test from 'node:test';
import assert from 'node:assert/strict';
import { landOf } from '../../src/engine/land.js';
import { chosen, restingPlaces } from '../../src/play/drag.js';
import { T } from '../../src/stages.js';

function flat(...boxes) { const W = 16, H = 12, map = new Uint8Array(W * H * W), set = (x0, x1, y0, y1, z0, z1, k) => { for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) map[x + W * (y + H * z)] = k; }; set(0, 15, 0, 3, 0, 15, T.STONE); for (const b of boxes) set(...b); return landOf(map, [W, H, W]); }
const eye = [8, 18, 20], to = p => { const d = p.map((v, i) => v - eye[i]), l = Math.hypot(...d); return d.map(v => v / l); }, near = (a, b, e, text) => assert.ok(a && b.every((v, i) => Math.abs(v - a[i]) < e), `${text}: ${a && a.slice(0, 3).map(v => v.toFixed(2))} вместо ${b}`);

const HOME = [6, 4, 12], place = (land, p, g = [0, 1, 0], from = HOME, boxes = [], flies = false, dir = to(p)) => chosen(restingPlaces(land, eye, dir, g, .5, boxes), from, flies);
test('на ровном месте точка хвата лежит на луче', () => { for (const g of [[0, 1, 0], [-.5, .4, .2], [.3, .9, .5]]) near(place(flat(), [6 + g[0], 4 + g[1], 7 + g[2]], g), [6, 4, 7], .02, 'хват ' + g); });
test('стенка: наверх, перед ней и за ней', () => {
  const land = flat([0, 15, 4, 4, 8, 8, T.STONE]); near(place(land, [6, 6, 8.9]), [6, 5, 8.9], .02, 'на стенку'); near(place(land, [6, 5, 10.2]), [6, 4, 10.2], .02, 'перед стенкой'); near(place(land, [6, 5, 5]), [6, 4, 5], .02, 'за стенкой'); near(place(land, [6, 5, 7.4]), [6, 4, 7.4], .02, 'вплотную за стенкой');
  const a = place(land, [6, 4.9, 9.02], [0, .3, 0]); assert.ok(a && a[1] === 4 && a[2] > 9.4 && a[2] < 9.7, `курсор на самой стенке, ноша перед ней: ${a}`);
});
test('узкий двор: ноша у ближней стенки остаётся на земле, пока курсор не укажет на саму стенку', () => { const land = flat([0, 15, 4, 4, 10, 10, T.STONE]), g = [0, .4, 0]; for (let z = 7; z < 9.55; z += .1) near(place(land, [6, 4.4, z], g), [6, 4, z], .03, 'у стенки, ' + z.toFixed(1)); near(place(land, [6, 5.4, 10.5], g), [6, 5, 10.5], .03, 'на стенку'); });
test('ямка в один блок: ноша встаёт ровно над ней, а у высокого столба не висит в воздухе', () => { const land = flat([6, 6, 3, 3, 7, 7, 0], [6, 6, 4, 8, 3, 3, T.STONE]); for (let z = 9; z > 5.5; z -= .05) near(place(land, [6.5, 5, z]), [6.5, 4, z], .03, 'курсор ' + z.toFixed(2)); near(place(land, [6.5, 5, 4.6]), [6.5, 4, 4.6], .03, 'у столба'); });
test('предметы: на них встают после взмаха, с них не съезжают сами; стекло курсору не мешает; мимо острова ответа нет', () => {
  const box = [[6, 7, .5, 5]], land = flat(); near(place(land, [6, 6, 7], undefined, HOME, box, true), [6, 5, 7], .02, 'после взмаха на предмет'); near(place(land, [6, 6, 7], undefined, [6, 5, 7], box), [6, 5, 7], .02, 'уже стоит на предмете'); const back = place(land, [6, 6, 7], undefined, HOME, box); assert.ok(back[1] === 4 && back[2] < 6.05, 'без взмаха на землю за ним: ' + back);
  near(place(flat([0, 15, 4, 8, 12, 12, T.GLASS]), [6, 5, 7]), [6, 4, 7], .02, 'сквозь стекло'); assert.equal(place(land, [30, 5, -20]), null); assert.equal(place(land, null, undefined, HOME, [], false, [0, .3, -1]), null);
});
