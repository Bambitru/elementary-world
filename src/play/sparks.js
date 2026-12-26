// Искры от железа под током: короткие дуги от граней вниз, к проводу рядом. На экране, в мире ничего не меняют
import { WIRES } from '../engine/wgsl/power.js';

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]], LIGHT = [.66, .95, 1, .95];
export function sparks(list, at, put, rnd = Math.random) { // at(x, y, z): какой блок в этом месте; put: точка на экране
  for (const o of list) {
    if (!o || !o.on || !o.K.wire) continue; const t = o.rb.translation(), foot = Math.floor(t.y - .6), jag = k => (rnd() - .5) * k;
    for (const [dx, dz] of SIDES) {
      if (rnd() < .4 || !WIRES.includes(at(Math.floor(t.x + dx * .8), foot, Math.floor(t.z + dz * .8)))) continue; const side = jag(.7), high = .12 + rnd() * .3;
      for (let i = 0; i <= 6; i++) { const k = i / 6, out = .5 + k * .32; put(t.x + dx * out + dz * side + jag(.05), t.y - .47 + high * (1 - k * k) + jag(.05), t.z + dz * out + dx * side + jag(.05), .022 + rnd() * .016, LIGHT); }
    }
  }
}
