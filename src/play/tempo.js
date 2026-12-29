// Ход времени: обычный и впятеро медленнее, между ними плавный переход. Считается по шагам мира, поэтому запись повторяет его точно.
// Пока держат, медленным его делают F, Shift и кнопка под пальцем. Коротко нажали F или кнопку: надолго, до следующего нажатия. Кнопка в меню «Ещё» тоже надолго
export const SLOW = .2, RAMP = 12, TAP = 260; // во сколько раз; за сколько шагов меняется; нажатие короче этого, в миллисекундах, включает надолго
export function createTempo({ get, set }) { // get(): включено ли надолго; set(да или нет)
  const keys = new Set(); let n = 0, finger = null, hand = null; const me = { get shift() { return keys.size > 0; }, get touch() { return !!finger; }, get hand() { return !!hand; }, get part() { return n / RAMP; } }; // part: 0 обычное время, 1 медленное
  me.key = (code, down) => { if (down) keys.add(code); else keys.delete(code); };
  me.bare = () => keys.clear(); // ни один Shift не нажат, а мы ждём: отпускание потерялось
  const lift = ({ at, was }, now) => set(!was && now - at < TAP); // отпустили: коротко, значит надолго; долго или уже было надолго, значит обычное время
  me.finger = (down, now) => { if (down) { finger = { at: now, was: get() }; return; } if (!finger) return; const f = finger; finger = null; lift(f, now); };
  me.press = (down, now) => { if (down) { hand = hand || { at: now, was: get() }; return; } if (!hand) return; const h = hand; hand = null; lift(h, now); }; // клавиша F
  me.letGo = () => { keys.clear(); finger = hand = null; };
  me.step = slow => { n = slow ? Math.min(RAMP, n + 1) : Math.max(0, n - 1); return SLOW ** (n / RAMP); }; // каждый шаг мира: во сколько раз время идёт сейчас
  return me;
}
