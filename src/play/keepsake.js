// Память большой страны: что построили, выкопали и налили, где шар и куда смотрели. Запись переживает уход на этап и закрытую игру.
// Кубики рядом лежат точной копией видеокарты, дальние поштучно, предметы и раскопки списками
const nums = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite), plain = o => !!o && typeof o === 'object' && !Array.isArray(o);
export function readKeep(r) { // чужое, старое и испорченное молча превращается в пустоту
  if (!plain(r) || r.v !== 1 || !(r.S === 3 || r.S === 4) || !nums(r.org, 3) || !(r.n >= 0) || !(r.cubes instanceof Uint8Array) || r.cubes.length < r.n * 32 || !(r.wait instanceof Float32Array)) return null;
  if (!(r.dug instanceof Int32Array) || r.dug.length % 3 || !Array.isArray(r.things) || !r.things.every(o => plain(o) && typeof o.kind === 'string' && nums(o.p, 3) && nums(o.q, 4)) || !plain(r.ball) || !nums(r.ball.p, 3) || !nums(r.ball.q, 4)) return null;
  if (!plain(r.way) || !Array.isArray(r.way.been) || !plain(r.way.stash) || !(r.way.afar instanceof Uint16Array) || !plain(r.cam) || !['yaw', 'pitch', 'dist', 'tx', 'ty', 'tz'].every(k => Number.isFinite(r.cam[k]))) return null; return r;
}
export const worth = r => !!r && (r.n > 0 || r.things.length > 0 || r.dug.length > 0 || (r.way.parts || r.way.afar).length > 0); // есть ли что хранить

// Копия видеокарты в поштучный список: нужна, когда сетка другая. Разбор повторяет src/engine/wgsl/rewind.js
const half = h => { const s = h >> 15 ? -1 : 1, e = h >> 10 & 31, f = h & 1023; return e ? e === 31 ? 0 : s * 2 ** (e - 15) * (1 + f / 1024) : s * f / 1024 * 2 ** -14; };
export function decode({ cubes, n, org, S }, [span, shift] = [2880, 1440]) { // места в клетках мира
  const w = new Uint32Array(cubes.buffer, cubes.byteOffset, n * 8), out = [], at = (v, i) => v / 65535 * span - shift + org[i] * S; for (let i = 0; i < n; i++) { const a = w[i * 8], b = w[i * 8 + 1], code = b >>> 16; if (code < 60000) out.push([at(a & 65535, 0), at(a >>> 16, 1), at(b & 65535, 2), code, half(w[i * 8 + 3] >>> 16)]); } return out;
}
