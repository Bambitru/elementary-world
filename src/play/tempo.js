// Ход времени: обычный и впятеро медленнее, между ними плавный переход. Считается по шагам мира, поэтому запись повторяет его точно.
// Надолго медленным его делают F и кнопка в меню «Ещё», а пока держат, Shift и кнопка под пальцем. Короткое касание кнопки тоже включает надолго
export const SLOW = .2, RAMP = 12, TAP = 260; // во сколько раз; за сколько шагов меняется; касание короче этого, в миллисекундах, включает надолго
export function createTempo({ get, set }) { // get(): включено ли надолго; set(да или нет)
  const keys = new Set(); let n = 0, finger = null; const me = { get shift() { return keys.size > 0; }, get touch() { return !!finger; }, get part() { return n / RAMP; } }; // part: 0 обычное время, 1 медленное
  me.key = (code, down) => { if (down) keys.add(code); else keys.delete(code); };
  me.bare = () => keys.clear(); // ни один Shift не нажат, а мы ждём: отпускание потерялось
  me.finger = (down, now) => { if (down) { finger = { at: now, was: get() }; return; } if (!finger) return; const { at, was } = finger; finger = null; set(!was && now - at < TAP); };
  me.letGo = () => { keys.clear(); finger = null; };
  me.step = slow => { n = slow ? Math.min(RAMP, n + 1) : Math.max(0, n - 1); return SLOW ** (n / RAMP); }; // каждый шаг мира: во сколько раз время идёт сейчас
  return me;
}
