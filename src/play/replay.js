// Показ записи, своей или чужой, этого этапа или другого: этап начинается заново, инструменты повторяют записанные нажатия, а шар, предметы и ворота едут по записанным местам.
// Вода и песок при этом льются по-настоящему. Мир игрока до показа лежит в закладке и возвращается, чем бы показ ни кончился
import { squeeze, stepsOf, tapeOf } from './recorder.js';
import { stageById } from '../stages.js';

const REST = 100, CAM = ['yaw', 'pitch', 'dist', 'tx', 'ty', 'tz']; // сколько шагов смотреть на шар после победы
export function createReplay({ game, screen, input, camera, tools, bodies }) {
  const me = { get on() { return !!run; }, slow: false, rec: null /* что сейчас показывают */ }; let run = null;
  me.may = () => !!game.stage && !!game.stage.pad && !game.racing && !!game.taped();
  me.start = (rec, { after = null, guest = false } = {}) => { // after: что сделать, когда мир вернётся; ему скажут, досмотрели ли до конца. guest: запись другого игрока
    if (run) return; rec = squeeze(rec); /* в прежних записях раздумья остались */ const cam = { ...camera.goal }, tool = tools.id, home = game.stage, kept = game.startShow(stageById(rec.id)), tape = tapeOf(rec), list = stepsOf(rec);
    me.rec = rec; run = { kept, after, tape, list, n: 0, now: 0, rest: 0, stage: game.stage, cam, tool }; input.lock(true); bodies.lead = o => tape.pose(o.slot, o.kind, Math.min(run.now, tape.n - 1)); screen.hint('', 0); screen.replay({ points: rec.points, list, total: rec.n, guest, stage: guest || game.stage !== home ? game.stage.n : 0 });
  };
  function clear() { run = null; me.rec = null; bodies.lead = null; game.mech.lead = game.twin.lead = null; tools.aim = null; me.slow = false; input.release(); input.lock(false); screen.replay(null); }
  function finish(say, whole = false) { const { kept, cam, tool, after } = run; clear(); game.endShow(kept); Object.assign(camera.goal, cam); tools.choose(tool, true); if (after) after(whole); else screen.hint(say, 6000); }
  me.stop = () => { if (run) finish('Всё стоит так, как было до показа'); };
  me.check = () => { if (run && (game.stage !== run.stage || !game.showing)) clear(); }; // ушли на другой этап: возвращать нечего
  me.at = () => run ? { n: run.now, i: run.list.findLastIndex(s => s.from <= run.now), busy: run.list.some(s => s.from <= run.now && s.to + 6 >= run.now) } : null; // какое действие идёт сейчас
  me.step = () => { // перед каждым шагом мира
    me.check(); if (!run) return; const { tape } = run; if (run.n >= tape.n) { input.release(); if (++run.rest > REST) finish('Это была ваша лучшая попытка. Всё стоит, как до показа', true); return; }
    const n = run.now = run.n++, q = tape.input(n); if (q.tool && q.tool !== tools.id && game.tools.includes(q.tool)) tools.choose(q.tool, true);
    CAM.forEach((k, i) => { camera.goal[k] = camera.target[k] = q.cam[i]; }); tools.aim = { eye: q.eye, dir: q.dir, kick: q.kick }; Object.assign(input, { down: q.down, start: q.start, up: q.up, touch: q.touch, force: q.force, finish: q.finish, right: false, over: true }); me.slow = q.slow; me.track();
    game.mech.lead = tape.mech(0, n); if (game.stage.twin) game.twin.lead = tape.mech(1, n); for (const o of [...bodies.list]) if (o && !o.fixed && !o.isBall && bodies.list[o.slot] === o && tape.gone(o.slot, o.kind, n - 2)) { if (o.K.blast) o.fuse ||= .001; else bodies.chip(o, () => true, { dust: .5 }); } // в записи этот предмет уже рассыпался
  };
  me.track = () => { if (!run || !tools.aim) return; const { eye, dir } = tools.aim, p = camera.project({ x: eye[0] + dir[0] * 12, y: eye[1] + dir[1] * 12, z: eye[2] + dir[2] * 12 }); if (p.z > 0) { input.x = p.x; input.y = p.y; } }; // где на экране был курсор
  return me;
}
