// Звук удара: у каждого шара свой голос. Всё синтезируется, файлов нет
const VOICE = { classic: [190, .12, .25], football: [150, .1, .5], basketball: [105, .2, .35], jumper: [420, .14, .05], bowling: [62, .3, .6], beach: [240, .16, .12], jelly: [130, .28, .02] }; // высота, длина, доля шума
export function createSound() {
  let ctx = null, hiss = null, last = 0; const me = { on: true };
  const wake = () => { if (!ctx) { ctx = new AudioContext(); hiss = ctx.createBuffer(1, ctx.sampleRate * .3, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (ctx.state === 'suspended') ctx.resume(); };
  const tone = (f0, f1, sec, vol, type = 'sine', wait = 0) => { const t = ctx.currentTime + wait, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + sec); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.001, t + sec); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + sec + .02); };
  me.wake = wake; const can = () => me.on && ctx && ctx.state === 'running';
  me.hit = (id, power, kind) => { if (!can() || power < 1 || ctx.currentTime - last < .03) return; last = ctx.currentTime; const [f, sec, noise] = VOICE[id], v = Math.min(.5, power * .04); if (kind === 'jump') tone(180, 620, .3, .25); if (kind === 'bump') tone(700, 500, .12, .18, 'square'); if (id === 'jelly') tone(f, f * 2.4, sec, v); else tone(f * 1.7, f * .8, sec, v); if (noise) { const s = ctx.createBufferSource(), g = ctx.createGain(), l = ctx.createBiquadFilter(); s.buffer = hiss; l.type = 'lowpass'; l.frequency.value = f * 9; g.gain.setValueAtTime(v * noise, ctx.currentTime); g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + .07); s.connect(l).connect(g).connect(ctx.destination); s.start(); s.stop(ctx.currentTime + .08); } };
  me.win = () => { if (can()) [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .22, .16, 'triangle', i * .09)); }; me.pin = () => { if (can()) tone(900, 600, .06, .12, 'triangle'); };
  return me;
}
