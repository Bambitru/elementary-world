// Запуск с запасными попытками. Драйвер видеокарты иногда сбрасывается посреди запуска: тогда ещё раз, бережно и полегче, потом на второй видеокарте.
// Больше трёх раз не пробуем: пять сбросов за минуту Windows считает поломкой и роняет весь компьютер
const PAUSE = 1600; // драйверу нужно время подняться
const NAMES = how => how.other ? 'бережная, на другой видеокарте' : how.gentle ? 'бережная' : 'обычная';

export async function launch({ gentle = false, make, ease = () => { }, second = async () => false, box, wait = ms => new Promise(r => setTimeout(r, ms)) }) { // make(how, watch): открыть видеокарту и собрать игру; ease(): настройки полегче; second(): есть ли другая видеокарта
  let error = null; for (const how of [gentle ? null : {}, { gentle: true }, { gentle: true, other: true }]) {
    if (!how || error && (error.kind === 'none' || error.kind === 'insecure') || how.other && !await second()) continue; if (error) { ease(); await wait(PAUSE); }
    const watch = box.try(NAMES(how)), patient = !error ? how.gentle ? 3 : 0 : error.kind === 'lost' ? 5 : 2; /* сколько раз ждать видеокарту: после сброса она возвращается не сразу, а если её не давали вовсе, долго ждать незачем */ try { const value = await make(patient ? { ...how, patient } : how, watch); watch.done(); return { ok: true, value, eased: !!error }; } catch (e) { if (!error || e.kind !== 'hidden') error = e; watch.end(e && e.message || e); } // после сброса браузер иногда долго не даёт видеокарту: ждём, а причиной называем сам сброс
  }
  return { ok: false, error };
}
