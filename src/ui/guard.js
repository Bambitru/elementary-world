// Цифры на экране пишет только игра. Если их правят руками через инструменты браузера, возвращаем настоящие и говорим об этом.
// Сравниваем только числа: переводчик страниц меняет слова, их порядок и запятые в тысячах, и это не обман
const digits = s => (s.replace(/(\d)[\s.,'’](?=\d{3}(?!\d))/g, '$1').match(/\d+/g) || []).sort().join(' ');
export function createGuard({ find, watch, caught }) { // find(имя): кусок страницы; watch(сделать): звать, когда страница изменилась; caught(имя): поймали
  const kept = new Map(), whole = el => ({ text: digits(el.textContent), nodes: [...el.childNodes].map(n => n.cloneNode(true)) });
  const look = () => { for (const [id, was] of kept) { const el = find(id); if (!el || digits(el.textContent) === was.text) continue; el.replaceChildren(...was.nodes.map(n => n.cloneNode(true))); caught(id); } }; if (watch) watch(look);
  return { seal: id => { const el = find(id); if (el) kept.set(id, whole(el)); }, look }; // seal: игра сама написала сюда новое
}
