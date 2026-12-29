// Следит, успевает ли видеокарта: когда склеивать кубики раньше, а когда перейти на крупную сетку. Вызывается дважды в секунду
import { FLOOR, LIMIT } from '../config.js';

const LOW = 42, FULL = 56, HARD = 13, FREE = 3.5; // кадров в секунду: мало и достаточно; миллисекунд на кадр: видеокарта занята и почти свободна

export function createPace() {
  let slow = 0, long = 0, idle = 0, asked = false;
  return {
    tick({ fps, alive, budget, ms }) { // ms: время видеокарты на кадр, 0 если она его не сообщает
      const heavy = fps < LOW && (!ms || ms > HARD); let coarse = false; if (heavy) { slow++; long++; } else slow = long = 0; // 30 кадров при свободной видеокарте это настройка браузера, помогать нечем
      if (heavy && slow >= 3 && alive > budget * .5) { budget = Math.max(FLOOR, Math.min(budget, alive) * .85); slow = 0; } else if (fps > FULL && budget < LIMIT) budget = Math.min(LIMIT, budget * 1.02);
      if (long >= 12 && !asked) asked = coarse = true;
      idle = ms && ms < FREE && fps > FULL && alive > 1500 ? idle + 1 : 0; return { budget, coarse, roomy: idle === 20 }; // coarse: просит крупную сетку, roomy: хватит сил и на мелкую
    }
  };
}
