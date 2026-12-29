// Игра на сайте: по http браузер не даёт видеокарту. Переходим на https сами, а если там никого нет, говорим, что делать
import test from 'node:test';
import assert from 'node:assert/strict';
import { toSecure } from '../../src/secure.js';

function page(href, { secure = false, there = async () => ({}) } = {}) { const u = new URL(href), log = { went: [], asked: [] }, kept = {}; return { log, kept, win: { isSecureContext: secure, location: { protocol: u.protocol, port: u.port, href, replace: x => log.went.push(x) }, sessionStorage: { getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = String(v); } }, fetch: async (x, o) => { log.asked.push([x, o.mode, o.method]); return there(); } } }; }

test('https, файл и свой компьютер: ничего не делаем', async () => { for (const href of ['https://site.ru/elemental.html', 'file:///C:/elemental.html', 'http://localhost:8080/']) { const p = page(href, { secure: true }); assert.equal(await toSecure(p.win), 'ok'); assert.deepEqual([p.log.went, p.log.asked], [[], []]); } });
test('открыли по http, а https отвечает: переходим на тот же адрес', async () => { const p = page('http://site.ru/game/elemental.html?s=3#x'); assert.equal(await toSecure(p.win), 'moved'); assert.deepEqual(p.log.went, ['https://site.ru/game/elemental.html?s=3#x']); assert.deepEqual(p.log.asked, [['https://site.ru/game/elemental.html?s=3#x', 'no-cors', 'HEAD']]); });
test('https не отвечает или молчит: остаёмся и объясняем', async () => { for (const there of [async () => { throw new TypeError('Failed to fetch'); }, () => new Promise(() => { })]) { const p = page('http://site.ru/', { there }); assert.equal(await toSecure(p.win, { limit: 30 }), 'stuck'); assert.deepEqual(p.log.went, []); } });
test('сайт возвращает с https обратно на http: по кругу не ходим', async () => { const p = page('http://site.ru/'); assert.equal(await toSecure(p.win), 'moved'); assert.equal(await toSecure(p.win), 'stuck'); assert.equal(p.log.went.length, 1); });
test('свой порт: на https его, скорее всего, нет, сами не переходим', async () => { const p = page('http://192.168.0.5:8080/elemental.html'); assert.equal(await toSecure(p.win), 'stuck'); assert.deepEqual(p.log.asked, []); });
test('память страницы закрыта: всё равно не падаем', async () => { const p = page('http://site.ru/'); Object.defineProperty(p.win, 'sessionStorage', { get() { throw new Error('закрыто'); } }); assert.equal(await toSecure(p.win), 'stuck'); });
