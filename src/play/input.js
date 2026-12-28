// Мышь, пальцы и клавиши. Левая кнопка и один палец это рука, правая кнопка мимо острова и два пальца его вращают.
// Правая кнопка над островом это та же рука вполсилы, если у инструмента есть половина: решает игра, см. light. Пальцем вполсилы, пока включено thrift
export function createInput(canvas, camera) {
  let locked = false; const me = { x: 0, y: 0, down: false, up: false, start: false, over: false, touch: false, half: false, right: false, thrift: false, light: null, flip: false, shiftTurns: true, onWheel: null, turn: (dx, dy) => camera.turn(dx, dy), zoom: k => camera.zoom(k) }, fingers = new Map(); let pinch = null, orbit = null;
  const place = e => { const r = canvas.getBoundingClientRect(); const s = me.flip ? -1 : 1; me.x = ((e.clientX - r.left) / r.width * 2 - 1) * s; me.y = (1 - (e.clientY - r.top) / r.height * 2) * s; me.over = true; }, side = () => me.flip ? -1 : 1;
  me.used = () => { me.start = false; me.up = false; }; me.release = () => { me.down = me.start = me.up = me.half = me.right = false; };
  me.lock = on => { locked = on; fingers.clear(); pinch = orbit = null; me.release(); if (!on) me.over = false; }; // показ: курсор ведёт робот, рука игрока не мешает
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    if (locked) return; canvas.setPointerCapture(e.pointerId); me.touch = e.pointerType === 'touch';
    if (me.touch) { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size > 1) { me.release(); pinch = null; return; } }
    place(e); const second = e.button === 2 || e.button === 0 && !!e.ctrlKey; /* на Mac это тоже правая кнопка */ me.right = second && !!me.light && me.light(); if (e.button === 1 || second && !me.right || (e.button === 0 && e.shiftKey && me.shiftTurns)) { orbit = [e.clientX, e.clientY]; return; }
    me.half = me.right || me.touch && me.thrift; me.down = true; me.start = true;
  });
  canvas.addEventListener('pointermove', e => {
    if (locked) return;
    if (fingers.has(e.pointerId)) {
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size > 1) { const [p, q] = [...fingers.values()], g = { x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, d: Math.hypot(p[0] - q[0], p[1] - q[1]) }; if (pinch) { me.turn((g.x - pinch.x) * side(), (g.y - pinch.y) * side()); me.zoom(pinch.d / Math.max(g.d, 1)); } pinch = g; return; }
    }
    if (orbit) { me.turn((e.clientX - orbit[0]) * side(), (e.clientY - orbit[1]) * side()); orbit = [e.clientX, e.clientY]; return; } place(e);
  });
  const end = e => { if (locked) return; const many = fingers.size > 1; fingers.delete(e.pointerId); if (many) { pinch = null; return; } if (orbit) { orbit = null; return; } if (me.down) { me.down = false; me.up = true; } if (e.pointerType === 'touch') me.over = false; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('pointerleave', () => { if (!me.down && !locked) me.over = false; });
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (locked) return; const d = e.deltaY || e.deltaX; if (!(me.onWheel && me.onWheel(d))) me.zoom(Math.exp(d * .001)); }, { passive: false }); // с Shift колесо крутит вбок
  return me;
}
