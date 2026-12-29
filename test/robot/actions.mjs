// Движения игрока для робота: толкнуть, налить, унести, ударить, нагреть. Координаты в блоках
import { must } from './robot.mjs';
export function player(g) {
  const { ev } = g, P = { ev };
  P.load = id => ev(id => { KIT.game.save.all = true; KIT.game.load(id); }, id);
  // на живой видеокарте ответ про силы приходит на 1–3 кадра позже
  P.lag = n => ev(n => { const m = KIT.matter, take = m.takeReact, line = []; m.takeReact = () => { line.push(take()); return line.length > n ? line.shift() : null; }; }, n);
  P.wait = n => g.run(n); P.ball = () => ev(() => KIT.ball()); P.won = () => ev(() => KIT.screen.isWon());
  P.state = () => ev(() => { const b = KIT.ball(), k = KIT.game; return `шар ${b.x.toFixed(2)},${b.y.toFixed(2)},${b.z.toFixed(2)} v${b.v.toFixed(2)} очки ${k.points()} толчков ${k.kicks} расход ${JSON.stringify(Object.fromEntries(Object.entries(k.spent).map(([a, c]) => [a, Math.round(c)])))} касания ${Object.values(KIT.matter.touch).map(Math.round)}`; });
  P.kick = (dx, dz) => ev(async ([dx, dz]) => { const b = KIT.ball(); KIT.aim(b.x, b.y + .3, b.z); await KIT.run(1); KIT.down(); await KIT.run(1); const c = KIT.ball(); KIT.aim(c.x + dx, c.y, c.z + dz); await KIT.run(2); KIT.up(); await KIT.run(1); }, [dx, dz]);
  P.use = (id, points, n) => ev(async ([id, pts, n]) => { KIT.tools.choose(id, true); KIT.aim(...pts[0]); await KIT.run(1); KIT.input.down = true; if (KIT.game.travel.on) KIT.input.start = true; for (const p of pts) { KIT.aim(...p); await KIT.run(n); } KIT.up(); await KIT.run(1); }, [id, points, n]);
  P.put = (id, point) => ev(async ([id, p]) => { KIT.tools.choose(id, true); KIT.aim(...p); await KIT.run(2); KIT.down(); await KIT.run(2); KIT.up(); await KIT.run(1); }, [id, point]); // один щелчок: поставить предмет
  P.carry = (from, via) => ev(async ([from, via]) => { KIT.tools.choose('hand', true); KIT.aim(...from); await KIT.run(2); KIT.down(); await KIT.run(1); for (const p of via) { KIT.aim(...p); await KIT.run(26); } KIT.up(); await KIT.run(20); }, [from, via]);
  // верхний уцелевший кубик самого высокого куска в области [x0, x1, z0, z1]: сюда целится человек
  const top = `(kind, [x0, x1, z0, z1]) => { const near = KIT.bodies.list.filter(o => o && o.kind === kind).map(o => ({ o, t: o.rb.translation(), n: o.vox.reduce((a, c) => a + c, 0) })).filter(q => q.t.x > x0 && q.t.x < x1 && q.t.z > z0 && q.t.z < z1 && q.t.y > 3.8).sort((a, c) => (c.t.y - a.t.y) * 900 + c.n - a.n)[0]; if (!near) return null;
    const { o, t } = near, d = o.dim, r = o.rb.rotation(); let best = null, sc = -1e9; for (let k = 0, z = 0; z < d; z++) for (let y = 0; y < d; y++) for (let x = 0; x < d; x++, k++) if (o.vox[k]) { const l = [(x + .5) / d - .5, (y + .5) / d - .5, (z + .5) / d - .5], v = l[1] * 2 - Math.hypot(l[0], l[2]) * .8; if (v > sc) { sc = v; best = l; } }
    const [x, y, z] = best, ix = r.w * x + r.y * z - r.z * y, iy = r.w * y + r.z * x - r.x * z, iz = r.w * z + r.x * y - r.y * x, iw = -r.x * x - r.y * y - r.z * z; return [t.x + ix * r.w + iw * -r.x + iy * -r.z - iz * -r.y, t.y + iy * r.w + iw * -r.y + iz * -r.x - ix * -r.z, t.z + iz * r.w + iw * -r.z + ix * -r.y - iy * -r.x]; }`;
  P.smash = (kind, area, most) => ev(async ([src, kind, area, most]) => { const f = eval(src); KIT.tools.choose('hammer', true); let n = 0; for (; n < most; n++) { const p = f(kind, area); if (!p) break; KIT.aim(...p); await KIT.run(1); KIT.down(); await KIT.run(2); KIT.up(); await KIT.run(16); } return n; }, [top, kind, area, most]);
  P.melt = (kind, area, most) => ev(async ([src, kind, area, most]) => { const f = eval(src); KIT.tools.choose('fire', true); let n = 0; for (; n < most; n += 5) { const p = f(kind, area); if (!p) break; KIT.aim(...p); if (!n) { await KIT.run(1); KIT.input.down = true; } await KIT.run(5); } KIT.up(); await KIT.run(1); return n; }, [top, kind, area, most]);
  P.stones = area => ev(([x0, x1, z0, z1]) => KIT.bodies.list.filter(o => o && o.kind === 'stone').map(o => { const t = o.rb.translation(); return [t.x, t.y, t.z]; }).filter(t => t[0] > x0 && t[0] < x1 && t[2] > z0 && t[2] < z1).sort((a, c) => (c[1] - a[1]) * 4 + c[2] - a[2]), area);
  P.roll = async (gate, z, most) => { // к проходу, а за ним к площадке; если уже ловится площадкой, ждём
    const [x0, x1, z0, z1] = await ev(() => KIT.game.stage.pad), goal = [(x0 + x1) / 2, (z0 + z1) / 2];
    for (let i = 0; i < most && !await P.won(); i++) { const b = await P.ball(); if (await ev(() => KIT.game.won > 0)) { await P.wait(30); continue; } const to = b.x < gate ? [gate + 1.4, z] : goal, d = [to[0] - b.x, to[1] - b.z], l = Math.hypot(...d) || 1; await P.kick(d[0] / l * 3.7, d[1] / l * 3.7); await P.wait(58); if (process.env.TALK) console.log('   ', await P.state()); }
    if (!await P.won()) await P.wait(30);
  };
  P.mech = () => ev(() => { const m = KIT.game.mech, z = KIT.matter.zones[0] || {}; return `набралось ${m.fill.toFixed(2)}${m.on ? ' НАЖАТО' : ''}, открыто ${m.open.toFixed(2)}, пар ${(z.steam || 0).toFixed(2)}, вес ${(z.weight || 0).toFixed(2)}, оборот ${m.turned.toFixed(2)}`; });
  P.till = async (test, most, step = 10) => { for (let i = 0; i < most; i += step) { if (await ev(test)) return true; await P.wait(step); } return false; }; // ждать, пока не сбудется
  P.open = async most => must(await P.till(() => KIT.game.mech.on && (!KIT.game.mech.spec.moves || KIT.game.mech.open === 1), most), 'механизм не сработал: ' + await P.mech());
  P.result = async () => { const r = await ev(() => KIT.game.result && KIT.screen.isWon() ? { p: KIT.game.result.points, s: KIT.game.result.stars, w: KIT.game.result.way } : null); return r ? { ok: true, text: `${r.p} очков, звёзд ${r.s}, способ ${r.w}, ${await P.state()}`, ...r } : { ok: false, text: await P.state() }; };
  return P;
}
// Полигон большой песочницы: координаты как на острове 16×16, их угол стоит в стране на своём месте
export function yard(P) {
  const m = p => [p[0] + 144, p[1] + 14, p[2] + 282], { load, use, put, carry } = P; P.use = (id, pts, n) => use(id, pts.map(m), n); P.put = (id, p) => put(id, m(p)); P.carry = (from, via) => carry(m(from), via.map(m)); P.at = m;
  P.load = async id => { await load(id); await P.ev(async () => { KIT.game.travel.go(KIT.PLACES.find(p => p.id === 'yard')); KIT.camera.update(1.5); KIT.game.travel.put({ x: 147.2, y: 18.8, z: 290.4 }); await KIT.run(2); }); }; return P;
}
