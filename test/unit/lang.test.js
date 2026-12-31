// Языки: каждая фраза игры переведена на все шесть, подстановки на месте, язык выбирается сам
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../../src/', import.meta.url), read = p => readFileSync(new URL(p, root), 'utf8'), LANG = read('lang.js'), PAGE = read('page.html'), COLS = ['ru', 'en', 'de', 'zh', 'fr', 'eo'];
const DICT = JSON.parse('[' + LANG.slice(LANG.indexOf('const DICT=[') + 12, LANG.indexOf('\n];')).trim().replace(/,$/, '') + ']'), KEYS = new Map(DICT.map(r => [r[0], r]));
const files = readdirSync(root, { recursive: true }).filter(f => f.endsWith('.js') && f !== 'lang.js'), unquote = s => vm.runInNewContext(s), used = new Map(); for (const f of files) for (const m of read(f).matchAll(/I18N\.t\(\s*('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`)/g)) used.set(unquote(m[1]), f);
const page = PAGE.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, ''), inHtml = [...page.matchAll(/<p id="(?:how|howFly|howRoll|howTrek)"[^>]*>([\s\S]*?)<\/p>/g)].map(m => m[1]), inPage = [...inHtml, ...[...inHtml.reduce((s, h) => s.replace(h, ''), page).matchAll(/>([^<>]+)</g)].map(m => m[1].trim()), ...[...page.matchAll(/(?:aria-label|title|placeholder)="([^"]+)"/g)].map(m => m[1])].filter(s => /[А-Яа-яЁё]/.test(s));
const marks = s => (s.match(/\{\d\}/g) || []).sort().join(), count = (s, x) => s.split(x).length - 1;
function speak(languages, saved, name = '') { // тот же файл, но будто в браузере с такими языками
  const store = saved === undefined ? {} : { 'elementary-world-gpu': saved }, win = { name }, box = { document: { documentElement: { dataset: {} } }, window: win, navigator: { languages, language: languages[0] }, localStorage: { getItem: k => store[k] ?? null }, performance: { getEntriesByType: () => [{ type: 'navigate' }] }, console: { warn: (...a) => { throw Error(a.join(' ')); } } }; vm.createContext(box); vm.runInContext(LANG, box); return Object.assign(box.I18N, { window: win });
}

test('каждая фраза из программы и со страницы есть в словаре', () => {
  assert.ok(used.size > 700 && inPage.length > 60, `фраз ${used.size} и ${inPage.length}: проверка пустая`); assert.deepEqual([...used].filter(([k]) => !KEYS.has(k)).map(([k, f]) => `${f}: ${k}`), []);
  assert.deepEqual(inPage.filter(s => !KEYS.has(s) && !/^(Русский|\d)/.test(s)), []);
});
test('в словаре шесть слов в строке, ничего не пропущено, не повторяется и не лежит без дела', () => {
  const bad = []; for (const r of DICT) { const say = w => bad.push(`${w}: ${r[0].slice(0, 60)}`); if (r.length !== 6 || r.some(s => typeof s !== 'string' || !s.trim())) say('не все языки'); r.forEach((s, i) => { if (i && marks(s) !== marks(r[0])) say(COLS[i] + ' подстановки'); if (i && count(s, '\n') !== count(r[0], '\n')) say(COLS[i] + ' строки'); if (i && count(s, '<br>') !== count(r[0], '<br>')) say(COLS[i] + ' <br>'); if (i && /[А-Яа-яЁё]/.test(s)) say(COLS[i] + ' русские буквы'); }); }
  assert.deepEqual(bad, []); assert.equal(KEYS.size, DICT.length, 'есть повторы'); const all = new Set([...used.keys(), ...inPage, 'Элементарный мир']); assert.deepEqual(DICT.map(r => r[0]).filter(k => !all.has(k)), []);
});
test('язык: сохранённый, потом языки браузера, потом английский', () => {
  assert.equal(speak(['ru-RU', 'en']).lang, 'ru'); assert.equal(speak(['de-AT']).lang, 'de'); assert.equal(speak(['zh-TW']).lang, 'zh'); assert.equal(speak(['it', 'fr-CA']).lang, 'fr'); assert.equal(speak(['it', 'ja']).lang, 'en'); assert.equal(speak([undefined]).lang, 'en');
  assert.equal(speak(['ru'], '{"lang":"eo"}').lang, 'eo'); assert.equal(speak(['ru'], '{"lang":"xx"}').lang, 'ru'); assert.equal(speak(['ru'], 'мусор').lang, 'ru'); assert.equal(speak(['ru'], undefined, 'ew-lang=de').lang, 'de');
  const late = speak(['ru']); assert.equal(late.use('fr'), true); assert.equal(late.lang, 'fr'); assert.equal(late.window.name, 'ew-lang=fr'); for (const l of ['fr', 'xx', undefined]) assert.equal(late.use(l), false, 'менять нечего: ' + l); assert.equal(late.lang, 'fr');
});
test('язык меняется на ходу: фраза, взятая раньше, читается уже на новом', () => {
  const L = speak(['ru']), water = L.t('Вода'), low = L.lower(water), gem = L.t('Кристалл! Уже {0} из {1}', 3, water), all = () => [water, low, gem, `${water}!`, water + '!', [water, low].join()].map(String); assert.deepEqual(all().slice(0, 2), ['Вода', 'вода']); assert.equal(water.length, 4); assert.equal(water.replace('В', 'в'), 'вода'); assert.equal(water.charAt(0), 'В'); assert.equal(JSON.stringify({ water }), '{"water":"Вода"}');
  for (const [i, l] of COLS.entries()) { if (l !== 'ru') assert.equal(L.use(l), true); const w = KEYS.get('Вода')[i]; assert.deepEqual(all(), [w, l === 'de' ? w : w.toLowerCase(), KEYS.get('Кристалл! Уже {0} из {1}')[i].replace('{0}', 3).replace('{1}', w), w + '!', w + '!', `${w},${l === 'de' ? w : w.toLowerCase()}`]); }
  assert.equal(L.use('de'), true); assert.equal(L.dec('1.5'), '1,5'); assert.equal(L.CAP.Z, 'Y'); assert.equal(L.tag, 'de-DE'); assert.equal(L.use('ru'), true); assert.equal(String(water), 'Вода'); assert.equal(L.second, undefined);
});
test('подстановки, числа и счёт слов', () => {
  const en = speak(['en']), de = speak(['de']), fr = speak(['fr']), ru = speak(['ru']); assert.match(String(en.t('Кристалл! Уже {0} из {1}', 3, 9)), /3.*9/); assert.equal(String(ru.t('Дальше|~play')), 'Дальше'); assert.equal(de.dec('1.5'), '1,5'); assert.equal(en.dec('1.5'), '1.5');
  assert.equal(en.many(1, 'win', 'wins', 'wins'), '1 win'); assert.equal(en.many(21, 'win', 'wins', 'wins'), '21 wins'); assert.equal(fr.many(0, 'jour', 'jours', 'jours'), '0 jour'); assert.deepEqual([1, 2, 5, 11, 21, 22].map(n => ru.many(n, 'раз', 'раза', 'разов')), ['1 раз', '2 раза', '5 разов', '11 разов', '21 раз', '22 раза']); assert.equal(ru.num(9999.4), '9999'); assert.throws(() => String(en.t('такой фразы нет')), /нет перевода/);
});
test('вдвоём за одной клавиатурой: второму ни на одном языке не говорят чужих клавиш', () => {
  const swap = (s, list) => list.reduce((t, [a, b]) => t.replace(a, b), s); for (let i = 1; i < 6; i++) { const L = speak([COLS[i]]); for (const r of DICT) { if (/WASD/.test(r[0])) assert.ok(!/WASD|ZQSD/.test(swap(r[i], L.second)), `${COLS[i]}: ${swap(r[i], L.second)}`); if (/WASD или стрелки/.test(r[0])) assert.ok(/WASD|ZQSD/.test(swap(r[i], L.first)), `${COLS[i]}, первому: ${swap(r[i], L.first)}`); if (/[Пп]робел/.test(r[0]) && r[0] !== 'Пробел') assert.ok(swap(r[i], L.second) !== r[i], `${COLS[i]}, пробел: ${r[i]}`); } }
});
test('на планшете слова про мышь меняются на слова про палец на каждом языке', () => {
  const pairs = [...read('ui/words.js').matchAll(/\[I18N\.t\('([^']+)'\), I18N\.t\('([^']+)'\)\]/g)].map(m => [m[1], m[2]]); assert.ok(pairs.length >= 11, 'пар ' + pairs.length); const bad = []; for (const r of DICT) for (const [mouse] of pairs) if (r[0] !== mouse && r[0].includes(mouse)) for (let i = 1; i < 6; i++) if (!r[i].includes(KEYS.get(mouse)[i])) bad.push(`${COLS[i]}: в «${r[i]}» нет «${KEYS.get(mouse)[i]}»`); assert.deepEqual(bad, []);
});
