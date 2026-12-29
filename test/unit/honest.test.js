// «Читер?»: правленые цифры на экране, правленое сохранение и поддельная запись. Честный игрок этого не видит
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { createGuard } from '../../src/ui/guard.js';
import { emptySave, finish, forged, mergeSaves, readSave, sealed } from '../../src/score.js';
import { PENALTY, SKINS, isMine, paintSkin, skinIndex, skinOf } from '../../src/skins.js';
import { makeConfig } from '../../src/config.js';
import { createBus } from '../../src/bus.js';
import { createBodies } from '../../src/engine/bodies.js';
import { createGame } from '../../src/play/game.js';
import { createCamera } from '../../src/view/camera.js';

before(async () => { const w = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = w; });
const node = text => ({ text, cloneNode() { return node(this.text); } }), box = (...texts) => ({ childNodes: texts.map(node), get textContent() { return this.childNodes.map(n => n.text).join(''); }, replaceChildren(...n) { this.childNodes = n; } });
function desk() { const page = { points: box('803'), sum: box('Ресурсы', '−9', 'Толчки: 2', '−19%', 'Очки', '803') }, caught = []; let look = null; const g = createGuard({ find: id => page[id], watch: f => { look = f; }, caught: id => caught.push(id) }); return { page, caught, g, look: () => look() }; }

test('цифру на экране поправили руками: настоящая вернулась, и это замечено один раз', () => { const d = desk(); d.g.seal('points'); d.g.seal('sum'); d.look(); assert.deepEqual(d.caught, []); d.page.sum.childNodes[5].text = '1612'; d.look(); assert.deepEqual(d.caught, ['sum']); assert.equal(d.page.sum.childNodes[5].text, '803'); d.look(); assert.equal(d.caught.length, 1); d.page.points = box('1612'); d.look(); assert.deepEqual(d.caught, ['sum', 'points'], 'и если заменили весь кусок страницы'); assert.equal(d.page.points.textContent, '803'); });
test('игра сама меняет цифры, а переводчик страницы слова: это не обман', () => { const d = desk(); d.g.seal('points'); d.g.seal('sum'); d.page.points = box('794'); d.g.seal('points'); d.look(); assert.deepEqual(d.caught, []); d.page.sum.childNodes[0].text = 'Resources'; d.page.sum.childNodes[2].text = 'Kicks: 2'; d.page.sum.childNodes[1].text = '-9'; d.look(); assert.deepEqual(d.caught, []); assert.equal(d.page.sum.childNodes[0].text, 'Resources', 'перевод на месте'); d.page.points = box('1 612 из 31 000'); d.g.seal('points'); d.page.points.childNodes[0].text = '31,000 max, now 1,612'; d.look(); assert.deepEqual(d.caught, [], 'другой порядок и запятые'); d.page.points.childNodes[0].text = '31,000 max, now 1,613'; d.look(); assert.deepEqual(d.caught, ['points']); });
test('без наблюдателя за страницей игра просто работает', () => { const g = createGuard({ find: () => box('1'), watch: null, caught() { assert.fail(); } }); g.seal('points'); });

