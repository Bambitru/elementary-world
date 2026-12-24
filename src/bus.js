// События движка. Сейчас их никто не слушает: сюда подключатся звуки.
// kick { power }, hit { a, b, power }, crack { kind, power }, splash { power }, burn {}, win {}; у каждого есть место { x, y, z } в блоках
export function createBus() {
  const map = new Map();
  return {
    on(type, fn) { if (!map.has(type)) map.set(type, new Set()); map.get(type).add(fn); return () => map.get(type).delete(fn); },
    emit(type, data) { const s = map.get(type); if (s) for (const fn of s) fn(data); const all = map.get('*'); if (all) for (const fn of all) fn({ type, ...data }); }
  };
}
