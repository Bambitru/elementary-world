// Стол: одна игра на весь экран или две рядом. Второе место живёт в своём теневом дереве, поэтому одинаковые имена и стили не путаются
const MARKUP = document.getElementById('game').innerHTML, STYLE = document.getElementById('style').textContent; // чистая разметка, пока в ней ничего не меняли
export function createTable() {
  const box = document.getElementById('table'); let half = null;
  const me = {
    flipped: false,
    open() { half = document.createElement('div'); half.className = 'half'; const root = half.attachShadow({ mode: 'open' }); root.innerHTML = `<style>${STYLE}</style><div id="game">${MARKUP}</div>`; box.append(half); box.classList.add('two'); half.classList.toggle('flip', me.flipped); return root; },
    close() { if (half) half.remove(); half = null; box.classList.remove('two'); },
    flip(on = !me.flipped) { me.flipped = on; if (half) half.classList.toggle('flip', on); }, // игроки сидят друг напротив друга: вторая половина вверх ногами
    active() { let a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a === half ? null : a; } // на какой кнопке сейчас клавиатура
  };
  return me;
}
