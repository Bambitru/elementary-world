import test from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../src/bus.js';
import { createEars, soundOf } from '../../src/sound/ears.js';
import { SOUNDS } from '../../src/sound/synth.js';
import { T } from '../../src/stages/blocks.js';
import { P, PAINT } from '../../src/world/paint.js';
import { KINDS } from '../../src/objects.js';

function room({ at = () => T.STONE, side = 0 } = {}) { // уши с динамиком, который только записывает
  const bus = createBus(), shots = [], loops = new Map(), speaker = { play: (name, o) => { assert.ok(SOUNDS[name] && !SOUNDS[name].loop, name); shots.push({ name, ...o }); }, loop: (id, name, o) => { assert.ok(SOUNDS[name].loop, name); loops.set(name, o); }, air: k => { speaker.muffled = k; } };
  const ears = createEars({ bus, speaker, at, side }), base = { seconds: 1 / 60, eye: [0, 10, 10], right: [1, 0, 0], ball: { x: 0, y: 5, z: 0, v: 0 } };
  return { bus, shots, loops, speaker, ears, hear: (o = {}) => ears.hear({ ...base, ...o }), gain: n => (loops.get(n) || { gain: 0 }).gain };
}
const hit = (o = {}) => ({ x: 0, y: 5, z: 0, power: 5, a: 'crate', b: 'ground', ...o }), loud = (shots, n) => shots.filter(s => s.name === n).reduce((a, s) => Math.max(a, s.gain), 0);

