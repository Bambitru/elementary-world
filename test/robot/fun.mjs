// FUN-режим: каждым лишним материалом этап и правда проходится, а рекорды у режима свои. node fun.mjs [часть названия]
import { open, suite, must } from './robot.mjs'; import { player } from './actions.mjs';
import { FUN_WAYS } from '../../src/play/ways.js'; import { stageById } from '../../src/stages.js';
const S = process.argv.includes('--fine') ? 4 : 3; process.argv = process.argv.filter(a => a !== '--fine');
await suite(FUN_WAYS.map(w => [`${stageById(w.stage).n} ${stageById(w.stage).name.toLowerCase()}: ${w.tool}`, async () => {
  const g = await open({ s: S, w: 480, h: 320 }), P = player(g); try {
    await P.load(w.stage); must(await g.ev(tool => { KIT.game.setFun(true); return KIT.game.tools.includes(tool); }, w.tool), 'материала нет на панели'); const was = await g.ev(() => JSON.stringify([KIT.game.save.best, KIT.game.save.ways]));
    const said = await g.ev(async ([stage, tool]) => { const gen = KIT.actor.play(KIT.wayOf(stage, tool)); let n = 0; try { while (!gen.next().done && !KIT.screen.isWon()) { KIT.actor.track(); await KIT.run(1); if (++n > 4800) return 'слишком долго'; } } catch (e) { return e.message; } finally { KIT.actor.drop(); } await KIT.run(4); return n; }, [w.stage, w.tool]);
    must(!g.errors.length, g.errors.join(' | ')); must(typeof said === 'number', said + ': ' + await P.state()); const r = await P.result(); must(r.ok, 'не дошёл: ' + r.text); must(r.w === w.tool, `способ ${r.w}, а ждали ${w.tool}`); must(await g.ev(() => KIT.game.result.fun), 'победа не из FUN-режима'); must(was === await g.ev(() => JSON.stringify([KIT.game.save.best, KIT.game.save.ways])), 'изменились обычные рекорды'); must(r.p >= 400, 'слишком дорого: ' + r.text); return `${(said / 60).toFixed(0)} с игры, ${r.text}`;
  } finally { await g.close(); }
}]));
