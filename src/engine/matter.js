// Вещества на видеокарте: буферы, порядок проходов на каждый шаг и ответ процессору.
// Наружу координаты в клетках сетки, скорости в клетках в секунду, заполнение областей в блоках
import { LIMIT, G, GRAIN, GRAINS, PACK, PACKED, TIGHT } from '../config.js';
import { heapIn } from '../math.js';
import { CROWD } from './grit.js';
import * as BINS from './wgsl/bins.js';
import * as FLOW from './wgsl/flow.js';
import * as HEAT from './wgsl/heat.js';
import * as LIFE from './wgsl/life.js';
import * as POWER from './wgsl/power.js';
import * as SALT from './wgsl/salt.js';
import { LAYERS, SINK, layered } from './wgsl/sink.js';
import { DRINK, LURE } from './wgsl/sponge.js';
import * as TAPE from './wgsl/rewind.js';
import * as WINDOW from './wgsl/window.js';
import { PUMP } from './wgsl/air.js';
import { JETS, airOf } from '../play/gear.js';
import * as VIEW from '../view/wgsl.js';
import { groundNodes } from './ground.js';
import { CHANGES, LIVE, M } from '../materials.js';
import { pack, rescale, unpack } from '../play/afar.js';
import { decode } from '../play/keepsake.js';

// Когда собирать программы. first: до первого кадра острова; core: чтобы вещества ожили; rest: соль, ток, насос, склейка, закладки и переезд окна, без них игра начинается спокойно
const FIRST = ['light', 'pick'], REST = ['group', 'charge', 'wet', 'spread', 'dry', 'soak', 'salty', 'pump', 'drink', 'lure', 'restore', 'keep', 'recall', 'move', 'take', 'give'];
export const partOf = name => FIRST.includes(name) ? 'first' : REST.includes(name) ? 'rest' : 'core';

export const TOOL = { NONE: 0, SWEEP: 1, HAMMER: 2, FIRE: 3, COLD: 4, SPARK: 5, LURE: 6 };
const MARKS = 2, PAR = 768, SLOT_MOVE = 11, SLOT_FIELDS = 12, SLOT_TAPE = 13, SLOT_GROUP = 14, SLOT_VIEW = 15, REQ = 65536; // параметры: 0..SUB дробные шаги, потом перемотка, склейка, свет с курсором

