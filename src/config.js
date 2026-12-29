// Размеры мира и два режима точности: 3 клетки сетки на блок для встроенных видеокарт, 4 для мощных
export const WORLD = { BX: 16, BY: 11, BZ: 16 };
export const DT = 1 / 60;          // шаг физики, секунды
export const G = 20;               // притяжение, блоков в секунду за секунду
export const LIMIT = 40000;        // мелких кубиков: выше соседние одинаковые склеиваются
export const FLOOR = 8000;         // ниже этого предел сам не опускается
export const PACKED = 16384;      // отметка к номеру вещества при появлении: крупинки слежались и держатся друг за друга, пока их не тронут
// Размер кубика в его номере: сам номер это вещество + 16 * k. Пока k < 8, это k + 1 обычных кубиков, дальше счёт идёт десятыми долями: песчинка 0.1, кусок из 23 песчинок 2.3. Старые записи знают только первые восемь
export const GRAIN = 128, GRAINS = 10; // отметка песчинки и сколько их в обычном кубике
export const bulkOf = code => { const k = code >> 4; return k < 8 ? k + 1 : (k - 7) / GRAINS; };
export const codeOf = (m, tenths) => m + 16 * (tenths % GRAINS ? tenths + 7 : tenths / GRAINS - 1);
export const TIGHT = .5, PACK = .85; // доли предела: с первой песчинки в глубине собираются в куски, со второй песок и рождается целыми кубиками
export const MAXP = 160000, MAXB = 48, VSLOT = 640; // всего кубиков, предметов, видимых кубиков у предмета

export function makeConfig(S) {
  const { BX, BY, BZ } = WORLD, NX = BX * S, NY = BY * S, NZ = BZ * S;
  return {
    S, SUB: S, VB: 2 * S, BX, BY, BZ, NX, NY, NZ, NN: NX * NY * NZ,
    QX: Math.ceil(NX / 4), QY: Math.ceil(NY / 4), QZ: Math.ceil(NZ / 4), NQ: Math.ceil(NX / 4) * Math.ceil(NY / 4) * Math.ceil(NZ / 4),
    KK: 560 * S * S, MAXP, MAXB, VSLOT,
    snap: { every: 10, count: S > 3 ? 60 : 30, cap: 60000 } // лента перемотки: 6 снимков в секунду
  };
}
