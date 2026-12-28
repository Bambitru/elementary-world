// Скопировать текст. Сначала по-новому, а если рамка страницы не пускает, то через выделение, как делали раньше
export async function copyText(text, doc = document) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* не пустили */ }
  const t = doc.createElement('textarea'), was = doc.activeElement; t.value = text; t.readOnly = true; t.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;font-size:16px;user-select:text;-webkit-user-select:text'; doc.body.append(t); t.select(); t.setSelectionRange(0, text.length);
  let ok = false; try { ok = doc.execCommand('copy'); } catch { /* совсем никак: строку покажем на экране */ } t.remove(); if (was && was.focus) was.focus({ preventScroll: true }); return ok;
}
