// Перемотка времени: лента снимков мира. Вместе с веществами и предметами возвращается и счёт
import { DT } from '../config.js';

export function createRewind({ matter, bodies, meta, snap: { every, count } }) {
  const tape = [], me = { active: false, get length() { return tape.length; } }; let step = 0, next = 0, pos = 0, held = 0, at = -1;
  const gap = every * DT; // секунд между снимками
  function record() {
    if (!matter.canSnap()) { tape.length = 0; return; } // сцена не помещается в снимок: лучше без перемотки, чем с пропажей кубиков
    if (tape.length === count) tape.shift(); const slot = next; next = (next + 1) % count; matter.snap(slot); tape.push({ slot, org: [...matter.origin], bodies: bodies.save(), meta: meta.get() });
  }
  me.tick = () => { if (++step % every === 0) record(); };
  me.clear = () => { tape.length = 0; step = 0; me.active = false; at = -1; };
  function show(k) { // мир становится снимком k, на экране он плавно переходит в k + 1
    if (k === at) return; at = k; const a = tape[k], b = tape[Math.min(k + 1, tape.length - 1)]; matter.restore(a.slot, b.slot, a.org, b.org); bodies.load(a.bodies, b.bodies); meta.set(a.meta);
  }
  me.find = (ok, seconds) => { for (let k = tape.length - 1 - Math.ceil(seconds / gap); k >= 0; k--) if (ok(tape[k].meta)) return k; return -1; }; // последний подходящий снимок не ближе стольких секунд
  me.back = (dt, aim) => { // держим кнопку: null, если перематывать нечего; aim: до какого снимка, тогда лента идёт быстрее
    if (!me.active) { if (!tape.length) return null; record(); if (tape.length < 2) return null; me.active = true; held = 0; pos = tape.length - 1; at = -1; }
    held += dt; pos = Math.max(aim ?? 0, pos - dt * (aim === undefined ? Math.min(3, 1 + held) : 1.7) / gap); const k = Math.min(tape.length - 2, Math.floor(pos)); show(k);
    return { mix: pos - k, left: pos * gap, done: aim !== undefined && pos <= aim };
  };
  me.release = () => { if (!me.active) return; me.active = false; const a = tape[at]; matter.restore(a.slot, a.slot, a.org); bodies.load(a.bodies); meta.set(a.meta); tape.length = at + 1; next = (a.slot + 1) % count; step = 0; at = -1; };
  return me;
}
