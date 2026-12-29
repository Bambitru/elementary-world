// Робот: открывает собранный файл в Chrome с программной видеокартой и играет через ручки ?test
import { createRequire } from 'node:module'; import { existsSync, mkdtempSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const TOOLS = process.env.PLAYWRIGHT_DIR || '/opt/npm-tools/node_modules/', require = createRequire(TOOLS), { chromium } = require('playwright'), sharp = require('sharp');
const ROOT = path.resolve(import.meta.dirname, '../..'), FILE = process.env.GAME || path.join(ROOT, 'dist/elemental.html'), CHROME = process.env.CHROME || '/usr/bin/google-chrome', TONGUE = process.env.TONGUE || 'ru', LOCALE = { ru: 'ru-RU', en: 'en-GB', de: 'de-DE', zh: 'zh-CN', fr: 'fr-FR', eo: 'eo' }; // TONGUE=de: игра на другом языке, проверки словами рассчитаны на русский

export const GAME = FILE;
export async function open({ s = 3, w = 600, h = 400, q = '', live = false, smooth = false, touch = false, storage = null, profile = false, tongue = TONGUE, url = '', extra = [] } = {}) { // profile: обычный профиль на диске, без него окно как в режиме инкогнито
  if (!existsSync(FILE)) throw new Error('Сначала соберите игру: npm run build');
  const args = ['--no-sandbox', '--enable-unsafe-webgpu', '--disable-background-networking', ...extra, ...(live ? ['--use-vulkan=swiftshader', '--enable-features=Vulkan', '--use-angle=vulkan'] : ['--use-webgpu-adapter=swiftshader'])];
  const look = { viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, locale: LOCALE[tongue] || tongue }, dir = profile ? mkdtempSync(path.join(tmpdir(), 'mir-')) : '', browser = profile ? await chromium.launchPersistentContext(dir, { executablePath: CHROME, headless: true, args, ...look }) : await chromium.launch({ executablePath: CHROME, headless: true, args }), context = profile ? browser : await browser.newContext(look), page = await context.newPage(), errors = [];
  page.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/favicon|ERR_/.test(t)) errors.push(t.slice(0, 500)); }); page.on('pageerror', e => errors.push(String(e.stack || e).slice(0, 700)));
  if (storage) await page.addInitScript(storage);
  await page.goto((url || pathToFileURL(FILE).href) + `?s=${s}${live ? '' : `&test&smooth=${smooth ? 1 : 0}`}${q}`);
  if (!live) await page.waitForFunction('globalThis.KIT?.ready || !document.getElementById("stop").hidden', null, { timeout: 180000 });
  const ev = (f, a) => page.evaluate(f, a), stop = await ev(() => document.getElementById('stop').hidden ? '' : document.getElementById('stopText').textContent); if (stop) errors.push('стоп: ' + stop);
  const pixels = () => ev(async () => { const r = await KIT.shot(); let t = ''; for (let i = 0; i < r.data.length; i += 32768) t += String.fromCharCode.apply(null, r.data.subarray(i, i + 32768)); return { ...r, data: btoa(t) }; });
  async function shot(name, { ui = false } = {}) { // кадр игры; с ui поверх него настоящий интерфейс
    const r = await pixels(), raw = Buffer.from(r.data, 'base64'), out = Buffer.alloc(r.W * r.H * 3), sw = r.fmt.startsWith('bgra'); for (let y = 0; y < r.H; y++) for (let x = 0; x < r.W; x++) { const i = y * r.bpr + x * 4, j = (y * r.W + x) * 3; out[j] = raw[i + (sw ? 2 : 0)]; out[j + 1] = raw[i + 1]; out[j + 2] = raw[i + (sw ? 0 : 2)]; }
    const img = sharp(out, { raw: { width: r.W, height: r.H, channels: 3 } }), file = path.join(ROOT, 'shots', name); if (!ui) return img.jpeg({ quality: 88 }).toFile(file + '.jpg');
    const url = 'data:image/png;base64,' + (await img.png().toBuffer()).toString('base64'); await ev(u => { const v = document.getElementById('view'); let i = document.getElementById('photo'); if (!i) { i = new Image(); i.id = 'photo'; i.style.cssText = 'position:fixed;inset:0;width:100%;height:100%'; v.after(i); } i.src = u; document.getElementById('fps').textContent = '60'; return i.decode(); }, url);
    await page.screenshot({ path: file + '.png' }); await ev(() => document.getElementById('photo').remove());
  }
  return { page, ev, shot, errors, close: async () => { await browser.close(); if (dir) rmSync(dir, { recursive: true, force: true }); }, run: n => ev(n => KIT.run(n), n) };
}

// Маленький прогон проверок: имя, функция; отчёт строками, код выхода 1 при провале
export async function suite(list) {
  const only = process.argv.slice(2).filter(a => !a.startsWith('--')); let bad = 0;
  for (const [name, fn] of list) { if (only.length && !only.some(o => name.includes(o))) continue; const t0 = Date.now(); let note = ''; try { note = await fn() || ''; console.log(`ок     ${name} · ${note} · ${((Date.now() - t0) / 1000).toFixed(0)} с`); } catch (e) { bad++; console.log(`ПРОВАЛ ${name} · ${String(e.stack || e).split('\n    at ')[0].slice(0, 1600)}`); } }
  if (bad) process.exitCode = 1; return bad;
}
export const must = (ok, text) => { if (!ok) throw new Error(text); };