test('ящик упал на камень: слышно и дерево, и камень', () => { const r = room(); r.hear(); r.bus.emit('hit', hit()); assert.deepEqual(r.shots.map(s => s.name).sort(), ['stone', 'wood']); assert.ok(loud(r.shots, 'wood') > loud(r.shots, 'stone'), 'громче звучит то, что упало'); });
test('чем сильнее удар, тем громче; далёкий тише; слабый касается молча', () => {
  const one = o => { const r = room(); r.hear(); r.bus.emit('hit', hit(o)); return loud(r.shots, 'wood'); }; assert.ok(one({ power: 9 }) > one({ power: 4 }) * 1.3); assert.ok(one({ x: 60 }) < one({}) * .5 && one({ x: 60 }) > 0); assert.equal(one({ power: 1.25 }) < .05, true);
});
test('слева слышно слева, у второго игрока в правой колонке', () => {
  const r = room(); r.hear(); r.bus.emit('hit', hit({ x: -9 })); assert.ok(r.shots[0].pan < -.2); const q = room({ side: 1 }); q.hear(); q.bus.emit('hit', hit({ x: -9 })); assert.ok(q.shots[0].pan > .4);
});
test('куча ударов в один миг не трещит', () => { const r = room(); r.hear(); for (let i = 0; i < 30; i++) r.bus.emit('hit', hit()); assert.ok(r.shots.length <= 6, `${r.shots.length} звуков`); for (let i = 0; i < 12; i++) r.hear(); const few = r.shots.length; r.bus.emit('hit', hit()); assert.equal(r.shots.length, few + 2, 'чуть позже снова слышно'); });
test('у каждого предмета и у каждого блока есть свой звук', () => { for (const k of Object.keys(KINDS)) assert.ok(SOUNDS[soundOf(k)] && !SOUNDS[soundOf(k)].loop, k); for (const t of [...Object.values(T), ...PAINT.map(p => p.id)]) assert.ok(SOUNDS[soundOf(t)], `блок ${t}`); assert.deepEqual([T.SNOW, T.DUNE, T.GRASS, T.PLANK, T.GLASS, P.LAKEICE, P.LOG].map(soundOf), ['snow', 'sand', 'ground', 'wood', 'glass', 'ice', 'wood']); });
test('события игры звучат', () => {
  const r = room(), want = { splash: ['splash', { power: 400 }], blast: ['blast', { R: 3, power: 9 }], shot: ['shot', { power: 14 }], burn: ['quench', {}], win: ['win', {}], press: ['press', {}], release: ['release', {}], goal: ['found', {}], page: ['page', {}], fall: ['fall', {}], leap: ['jump', {}], dash: ['dash', {}], oops: ['oops', {}], quench: ['quench', { power: .5 }] };
  for (const [type, [name, o]] of Object.entries(want)) { r.shots.length = 0; for (let i = 0; i < 40; i++) r.hear(); r.bus.emit(type, { x: 0, y: 5, z: 0, ...o }); assert.ok(r.shots.some(s => s.name === name), `${type}: ${r.shots.map(s => s.name)}`); }
  r.shots.length = 0; r.bus.emit('crack', { x: 0, y: 5, z: 0, power: 30, kind: 'cold' }); assert.ok(r.shots.some(s => s.name === 'crack')); r.shots.length = 0; for (let i = 0; i < 20; i++) r.hear(); r.bus.emit('goal', { x: 0, y: 5, z: 0, small: true }); assert.ok(r.shots.some(s => s.name === 'gem'));
});
test('вода слышна, когда она течёт, и тем громче, чем её больше', () => {
  const r = room(), flow = n => { for (let i = 0; i < 110; i++) r.hear({ matter: { water: { n, x: 4, y: 5, z: 0 } } }); return r.gain('water'); }; assert.equal(flow(0), 0); const few = flow(.5), many = flow(12); assert.ok(few > 0 && many > few * 1.5 && many <= 1, `${few} ${many}`); assert.ok(r.loops.get('water').pan > 0); assert.ok(flow(0) < .01);
});
test('шар катится: громкость и высота растут со скоростью, в воздухе и стоя тихо', () => {
  const r = room(), go = (v, on) => { for (let i = 0; i < 60; i++) r.hear({ ball: { x: 0, y: 5, z: 0, v, on } }); return r.gain('rattle') + r.gain('roll') + r.gain('slide'); }; const slow = go(1.5, T.STONE), pitch = r.loops.get('rattle').rate, fast = go(8, T.STONE); assert.ok(fast > slow && slow > 0 && r.loops.get('rattle').rate > pitch); assert.ok(go(8, 0) < .01, 'в полёте не гремит'); assert.ok(go(.05, T.STONE) < .01);
  go(5, T.GRASS); assert.ok(r.gain('roll') > .02 && r.gain('rattle') < .01, 'по траве мягко'); go(5, P.LAKEICE); assert.ok(r.gain('slide') > .02, 'по льду шуршит');
});
test('пауза и скрытая вкладка молчат', () => { const r = room(), m = { water: { n: 12, x: 0, y: 5, z: 0 } }; for (let i = 0; i < 40; i++) r.hear({ matter: m }); assert.ok(r.gain('water') > 0); r.hear({ matter: m, quiet: true }); assert.equal(r.gain('water'), 0); r.bus.emit('hit', hit()); assert.equal(r.shots.length, 0); });
test('медленное время звучит ниже, на Луне глуше', () => { const a = room(), b = room(); a.hear(); a.bus.emit('hit', hit()); b.hear({ slow: true }); b.bus.emit('hit', hit()); assert.ok(b.shots[0].rate < a.shots[0].rate * .8); b.hear({ thin: true }); assert.ok(b.speaker.muffled < 1); b.hear({}); assert.equal(b.speaker.muffled, 1); });
test('перемотка, огонь, мороз, ворота и ветер звучат, пока длятся', () => {
  const r = room(), hold = o => { for (let i = 0; i < 90; i++) r.hear(o); }; hold({ rewind: true }); assert.ok(r.gain('rewind') > .05); hold({}); assert.ok(r.gain('rewind') < .01);
  hold({ tool: { id: 'fire', x: 0, y: 5, z: 0 } }); assert.ok(r.gain('fire') > .05); hold({ tool: { id: 'cold', x: 0, y: 5, z: 0 } }); assert.ok(r.gain('frost') > .05 && r.gain('fire') < .01); hold({ gate: { v: .8, x: 0, y: 5, z: 0 } }); assert.ok(r.gain('grind') > .05); hold({ wind: 1 }); assert.ok(r.gain('wind') > .1 && r.gain('grind') < .01);
});
test('ушёл: всё умолкает и больше ничего не слышно', () => { const r = room(); for (let i = 0; i < 30; i++) r.hear({ wind: 1 }); r.ears.leave(); assert.equal(r.gain('wind'), 0); r.bus.emit('hit', hit()); assert.equal(r.shots.length, 0); });
test('приборы: ветер, насос и магнит звучат своими петлями, у каждого своё место, после выключения стихают', () => {
  const loops = {}, bus = createBus(), ears = createEars({ bus, speaker: { play() { }, loop(slot, name, o) { loops[slot] = [name, o.gain]; }, air() { } }, at: () => 0 }), base = { seconds: .1, eye: [0, 0, 0], right: [1, 0, 0], ball: { x: 0, y: 0, z: 0, v: 0, on: 0 } }, gear = { wind: null, fans: [{ at: [90, 0, 0], k: 1 }, { at: [3, 0, 0], k: .8 }], pumps: [{ at: [0, 0, 4], k: 1 }], magnets: [] };
  for (let i = 0; i < 20; i++) ears.hear({ ...base, gear }); assert.equal(loops.breeze[0], 'wind'); assert.ok(loops.breeze[1] > .35, 'дальний вентилятор заслонил ближний'); assert.equal(loops.pump[0], 'hum'); assert.ok(loops.pump[1] > .2); assert.equal(loops.pole, undefined); for (let i = 0; i < 40; i++) ears.hear(base); assert.equal(loops.breeze[1], 0); assert.equal(loops.pump[1], 0);
});