export function spotsOf(boxes, org, S) { // места для счёта веществ: в клетках окна, по восемь чисел на место
  const out = new Float32Array(24); boxes.forEach((b, i) => out.set([b[0] - org[0], b[1] - org[1], b[2] - org[2], 1 / S, b[3] - org[0], b[4] - org[1], b[5] - org[2], 0].map(v => v * S), i * 8)); return out;
}
const HEARD = ['water', 'lava', 'steam', 'fire', 'sand']; // что слышно: у предметов 4..8 последние четыре числа, сколько и где
export const soundsOf = (i, steps, S, org) => Object.fromEntries(HEARD.map((key, k) => { const a = (4 + k) * 16 + 12, n = i[a]; return [key, { n: n / steps / 8 / S ** 3, x: (n ? i[a + 1] / n / S : 0) + org[0], y: (n ? i[a + 2] / n / S : 0) + org[1], z: (n ? i[a + 3] / n / S : 0) + org[2] }]; })); // в блоках вещества и в блоках мира
export const turnsOf = i => Array.from({ length: LIVE + 1 }, (_, k) => i[(k < 12 ? 9 + (k >> 2) : 25 + (k >> 2)) * 16 + 12 + (k & 3)]); // сколько мелких кубиков и какие превращения прошли; последнее: солёная вода под током
export const powerOf = (i, steps, S, org) => { // ток: сколько блоков под током в трёх отмеченных местах, сколько узлов у каждого предмета, где гудит
  const n = i[252]; return { zones: [0, 1, 2].map(k => i[204 + k * 16] / steps / S ** 3), bodies: Array.from({ length: 48 }, (_, b) => i[268 + (b >> 2) * 16 + (b & 3)] / steps), hum: { n: n / steps / S ** 3, x: (n ? i[253] / n / S : 0) + org[0], y: (n ? i[254] / n / S : 0) + org[1], z: (n ? i[255] / n / S : 0) + org[2] } };
};
export function createMatter(gpu, cfg) {
  const { dev } = gpu, { S, SUB, NX, NY, NZ, NN, NQ, KK, MAXP, MAXB, VSLOT } = cfg, U = GPUBufferUsage, ST = U.STORAGE | U.COPY_DST, OUT = U.COPY_SRC, LINE = gpu.old ? U.VERTEX : 0 /* старой видеокарте эти буферы отдаём строками вершин, см. view/simple.js */, B = gpu.buffer;
  const buf = {
    pos: B(MAXP * 16, ST | OUT), vel: B(MAXP * 16, ST | OUT | LINE), aff: B(MAXP * 48, ST | OUT), str: B(MAXP * 32, ST), dsp: B(MAXP * 32, ST | OUT | LINE),
    grid: B(NN * 20, ST), gv: B(NN * 16, ST), hg: B(NN * 8, ST), tg: B(NN * 8, ST), glow: B(NN * 4, ST), lum: B(NN * 16, ST), stat: B((NN + cfg.BX * cfg.BY * cfg.BZ) * 4, ST),
    blk: B((NQ * 3 + 1) * 4, ST), order: B(MAXP * 4, ST), qargs: B(16, ST | U.INDIRECT), args: B(80, ST | U.INDIRECT), cnt: B((MAXP + 16) * 4, ST | OUT), req: B(REQ * 32, ST),
    body: B(MAXB * 176, ST | (gpu.old ? U.UNIFORM : 0)), react: B(MAXB * 64, ST | OUT), ring: B(MAXB * 16 * 32, ST), vox: B(MAXB * VSLOT * 8, ST | LINE), pick: B(32, ST | OUT), par: B(PAR * 16, U.UNIFORM | U.COPY_DST),
    elec: B(NN * 4, ST | OUT), sea: B(NN * 16, ST), lay: B(NN * 16, ST), tape: B(cfg.snap.cap * 32 * cfg.snap.count, ST), many: B(cfg.snap.count * 16, ST | OUT), marks: B(MAXP * 32 * MARKS, ST | OUT), marked: B(MARKS * 16, ST | OUT)
  };
  const lightTex = dev.createTexture({ size: [NX, NY, NZ], dimension: '3d', format: 'rgba8unorm', usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING }), lightView = lightTex.createView();

  // Проход: шейдер и его буферы. Параметры шага меняются внутри кадра, поэтому берутся со смещением
  function pass(code, label, list, usesPar) {
    let made = null; const cache = [], h = { start: () => made ||= gpu.pipeline('compute', { layout: 'auto', label, compute: { module: gpu.module(code(cfg), label), entryPoint: 'main' } }), get p() { return h.start().p; } }; // собирается, когда позовут
    h.group = slot => cache[slot] ||= dev.createBindGroup({
      layout: h.p.getBindGroupLayout(0),
      entries: [...(usesPar ? [{ binding: 0, resource: { buffer: buf.par, offset: slot * PAR, size: PAR } }] : []), ...list.map(([n, r]) => ({ binding: n, resource: r === lightView ? r : { buffer: r } }))]
    });
    return h;
  }
  const whole = code => c => code({ ...c, snap: { ...c.snap, cap: MAXP } }); // закладка вмещает все кубики, а снимок ленты только часть
  const P = {
    spawn: pass(LIFE.SPAWN, 'появление', [[1, buf.req], [2, buf.pos], [3, buf.vel], [4, buf.aff], [5, buf.str], [6, buf.cnt], [7, buf.dsp]], true),
    commit: pass(LIFE.COMMIT, 'счёт', [[1, buf.cnt], [2, buf.args]], true),
    qclr: pass(BINS.QCLR, 'блоки: очистка', [[0, buf.blk]]), qcount: pass(BINS.QCOUNT, 'блоки: счёт', [[0, buf.pos], [1, buf.blk], [2, buf.cnt]]),
    qsum: pass(BINS.QSUM, 'блоки: суммы', [[0, buf.blk], [1, buf.qargs]]), qput: pass(BINS.QPUT, 'блоки: порядок', [[0, buf.pos], [1, buf.blk], [2, buf.cnt], [3, buf.order]]),
    group: pass(LIFE.GROUP, 'склейка', [[1, buf.pos], [2, buf.vel], [3, buf.aff], [4, buf.gv], [5, buf.cnt], [6, buf.blk], [7, buf.order]], true),
    hclear: pass(BINS.CLEAR, 'тепло: очистка', [[0, buf.hg]]), hp2g: pass(HEAT.HP2G, 'тепло: на сетку', [[0, buf.pos], [1, buf.vel], [2, buf.hg], [3, buf.blk], [4, buf.order]]),
    hgrid: pass(HEAT.HGRID, 'тепло: температура', [[1, buf.hg], [2, buf.tg]]), hdiff: pass(HEAT.HDIFF, 'тепло: обмен', [[1, buf.hg], [2, buf.tg], [3, buf.stat], [4, buf.pick], [5, buf.elec]], true), hbody: pass(HEAT.HBODY, 'тепло: предметы', [[1, buf.hg], [2, buf.tg], [3, buf.body], [4, buf.react]], true),
    charge: pass(POWER.CHARGE, 'ток: источники', [[1, buf.elec], [2, buf.stat], [3, buf.body], [4, buf.react]], true), wet: pass(POWER.MARK, 'ток: вода', [[0, buf.pos], [1, buf.elec], [2, buf.cnt]]), dry: pass(BINS.CLEAR, 'соль: очистка', [[0, buf.sea]]), soak: pass(SALT.SOAK, 'соль: на сетку', [[0, buf.pos], [1, buf.aff], [2, buf.sea], [3, buf.cnt]]), salty: pass(SALT.SALTY, 'соль: обмен', [[1, buf.pos], [2, buf.vel], [3, buf.aff], [4, buf.sea], [5, buf.cnt], [6, buf.body], [7, buf.react]], true), spread: pass(POWER.SPREAD, 'ток: шаг', [[0, buf.elec]]),
    bare: pass(BINS.CLEAR, 'оседание: очистка', [[0, buf.lay]]), layers: pass(LAYERS, 'оседание: слои', [[0, buf.pos], [1, buf.lay], [2, buf.cnt]]), sink: pass(SINK, 'оседание: скорость', [[1, buf.aff], [2, buf.str], [3, buf.lay], [4, buf.cnt], [5, buf.pos]], true),
    turn: pass(HEAT.REACT, 'превращения', [[1, buf.pos], [2, buf.vel], [3, buf.aff], [4, buf.str], [5, buf.tg], [6, buf.pick], [7, buf.cnt], [8, buf.react]], true),
    clear: pass(BINS.CLEAR, 'сетка: очистка', [[0, buf.grid]]), p2g: pass(FLOW.P2G, 'на сетку', [[1, buf.pos], [2, buf.vel], [3, buf.aff], [4, buf.str], [5, buf.grid], [6, buf.blk], [7, buf.order]], true),
    grid: pass(FLOW.GRID, 'узлы', [[1, buf.grid], [2, buf.stat], [3, buf.body], [4, buf.react], [5, buf.pick], [6, buf.gv], [7, buf.ring]], true), catchup: pass(FLOW.CATCHUP, 'предметы: догнать', [[1, buf.body], [2, buf.ring]], true),
    g2p: pass(FLOW.G2P, 'с сетки', [[1, buf.pos], [2, buf.vel], [3, buf.aff], [4, buf.str], [5, buf.gv], [6, buf.stat], [7, buf.body], [8, buf.cnt]], true),
    pump: pass(PUMP, 'насос', [[1, buf.pos], [2, buf.vel], [3, buf.aff], [4, buf.str], [5, buf.cnt], [6, buf.dsp]], true),
    drink: pass(DRINK, 'губка', [[1, buf.pos], [2, buf.vel], [3, buf.cnt], [4, buf.body], [5, buf.react]], true), lure: pass(LURE, 'магнит: металл', [[1, buf.pos], [2, buf.vel], [3, buf.cnt]], true),
    show: pass(LIFE.SHOW, 'показ', [[1, buf.pos], [2, buf.vel], [3, buf.aff], [4, buf.cnt], [5, buf.dsp], [6, buf.body], [7, buf.react], [8, buf.elec]], true),
    snap: pass(TAPE.SNAP, 'снимок', [[1, buf.pos], [2, buf.vel], [3, buf.aff], [4, buf.str], [5, buf.cnt], [6, buf.tape]], true),
    restore: pass(TAPE.RESTORE, 'возврат', [[1, buf.tape], [2, buf.many], [3, buf.pos], [4, buf.vel], [5, buf.aff], [6, buf.str], [7, buf.dsp], [8, buf.cnt]], true),
    keep: pass(whole(TAPE.SNAP), 'закладка', [[1, buf.pos], [2, buf.vel], [3, buf.aff], [4, buf.str], [5, buf.cnt], [6, buf.marks]], true),
    recall: pass(whole(TAPE.RESTORE), 'возврат закладки', [[1, buf.marks], [2, buf.marked], [3, buf.pos], [4, buf.vel], [5, buf.aff], [6, buf.str], [7, buf.dsp], [8, buf.cnt]], true),
    move: pass(WINDOW.MOVE, 'окно: кубики', [[1, buf.pos], [2, buf.vel], [3, buf.dsp], [4, buf.cnt]], true), take: pass(WINDOW.TAKE, 'окно: свет', [[1, buf.glow], [2, buf.lum], [3, buf.hg], [4, buf.gv]], true), give: pass(WINDOW.GIVE, 'окно: свет на место', [[0, buf.glow], [1, buf.lum], [2, buf.hg], [3, buf.gv]]),
    light: pass(VIEW.LIGHT, 'свет', [[1, buf.grid], [2, buf.stat], [3, buf.body], [4, buf.tg], [5, buf.glow], [6, lightView], [7, buf.lum]], true),
    pick: pass(c => VIEW.PICK(c), 'курсор', [[1, lightView], [2, buf.pick]], true), peek: pass(c => VIEW.PICK(c, true), 'курсор без света', [[1, buf.grid], [2, buf.pick]], true)
  };
  const NODES = Math.ceil(NN / 64), runner = p => (c, slot, n) => { p.setPipeline(c.p); p.setBindGroup(0, c.group(slot)); if (n === 'cubes') p.dispatchWorkgroupsIndirect(buf.args, 0); else if (n === 'blocks') p.dispatchWorkgroupsIndirect(buf.qargs, 0); else p.dispatchWorkgroups(n); };
  const write = (b, a, off = 0) => dev.queue.writeBuffer(b, off, a);

  // ---------- окно ----------
  const org = [0, 0, 0]; let open = false, land = null; // начало окна в блоках мира
  const nodes = () => write(buf.stat, groundNodes(cfg, null, (x, y, z) => land.at(x + org[0], y + org[1], z + org[2])));

  // ---------- очередь на появление ----------
  const reqF = new Float32Array(REQ * 8), backlog = []; let reqN = 0;
  function add(x, y, z, m, vx, vy, vz, temp) { // место в клетках мира
    x -= org[0] * S; y -= org[1] * S; z -= org[2] * S; if (open && !(x > 4.2 && y > 4.2 && z > 4.2 && x < NX - 5.2 && y < NY - 5.2 && z < NZ - 5.2)) return; // за окном ничего не рождается
    if (m === M.sand && crowdNow() + GRAINS < limit() * PACK) grind(x, y, z, m, vx, vy, vz, temp); else put(x, y, z, m, vx, vy, vz, temp);
  }
  // Песок мельче остального: на месте кубика десять песчинок того же общего объёма. Тесно: он рождается целыми кубиками
  const limit = () => me.grit ? Math.min(me.budget * CROWD, cfg.snap.cap * .9) /* с запасом: чуть больше кубиков, чем входит в снимок, и перемотка пропадает */ : me.budget, crowdNow = () => me.alive() + born + me.pending(), part = v => (v - Math.floor(v) - .5) * .5;
  function grind(x, y, z, m, vx, vy, vz, temp) { me.grains = true; const o = Math.random(), jet = me.grit ? me.grit.jet * 2 * S : 0; for (let i = 1; i <= GRAINS; i++) put(x + part(o + i * .8191725), y + part(o + i * .6710436), z + part(o + i * .5497005), m + GRAIN, vx + (Math.random() - .5) * jet, vy + (Math.random() - .5) * jet, vz + (Math.random() - .5) * jet, temp); } // ровная россыпь: точки не слипаются и не оставляют дыр
  function put(x, y, z, m, vx, vy, vz, temp) {
    me.kinds |= 1 << (m & 15); if (m % PACKED >= GRAIN) me.grains = true; if ((m & 15) >= M.salt && (m & 15) <= M.saltice) me.salty = true; // соль и всё солёное стоят в таблице подряд
    if (reqN >= REQ) { backlog.push([x, y, z, m, vx, vy, vz, temp]); return; }
    const k = reqN++ * 8; reqF[k] = x; reqF[k + 1] = y; reqF[k + 2] = z; reqF[k + 3] = m; reqF[k + 4] = vx; reqF[k + 5] = vy; reqF[k + 6] = vz; reqF[k + 7] = temp;
  }
  function fill([x0, y0, z0, x1, y1, z1], m, temp, big = false, packed = false) { // область в блоках мира, плотно, с лёгким беспорядком. big: сразу склеенными кубиками, их в восемь раз меньше. packed: слежалось и само не осыпается, 'heap': ещё и горкой, а не коробкой. Вдали от окна вещество ждёт, пока оно приедет
    const j = () => (Math.random() - .5) * .12, d = big ? 1 : .5, heap = packed === 'heap' && heapIn([x0, y0, z0, x1, y1, z1]), spots = [];
    const has = (x, y, z) => x > x0 * S && x < x1 * S && y < y1 * S && z > z0 * S && z < z1 * S && !(open && land.at(Math.floor(x / S), Math.floor(y / S), Math.floor(z / S)) || heap && !heap(x / S, y / S, z / S));
    for (let y = y0 * S + d / 2; y < y1 * S; y += d) for (let z = z0 * S + d / 2; z < z1 * S; z += d) for (let x = x0 * S + d / 2; x < x1 * S; x += d) if (has(x, y, z)) spots.push([x, y, z]);
    const free = limit() * TIGHT - crowdNow(), skin = ([x, y, z]) => !has(x, y + d, z) || !has(x + d, y, z) || !has(x - d, y, z) || !has(x, y, z + d) || !has(x, y, z - d); // песчинками всё, если помещается, иначе только то, что снаружи: внутри сразу куски
    const fine = m !== M.sand || big ? () => false : spots.length * GRAINS < free ? () => true : spots.filter(skin).length * GRAINS + spots.length < free ? skin : () => false;
    for (const q of spots) (fine(q) ? grind : put)(q[0] + j() - org[0] * S, q[1] + j() - org[1] * S, q[2] + j() - org[2] * S, m + (big ? 112 : 0) + (packed ? PACKED : 0), 0, 0, 0, temp);
    return spots.length;
  }

  // ---------- состояние ----------
  const me = {
    buf, lightView, add, fill, limit, cold: true, /* cold: программы веществ ещё собираются. Пустой остров живёт и без них, а как только появится вещество, мир их подождёт */ wake(part) { for (const [name, h] of Object.entries(P)) if (name !== 'peek' && (part === 'all' || partOf(name) === part)) h.start(); /* peek нужен только черновой графике */ }, waits: () => me.cold && (reqN > 0 || backlog.length > 0 || me.power || me.zap > 0), budget: LIMIT, react: null, pick: null, touch: { burn: 0, grain: 0, wet: 0 }, air: [], pumps: [], grains: false, /* есть ли в мире песчинки */ grit: null, /* какой песок на этапе, см. grit.js; null: обычный */ sky: false, /* sky: пар у потолка острова улетает, а не остывает дождём */ /* струи ветра и насосы этого шага */ zones: [], sounds: {}, power: false, thirst: 0, /* сколько губок хотят пить */ zap: 0, charged: null, stale: false, blind: 0, /* blind: после перемотки ответы видеокарты ещё не пришли, верить местам рано */ /* power: на этапе есть батарея; zap: сколько шагов ещё считать ток после удара инструментом */ kinds: 0, /* какие вещества есть в мире, по биту на вещество */ salty: false, /* есть ли в мире соль: без неё её проходы не работают */ turned: new Array(LIVE + 1).fill(0), boom: null, time: { sim: 0, draw: 0, known: gpu.timing }, frame: 0, born: 0, /* born: на каком шаге мир насыпали заново */ applied: 0, clock: 0, // applied: силы до этого шага процессор уже учёл
    pull: G, alive: () => Math.max(0, seen.n - seen.free), pending: () => reqN + backlog.length,
    origin: org, setGround(l, at = [0, 0, 0]) { land = l; open = l.big; org.splice(0, 3, ...at); nodes(); }, redraw: nodes,
    moveTo(at, forget = 0, west = false, keep = null) { // окно едет за игроком; forget: дальше скольких блоков забытые кубики исчезают; keep: кому их отдать, чтобы вернуть потом; west: и всё, что западнее окна: лабиринт идёт на восток, а позади всё падает
      const d = at.map((v, i) => v - org[i]); if (!d.some(Boolean)) return false; org.splice(0, 3, ...at); for (let k = 0; k < reqN * 8; k += 8) for (let i = 0; i < 3; i++) reqF[k + i] -= d[i] * S; for (const a of backlog) for (let i = 0; i < 3; i++) a[i] -= d[i] * S;
      const f = new Float32Array(PAR / 4); f[9] = west ? 1 : 0; f[10] = forget * S; f.set(d.map(v => v * S), 12); write(buf.par, f, SLOT_MOVE * PAR); quiet(); nodes(); if (me.cold) { me.pick = null; return true; } /* веществ ещё не было, двигать нечего */ const en = dev.createCommandEncoder(), told = keep && forget && me.alive() ? farewell(en, d, forget, keep()) : null, p = en.beginComputePass(), run = runner(p); run(P.move, SLOT_MOVE, 'cubes'); run(P.take, SLOT_MOVE, NODES); run(P.give, 0, NODES); layout(run); fields(run); p.end(); dev.queue.submit([en.finish()]); if (told) told(); me.pick = null; return true;
    },
    watch(boxes) { watched = boxes.slice(0, 3); me.zones = []; }, // места в блоках мира, где считать вещества. Окно может переехать, поэтому в клетки окна переводим на каждом шаге
    blast(e) { me.boom = e; }
  }; let watched = []; const ZERO = [0, 0, 0, 0], NONE = new Array(MAXB).fill(0);
  function farewell(en, d, forget, give) { // те кубики, которые сейчас исчезнут за дальним краем, прочесть и отдать
    const n = Math.min(MAXP, seen.n + born), b = dev.createBuffer({ size: 16 + n * 32, usage: U.COPY_DST | U.MAP_READ }), o = org.map((v, i) => (v - d[i]) * S), half = [NX / 2, NY / 2, NZ / 2]; en.copyBufferToBuffer(buf.cnt, 0, b, 0, 16); en.copyBufferToBuffer(buf.pos, 0, b, 16, n * 16); en.copyBufferToBuffer(buf.vel, 0, b, 16 + n * 16, n * 16);
    return async () => { try { await b.mapAsync(GPUMapMode.READ); } catch { give(pack([])); return; } const a = b.getMappedRange(), m = Math.min(n, new Uint32Array(a, 0, 1)[0]), p = new Float32Array(a, 16, n * 4), v = new Float32Array(a, 16 + n * 16, n * 4), out = [];
      for (let i = 0; i < m; i++) { const k = i * 4, code = Math.round(p[k + 3]); if (code < 9000 && [0, 1, 2].some(j => Math.abs(p[k + j] - d[j] * S - half[j]) > forget * S)) out.push([p[k] + o[0], p[k + 1] + o[1], p[k + 2] + o[2], code, v[k + 3]]); } b.destroy(); give(pack(out)); };
  }
  let born = 0; // сколько кубиков попросили с последнего ответа видеокарты: настолько их может быть больше, чем мы знаем
  const seen = { n: 0, free: 0 }; let epoch = 0, steps = 0, fresh = 3, empty = 0; // empty: сколько шагов подряд в мире нет ни кубика
  me.clear = () => { empty = 0; me.salty = false; me.grains = false; me.kinds = 0; write(buf.cnt, new Uint32Array(16)); write(buf.args, new Uint32Array(20)); reqN = 0; backlog.length = 0; seen.n = seen.free = born = 0; }; // комната с начала: веществ нет
  me.reset = () => {
    epoch++; steps = 0; empty = 0; me.salty = false; me.grains = false; me.kinds = 0; me.applied = me.born = me.frame; me.react = null; me.pick = null; me.zones = []; me.sounds = {}; me.boom = null; me.touch = { burn: 0, grain: 0, wet: 0 }; seen.n = seen.free = born = 0; reqN = 0; backlog.length = 0; crowd.over = 0; crowd.level = -1; fresh = 3;
    write(buf.cnt, new Uint32Array(16)); write(buf.args, new Uint32Array(20)); write(buf.react, new Uint32Array(MAXB * 16)); write(buf.ring, new Uint32Array(MAXB * 128)); write(buf.glow, new Float32Array(NN)); write(buf.hg, new Float32Array(NN * 2));
    write(buf.tg, new Float32Array(NN * 2).fill(20)); write(buf.grid, new Int32Array(NN * 5)); write(buf.lum, new Float32Array(NN * 4)); write(buf.elec, new Uint32Array(NN)); me.charged = null; me.zap = 0; me.stale = false; me.blind = 0; write(buf.vox, new Uint32Array(MAXB * VSLOT * 2));
  };

  // Чем дольше кубиков больше предела, тем смелее склеиваем: сначала скрытые, потом любые в покое, потом почти все
  const crowd = { level: -1, over: 0 };
  function group(dt) { // песчинки собираем раньше остального, с половины предела, и сначала только в глубине кучи: снаружи песок остаётся мелким
    const n = me.alive(), over = n > limit(); crowd.over = over ? crowd.over + dt : 0; const dust = me.grains && n > limit() * TIGHT && (crowd.over < 1.2 || me.frame % 4 < 2), line = limit() * (dust && !over ? TIGHT : 1);
    crowd.level = n < line * .92 ? -1 : crowd.over < .4 ? 0 : crowd.over < 1.6 ? 1 : 2; if (crowd.level < 0) return false;
    const f = new Float32Array(5), u = new Uint32Array(f.buffer); u[0] = me.frame; f[2] = Math.max(.03, Math.min(.5, (n / line - .92) * .8)); f[3] = dust ? 1 : 0; u[4] = crowd.level; write(buf.par, f, SLOT_GROUP * PAR + 28);
    return me.frame % 2 === 0;
  }

  // ---------- шаг ----------
  const parF = new Float32Array(PAR / 4 * 16), parU = new Uint32Array(parF.buffer);
  const layout = run => { run(P.qclr, 0, Math.ceil(NQ / 64)); run(P.qcount, 0, 'cubes'); run(P.qsum, 0, 1); run(P.qput, 0, 'cubes'); };
  me.step = ({ dt, bodies, nb, act }) => { // act: { tool, power, radius, dir } у точки под курсором
    if (me.waits()) return; // всё, что просили насыпать, дождётся программ в очереди
    if (reqN < REQ - 5000 && backlog.length) for (const a of backlog.splice(0, REQ - 5000 - reqN)) put(...a);
    if (me.blind) me.blind--; write(buf.body, bodies); const e = me.boom, live = me.power || me.zap > 0; if (me.zap > 0 && --me.zap === 0 && !me.power) { write(buf.elec, new Uint32Array(NN)); me.charged = NONE; } empty = seen.n > seen.free || reqN || e ? 0 : empty + 1; const idle = empty > 30 || me.cold; if (idle && !live) { me.sounds = {}; me.frame++; me.applied = me.frame; me.clock += dt; me.time.sim *= .9; if (me.cold) me.boom = null; return; } // считать нечего: видеокарта отдыхает
    const spots = spotsOf(watched, org, S), air = airOf(me.air, me.pumps, org, S); if (me.pumps.length) write(buf.cnt, new Uint32Array(4), 16); for (let i = 0; i <= SUB; i++) { const k = i * PAR / 4; parF.set([dt / SUB, i * dt / SUB, me.pull * S, KK, me.clock], k); parU.set([nb, reqN, me.frame, act.tool], k + 5); parF.set([act.power, act.radius], k + 9); parU[k + 11] = i === 0 ? 1 : 0; parU[k + 24] = Math.min(14, me.frame - me.applied); parU[k + 25] = e ? Math.round(e.R * 1.6 * S) : 0; parF.set([...act.dir, 0], k + 12); parF.set(e ? [(e.x - org[0]) * S, (e.y - org[1]) * S, (e.z - org[2]) * S, e.power * 1.5 * S] : ZERO, k + 28); parF.set(spots, k + 32); parF.set([org[0] * S, org[1] * S, org[2] * S, open ? 1 : 0], k + 56); parU[k + 26] = Math.min(JETS, me.air.length); parU[k + 27] = (me.sky ? 1 : 0) + (me.frame - me.born < 45 ? 2 : 0); parF.set(air, k + 64); const q = me.grit; parF.set(q ? [q.mu, q.coh, q.loose, q.drag] : ZERO, k + 60); parF.set(q ? [q.splash, q.calm, q.brake, q.slide] : ZERO, k + 176); } me.boom = null;
    dev.queue.writeBuffer(buf.par, 0, parF, 0, PAR / 4 * (SUB + 1)); const glue = group(dt);
    if (reqN) dev.queue.writeBuffer(buf.req, 0, reqF, 0, reqN * 8);
    const en = dev.createCommandEncoder(), p = en.beginComputePass(stamp(0, 1)), run = runner(p), current = (n = S) => { run(P.charge, 0, NODES); run(P.wet, 0, 'cubes'); for (let i = 0; i < n; i++) run(P.spread, 0, NODES); }; if (live && me.stale) { me.stale = false; write(buf.elec, new Uint32Array(NN)); current(NX + NZ); } /* после перемотки цепь уже другая: ток сразу встаёт по местам */
    if (idle) { current(); p.end(); dev.queue.submit([en.finish()]); me.frame++; me.applied = me.frame; me.clock += dt; steps++; return; } // веществ нет, но ток идёт по железу и проводу
    run(P.catchup, 0, Math.ceil(MAXB / 16)); if (reqN) run(P.spawn, 0, Math.ceil(reqN / 64)); run(P.commit, 0, 1); layout(run); if (glue) run(P.group, SLOT_GROUP, 'blocks'); if (live) current();
    if (me.pumps.length) run(P.pump, 0, 'cubes'); if (me.thirst) run(P.drink, 0, 'cubes'); if (act.tool === TOOL.LURE && me.kinds >> M.metal & 1) run(P.lure, 0, 'cubes'); if (me.salty) { run(P.dry, 0, NODES); run(P.soak, 0, 'cubes'); run(P.salty, 0, 'cubes'); } if (layered(me.kinds)) { run(P.bare, 0, NODES); run(P.layers, 0, 'cubes'); run(P.sink, 0, 'cubes'); }
    run(P.hclear, 0, Math.ceil(NN * 2 / 4 / 64)); run(P.hp2g, 0, 'blocks'); run(P.hgrid, 0, NODES); run(P.hdiff, 0, NODES); run(P.hbody, 0, NODES); run(P.turn, 0, 'cubes');
    for (let i = 0; i < SUB; i++) { run(P.clear, 0, Math.ceil(NN * 5 / 4 / 64)); run(P.p2g, i, 'blocks'); run(P.grid, i, NODES); run(P.g2p, i, 'cubes'); }
    run(P.show, 0, 'cubes'); p.end(); dev.queue.submit([en.finish()]);
    born += reqN; reqN = 0; me.frame++; me.clock += dt; steps++;
  };
  // Плотность и тепло на сетке без движения: после переезда окна и перемотки по ним рисуется свет и ставится курсор
  const quiet = () => { const f = new Float32Array(PAR / 4); f.set([1e-4, 0, 0, KK, me.clock]); f.set([org[0] * S, org[1] * S, org[2] * S, open ? 1 : 0], 56); write(buf.par, f, SLOT_FIELDS * PAR); };
  const fields = run => { run(P.clear, 0, Math.ceil(NN * 5 / 4 / 64)); run(P.p2g, SLOT_FIELDS, 'blocks'); run(P.hclear, 0, Math.ceil(NN * 2 / 4 / 64)); run(P.hp2g, 0, 'blocks'); run(P.hgrid, 0, NODES); run(P.hdiff, SLOT_FIELDS, NODES); run(P.hbody, SLOT_FIELDS, NODES); };
  me.forget = slot => write(buf.ring, new Uint32Array(128), slot * 512); // на этом месте новый предмет
  // Свет и курсор перед рисованием кадра. dim: картинки не будет, свет ей не нужен, а место под курсором нужно всегда
  me.light = (en, { nb, blend, eye, dir, dim = false }) => {
    const f = new Float32Array(PAR / 4), u = new Uint32Array(f.buffer); u[5] = nb; f[9] = fresh > 0 ? 1 : blend; if (fresh > 0 && !dim) fresh--; f.set([...eye.map((v, i) => v - org[i] * S), 0, ...dir, 0], 16); write(buf.par, f, SLOT_VIEW * PAR);
    const p = en.beginComputePass(stamp(2, null)); if (!dim) { p.setPipeline(P.light.p); p.setBindGroup(0, P.light.group(SLOT_VIEW)); p.dispatchWorkgroups(Math.ceil((NX + (NY >> 1)) / 8), Math.ceil((NZ + (NY >> 2)) / 8)); }
    const seek = dim ? P.peek : P.pick; p.setPipeline(seek.p); p.setBindGroup(0, seek.group(SLOT_VIEW)); p.dispatchWorkgroups(1); p.end();
  };

  // ---------- перемотка ----------
  const RANGE = () => open ? [2880, 1440] : [64, 0]; // какой размах мест помещается в 16 бит
  me.canSnap = () => seen.n + reqN <= cfg.snap.cap;
  const REEL = { cap: cfg.snap.cap, many: buf.many, take: P.snap, give: P.restore }, SHELF = { cap: MAXP, many: buf.marked, take: P.keep, give: P.recall };
  function copy(to, slot) {
    write(buf.par, new Float32Array(RANGE()), SLOT_TAPE * PAR); write(buf.par, new Uint32Array([slot, 0]), SLOT_TAPE * PAR + 20); const en = dev.createCommandEncoder(), p = me.cold ? null : en.beginComputePass(); if (p) { runner(p)(to.take, SLOT_TAPE, 'cubes'); p.end(); } // пока веществ не было, копировать нечего, только счёт
    en.copyBufferToBuffer(buf.cnt, 0, to.many, slot * 16, 16); dev.queue.submit([en.finish()]);
  }
  const had = []; /* какие вещества были в каждом снимке: комнату могли очистить уже после него */ me.snap = slot => { had[slot] = [me.kinds, me.salty, me.grains]; copy(REEL, slot); }; me.restore = (a, b, orgA, orgB) => { const [kinds = 0, salty = false, grains = false] = had[a] || []; me.kinds |= kinds; me.salty ||= salty; me.grains ||= grains; back(REEL, a, b, orgA, orgB); };
  // Закладка: все кубики, и те, что ещё ждут появления. Мест два: 0 для «Вернуть» и показа, 1 для памяти страны
  const put_ = (to, slot) => { copy(to, slot); return { slot, n: Math.min(to.cap, seen.n + born), org: [...org], salty: me.salty, grains: me.grains, kinds: me.kinds, wait: reqF.slice(0, reqN * 8), line: backlog.map(a => [...a]) }; };
  me.keep = slot => put_(SHELF, slot);
  const take_ = (from, m) => { back(from, m.slot, m.slot, m.org, m.org, m.n); seen.n = m.n; seen.free = 0; born = 0; /* до первого ответа видеокарты считаем с запасом */ me.salty = m.salty; me.grains = m.grains ?? true; me.kinds = m.kinds ?? 0xffff; /* с диска: что там, неизвестно */ for (let k = 0; k < m.wait.length; k += 8) put(...m.wait.subarray(k, k + 8)); for (const a of m.line) put(...a); };
  me.recall = m => take_(SHELF, m);
  me.shelf = places => { // закладки показа: их много, но только пока он идёт. drop возвращает память. null вместо закладки: вещества столько, что не поместится
    const cap = cfg.snap.cap, marks = B(cap * 32 * places, ST | OUT), marked = B(places * 16, ST | OUT), my = { cap, many: marked, take: pass(TAPE.SNAP, 'снимок', [[1, buf.pos], [2, buf.vel], [3, buf.aff], [4, buf.str], [5, buf.cnt], [6, marks]], true), give: pass(TAPE.RESTORE, 'возврат', [[1, marks], [2, marked], [3, buf.pos], [4, buf.vel], [5, buf.aff], [6, buf.str], [7, buf.dsp], [8, buf.cnt]], true) };
    return { places, keep: slot => me.canSnap() ? put_(my, slot) : null, recall: m => take_(my, m), drop() { marks.destroy(); marked.destroy(); } };
  };
  me.drop = cubes => { for (const [x, y, z, code, T] of unpack(cubes)) put(x - org[0] * S, y - org[1] * S, z - org[2] * S, code, 0, 0, 0, T); }; // вернуть дальние кубики: окно к ним приехало
  // Закладка байтами: чтобы страна пережила закрытую игру. Копию просим сразу, пока закладку не переписали
  me.dump = async m => {
    const n = m.n, b = dev.createBuffer({ size: 16 + n * 32, usage: U.COPY_DST | U.MAP_READ }), en = dev.createCommandEncoder(); en.copyBufferToBuffer(buf.marked, m.slot * 16, b, 0, 16); if (n) en.copyBufferToBuffer(buf.marks, m.slot * MAXP * 32, b, 16, n * 32); dev.queue.submit([en.finish()]);
    await b.mapAsync(GPUMapMode.READ); const a = b.getMappedRange().slice(0), k = Math.min(n, new Uint32Array(a, 0, 1)[0]); b.destroy(); return { S, n: k, cubes: new Uint8Array(a, 16, k * 32).slice(), org: m.org, salty: m.salty, wait: Float32Array.from([...m.wait, ...m.line.flat()]) };
  };
  me.shelve = (k, slot) => { // байты обратно в закладку; если сетка тогда была другая, кубики пересчитываем поштучно
    if (k.S === S) { if (k.n) write(buf.marks, k.cubes, slot * MAXP * 32); write(buf.marked, new Uint32Array([k.n, 0, 0, 0]), slot * 16); return { slot, n: k.n, org: k.org, salty: k.salty, wait: k.wait, line: [] }; }
    write(buf.marked, new Uint32Array(4), slot * 16); const wait = Array.from({ length: k.wait.length / 8 }, (_, i) => { const w = k.wait.subarray(i * 8, i * 8 + 8); return [w[0] + k.org[0] * k.S, w[1] + k.org[1] * k.S, w[2] + k.org[2] * k.S, w[3], w[7]]; });
    return { slot, n: 0, org: k.org, salty: k.salty, wait: new Float32Array(0), line: unpack(rescale(pack([...decode(k), ...wait]), k.S, S)).map(([x, y, z, code, T]) => [x - k.org[0] * S, y - k.org[1] * S, z - k.org[2] * S, code, 0, 0, 0, T]) };
  };
  const back = (from, a, b, orgA = org, orgB = orgA, n = 0) => { // мир становится снимком a, кубики на экране между a и b; сетку пересчитываем для света и курсора. org: где стояло окно
    if (orgA.some((v, i) => v !== org[i])) { org.splice(0, 3, ...orgA); nodes(); fresh = 2; } write(buf.par, new Float32Array([...orgB.map((v, i) => (v - orgA[i]) * S), 0]), SLOT_TAPE * PAR + 112); write(buf.par, new Float32Array(RANGE()), SLOT_TAPE * PAR);
    epoch++; steps = 0; empty = 0; me.applied = me.frame; me.react = null; me.sounds = {}; me.touch = { burn: 0, grain: 0, wet: 0 }; reqN = 0; backlog.length = 0; me.stale = true; me.blind = 8;
    if (me.cold && !n) return; // веществ ещё не было: и в снимках пусто
    write(buf.par, new Uint32Array([a, b]), SLOT_TAPE * PAR + 20); quiet();
    write(buf.cnt, new Uint32Array(4)); write(buf.react, new Uint32Array(MAXB * 16)); write(buf.ring, new Uint32Array(MAXB * 128)); const en = dev.createCommandEncoder(); en.copyBufferToBuffer(from.many, a * 16, buf.cnt, 0, 4);
    const p = en.beginComputePass(), run = runner(p); run(from.give, SLOT_TAPE, Math.ceil(from.cap / 64)); run(P.commit, SLOT_FIELDS, 1); layout(run); fields(run); p.end(); dev.queue.submit([en.finish()]);
  };

  // ---------- ответ процессору ----------
  const RB = MAXB * 64, SIZE = RB + 16 + 16 + 32, ring = [0, 1, 2, 3].map(() => ({ b: B(SIZE, U.MAP_READ | U.COPY_DST), busy: false }));
  const qs = gpu.timing ? dev.createQuerySet({ type: 'timestamp', count: 4 }) : null, qres = qs ? B(32, U.QUERY_RESOLVE | U.COPY_SRC) : null;
  function stamp(a, c) { if (!qs) return undefined; const o = { querySet: qs }; if (a !== null) o.beginningOfPassWriteIndex = a; if (c !== null) o.endOfPassWriteIndex = c; return { timestampWrites: o }; }
  me.stamp = stamp; me.busy = () => ring.every(r => r.busy);
  me.readback = en => { // копии в кадре, а прочтём, когда видеокарта закончит
    const r = ring.find(x => !x.busy); if (!r) return null;
    en.copyBufferToBuffer(buf.react, 0, r.b, 0, RB); en.copyBufferToBuffer(buf.pick, 0, r.b, RB, 16); en.copyBufferToBuffer(buf.cnt, 0, r.b, RB + 16, 16);
    if (qs) { en.resolveQuerySet(qs, 0, 4, qres, 0); en.copyBufferToBuffer(qres, 0, r.b, RB + 32, 32); }
    en.clearBuffer(buf.react); r.busy = true; r.born = born; r.steps = steps; r.last = me.frame; r.epoch = epoch; r.org = org.map(v => v * S); steps = 0; return r;
  };
  me.collect = async r => {
    try { await r.b.mapAsync(GPUMapMode.READ); } catch { r.busy = false; return; }
    const a = r.b.getMappedRange().slice(0); r.b.unmap(); r.busy = false; if (r.epoch !== epoch) return; // ответ от прошлого этапа никого не толкает
    const i = new Int32Array(a, 0, RB / 4), f = new Float32Array(a, RB, 4), n = new Uint32Array(a, RB + 16, 4);
    if (me.react) for (let k = 0; k < i.length; k++) i[k] += me.react.i[k]; me.react = { i, steps: r.steps + (me.react ? me.react.steps : 0), last: r.last };
    me.pick = f[3] > .5 ? [f[0] + r.org[0], f[1] + r.org[1], f[2] + r.org[2]] : null; // в клетках мира
    seen.n = n[0]; seen.free = Math.min(n[1], MAXP); born = Math.max(0, born - r.born); for (const q of ring) if (q.busy) q.born = Math.max(0, q.born - r.born);
    if (qs) { const t = new BigUint64Array(a, RB + 32, 4), d = (x, y) => { const v = Number(t[y] - t[x]) / 1e6; return v > 0 && v < 5000 ? v : 0; }; if (r.steps) me.time.sim += (d(0, 1) - me.time.sim) * .1; me.time.draw += (d(2, 3) - me.time.draw) * .1; }
  };
me.takeReact = () => { const r = me.react; if (!r || !r.steps) return null; me.react = null; me.blind = 0; me.touch = { burn: r.i[12] / r.steps, grain: r.i[13] / r.steps, wet: r.i[14] / r.steps }; me.sounds = soundsOf(r.i, r.steps, S, org); turnsOf(r.i).forEach((v, k) => { me.turned[k] += v; if (v && CHANGES[k]) me.kinds |= 1 << M[CHANGES[k].to]; }); const e = (me.power || me.zap > 0) && powerOf(r.i, r.steps, S, org); me.charged = e ? e.bodies : null; if (e) me.sounds.hum = e.hum; me.zones = [0, 1, 2].map(k => { const a = k * 16 + 28, n = r.steps * 8 * S ** 3; return { steam: r.i[a] / n, weight: r.i[a + 1] / 100 / n, liquid: r.i[a + 2] / n, hot: r.i[a + 3] / n, power: e ? e.zones[k] : 0 }; }); return r; }; // в отмеченных местах: пар, вес в блоках воды, жидкость, раскалённое; // last: после какого шага посчитано

  me.write = write; me.seen = seen; me.wake('first');
  return me;
}
