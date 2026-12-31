// Кто тонет, а кто всплывает: каждое вещество и каждый предмет в каждой жидкости. Решает плотность, и никак иначе
// node test/robot/float.mjs [часть названия] [--fine]
import { open, suite, must } from './robot.mjs';
import { MATERIALS } from '../../src/materials.js'; import { KINDS } from '../../src/objects.js';
const S = process.argv.includes('--fine') ? 4 : 3; process.argv = process.argv.filter(a => a !== '--fine');
const AT = [[2, 2], [9, 2], [2, 9], [9, 9]], RU = Object.fromEntries(MATERIALS.map(m => [m.key, m.name.toLowerCase()])), rho = k => (MATERIALS.find(m => m.key === k) || KINDS[k]).rho, WARM = { ice: -20, saltice: -30 };
const pools = list => `({ ground(g) { g.set(0, 15, 0, 3, 0, 15, T.STONE); for (const [x, z] of ${JSON.stringify(AT)}) { g.set(x - 1, x + 3, 4, 8, z - 1, z + 3, T.GLASS); g.set(x, x + 2, 4, 8, z, z + 2, 0); } }, ball: [7, 9.8, 7], fills: ${JSON.stringify(list)} })`; // четыре аквариума, 3×3 блока каждый
const box = (i, a, b, m = 0) => [AT[i][0] + m, a, AT[i][1] + m, AT[i][0] + 3 - m, b, AT[i][1] + 3 - m];
const ring = (i, a, b, m) => { const [x, z] = AT[i]; return [[x, a, z, x + 3, b, z + m], [x, a, z + 3 - m, x + 3, b, z + 3], [x, a, z + m, x + m, b, z + 3 - m], [x + 3 - m, a, z + m, x + 3, b, z + 3 - m]]; }; // жидкость вокруг того, что лежит на дне
const where = (g, list) => g.ev(async ([AT, list]) => { const c = await KIT.cubes(), med = l => { l.sort((a, b) => a - b); return l.length ? l[l.length >> 1] : NaN; }; return AT.map(([x, z], i) => { const here = c.filter(q => q.p[0] > x - .5 && q.p[0] < x + 3.5 && q.p[2] > z - .5 && q.p[2] < z + 3.5), y = here.map(q => q.p[1]).sort((a, b) => a - b), o = globalThis.PUT && PUT[i], t = o && KIT.bodies.list[o.slot] === o && o.rb.translation(); return { mine: t ? t.y : med(here.filter(q => q.m === list[i][0]).map(q => q.p[1])), top: y[Math.floor(y.length * .97)], n: here.filter(q => q.m === list[i][0]).reduce((a, q) => a + q.n, 0) }; }); }, [AT, list]);

// Сверху насыпали или снизу положили: через три секунды тяжёлое у дна, лёгкое у поверхности
async function grains(list, from) { // list: [что, в чём] по одному на аквариум
  const g = await open({ s: S, w: 320, h: 220, q: '&rich=0' }); try {
    const fills = list.flatMap(([a, b], i) => from === 'сверху' ? [[box(i, 4, 6), b, 20]] : [[box(i, 4, 4.5, .5), a, WARM[a] ?? 20], ...ring(i, 4, 4.5, .5).map(q => [q, b, WARM[a] ? 1 : 20]), [box(i, 4.5, 6), b, WARM[a] ? 1 : 20]]); await g.ev(t => KIT.play(`(T => (${t}))(KIT.T)`), pools(fills)); await g.run(from === 'сверху' ? 20 : 2);
    if (from === 'сверху') await g.ev(([list, boxes, WARM]) => list.forEach(([a], i) => KIT.matter.fill(boxes[i], KIT.M[a], WARM[a] ?? 20)), [list, list.map((_, i) => box(i, 6.3, 6.8, .4)), WARM]); await g.run(180);
    const r = await where(g, list), bad = []; list.forEach(([a, b], i) => { const heavy = rho(a) > rho(b), { mine, top, n } = r[i]; if (!n) bad.push(`${RU[a]} в «${RU[b]}»: исчезло`); else if (heavy ? mine > 4.75 : mine < top - .75) bad.push(`${RU[a]} в «${RU[b]}»: ${heavy ? 'должно утонуть' : 'должно всплыть'}, а лежит на высоте ${(mine - 4).toFixed(2)} из ${(top - 4).toFixed(2)}`); });
    must(!bad.length, bad.join('; ')); must(!g.errors.length, g.errors.join(' | ')); return list.map(([a], i) => `${RU[a]} ${(r[i].mine - 4).toFixed(1)}`).join(', ');
  } finally { await g.close(); }
}
async function things(list) { // предметы: тяжёлый на дне, лёгкий у поверхности и погружён настолько, насколько он легче жидкости
  const g = await open({ s: S, w: 320, h: 220, q: '&rich=0' }); try {
    await g.ev(t => KIT.play(`(T => (${t}))(KIT.T)`), pools(list.map(([, b], i) => [box(i, 4, 6), b, WARM[list[i][0]] ? 2 : 20]))); await g.run(20); await g.ev(([list, AT]) => { globalThis.PUT = list.map(([a], i) => KIT.bodies.make(a, AT[i][0] + 1.5, 6.7, AT[i][1] + 1.5)); }, [list, AT]); await g.run(500); /* раньше лёд и бочка тонули, но медленно: за три секунды этого не видно */
    const r = await where(g, list), bad = []; list.forEach(([a, b], i) => { const { mine, top } = r[i], heavy = rho(a) > rho(b) * 1.15, half = KINDS[a].round || a === 'ball' ? .75 : .5, deep = (top - (mine - half)) / (half * 2); if (heavy ? mine > 4.95 : mine < top - half - .15 || mine > top + half) bad.push(`${KINDS[a].name} в «${RU[b]}»: ${heavy ? 'должен утонуть' : 'должен плавать'}, а он на высоте ${(mine - 4).toFixed(2)}, погружён на ${Math.round(deep * 100)}%`); });
    must(!bad.length, bad.join('; ')); must(!g.errors.length, g.errors.join(' | ')); return list.map(([a], i) => `${KINDS[a].name} ${(r[i].mine - 4).toFixed(1)}`).join(', ');
  } finally { await g.close(); }
}
await suite([
  ['песок, крошка и земля сверху', () => grains([['sand', 'water'], ['rock', 'brine'], ['sand', 'oil'], ['soil', 'water']], 'сверху')],
  ['порох, соль, вода и щепки сверху', () => grains([['powder', 'water'], ['salt', 'oil'], ['water', 'oil'], ['chips', 'water']], 'сверху')],
  ['щепки, лёд и масло со дна', () => grains([['chips', 'water'], ['ice', 'water'], ['oil', 'water'], ['chips', 'oil']], 'снизу')],
  ['камень, железо, костяшка и ящик', () => things([['stone', 'water'], ['iron', 'oil'], ['domino', 'brine'], ['crate', 'water']])],
  ['лёд, бочка, шар и валун', () => things([['ice', 'water'], ['barrel', 'water'], ['ball', 'oil'], ['boulder', 'water']])]
]);
