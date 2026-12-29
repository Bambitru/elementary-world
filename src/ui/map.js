// Карта страны: щёлкните место или любую точку, и камера туда полетит. Рисунок карты берётся из самих блоков
import { PLACES } from '../world/places.js';
import { chartOf } from '../world/chart.js';

export function createMap(root, { onGo, onPoint }) {
  const $ = id => root.getElementById(id), me = { shown: false }, canvas = $('chart'), pins = $('pins'), list = $('list'); let land = null, W = 1, D = 1; const spots = [], names = [];
  PLACES.forEach((p, i) => {
    const pin = document.createElement('button'), row = document.createElement('button'), num = document.createElement('b'); pin.type = row.type = 'button'; pin.className = 'pin'; pin.textContent = i + 1; row.className = 'btn'; num.textContent = i + 1; names.push(() => { pin.title = p.full; pin.setAttribute('aria-label', p.full); row.replaceChildren(num, p.name); });
    const lit = on => { pin.classList.toggle('lit', on); row.classList.toggle('lit', on); }; for (const e of [pin, row]) { e.onclick = () => { onGo(p); me.toggle(false); }; e.onpointerenter = () => lit(true); e.onpointerleave = () => lit(false); } pins.append(pin); list.append(row); spots.push([p, pin]);
  });
  me.retongue = () => { for (const f of names) f(); }; me.retongue(); // подписи на нынешнем языке
  me.set = l => { // новая страна: перерисовать
    if (l === land) return; land = l; [W, , D] = l.size; const c = chartOf(l), x = canvas.getContext('2d'); canvas.width = c.w; canvas.height = c.h; x.putImageData(new ImageData(c.data, c.w, c.h), 0, 0); for (const [p, pin] of spots) { pin.style.left = p.x / W * 100 + '%'; pin.style.top = p.z / D * 100 + '%'; }
  };
  me.toggle = on => { me.shown = on ?? !me.shown; $('map').hidden = !me.shown; $('places').setAttribute('aria-expanded', me.shown); };
  me.tick = (cam, ball) => { // где мы и где шар
    if (!me.shown) return; const at = (e, x, z) => { e.style.left = x / W * 100 + '%'; e.style.top = z / D * 100 + '%'; }; at($('here'), cam.target.tx, cam.target.tz); $('here').style.transform = `translate(-50%,-50%) rotate(${-cam.target.yaw}rad)`; at($('ballAt'), ball.x, ball.z);
  };
  canvas.onclick = e => { const r = canvas.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width, z = (e.clientY - r.top) / r.height; if (me.flip) { x = 1 - x; z = 1 - z; } onPoint(x * W, z * D); me.toggle(false); };
  return me;
}
