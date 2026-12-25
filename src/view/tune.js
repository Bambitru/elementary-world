// Чёткость картинки под силы видеокарты, вызывается дважды в секунду. Снижаем, только когда кадров правда мало.
// Время кадра само по себе ни о чём не говорит: видеокарта, которой некуда спешить, сама замедляется, и при 77 кадрах игра зря мутнела
const SLOW = .9, ENOUGH = .96, FREE = 4, TRY = 8, LONG = 600; // доли от цели: мало и достаточно; миллисекунд на кадр у свободной видеокарты; через сколько вызовов пробуем выше, сначала и потом

export function createTune(start) {
  let best, low, goal, sharp, bad, good, wait, since, from, cost;
  const me = { get sharp() { return sharp; }, reset(o) { ({ best, low, goal } = o); sharp = best; bad = good = 0; wait = TRY; since = 1e9; from = cost = 0; } };
  me.tick = ({ fps, ms = 0, hz = goal, top = best }) => { // hz: сколько раз в секунду обновляется экран; top: сколько точек вообще разрешено
    best = top; sharp = Math.min(sharp, best); const aim = Math.min(goal, hz), fresh = ++since < 8, poor = fps < aim * (fresh ? ENOUGH : SLOW) && (!ms || ms > FREE);
    bad = poor ? bad + 1 : 0; good = fps >= aim * ENOUGH ? good + 1 : 0; if (cost && ms && ms < cost * .6) wait = TRY; // сцена стала намного легче: можно пробовать снова
    if (from && fresh && bad >= 2) { sharp = from; from = 0; cost = ms; wait = Math.min(LONG, wait * 2); bad = good = 0; } // попробовали выше, не потянула
    else if (bad >= 3 && sharp > low) { sharp = Math.max(low, sharp * .85); bad = good = from = 0; }
    else if (good >= wait && sharp < best) { from = sharp; sharp = Math.min(best, sharp * 1.12); since = good = 0; }
    else if (from && since === 20) { from = 0; wait = TRY; }
    return sharp;
  };
  me.reset(start); return me;
}

export function createBeat(n = 90) { // частота экрана по промежуткам между кадрами браузера: короткие промежутки не врут, даже когда игра не успевает
  const gaps = []; let last = 0; return { tick(now) { const g = now - last; last = now; if (g > 2 && g < 100) { gaps.push(g); if (gaps.length > n) gaps.shift(); } }, get hz() { if (gaps.length < 20) return 60; const s = [...gaps].sort((a, b) => a - b); return 1000 / s[Math.floor(s.length * .1)]; } };
}
