// Динамик: один на всю страницу. Считает волны, когда браузер свободен, и смешивает звуки обоих игроков.
// Браузер разрешает звук только после первого касания или клавиши, поэтому движок создаётся в wake()
import '../lang.js';
import { SOUNDS, sound } from './synth.js';
import { random } from '../maze/gen.js';

const VOICES = 24, LOUD = { loud: .85, soft: .3, off: 0 };
export const MODES = { loud: I18N.t('громко'), soft: I18N.t('тихо'), off: I18N.t('выключен') };
const idle = fn => typeof requestIdleCallback === 'function' ? requestIdleCallback(fn, { timeout: 400 }) : setTimeout(fn, 40);

export function createSpeaker({ Context = globalThis.AudioContext || globalThis.webkitAudioContext, mode = 'loud', later = idle } = {}) {
  let ctx = null, out = null, room = null, voices = 0; const made = new Map(), seats = new Set(), todo = [];
  const me = { mode: LOUD[mode] === undefined ? 'loud' : mode, get on() { return !!ctx && ctx.state === 'running'; }, count: { shots: 0, loops: 0 } }, kinds = name => SOUNDS[name].make.length > 2 && !SOUNDS[name].loop ? 3 : 1; // у стука три немного разные волны, у мелодий одна
  function wave(name, k) { const id = name + k; let b = made.get(id); if (!b) { const r = ctx.sampleRate / (ctx.sampleRate > 40000 ? 2 : 1), a = sound(name, r, k + 1); b = ctx.createBuffer(1, a.length, r); b.copyToChannel(a, 0); made.set(id, b); } return b; }
  function open() { // смеситель: громкость, лёгкое эхо, предел, чтобы взрыв не оглушал
    try { ctx = new Context({ latencyHint: 'interactive' }); } catch { ctx = null; Context = null; return; }
    out = ctx.createGain(); out.gain.value = LOUD[me.mode]; const cap = ctx.createDynamicsCompressor(); cap.threshold.value = -13; cap.knee.value = 10; cap.ratio.value = 9; cap.attack.value = .003; cap.release.value = .2; out.connect(cap); cap.connect(ctx.destination);
    room = ctx.createConvolver(); const n = Math.round(ctx.sampleRate * .8), b = ctx.createBuffer(2, n, ctx.sampleRate), g = ctx.createGain(); for (const c of [0, 1]) { const a = new Float32Array(n), rnd = random(77 + c); let y = 0; for (let i = 0; i < n; i++) { y += ((rnd() * 2 - 1) * Math.exp(-i / n * 6.5) - y) * .35; a[i] = y; } b.copyToChannel(a, c); } room.buffer = b; g.gain.value = .3; room.connect(g); g.connect(out);
    for (const s of seats) s.plug(); for (const name of Object.keys(SOUNDS)) for (let k = 0; k < kinds(name); k++) todo.push([name, k]); const work = () => { const q = todo.shift(); if (!q || !ctx) return; wave(...q); later(work); }; later(work);
  }
  me.wake = () => { if (me.mode === 'off' || !Context) return; if (!ctx) open(); if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') Promise.resolve(ctx.resume()).catch(() => { }); };
  me.volume = m => { me.mode = LOUD[m] === undefined ? 'loud' : m; if (m === 'off') { for (const s of seats) s.quiet(); if (ctx) Promise.resolve(ctx.suspend()).catch(() => { }); return; } me.wake(); if (ctx) out.gain.setTargetAtTime(LOUD[me.mode], ctx.currentTime, .05); };
  me.hide = on => { if (!ctx) return; if (on) Promise.resolve(ctx.suspend()).catch(() => { }); else me.wake(); }; // вкладку скрыли или вернули

  me.seat = () => { // место игрока: свои петли и свой воздух
    const loops = new Map(); let line = null, veil = null; const near = (a, b) => Math.abs(a - b) < .012 + Math.abs(b) * .02;
    const s = {
      plug() { line = ctx.createGain(); veil = ctx.createBiquadFilter(); veil.type = 'lowpass'; veil.frequency.value = 20000; line.connect(veil); veil.connect(out); veil.connect(room); },
      play(name, { gain, pan, rate }) {
        if (!me.on || me.mode === 'off' || voices >= VOICES) return; const n = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); n.buffer = wave(name, Math.floor(Math.random() * kinds(name))); n.playbackRate.value = rate; g.gain.value = gain; p.pan.value = pan; n.connect(g); g.connect(p); p.connect(line); voices++; me.count.shots++;
        n.onended = () => { voices--; n.disconnect(); g.disconnect(); p.disconnect(); }; n.start();
      },
      loop(id, name, { gain, pan, rate }) {
        let l = loops.get(id); if (!l) { if (!(gain > .004) || !me.on || me.mode === 'off') return; const n = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); n.buffer = wave(name, 0); n.loop = true; g.gain.value = 0; n.connect(g); g.connect(p); p.connect(line); n.start(0, Math.random() * SOUNDS[name].sec); l = { n, g, p, was: [0, 9, 9] }; loops.set(id, l); me.count.loops++; }
        const t = ctx.currentTime; if (!(gain > .004)) { l.g.gain.setTargetAtTime(0, t, .04); l.n.stop(t + .3); loops.delete(id); return; }
        const w = l.was; if (!near(gain, w[0])) l.g.gain.setTargetAtTime(w[0] = gain, t, .035); if (!near(pan, w[1])) l.p.pan.setTargetAtTime(w[1] = pan, t, .05); if (!near(rate, w[2])) l.n.playbackRate.setTargetAtTime(w[2] = rate, t, .05);
      },
      air(k) { if (!veil || s.thick === k) return; s.thick = k; veil.frequency.setTargetAtTime(k >= 1 ? 20000 : 400 + 5000 * k * k, ctx.currentTime, .3); }, // на Луне звук глухой
      quiet() { for (const l of loops.values()) l.n.stop(); loops.clear(); }, leave() { s.quiet(); seats.delete(s); }
    };
    seats.add(s); if (ctx) s.plug(); return s;
  };
  return me;
}