const some = () => ({ ...emptySave(), best: { pit: 803, rubble: 640 }, ways: { pit: ['sand'] }, tapes: { pit: 803 } });
test('сохранение с печатью читается как было, прежнее без печати тоже', () => { const s = some(), t = sealed(s); assert.ok(!forged(JSON.parse(t))); assert.deepEqual(readSave(t), readSave(JSON.stringify(s))); assert.equal(readSave(t).doubt, undefined); assert.equal(readSave(JSON.stringify(s)).doubt, undefined); assert.equal(sealed(readSave(t)), sealed(readSave(sealed(readSave(t)))), 'перезапись ничего не портит'); });
test('рекорд в сохранении поправили: прогресс цел, но это видно', () => { const t = sealed(some()).replace('"pit":803,"rubble"', '"pit":999,"rubble"'), s = readSave(t); assert.ok(forged(JSON.parse(t))); assert.equal(s.doubt, true); assert.equal(s.best.rubble, 640); assert.equal(readSave(sealed(s)).doubt, true, 'после перезапуска тоже'); assert.equal(readSave('{"v":1,"best":').doubt, undefined, 'испорченное это не обман'); });
test('рядом лежит честная копия: берём её', () => { const good = sealed(some()), bad = good.replace('"pit":803,"rubble"', '"pit":999,"rubble"'); for (const m of [mergeSaves(bad, good), mergeSaves(good, bad)]) { const s = readSave(m); assert.equal(s.best.pit, 803); assert.equal(s.doubt, true); } assert.equal(readSave(mergeSaves(good, good)).doubt, undefined); assert.equal(readSave(mergeSaves(good, JSON.stringify({ ...some(), best: { pit: 900 } }))).best.pit, 900, 'копия без печати из прежней игры'); });
test('честная победа снимает подозрение', () => { const r = finish({ ...some(), doubt: true }, 'pit', { sand: 100 }, 1); assert.equal(r.save.doubt, undefined); assert.equal(r.cleared, true); assert.equal(r.save.best.pit, 810); assert.equal(finish(some(), 'pit', {}, 1).cleared, false); });

test('штрафной наряд: со знаками вопроса, на шаре только у провинившегося, в примерочной его нет', () => {
  assert.ok(!SKINS.includes(PENALTY)); assert.equal(skinIndex(PENALTY), SKINS.length); const s = { ...some(), skin: 'mandarin', all: true }; assert.equal(skinOf(s).id, 'mandarin'); assert.equal(skinOf({ ...s, doubt: true }), PENALTY); assert.ok(isMine({ ...s, doubt: true }, 'penalty') && !isMine(s, 'penalty'));
  for (const n of [9, 12]) { const dark = []; for (let y = n - 1; y >= 0; y--) { let row = ''; for (let x = 0; x < n; x++) { let z = n - 1; while (z >= 0 && Math.hypot(x + .5 - n / 2, y + .5 - n / 2, z + .5 - n / 2) > n / 2) z--; const c = z < 0 ? null : paintSkin(PENALTY, x, y, z, n); row += !c ? ' ' : c[0] + c[1] + c[2] < 200 ? '#' : '.'; } dark.push(row); } const all = dark.join(''); assert.ok((all.match(/#/g) || []).length >= 7 && (all.match(/\./g) || []).length > (all.match(/#/g) || []).length, `n=${n}\n${dark.join('\n')}`); if (process.env.SEE) console.log(dark.join('\n')); }
});
const any = () => new Proxy({}, { get: (o, k) => o[k] || (() => { }) });
function play(save) { const cfg = makeConfig(3), bus = createBus(), said = [], matter = { zones: [], turned: [], touch: { burn: 0, grain: 0 }, origin: [0, 0, 0], reset() { }, fill() { }, add() { }, watch() { }, setGround() { }, keep: slot => ({ slot }), recall() { } }, bodies = createBodies({ RAPIER, cfg, bus, spit() { } }), game = createGame({ cfg, matter, bodies, draw: any(), camera: createCamera(), screen: any(), bus, save, onSave: s => said.push(s) }); game.load('pit'); return { game, bodies, said }; }
test('заподозрили: шар переодет, помнится до честной победы', () => { const w = play({ ...some(), skin: 'classic' }); assert.equal(w.bodies.skin, SKINS[0]); assert.equal(w.game.suspect(), true); assert.equal(w.bodies.skin, PENALTY); assert.equal(w.said.at(-1).doubt, true); assert.equal(w.game.suspect(), false, 'второй раз об этом не говорим'); assert.equal(w.game.wear('classic'), false, 'переодеться нельзя'); const v = play({ ...some(), doubt: true }); assert.equal(v.bodies.skin, PENALTY); });
