import test from 'node:test';
import assert from 'node:assert/strict';
import { createSpeaker } from '../../src/sound/speaker.js';

function fake() { // звуковой движок браузера, который только запоминает
  const log = { made: 0, started: [], stopped: 0, resumed: 0, suspended: 0, params: 0 };
  const param = v => ({ value: v, setTargetAtTime(x) { this.value = x; log.params++; }, setValueAtTime(x) { this.value = x; }, cancelScheduledValues() { } }), node = more => ({ connect(n) { return n; }, disconnect() { }, ...more });
  class Context {
    constructor() { log.made++; log.ctx = this; this.state = 'suspended'; this.currentTime = 0; this.sampleRate = 8000; this.destination = node(); }
    resume() { log.resumed++; this.state = 'running'; return Promise.resolve(); } suspend() { log.suspended++; this.state = 'suspended'; return Promise.resolve(); }
    createGain() { const g = node({ gain: param(1) }); log.last = g; return g; } createDynamicsCompressor() { return node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }); } createBiquadFilter() { return log.filter = node({ frequency: param(0), Q: param(0) }); } createStereoPanner() { return node({ pan: param(0) }); } createConvolver() { return node({}); }
    createBuffer(c, n) { return { n, copyToChannel() { } }; } createBufferSource() { const s = node({ playbackRate: param(1), start() { log.started.push(s); }, stop() { log.stopped++; s.done = true; if (s.onended) s.onended(); } }); return s; }
  }
  return { log, Context };
}
const make = (more = {}) => { const { log, Context } = fake(), jobs = [], speaker = createSpeaker({ Context, later: fn => jobs.push(fn), ...more }); return { log, speaker, jobs, seat: speaker.seat() }; };

test('до первого касания звука нет и движок не создаётся', () => { const { log, speaker, seat } = make(); seat.play('wood', { gain: 1, pan: 0, rate: 1 }); seat.loop('water', 'water', { gain: 1, pan: 0, rate: 1 }); assert.equal(log.made, 0); assert.equal(speaker.on, false); });
test('после касания звучит; второй раз движок не создаётся', () => { const { log, speaker, seat } = make(); speaker.wake(); speaker.wake(); assert.equal(log.made, 1); seat.play('wood', { gain: .5, pan: -.4, rate: 1.1 }); assert.equal(log.started.length, 1); assert.equal(log.started[0].playbackRate.value, 1.1); });
test('петля начинается один раз, меняет громкость и умолкает, когда не нужна', () => { const { log, speaker, seat } = make(); speaker.wake(); for (let i = 0; i < 5; i++) seat.loop('water', 'water', { gain: .5, pan: 0, rate: 1 }); assert.equal(log.started.length, 1); assert.equal(log.started[0].loop, true); seat.loop('water', 'water', { gain: 0, pan: 0, rate: 1 }); assert.equal(log.stopped, 1); seat.loop('water', 'water', { gain: .3, pan: 0, rate: 1 }); assert.equal(log.started.length, 2); });
test('без перемен браузер не дёргаем', () => { const { log, speaker, seat } = make(); speaker.wake(); seat.loop('water', 'water', { gain: .5, pan: 0, rate: 1 }); const n = log.params; for (let i = 0; i < 50; i++) seat.loop('water', 'water', { gain: .5001, pan: 0, rate: 1 }); assert.equal(log.params, n); });
test('голосов не больше двух дюжин', () => { const { log, speaker, seat } = make(); speaker.wake(); for (let i = 0; i < 80; i++) seat.play('wood', { gain: 1, pan: 0, rate: 1 }); assert.equal(log.started.length, 24); log.started.forEach(s => s.onended()); seat.play('wood', { gain: 1, pan: 0, rate: 1 }); assert.equal(log.started.length, 25); });
test('выключатель: выключен, тихо, громко', () => { const { log, speaker, seat } = make({ mode: 'off' }); speaker.wake(); assert.equal(log.made, 0); speaker.volume('soft'); assert.equal(log.made, 1); seat.play('wood', { gain: 1, pan: 0, rate: 1 }); assert.equal(log.started.length, 1); speaker.volume('off'); seat.play('wood', { gain: 1, pan: 0, rate: 1 }); assert.equal(log.started.length, 1); assert.equal(speaker.mode, 'off'); });
test('игрок ушёл: его петли остановлены, чужие звучат', () => { const { log, speaker, seat } = make(), other = speaker.seat(); speaker.wake(); seat.loop('water', 'water', { gain: 1, pan: 0, rate: 1 }); other.loop('lava', 'lava', { gain: 1, pan: 0, rate: 1 }); seat.leave(); assert.equal(log.stopped, 1); });
test('нет звука в браузере: игра работает молча', () => { const s = createSpeaker({ Context: undefined, later() { } }), seat = s.seat(); s.wake(); s.volume('loud'); seat.play('wood', { gain: 1, pan: 0, rate: 1 }); seat.air(.3); seat.leave(); assert.equal(s.on, false); const bad = createSpeaker({ Context: class { constructor() { throw new Error('нет'); } }, later() { } }); bad.wake(); assert.equal(bad.on, false); });
test('скрытая вкладка: движок спит, вернулись: проснулся', () => { const { log, speaker } = make(); speaker.hide(true); assert.equal(log.made, 0); speaker.wake(); speaker.hide(true); assert.equal(log.suspended, 1); speaker.hide(false); assert.equal(speaker.on, true); });
