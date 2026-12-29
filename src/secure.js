// Видеокарту браузер даёт только защищённым страницам: https, файл на диске, свой компьютер. Игру на сайте часто открывают по http: тогда переходим на https сами, если он там есть
export async function toSecure(win = window, { limit = 4000 } = {}) { // ok: переходить незачем; moved: уходим на https; stuck: не вышло, объяснит окно сбоя
  const at = win.location; if (win.isSecureContext !== false || at.protocol !== 'http:') return 'ok'; if (at.port) return 'stuck'; // свой порт это чей-то опыт, а не сайт
  const to = 'https:' + at.href.slice(5), MARK = 'elementary-world-https'; try { if (win.sessionStorage.getItem(MARK)) return 'stuck'; win.sessionStorage.setItem(MARK, '1'); } catch { return 'stuck'; } // один раз: сайт мог вернуть нас обратно
  let t; const late = new Promise((_, no) => { t = setTimeout(() => no(new Error('https молчит')), limit); }); try { await Promise.race([win.fetch(to, { mode: 'no-cors', method: 'HEAD', cache: 'no-store' }), late]); } catch { return 'stuck'; } finally { clearTimeout(t); }
  at.replace(to); return 'moved';
}
