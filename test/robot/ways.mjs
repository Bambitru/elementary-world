// Все способы пройти этапы, каждый на три звезды: так подобраны цены. Движения те же, что показывает подсказка в игре, см. src/play/ways.js
// node test/robot/ways.mjs [--fine] [часть названия], LAG=2 добавляет задержку ответа, как на настоящей видеокарте
import { open, suite, must } from './robot.mjs'; import { player } from './actions.mjs';
import { WAYS } from '../../src/play/ways.js'; import { stageById } from '../../src/stages.js';
const S = process.argv.includes('--fine') ? 4 : 3; process.argv = process.argv.filter(a => a !== '--fine');
const BY = { water: 'водой', sand: 'песком', hand: 'рукой', hammer: 'молотом', cold: 'морозом', fire: 'огнём', lava: 'лавой', oil: 'маслом', powder: 'порохом', spark: 'током', salt: 'солью', magnet: 'магнитом', wind: 'ветром', metal: 'металлом' }, file = name => name.replace(/[: ]+/g, '-');
await suite(WAYS.map(w => [`${stageById(w.stage).name.toLowerCase()}: ${BY[w.tool]}`, w]).map(([name, w]) => [name, async () => {
  const g = await open({ s: S, w: 480, h: 320 }), P = player(g); try {
    await P.load(w.stage); if (process.env.LAG) await P.lag(+process.env.LAG); const said = await g.ev(async ([stage, tool]) => { const gen = KIT.actor.play(KIT.wayOf(stage, tool)); let n = 0; try { while (!gen.next().done && !KIT.screen.isWon()) { KIT.actor.track(); await KIT.run(1); if (++n > 4800) return 'слишком долго'; } } catch (e) { return e.message; } finally { KIT.actor.drop(); } await KIT.run(4); return n; }, [w.stage, w.tool]);
    if (process.env.PEEK) await g.shot('peek-' + file(name)); must(!g.errors.length, g.errors.join(' | ')); must(typeof said === 'number', said + ': ' + await P.state()); const r = await P.result(); if (process.env.SHOTS) await g.shot('way-' + file(name)); must(r.ok, 'не дошёл: ' + r.text); must(r.w === w.tool, `способ ${r.w}, а ждали ${w.tool}`); must(r.s === 3, 'мало звёзд: ' + r.text); return `${(said / 60).toFixed(0)} с игры, ${r.text}`;
  } finally { await g.close(); }
}]));
