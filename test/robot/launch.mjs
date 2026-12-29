// Капризная видеокарта: отключилась посреди запуска и не сразу открывается снова. Игра ждёт её и открывается полегче. node launch.mjs
import { open, suite, must } from './robot.mjs';
const FLAKY = `{ const ask = GPUAdapter.prototype.requestDevice; let n = 0; globalThis.CALLS = []; GPUAdapter.prototype.requestDevice = async function (o) { n++; CALLS.push(Math.round(performance.now())); if (n === 1) { const d = await ask.call(this, o); setTimeout(() => d.destroy(), 120); return d; } if (n < 4) throw new Error('Failed to create device: DXGI_ERROR_DEVICE_REMOVED'); return ask.call(this, o); }; }`; // первый раз видеокарта отключается через 0,12 с, потом два раза не открывается
const DEAD = `GPUAdapter.prototype.requestDevice = async function () { throw new Error('Failed to create device: DXGI_ERROR_DEVICE_REMOVED'); };`;
await suite([
  ['отключилась при запуске, дважды не открылась: игра подождала и идёт', async () => {
    const g = await open({ live: true, w: 640, h: 420, q: '&test=live&smooth=0', storage: FLAKY }), { page, ev } = g; try {
      await page.waitForFunction('document.getElementById("load").hidden && globalThis.KIT && KIT.game.stage', null, { timeout: 120000 }); const calls = await ev(() => CALLS); must(calls.length === 4, 'открывали раз: ' + calls.length); must(calls[2] - calls[1] > 900 && calls[3] - calls[2] > 1900, 'паузы не растут: ' + calls.join()); must(await ev(() => document.getElementById('stop').hidden && !KIT.draw.rich), 'начало не полегче'); await page.waitForFunction('KIT.matter.frame > 8', null, { timeout: 60000 }); return `запросы на ${calls.map(c => (c / 1000).toFixed(1)).join(', ')} с`;
    } finally { await g.close(); }
  }],
  ['не открылась совсем: окно с причиной, советами и данными', async () => {
    const g = await open({ live: true, w: 640, h: 420, q: '&test=live&smooth=0', storage: DEAD }), { page, ev } = g; try { const t0 = Date.now(); await page.waitForFunction('!document.getElementById("stop").hidden', null, { timeout: 90000 }); const sec = (Date.now() - t0) / 1000, r = await ev(async () => { for (let i = 0; i < 40 && !document.getElementById('faultText').value; i++) await new Promise(r => setTimeout(r, 100)); return { title: document.getElementById('stopTitle').textContent, tips: document.querySelectorAll('#stopTips li').length, data: document.getElementById('faultText').value }; }); must(/Видеокарта отключилась/.test(r.title) && r.tips === 3, r.title + ' ' + r.tips); must(/не открылась: Failed to create device: DXGI_ERROR_DEVICE_REMOVED/.test(r.data) && /ещё не готова, ждём 5 с/.test(r.data), r.data.slice(0, 900)); must(sec < 40, `ждали ${sec} с`); return `через ${sec.toFixed(0)} с`; } finally { await g.close(); }
  }]
]);
