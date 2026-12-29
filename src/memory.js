// Память игры: localStorage и запасная копия в IndexedDB. У страниц, открытых с диска, Chrome после перезагрузки
// иногда показывает пустой localStorage, и рекорды пропадали бы. Поэтому пишем в оба места, а при запуске складываем
export const shelf = (name = 'elementary-world') => { // IndexedDB как ящик: ключ и запись { v: текст, t: когда }
  let db = null; const base = () => db ||= new Promise((ok, no) => { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore('memory'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); });
  const ask = q => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
  return {
    read: async keys => { const s = (await base()).transaction('memory').objectStore('memory'); return Object.fromEntries(await Promise.all(keys.map(async k => [k, await ask(s.get(k))]))); },
    write: async (k, change) => { const t = (await base()).transaction('memory', 'readwrite'), s = t.objectStore('memory'), q = s.get(k); q.onsuccess = () => s.put(change(q.result), k); return new Promise((ok, no) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error); }); }
  };
};

// Большие записи, например страна с постройками: только в базе, localStorage для них мал
// get: null, если записи нет, и undefined, если база не ответила: тогда она, может быть, цела, и забывать о ней нельзя
export function openVault({ base = shelf(), wait = 2500 } = {}) {
  return { set: (k, v) => base.write(k, () => v), async get(k, most = wait) { let timer; const all = await Promise.race([base.read([k]), new Promise(ok => { timer = setTimeout(ok, most, null); })]).catch(() => null); clearTimeout(timer); return all ? all[k] || null : undefined; } };
}

// keys: { ключ: как сложить две записи, новую и старую }, null: побеждает новая
export async function openMemory(keys, { local = () => localStorage, base = shelf(), wait = 2500 } = {}) {
  const data = {}, near = k => { try { const v = local().getItem(k); return v === null ? null : { v, t: +local().getItem(k + '-t') || 0 }; } catch { return null; } };
  const join = (k, a, b) => { if (!a || !b) return a || b || null; const [n, o] = a.t >= b.t ? [a, b] : [b, a]; return keys[k] ? { v: keys[k](n.v, o.v), t: n.t } : n; };
  const keep = (k, r) => { data[k] = r; try { local().setItem(k, r.v); local().setItem(k + '-t', r.t); } catch { /* закрыто: остаётся база */ } return base.write(k, old => join(k, r, old)).catch(() => { }); };
  let timer; const far = await Promise.race([base.read(Object.keys(keys)), new Promise(ok => { timer = setTimeout(ok, wait, null); })]).catch(() => null); clearTimeout(timer);
  const probe = () => { try { const l = local(), k = 'проба'; l.setItem(k, '1'); const ok = l.getItem(k) === '1'; l.removeItem(k); return ok; } catch { return false; } }, lasting = !!far || probe(); // есть ли где помнить после перезапуска
  for (const k in keys) { const a = near(k), b = far && far[k], r = join(k, a, b); if (r && !(a && b && a.v === r.v && b.v === r.v)) keep(k, r); else data[k] = r; }
  return { lasting, get: k => data[k] ? data[k].v : null, set: (k, v) => keep(k, { v, t: Date.now() }) };
}
