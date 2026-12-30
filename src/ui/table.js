// Стол: одна игра на весь экран или две рядом. Второе место живёт в своём теневом дереве, поэтому одинаковые имена и стили не путаются
import '../lang.js';
const STYLE = document.getElementById('style').textContent;
export function createTable() {
  const box = document.getElementById('table'); let half = null;
  const me = {
    flipped: false,
    open() { half = document.createElement('div'); half.className = 'half'; const root = half.attachShadow({ mode: 'open' }); root.innerHTML = `<style>${STYLE}</style><div id="game">${I18N.markup}</div>`; I18N.dom(root); /* разметка русская, слова сразу на нынешнем языке */ box.append(half); box.classList.add('two'); me.flip(me.flipped); return root; },
    close() { if (half) half.remove(); half = null; box.classList.remove('two', 'face'); },
    flip(on = !me.flipped) { me.flipped = on; if (half) { half.classList.toggle('flip', on); box.classList.toggle('face', on); } }, // игроки сидят друг напротив друга: вторая половина вверх ногами, а на вертикальном экране ещё и сверху, ближе к своему игроку
    active() { let a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a === half ? null : a; } // на какой кнопке сейчас клавиатура
  };
  return me;
}
