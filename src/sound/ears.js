// Уши одного игрока: слушают события игры и ответ видеокарты и решают, что, где и как громко звучит. Сам звук делает speaker.js
import { T } from '../stages/blocks.js';
import { P, PAINT } from '../world/paint.js';
import { clamp, dot } from '../math.js';

const THING = { ball: 'ball', stone: 'stone', crate: 'wood', ice: 'ice', iron: 'iron', gate: 'iron', plate: 'press', lift: 'iron', blade: 'wood', domino: 'domino', barrel: 'barrel', sponge: 'ground' };
const STYLE = { plain: 'stone', noise: 'ground', brick: 'stone', tile: 'stone', plank: 'wood', log: 'wood', slab: 'stone', lines: 'ground', metal: 'iron', glow: 'glass', leaf: 'ground', water: 'sand', ice: 'ice', sand: 'sand', rock: 'stone' };
const BLOCK = { [T.GRASS]: 'ground', [T.DIRT]: 'ground', [T.STONE]: 'stone', [T.MAGMA]: 'stone', [T.SANDSTONE]: 'stone', [T.PAD]: 'stone', [T.TRUNK]: 'wood', [T.LEAF]: 'ground', [T.SNOW]: 'snow', [T.ASH]: 'sand', [T.FROST]: 'ice', [T.SPRUCE]: 'ground', [T.GLASS]: 'glass', [T.METAL]: 'iron', [T.DUNE]: 'sand', [T.PLANK]: 'wood', ...Object.fromEntries(PAINT.map(p => [p.id, STYLE[p.style] || 'stone'])), [P.BIRCH]: 'wood', [P.FIRN]: 'snow', [P.LUNAR]: 'sand', [P.GEYSERITE]: 'stone', [P.VENT]: 'stone' };
export const soundOf = what => typeof what === 'string' ? THING[what] || 'stone' : BLOCK[what] || 'ground'; // предмет по имени или блок земли по номеру
const ROLLS = { ground: 'roll', sand: 'roll', snow: 'roll', ice: 'slide', stone: 'rattle', wood: 'rattle', iron: 'rattle', glass: 'rattle' };
const FLOWS = { water: ['water', 5, .95], lava: ['lava', 14, .9], steam: ['steam', 4, .5], fire: ['fire', 3, .9], sand: ['grains', 6, .6] }; // вещество: какая петля, сколько блоков звучит на две трети громкости, предел
const NEAR = 15, FAR = 17, GAP = .055, ASIDE = [[0, -.2, 0], [.2, 0, 0], [-.2, 0, 0], [0, 0, .2], [0, 0, -.2], [0, .2, 0]]; // ближе NEAR блоков звук в полную силу; одинаковые удары не чаще GAP секунд

