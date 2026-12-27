// Показ лучшего прохождения: этап начинается заново, инструменты повторяют записанные нажатия, а шар, предметы и ворота едут по записанным местам.
// Вода и песок при этом льются по-настоящему. Мир игрока до показа лежит в закладке и возвращается, чем бы показ ни кончился
import { pausesOf, stepsOf, tapeOf } from './recorder.js';

const REST = 100, CAM = ['yaw', 'pitch', 'dist', 'tx', 'ty', 'tz']; // сколько шагов смотреть на шар после победы
export function createReplay({ game, screen, input, camera, tools, bodies }) {
  const me = { get on() { return !!run; }, slow: false }; let run = null;
  me.may = () => !!game.stage && !!game.stage.pad && !game.racing && !!game.taped();
  me.start = (rec, after = null) => { // after: что сделать, когда мир вернётся
    if (run) return; const kept = game.startShow(), tape = tapeOf(rec), list = stepsOf(rec);
    run = { kept, after, tape, list, pauses: pausesOf(rec), n: 0, now: 0, rest: 0, stage: game.stage, cam: { ...camera.goal }, tool: tools.id }; input.lock(true); bodies.lead = o => tape.pose(o.slot, o.kind, Math.min(run.now, tape.n - 1)); screen.replay({ points: rec.points, list, total: rec.n });
  };
  function clear() { run = null; bodies.lead = null; game.mech.lead = game.twin.lead = null; tools.aim = null; me.slow = false; input.release(); input.lock(false); screen.replay(null); }
  function finish(say) { const { kept, cam, tool, after } = run; clear(); game.endShow(kept); Object.assign(camera.goal, cam); tools.choose(tool, true); if (after) after(); else screen.hint(say, 6000); }
  me.stop = () => { if (run) finish('Всё стоит так, как было до показа'); };
  me.check = () => { if (run && (game.stage !== run.stage || !game.showing)) clear(); }; // ушли на другой этап: возвращать нечего
  me.at = () => run ? { n: run.now, i: run.list.findLastIndex(s => s.from <= run.now), busy: run.list.some(s => s.from <= run.now && s.to + 6 >= run.now) } : null; // какое действие идёт сейчас
  me.step = () => { // перед каждым шагом мира
    me.check(); if (!run) return; const { tape } = run; if (run.n >= tape.n) { input.release(); if (++run.rest > REST) finish('Это была ваша лучшая попытка. Всё стоит, как до показа'); return; }
    for (const [a, b] of run.pauses) if (run.n === a && b > a) run.n = b; const n = run.now = run.n++, q = tape.input(n); if (q.tool && q.tool !== tools.id && game.tools.includes(q.tool)) tools.choose(q.tool, true);
    CAM.forEach((k, i) => { camera.goal[k] = camera.target[k] = q.cam[i]; }); tools.aim = { eye: q.eye, dir: q.dir }; Object.assign(input, { down: q.down, start: q.start, up: q.up, touch: q.touch, over: true }); me.slow = q.slow; me.track();
    game.mech.lead = tape.mech(0, n); if (game.stage.twin) game.twin.lead = tape.mech(1, n); for (const o of [...bodies.list]) if (o && !o.fixed && !o.isBall && bodies.list[o.slot] === o && tape.gone(o.slot, o.kind, n - 2)) { if (o.K.blast) o.fuse ||= .001; else bodies.chip(o, () => true, { dust: .5 }); } // в записи этот предмет уже рассыпался
  };
  me.track = () => { if (!run || !tools.aim) return; const { eye, dir } = tools.aim, p = camera.project({ x: eye[0] + dir[0] * 12, y: eye[1] + dir[1] * 12, z: eye[2] + dir[2] * 12 }); if (p.z > 0) { input.x = p.x; input.y = p.y; } }; // где на экране был курсор
  return me;
}
