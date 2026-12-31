// Мышь, пальцы и клавиши. Левая кнопка и один палец это рука, правая кнопка мимо острова и два пальца его вращают.
// Правая кнопка над островом это та же рука вполсилы, обе кнопки сразу втрое сильнее. Можно ли это сейчас, решает игра: light и strong.
// Пальцем сила та, что включена на инструменте: mode
export function createInput(canvas, camera) {
  let locked = false, watch = null /* в показе записи зритель крутит камеру: кому об этом сказать */; const eyes = new Map(); const me = { x: 0, y: 0, down: false, up: false, start: false, over: false, touch: false, force: 1, right: false, mode: 1, finish: false /* толкнуть шар к финишу */, light: null, strong: null, flip: false, onBare: null /* мышь видит, что Shift не нажат */, onWheel: null, turn: (dx, dy) => camera.turn(dx, dy), zoom: k => camera.zoom(k) }, fingers = new Map(); let aside = null /* палец, который толкнул шар, пока первый занят делом */, pinch = null, orbit = null, both = false; // orbit: [x, y, правой ли кнопкой]
  const place = e => { const r = canvas.getBoundingClientRect(); const s = me.flip ? -1 : 1; me.x = ((e.clientX - r.left) / r.width * 2 - 1) * s; me.y = (1 - (e.clientY - r.top) / r.height * 2) * s; me.over = true; }, side = () => me.flip ? -1 : 1, light = () => !!me.light && me.light(), strong = () => !!me.strong && me.strong();
  me.used = () => { me.start = me.up = me.finish = false; me.from = null; }; me.release = () => { me.down = me.start = me.up = me.right = me.finish = false; me.force = 1; };
  me.lock = (on, onLook = null) => { locked = on; watch = on ? onLook : null; eyes.clear(); fingers.clear(); aside = null; pinch = orbit = null; both = false; me.release(); if (!on) me.over = false; }; // показ: курсор ведёт робот, рука игрока не мешает
  const press = () => { me.down = me.start = true; me.from = [me.x, me.y]; /* где нажали: к следующему кадру мышь уже может уехать */ }, letGo = () => { me.down = false; me.up = true; };
  function chord(e) { // вторая кнопка: отдельного события о ней нет, видно только по набору нажатых
    const now = (e.buttons & 3) === 3; if (e.pointerType !== 'mouse' || now === both) return; both = now;
    if (now) { if (orbit && orbit[2] && strong()) { orbit = null; place(e); me.right = true; press(); } if (me.down) me.force = 3; } // поворачивали правой и добавили левую: теперь это рука
    else if (me.down && e.buttons & 1) me.force = me.mode; else if (me.down && e.buttons & 2) { if (light()) { me.force = .5; me.right = true; } else { letGo(); orbit = [e.clientX, e.clientY, true]; } } // осталась одна кнопка
  }
  function look(e) { // показ записи: любая кнопка или палец крутит камеру, два пальца ещё и приближают. Курсор при этом ведёт запись, его не трогаем
    const was = eyes.get(e.pointerId); if (!was) return; const s = side(), two = eyes.size > 1, mid = () => { const [p, q] = [...eyes.values()]; return { x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, d: Math.hypot(p[0] - q[0], p[1] - q[1]) }; };
    if (!was[2] && !two && Math.hypot(e.clientX - was[0], e.clientY - was[1]) < 4) return; /* просто щелчок */ const a = two ? mid() : { x: was[0], y: was[1] }; eyes.set(e.pointerId, [e.clientX, e.clientY, true]); const b = two ? mid() : { x: e.clientX, y: e.clientY };
    if (a.x === b.x && a.y === b.y && a.d === b.d) return; watch(); me.turn((b.x - a.x) * s, (b.y - a.y) * s); if (two) me.zoom(a.d / Math.max(b.d, 1));
  }
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  // Поход: левая кнопка едет, правая творит, обе можно сразу. Пальцем: коснулись и отпустили — ехать, держат на месте — творить, повели сразу — шар едет за пальцем
  me.steer = null; const HOLD = 280, SLIP = 14; let tap = null; const trek = () => me.steer && me.steer(); me.gesture = { rides: 0, makes: 0 };
  const rides = (q, on) => { if (!!q.riding === on) return; if (on) me.gesture.rides++; q.ride(on); }, makes = on => { if (on && !me.down) { me.force = me.mode; me.gesture.makes++; press(); } else if (!on && me.down) letGo(); };
  let left = 0; /* левая кнопка: 1 едет, 2 творит. Кто уже едет клавишами WASD, тот левой кнопкой льёт */
  function buttons(e, q) { place(e); if (!(e.buttons & 1)) left = 0; else if (!left) left = e.ctrlKey || q.steering && q.steering() ? 2 : 1; rides(q, left === 1); makes(!!(e.buttons & 2) || left === 2); }
  const forget = q => { if (tap) clearTimeout(tap.timer); tap = null; if (q) { rides(q, false); makes(false); } };
  function trekDown(e, q) {
    me.touch = e.pointerType === 'touch'; if (!me.touch) { if (e.button === 1) { orbit = [e.clientX, e.clientY, false]; return; } buttons(e, q); return; }
    fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size > 1) { forget(q); pinch = null; return; } place(e); const t = tap = { id: e.pointerId, x: e.clientX, y: e.clientY, mode: '' }; t.timer = setTimeout(() => { if (tap === t && !t.mode) { t.mode = 'make'; makes(true); } }, HOLD);
  }
  function trekMove(e, q) {
    if (e.pointerType !== 'touch') { if (!orbit) buttons(e, q); return !orbit; } if (fingers.size > 1 || !tap || tap.id !== e.pointerId) return false; fingers.set(e.pointerId, [e.clientX, e.clientY]); place(e); if (!tap.mode && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > SLIP) { tap.mode = 'ride'; clearTimeout(tap.timer); rides(q, true); } return true;
  }
  function trekUp(e, q) {
    if (e.pointerType !== 'touch') { if (orbit) { orbit = null; return; } buttons(e, q); return; } const many = fingers.size > 1; fingers.delete(e.pointerId); if (many) { pinch = null; return; } if (!tap) return; clearTimeout(tap.timer); if (!tap.mode && e.type === 'pointerup') { place(e); me.gesture.rides++; q.tap(); } tap = null; rides(q, false); makes(false); me.over = false;
  }
  canvas.addEventListener('pointerdown', e => {
    if (locked) { if (watch && eyes.size < 2) { canvas.setPointerCapture(e.pointerId); eyes.set(e.pointerId, [e.clientX, e.clientY, false]); } return; } canvas.setPointerCapture(e.pointerId); if (trek()) return trekDown(e, trek()); me.touch = e.pointerType === 'touch'; both = false;
    if (me.touch && aside === null && fingers.size === 1 && me.down && me.second && me.second(e)) { aside = e.pointerId; return; } if (me.touch) { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size > 1) { me.release(); pinch = null; return; } }
    place(e); const second = e.button === 2 || e.button === 0 && !!e.ctrlKey; /* на Mac это тоже правая кнопка */ me.right = second && light(); if (e.button === 1 || second && !me.right) { orbit = [e.clientX, e.clientY, second]; return; }
    me.force = me.right ? .5 : me.mode; press();
  });
  canvas.addEventListener('pointermove', e => {
    if (me.onBare && !e.shiftKey) me.onBare(); if (watch) return look(e); if (locked || e.pointerId === aside) return; if (trek()) { if (trekMove(e, trek())) return; } else chord(e);
    if (fingers.has(e.pointerId)) {
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size > 1) { const [p, q] = [...fingers.values()], g = { x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, d: Math.hypot(p[0] - q[0], p[1] - q[1]) }; if (pinch) { me.turn((g.x - pinch.x) * side(), (g.y - pinch.y) * side()); me.zoom(pinch.d / Math.max(g.d, 1)); } pinch = g; return; }
    }
    if (orbit) { const [x, y, by] = orbit; orbit = [e.clientX, e.clientY, by]; if (e.clientX !== x || e.clientY !== y) me.turn((e.clientX - x) * side(), (e.clientY - y) * side()); return; } place(e);
  });
  const end = e => { eyes.delete(e.pointerId); if (e.pointerId === aside) { aside = null; return; } if (locked) return; if (trek()) return trekUp(e, trek()); both = false; const many = fingers.size > 1; fingers.delete(e.pointerId); if (many) { pinch = null; return; } if (orbit) { orbit = null; return; } if (me.down) letGo(); if (e.pointerType === 'touch') me.over = false; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('pointerleave', () => { if (!me.down && !locked) me.over = false; });
  canvas.addEventListener('wheel', e => { e.preventDefault(); const d = e.deltaY || e.deltaX; if (locked) { if (watch && d) { watch(); me.zoom(Math.exp(d * .001)); } return; } if (!(me.onWheel && me.onWheel(d))) me.zoom(Math.exp(d * .001)); }, { passive: false }); // с Shift колесо крутит вбок
  return me;
}
