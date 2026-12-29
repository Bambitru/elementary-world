// События движка: их слушают звук (sound/ears.js), книга открытий (book.js) и конфетти (view/rich/effects.js).
// kick, leap, dash { power }, hit { a, b, power }, crack { kind, power, what }, change { id }, splash { power }, blast, shot, press, release, goal, burn, win, fall, oops…; у каждого есть место { x, y, z } в блоках
export function createBus() {
  const map = new Map();
  return {
    on(type, fn) { if (!map.has(type)) map.set(type, new Set()); map.get(type).add(fn); return () => map.get(type).delete(fn); },
    emit(type, data) { const s = map.get(type); if (s) for (const fn of s) fn(data); const all = map.get('*'); if (all) for (const fn of all) fn({ type, ...data }); }
  };
}
