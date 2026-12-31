// Робот внутри игры: ведёт курсор, жмёт и ждёт, как человек. Каждое движение это генератор: один yield, один шаг мира.
// Этими же движениями проверка проходит все этапы. Координаты в блоках
const GLIDE = 12, ease = k => k * k * (3 - 2 * k), turnBy = ([x, y, z], r) => { const ix = r.w * x + r.y * z - r.z * y, iy = r.w * y + r.z * x - r.x * z, iz = r.w * z + r.x * y - r.y * x, iw = -r.x * x - r.y * y - r.z * z; return [ix * r.w + iw * -r.x + iy * -r.z - iz * -r.y, iy * r.w + iw * -r.y + iz * -r.x - ix * -r.z, iz * r.w + iw * -r.z + ix * -r.y - iy * -r.x]; };

export function createActor({ game, tools, input, camera, bodies, bus }) {
  const heard = {}, P = { heard }; let spot = null; bus.on('*', e => { heard[e.type] = (heard[e.type] || 0) + 1; });
  P.track = () => { if (!spot) return; const p = camera.project({ x: spot[0], y: spot[1], z: spot[2] }); input.x = p.x; input.y = p.y; input.over = true; }; // перед каждым шагом: камера могла сдвинуться
  P.at = p => { spot = p; }; // курсор сразу в этой точке
  P.drop = () => { spot = null; input.release(); input.over = false; };
  P.start = () => { for (const k in heard) delete heard[k]; spot = null; };
  P.play = function* (way) { P.start(); yield* P.wait(4); yield* way.play(P); };
  const press = start => { input.down = true; if (start) input.start = true; }, let_ = () => { input.down = false; input.up = true; };
  P.must = (ok, text) => { if (!ok) throw new Error(text); };
  P.wait = function* (n) { for (let i = 0; i < n; i++) yield; };
  P.till = function* (test, most) { for (let i = 0; i < most; i++) { if (test()) return true; yield; } return test(); };
  P.on = () => game.mech.on; P.twin = () => game.twin; P.done = () => game.done(); P.dammed = () => bodies.list.some(o => o && o.pinned); P.lit = () => !!heard.blast || bodies.list.some(o => o && o.fuse > 0);
  P.ball = () => { const t = bodies.ball.rb.translation(); return { x: t.x, y: t.y, z: t.z }; };
  function* glide(to, k = GLIDE) { const from = spot || to; if (spot && Math.hypot(...to.map((v, a) => v - spot[a])) < .05) { yield; return; } /* уже на месте */ for (let i = 1; i <= k; i++) { spot = to.map((v, a) => from[a] + (v - from[a]) * ease(i / k)); yield; } spot = to; } // курсор едет, а не прыгает: за ним можно уследить

  P.use = function* (id, points, n, high = false) { // держать нажатым и вести по точкам, у каждой n шагов. high: лить на то, что под курсором, с его высоты
    if (tools.id !== id) tools.choose(id, true); yield* glide(points[0]); if (high) { yield; yield; } press(high); for (const p of points) { const k = Math.min(6, n >> 1); if (p !== points[0]) yield* glide(p, k); spot = p; yield* P.wait(p === points[0] ? n : n - k); } let_(); yield;
  };
  P.blow = function* (from, to, test, most, power = 1) { // ветер: нажать там, откуда дуть, повести и держать, пока не сработает. power: 3 обеими кнопками
    if (tools.id !== 'wind') tools.choose('wind', true); yield* glide(from); input.force = power; press(true); yield; yield* glide(to); for (let i = 0; i < most && !test(); i++) yield; let_(); yield; input.force = 1;
  };
  P.hold = function* (id, point, act) { if (tools.id !== id) tools.choose(id, true); yield* glide(point); press(true); yield; yield* act(); let_(); yield; }; // держать нажатым, пока идёт другое дело
  P.where = kind => { const o = bodies.list.filter(o => o && o.kind === kind).pop(); if (!o) return null; const t = o.rb.translation(); return [t.x, t.y, t.z]; }; // где сейчас такой предмет
  P.soaked = () => { const o = bodies.list.find(o => o && o.sip); return o ? o.sip[0] + o.sip[1] + o.sip[2] : 0; }; // сколько выпила губка
  P.finish = () => { input.finish = true; }; // клавиша C: толчок к финишу, руки при этом могут быть заняты
  P.put = function* (id, point) { if (tools.id !== id) tools.choose(id, true); yield* glide(point); yield* P.wait(2); press(true); yield* P.wait(2); let_(); yield; }; // один щелчок
  P.carry = function* (from, via) { // взять за точку from и провести по местам via: [x, на чём ноша там стоит, z]
    if (tools.id !== 'hand') tools.choose('hand', true); yield* glide(from); yield* P.wait(2); press(true); yield; const g = tools.grip() || [0, 0, 0]; for (const p of via) { yield* glide(p.map((v, a) => v + g[a])); yield* P.wait(16); } const o = tools.holding(), swings = () => { const v = o.rb.linvel(); return Math.hypot(v.x, v.y, v.z) > .5; }; for (let i = 0; i < 45 && o === tools.holding() && o && swings(); i++) yield; /* ноша ещё качается: отпустим, когда повиснет */ let_(); yield* P.wait(20); };
  P.toss = function* (from, to, test, most = 60) { // взять, махнуть к месту to и отпустить на ходу, как только сработает test: ноша падает сама
    if (tools.id !== 'hand') tools.choose('hand', true); yield* glide(from); yield* P.wait(2); press(true); yield; const g = tools.grip() || [0, 0, 0]; yield* glide(to.map((v, a) => v + g[a]), 10); for (let i = 0; i < most && !test(); i++) yield; let_(); yield;
  };
  P.kick = function* (dx, dz) { // потянуть шар и отпустить
    const near = (k, up) => { const b = P.ball(); spot = [b.x + dx * k, b.y + up, b.z + dz * k]; }; const b = P.ball(); yield* glide([b.x, b.y + .3, b.z], 8); near(0, .3); yield; press(true); yield; for (let i = 1; i <= 8; i++) { near(ease(i / 8), 0); yield; } for (let i = 0; i < 4; i++) { near(1, 0); yield; } let_(); yield;
  };
  const rolls = ([x, z]) => { const b = P.ball(), v = bodies.ball.rb.linvel(), l = Math.hypot(x - b.x, z - b.z) || 1; return (v.x * (x - b.x) + v.z * (z - b.z)) / l > .9; }; // шар ещё сам катится к цели: лишний толчок ни к чему
  P.roll = function* (gate, z, most) { // к проходу, а за ним к площадке; если шар уже ловится площадкой, ждём
    const [x0, x1, z0, z1] = game.stage.pad, goal = [(x0 + x1) / 2, (z0 + z1) / 2];
    for (let i = 0; i < most && !game.done(); i++) { if (game.won > 0) { yield* P.till(game.done, 30); continue; } const b = P.ball(), to = b.x < gate ? [gate + 1.4, z] : goal, d = [to[0] - b.x, to[1] - b.z], l = Math.hypot(...d) || 1; const was = game.kicks; yield* P.kick(d[0] / l * 3.7, d[1] / l * 3.7); if (game.kicks === was && b.x >= gate && !game.done()) { P.finish(); yield; } /* шар закрыла стенка, мышью за него не взяться: клавиша C */ yield* P.till(game.done, 58); for (let n = 0; n < 20 && !game.done() && rolls(goal); n++) yield* P.till(game.done, 6); } yield* P.till(game.done, 40);
  };
  P.opened = () => game.mech.on && (!game.mech.spec.moves || game.mech.open === 1);
  P.shut = () => !game.mech.on && game.mech.open === 0;
  P.open = function* (most) { P.must(yield* P.till(P.opened, most), 'механизм не сработал'); };
  P.work = function* (act, first, gap = 0) { // first порций подряд, потом ждём: последняя ещё летит, пар поднимается. Не хватило или остыло на полпути: ещё подход
    for (let go = 0; go < 4 && !P.opened(); go++) { for (let i = 0; i < (go ? 5 : first) && !P.on(); i++) { yield* act(i); yield* P.till(P.on, gap); } if (yield* P.till(P.on, 90)) yield* P.till(() => P.opened() || !P.on(), 400); } P.must(P.opened(), 'механизм не сработал');
  };

  // верхний уцелевший кубик самого высокого куска в области [x0, x1, z0, z1]: туда целится человек
  function top(kind, [x0, x1, z0, z1]) {
    const best = bodies.list.filter(o => o && o.kind === kind).map(o => ({ o, t: o.rb.translation(), n: o.vox.reduce((a, c) => a + c, 0) })).filter(q => q.t.x > x0 && q.t.x < x1 && q.t.z > z0 && q.t.z < z1 && q.t.y > 3.8).sort((a, c) => (c.t.y - a.t.y) * 900 + c.n - a.n)[0]; if (!best) return null;
    const { o, t } = best, d = o.dim; let at = null, sc = -1e9; for (let k = 0, z = 0; z < d; z++) for (let y = 0; y < d; y++) for (let x = 0; x < d; x++, k++) if (o.vox[k]) { const l = [(x + .5) / d - .5, (y + .5) / d - .5, (z + .5) / d - .5], v = l[1] * 2 - Math.hypot(l[0], l[2]) * .8; if (v > sc) { sc = v; at = l; } } const r = turnBy(at, o.rb.rotation()); return [t.x + r[0], t.y + r[1], t.z + r[2]];
  }
  P.smash = function* (kind, area, most) { if (tools.id !== 'hammer') tools.choose('hammer', true); for (let n = 0; n < most; n++) { const p = top(kind, area); if (!p) return; yield* glide(p, 6); yield; press(true); yield* P.wait(2); let_(); yield* P.wait(12); } };
  const inside = (o, [x0, x1, y0, y1, z0, z1]) => { const t = o.rb.translation(), q = o.rb.rotation(), d = o.dim, out = []; for (let k = 0, z = 0; z < d; z++) for (let y = 0; y < d; y++) for (let x = 0; x < d; x++, k++) if (o.vox[k]) { const r = turnBy([(x + .5) / d - .5, (y + .5) / d - .5, (z + .5) / d - .5], q), p = [t.x + r[0], t.y + r[1], t.z + r[2]]; if (p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1 && p[2] > z0 && p[2] < z1) out.push(p); } return out; };
  function blocking(kind, box, worth = null) { // что ещё мешает в этом объёме: самый нижний кубик, который видно с камеры, или самый ценный. Не видно ни одного: самый верхний, за ним откроются остальные
    const all = bodies.list.filter(o => o && o.kind === kind).flatMap(o => inside(o, box)).sort((a, b) => a[1] - b[1] || a[0] - b[0]), e = camera.eye, [x0, x1, y0, y1, z0, z1] = box, near = .13; let best = null, most = 0; for (let i = 0; i < all.length; i += Math.max(1, all.length >> 6)) { const v = all[i].map((c, a) => c - e[a]), l = Math.hypot(...v), d = v.map(c => c / l), h = bodies.ray(e, d), p = h && h.body && d.map((c, a) => e[a] + c * h.t); if (p && p[0] > x0 - near && p[0] < x1 + near && p[1] > y0 - near && p[1] < y1 + near && p[2] > z0 - near && p[2] < z1 + near) { if (!worth) return all[i]; const w = worth(p); if (w > most) { most = w; best = p; } } } return best || all[all.length - 1] || null;
  }
  const crowd = (kind, box, p) => bodies.list.filter(o => o && o.kind === kind).flatMap(o => inside(o, box)).filter(q => Math.hypot(...q.map((v, a) => v - p[a])) < .56).length; // сколько мешающих кубиков достанет один удар
  P.pound = function* (kind, box, most) { // пробить ход молотом: каждый удар туда, где отвалится больше
    if (tools.id !== 'hammer') tools.choose('hammer', true); for (let n = 0; n < most; n++) { const p = blocking(kind, box, p => crowd(kind, box, p)); if (!p) return; yield* glide(p, 6); yield; press(true); yield* P.wait(2); let_(); yield* P.wait(12); }
  };
  P.bore = function* (kind, box, most) { if (tools.id !== 'fire') tools.choose('fire', true); let n = 0; for (; n < most; n += 5) { const p = blocking(kind, box, p => crowd(kind, box, p)); if (!p) break; if (!n) { yield* glide(p); press(false); } spot = p; yield* P.wait(5); } let_(); yield; }; // прожечь ход, не трогая остального: огонь туда, где растает больше
  P.melt = function* (kind, area, most) { if (tools.id !== 'fire') tools.choose('fire', true); let n = 0; for (; n < most; n += 5) { const p = top(kind, area); if (!p) break; if (!n) { yield* glide(p); press(false); } spot = p; yield* P.wait(5); } let_(); yield; };
  P.stones = ([x0, x1, z0, z1]) => bodies.list.filter(o => o && o.kind === 'stone').map(o => { const t = o.rb.translation(); return [t.x, t.y, t.z]; }).filter(t => t[0] > x0 && t[0] < x1 && t[2] > z0 && t[2] < z1).sort((a, c) => (c[1] - a[1]) * 4 + c[2] - a[2]);
  return P;
}
