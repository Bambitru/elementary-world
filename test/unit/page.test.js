// Разметка страницы: кнопки и всплывающие подсказки понятны без объяснений
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TIPS } from '../../src/ui/bubble.js';

const page = readFileSync(new URL('../../src/page.html', import.meta.url), 'utf8'), screen = readFileSync(new URL('../../src/ui/screen.js', import.meta.url), 'utf8');
test('всплывающая подсказка говорит словами, а не одной буквой клавиши', () => { const titles = [...page.matchAll(/title="([^"]*)"/g)].map(m => m[1]), tips = Object.values(TIPS).map(t => t[0]); assert.ok(tips.length > 25); for (const t of [...titles, ...tips]) assert.ok(/[а-яё]{3}/i.test(t), `непонятно: «${t}»`); });
test('итог этапа: дальше, улучшить и запись. Где искать наряд, сказано словами', () => { const won = page.slice(page.indexOf('id="won"'), page.indexOf('id="race"')); assert.deepEqual([...won.matchAll(/<button[^>]*id="(\w+)"/g)].map(m => m[1]), ['next', 'better', 'tapeThis', 'tapeWon']); assert.match(screen, /меню «Ещё», «Примерочная»/); assert.ok(!/tryOn/.test(page + screen)); });
