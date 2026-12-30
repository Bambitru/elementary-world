// Мышь, пальцы и клавиши. Левая кнопка и один палец это рука, правая кнопка мимо острова и два пальца его вращают.
// Правая кнопка над островом это та же рука вполсилы, обе кнопки сразу втрое сильнее. Можно ли это сейчас, решает игра: light и strong.
// Пальцем сила та, что включена на инструменте: mode
export function createInput(canvas, camera) {
  let locked = false, watch = null /* в показе записи зритель крутит камеру: кому об этом сказать */; const eyes = new Map(); const me = { x: 0, y: 0, down: false, up: false, start: false, over: false, touch: false, force: 1, right: false, mode: 1, finish: false /* толкнуть шар к финишу */, light: null, strong: null, flip: false, onBare: null /* мышь видит, что Shift не нажат */, onWheel: null, turn: (dx, dy) => camera.turn(dx, dy), zoom: k => camera.zoom(k) }, fingers = new Map(); let aside = null /* палец, который толкнул шар, пока первый занят делом */, pinch = null, orbit = null, both = false; // orbit: [x, y, правой ли кнопкой]
  const place = e => { const r = canvas.getBoundingClientRect(); const s = me.flip ? -1 : 1; me.x = ((e.clientX - r.left) / r.width * 2 - 1) * s; me.y = (1 - (e.clientY - r.top) / r.height * 2) * s; me.over = true; }, side = () => me.flip ? -1 : 1, light = () => !!me.light && me.light(), strong = () => !!me.strong && me.strong();
  me.used = () => { me.start = me.up = me.finish = false; }; me.release = () => { me.down = me.start = me.up = me.right = me.finish = false; me.force = 1; };
  me.lock = (on, onLook = null) => { locked = on; watch = on ? onLook : null; eyes.clear(); fingers.clear(); aside = null; pinch = orbit = null; both = false; me.release(); if (!on) me.over = false; }; // показ: курсор ведёт робот, рука игрока не мешает
  const press = () => { me.down = me.start = true; }, letGo = () => { me.down = false; me.up = true; };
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
  canvas.addEventListener('pointerdown', e => {
    if (locked) { if (watch && eyes.size < 2) { canvas.setPointerCapture(e.pointerId); eyes.set(e.pointerId, [e.clientX, e.clientY, false]); } return; } canvas.setPointerCapture(e.pointerId); me.touch = e.pointerType === 'touch'; both = false;
    if (me.touch && aside === null && fingers.size === 1 && me.down && me.second && me.second(e)) { aside = e.pointerId; return; } if (me.touch) { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size > 1) { me.release(); pinch = null; return; } }
    place(e); const second = e.button === 2 || e.button === 0 && !!e.ctrlKey; /* на Mac это тоже правая кнопка */ me.right = second && light(); if (e.button === 1 || second && !me.right) { orbit = [e.clientX, e.clientY, second]; return; }
    me.force = me.right ? .5 : me.mode; press();
  });
  canvas.addEventListener('pointermove', e => {
    if (me.onBare && !e.shiftKey) me.onBare(); if (watch) return look(e); if (locked || e.pointerId === aside) return; chord(e);
    if (fingers.has(e.pointerId)) {
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size > 1) { const [p, q] = [...fingers.values()], g = { x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, d: Math.hypot(p[0] - q[0], p[1] - q[1]) }; if (pinch) { me.turn((g.x - pinch.x) * side(), (g.y - pinch.y) * side()); me.zoom(pinch.d / Math.max(g.d, 1)); } pinch = g; return; }
    }
    if (orbit) { const [x, y, by] = orbit; orbit = [e.clientX, e.clientY, by]; if (e.clientX !== x || e.clientY !== y) me.turn((e.clientX - x) * side(), (e.clientY - y) * side()); return; } place(e);
  });
  const end = e => { eyes.delete(e.pointerId); if (e.pointerId === aside) { aside = null; return; } if (locked) return; both = false; const many = fingers.size > 1; fingers.delete(e.pointerId); if (many) { pinch = null; return; } if (orbit) { orbit = null; return; } if (me.down) letGo(); if (e.pointerType === 'touch') me.over = false; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('pointerleave', () => { if (!me.down && !locked) me.over = false; });
  canvas.addEventListener('wheel', e => { e.preventDefault(); const d = e.deltaY || e.deltaX; if (locked) { if (watch && d) { watch(); me.zoom(Math.exp(d * .001)); } return; } if (!(me.onWheel && me.onWheel(d))) me.zoom(Math.exp(d * .001)); }, { passive: false }); // с Shift колесо крутит вбок
  return me;
}