export function createEars({ bus, speaker, at, side = 0 }) { // speaker: { play(имя, { gain, pan, rate }), loop(место, имя, { gain, pan, rate }), air(k) }; at(x, y, z): какой там блок; side: вдвоём первый слышен слева, второй справа
  let now = null, clock = 0; const last = new Map(), loud = new Map();
  const place = p => { const d = [p.x - now.eye[0], p.y - now.eye[1], p.z - now.eye[2]], l = Math.hypot(...d), s = clamp(dot(d, now.right) / Math.max(l, 7), -1, 1); return { near: (1 + (Math.max(0, l - NEAR) / FAR) ** 2) ** -.8, pan: clamp(me.side ? me.side * .7 + s * .3 : s * .8, -1, 1) }; };
  function play(name, p, gain, { rate = 1, vary = .06, gap = GAP } = {}) { // одинаковые звуки в один миг сливаются, но сильный пробивается
    if (!now || now.quiet) return; const { near, pan } = p ? place(p) : { near: 1, pan: me.side * .7 }, g = clamp(gain * near, 0, 1), was = last.get(name); if (g < .012 || was && clock - was.at < gap && g < was.g * 1.7) return;
    last.set(name, { at: clock, g }); speaker.play(name, { gain: g, pan, rate: rate * (1 + (Math.random() - .5) * 2 * vary) * (1 - .45 * (now.slow || 0)) });
  }
  function hold(name, p, want, rate = 1, ease = .11, sound = name) { // длящийся звук: громкость плывёт, а не прыгает. sound: какой петлёй звучит
    const was = loud.get(name) || 0, k = 1 - Math.exp(-now.seconds / (want > was ? ease : ease * 2.2)); let g = was + (want - was) * k; if (g < .004 && want <= was) g = 0; if (!g && !was) return; loud.set(name, g); const { near, pan } = p ? place(p) : { near: 1, pan: me.side * .7 }; speaker.loop(name, sound, { gain: g * near, pan, rate: rate * (1 - .45 * (now.slow || 0)) });
  }
  const hush = () => { for (const [name, g] of loud) if (g) { loud.set(name, 0); speaker.loop(name, name, { gain: 0, pan: 0, rate: 1 }); } };
  const under = e => { for (const [a, b, c] of ASIDE) { const t = at(e.x + a, e.y + b, e.z + c); if (t) return t; } return T.GRASS; };

  const HEAR = {
    hit(e) { // звучат оба: то, что ударило, громче того, обо что ударило
      const s = clamp((e.power - 1.2) / 9, 0, 1) ** .75, land = e.a === 'ground' ? e.b : e.b === 'ground' ? e.a : null, rate = 1.06 - s * .12; if (land) { play(soundOf(land), e, s, { rate }); play(soundOf(under(e)), e, s * .6, { rate }); } else { play(soundOf(e.a), e, s * .85, { rate }); play(soundOf(e.b), e, s * .8, { rate: rate * .94 }); }
    },
    kick: e => play('ball', e, .35 + clamp(e.power / 14, 0, .5), { rate: 1.1 }), leap: e => play('jump', e, .45), spring: e => play('spring', e, .8), swift: e => play('dash', e, .65, { rate: 1.35 }), hunt: e => play('crack', e, .8), dash: e => play('dash', e, .8),
    crack: e => { const s = e.what === undefined ? 'stone' : soundOf(e.what); play(s === 'ice' || s === 'glass' ? 'shatter' : s === 'wood' ? 'wood' : s === 'snow' || s === 'sand' || s === 'ground' ? s : 'crack', e, clamp(.45 + Math.sqrt(e.power) * .05, .3, .95), { gap: .12 }); },
    splash: e => play('splash', e, clamp(.34 * Math.log10(1 + e.power / 10), .06, .9), { rate: clamp(1.4 - .16 * Math.log10(1 + e.power), .75, 1.35), gap: .16 }),
    burn: e => play('quench', e, .8), quench: e => play('quench', e, clamp(e.power || .5, .1, .8), { gap: .5, vary: .12 }), blast: e => play('blast', e, clamp(.55 + (e.power || 9) * .05, .5, 1), { gap: .03 }), shot: e => play('shot', e, .9), zap: e => play('zap', e, clamp(e.power || .6, .1, .9), { gap: .12 }),
    press: e => play('press', e, .75), shield: e => play('press', e, .25 + .3 * e.power, { gap: .12 }), release: e => play('release', e, .6), goal: e => play(e.small ? 'gem' : 'found', e, .8), win: e => play('win', e, .95, { vary: 0 }), page: () => play('page', null, .75, { vary: 0 }), fall: e => play('fall', e, .8, { gap: .25 }), oops: () => play('oops', null, .7, { vary: 0 }), creak: e => play('creak', e, clamp(e.power || .4, .05, .7), { gap: .1, vary: .1 }), tick: () => play('tick', null, .8, { vary: 0 }), go: () => play('go', null, .8, { vary: 0 }), drop: e => play('drop', e, .5, { vary: .2 }), gearon: e => play('press', e, .5, { rate: .8 }), gearoff: e => play('release', e, .45, { rate: .8 }), dress: () => play('page', null, .5)
  };
  const off = Object.entries(HEAR).map(([type, fn]) => bus.on(type, fn));

  const me = { side, get loud() { return Object.fromEntries([...loud].filter(([, g]) => g)); } };
  // Каждый кадр: { seconds, eye, right, quiet, slow: 0 обычное время, 1 медленное, thin, ball { x, y, z, v, on: блок под шаром }, matter { water: { n блоков, x, y, z } … }, tool { id, x, y, z }, gate { v, x, y, z }, hum и rumble { n, x, y, z }, wind, rewind }
  me.hear = s => {
    now = s; if (s.quiet) return hush(); clock += s.seconds; speaker.air(s.thin ? .3 : 1); const b = s.ball, m = s.matter || {}, tool = s.tool || {};
    for (const [key, [name, half, top]] of Object.entries(FLOWS)) { const q = m[key], n = q ? q.n : 0, own = key === 'fire' && tool.id === 'fire' ? .42 : 0; if (name !== 'grains' || !s.rewind) hold(name, own && !(n > .2) ? tool : q, s.rewind ? 0 : Math.max(own, n > .004 ? top * (1 - Math.exp(-((n / half) ** .75))) : 0), 1, .14); }
    hold('frost', tool, tool.id === 'cold' ? .75 : 0); const way = b.on && b.v > .25 && !s.rewind ? ROLLS[soundOf(b.on)] : ''; for (const name of ['roll', 'rattle', 'slide']) hold(name, b, way === name ? clamp((b.v - .2) / 8, 0, 1) ** .7 * .62 : 0, .72 + Math.min(b.v, 14) * .055, .06);
    hold('grind', s.gate, s.gate && s.gate.v > .02 && !s.rewind ? .3 + .4 * clamp(s.gate.v, 0, 1) : 0); hold('rumble', s.rumble, s.rumble && !s.rewind ? .35 + .55 * clamp(s.rumble.n, 0, 1) : 0, .9 + .25 * clamp(s.rumble ? s.rumble.n : 0, 0, 1)); const h = s.hum && s.hum.n > .02 ? s.hum : tool.id === 'spark' ? { ...tool, n: 2 } : null; hold('hum', h, h && !s.rewind ? .1 + .34 * (1 - Math.exp(-h.n / 5)) : 0); hold('wind', null, clamp(s.wind || 0, 0, 1) * .8, .85 + clamp(s.wind || 0, 0, 1) * .4, .35); hold('rewind', null, s.rewind ? .5 : 0, 1, .05);
    const g = s.gear && !s.rewind ? s.gear : {}, best = list => (list || []).filter(Boolean).map(q => ({ x: q.at[0], y: q.at[1], z: q.at[2], k: q.k })).sort((a, b) => b.k * place(b).near - a.k * place(a).near)[0], fan = best([g.wind, ...(g.fans || [])]), pump = best(g.pumps), pole = best(g.magnets); hold('breeze', fan, fan ? .55 * fan.k : 0, 1.15, .22, 'wind'); hold('pump', pump, pump ? .34 * pump.k : 0, .6, .2, 'hum'); hold('pole', pole, pole ? .3 * pole.k : 0, 1.6, .1, 'hum'); // приборы: ближний громче
  };
  me.hush = hush; me.leave = () => { hush(); now = null; for (const f of off) f(); };
  return me;
}
