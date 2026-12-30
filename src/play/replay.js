// Показ записи, своей или чужой, этого этапа или другого: этап начинается заново, инструменты повторяют записанные нажатия, а шар, предметы и ворота едут по записанным местам.
// Вода и песок при этом льются по-настоящему. Досмотрев до конца, показ стоит, пока его не закроют. По действиям можно ходить вперёд и назад: перед каждым из них остаётся закладка.
// Скорость показа выбирает зритель: шаги мира те же, просто идут чаще или реже. Камеру он тоже может повернуть, и тогда она слушается его, а не записи, пока не нажмут «Камера».
// Мир игрока до показа лежит в своей закладке и возвращается, чем бы показ ни кончился
import '../lang.js';
import { squeeze, stepsOf, tapeOf } from './recorder.js';
import { stageById } from '../stages.js';
import { madeInFun } from '../score.js';

const CAM = ['yaw', 'pitch', 'dist', 'tx', 'ty', 'tz'], MARKS = 10, LONG = 80; // сколько закладок хранить; столько шагов действие идёт, и «назад» возвращает к его началу, а не к прошлому
export const SPEEDS = [.5, 1, 1.5, 2, 2.5, 3], GLIDE = 90; // во сколько раз быстрее идёт показ; за столько шагов камера точно вернулась к записи
export const BEFORE = 45; // за столько шагов до действия начинаем: видно, как к нему подошли
export function createReplay({ game, screen, input, camera, tools, bodies }) {
  const me = { get on() { return !!run; }, get over() { return !!run && run.n >= run.tape.n; } /* запись кончилась, на экране последний миг */, get seeking() { return !!run && run.aim !== null; } /* быстро едем к выбранному действию */, slow: false, rec: null /* что сейчас показывают */, speed: 1, get free() { return !!run && run.free; } /* камеру ведёт зритель */ }; let run = null;
  me.may = () => !!game.stage && !!game.stage.pad && !game.racing && !!game.taped();
  const lead = () => { bodies.lead = o => run.tape.pose(o.slot, o.kind, Math.min(run.now, run.tape.n - 1)); };
  // ---------- скорость и камера зрителя ----------
  me.faster = d => { if (run) me.speed = SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, SPEEDS.indexOf(me.speed) + d))]; }; // d: 1 на ступень быстрее, −1 медленнее
  const take = () => { if (run) { run.free = true; run.glide = 0; } }, near = yaw => { const { target } = camera, d = target.yaw - yaw; target.yaw = yaw + Math.atan2(Math.sin(d), Math.cos(d)); }; // near: возвращаемся коротким путём, а не всеми оборотами назад
  me.home = () => { if (!me.free) return; run.free = false; run.glide = GLIDE; if (!run.look) return; near(run.look[0]); CAM.forEach((k, i) => { camera.goal[k] = run.look[i]; }); }; // камера снова как в записи, подъезжает плавно
  function look(cam) { // куда смотрел игрок на этом шаге
    run.look = cam; if (run.free) return; CAM.forEach((k, i) => { camera.goal[k] = cam[i]; if (!run.glide) camera.target[k] = cam[i]; }); if (run.glide && (--run.glide === 0 || CAM.every(k => Math.abs(camera.goal[k] - camera.target[k]) < .004))) { run.glide = 0; Object.assign(camera.target, camera.goal); }
  }
  const still_ = fn => { const goal = { ...camera.goal }, at = { ...camera.target }; fn(); if (run.free) { Object.assign(camera.goal, goal); Object.assign(camera.target, at); } }; // этап с начала ставит камеру по-своему, а зритель свою уже выбрал

  me.start = (rec, { after = null, whole = null, whose = 'best' } = {}) => { // whole: досмотрели до конца; after: что сделать, когда мир вернётся, ему скажут, досмотрели ли. whose: 'best' лучшая попытка этапа, 'take' любая своя, 'guest' другого игрока
    if (run) return; rec = squeeze(rec); /* в прежних записях раздумья остались */ const cam = { ...camera.goal }, tool = tools.id, home = game.stage, kept = game.startShow(stageById(rec.id), madeInFun(rec)), tape = tapeOf(rec), list = stepsOf(rec), starts = list.map(s => Math.max(0, s.from - BEFORE)), spots = [...new Set(starts)].filter(n => n > 0), every = Math.max(1, spots.length / MARKS);
    me.rec = rec; run = { kept, after, whole, tape, list, starts, spots: new Set(spots.filter((_, i) => Math.floor(i / every) !== Math.floor((i - 1) / every)).slice(0, MARKS)), marks: [], shelf: game.shelf(MARKS), n: 0, now: 0, aim: null, seen: false, free: false, glide: 0, look: null, stage: game.stage, cam, tool };
    me.speed = 1; input.lock(true, take); lead(); screen.hint('', 0); screen.replay({ points: rec.points, list, total: rec.n, whose, stage: whose === 'guest' || game.stage !== home ? game.stage.n : 0 });
  };
  function clear() { if (run.shelf) run.shelf.drop(); run = null; me.rec = null; bodies.lead = null; game.mech.lead = game.twin.lead = null; tools.aim = null; me.slow = false; input.release(); input.lock(false); screen.replay(null); }
  me.stop = () => { me.check(); /* с тех пор могли уйти на другой этап */ if (!run) return; const { kept, cam, tool, after, seen } = run; clear(); game.endShow(kept); near(cam.yaw); Object.assign(camera.goal, cam); if (game.tools.includes(tool)) tools.choose(tool, true); if (after) after(seen); else screen.hint(I18N.t('Всё стоит так, как было до показа'), 6000); };
  me.check = () => { if (run && (game.stage !== run.stage || !game.showing)) clear(); }; // ушли на другой этап: возвращать нечего
  me.at = () => run ? { n: run.now, i: run.list.findLastIndex((s, k) => s.from <= run.now && run.list.every((q, j) => j >= k || q.from <= run.now)), busy: !me.over && run.list.some(s => s.from <= run.now && s.to + 6 >= run.now), over: me.over, seeking: me.seeking, speed: me.speed, free: run.free } : null; // какое действие идёт сейчас

  // ---------- по действиям ----------
  function keep() { if (!run.shelf || !run.spots.has(run.n) || run.marks.some(m => m.n === run.n)) return; const state = game.bookmark(run.marks.length, run.shelf); if (state.matter) run.marks.push({ n: run.n, state }); } // null: вещества слишком много, без закладки
  function go(n) { // к шагу n: от ближайшей закладки до него, дальше быстро играем вперёд
    const m = run.marks.filter(m => m.n <= n).sort((a, b) => b.n - a.n)[0]; if (m && (n < run.n || m.n > run.n)) { game.putBack(m.state, run.shelf); run.n = m.n; } else if (n < run.n) { still_(game.again); run.n = 0; } else if (run.n < n && run.n >= run.tape.n) return; else { run.aim = n > run.n ? n : null; return; }
    run.now = run.n; input.release(); tools.aim = null; lead(); run.aim = n > run.n ? n : null; if (me.seeking) return; me.step(true);
  }
  me.seek = i => { if (run) go(i < 0 ? 0 : run.starts[Math.min(i, run.starts.length - 1)]); }; // к действию номер i, −1: на самое начало
  me.hop = d => { if (!run) return; const q = me.at(), now = run.aim === null ? run.n : run.aim; if (d > 0) { const k = run.starts.findIndex(n => n > now); if (k >= 0) me.seek(k); return; } const k = run.starts.findLastIndex(n => n < now - (q.seeking ? 0 : LONG)); go(k < 0 ? 0 : run.starts[k]); }; // к следующему или к прошлому

  me.step = (still = false) => { // перед каждым шагом мира. still: только поставить всё по местам, шага не будет
    me.check(); if (!run) return; const { tape } = run; if (run.n >= tape.n) { input.release(); run.aim = null; return; }
    if (!still) keep(); const n = run.now = run.n, q = tape.input(n); if (!still) run.n++; if (run.aim !== null && run.n >= run.aim) run.aim = null; if (q.tool && q.tool !== tools.id && (game.stage.tools.includes(q.tool) || q.tool in (game.stage.fun || {}))) tools.choose(q.tool, true);
    look(q.cam); tools.aim = { eye: q.eye, dir: q.dir, kick: q.kick }; if (still) { me.track(); return; } Object.assign(input, { down: q.down, start: q.start, up: q.up, touch: q.touch, force: q.force, finish: q.finish, right: false, over: true }); me.slow = q.slow; me.track();
    game.mech.lead = tape.mech(0, n); if (game.stage.twin) game.twin.lead = tape.mech(1, n); for (const o of [...bodies.list]) if (o && !o.fixed && !o.isBall && bodies.list[o.slot] === o && tape.gone(o.slot, o.kind, n - 2)) { if (o.K.blast) { if (o.laid) o.laid = 0, o.fuse = .001; else o.fuse ||= .001; } else bodies.chip(o, () => true, { dust: .5 }); } // в записи этот предмет уже рассыпался
    if (run.n >= tape.n && !run.seen) { run.seen = true; if (run.whole) run.whole(); }
  };
  me.track = () => { if (!run || !tools.aim) return; const { eye, dir } = tools.aim, far = tools.reach || 12, p = camera.project({ x: eye[0] + dir[0] * far, y: eye[1] + dir[1] * far, z: eye[2] + dir[2] * far }); if (p.z > 0) { input.x = p.x; input.y = p.y; } }; // где на экране был курсор. Сбоку видно, на каком он расстоянии, поэтому берём само место, куда он попал
  return me;
}
