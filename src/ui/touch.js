// Пальцы: джойстик слева катит шар или ведёт камеру над страной, кнопки справа прыгают и разгоняют, кнопка слева над инструментами замедляет время. Каждый палец живёт сам по себе
const DEAD = .16; // у самой середины джойстик молчит
export const lean = (dx, dy, R) => { // сдвиг пальца от середины → сторона и сила, от 0 до 1
  const l = Math.hypot(dx, dy) / R; if (l < DEAD) return [0, 0]; const k = Math.min(1, (l - DEAD) / (1 - DEAD)) / l / R; return [dx * k, -dy * k];
};
export function createTouch(root, { onTouch, onLeap, onHaste, onLull }) {
  const $ = id => root.getElementById(id), game = $('game'), stick = $('stick'), knob = stick.firstElementChild, me = { on: false, flip: false, stick: [0, 0], lift: 0 }; let finger = null;
  me.show = on => { if (me.on === on) return; me.on = on; game.classList.toggle('touch', on); if (!on) drop(); onTouch(on); };
  const drop = () => { finger = null; me.stick = [0, 0]; knob.style.transform = ''; };
  const pull = e => { const r = stick.getBoundingClientRect(), R = r.width * .36, s = me.flip ? -1 : 1, dx = (e.clientX - r.left - r.width / 2) * s, dy = (e.clientY - r.top - r.height / 2) * s, l = Math.hypot(dx, dy), k = Math.min(1, R / (l || 1)); me.stick = lean(dx, dy, R); knob.style.transform = `translate(${dx * k}px,${dy * k}px)`; };
  stick.addEventListener('pointerdown', e => { if (finger !== null) return; finger = e.pointerId; stick.setPointerCapture(finger); pull(e); }); stick.addEventListener('pointermove', e => { if (e.pointerId === finger) pull(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(t, e => { if (e.pointerId === finger) drop(); });
  const press = (id, down, up = () => { }) => { const b = $(id); b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); b.classList.add('held'); down(); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { if (b.classList.contains('held')) { b.classList.remove('held'); up(); } }); };
  press('leap', () => onLeap(true), () => onLeap(false)); press('haste', () => onHaste(true), () => onHaste(false)); press('lull', () => onLull(true), () => onLull(false)); press('up', () => { me.lift = 1; }, () => { me.lift = 0; }); press('down', () => { me.lift = -1; }, () => { me.lift = 0; });
  game.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') me.show(true); else if (e.pointerType === 'mouse') me.show(false); }, true); game.addEventListener('contextmenu', e => { if (e.target.tagName !== 'TEXTAREA') e.preventDefault(); }); // в поле для строки меню «Вставить» нужно
  me.actions = ({ roll, fly, jump }) => { game.classList.toggle('rolls', roll || fly); $('leap').hidden = !(roll && jump); $('haste').hidden = !roll; $('lull').hidden = roll; /* в лабиринте под рукой разгон */ $('up').hidden = $('down').hidden = !fly; }; // что сейчас умеет игрок
  return me;
}
