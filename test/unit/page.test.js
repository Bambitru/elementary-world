// Разметка страницы: кнопки и всплывающие подсказки понятны без объяснений
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../../src/page.html', import.meta.url), 'utf8'), screen = readFileSync(new URL('../../src/ui/screen.js', import.meta.url), 'utf8');
test('всплывающая подсказка говорит словами, а не одной буквой клавиши', () => { const titles = [...page.matchAll(/title="([^"]*)"/g)].map(m => m[1]); assert.ok(titles.length > 15); for (const t of titles) assert.ok(t.length > 3 && (/[а-яё]{3}/i.test(t)), `непонятно: «${t}»`); });
test('итог этапа: дальше, улучшить и запись. Наряд надевают в «Примерочной»', () => { const won = page.slice(page.indexOf('id="won"'), page.indexOf('id="race"')); assert.deepEqual([...won.matchAll(/<button[^>]*id="(\w+)"/g)].map(m => m[1]), ['next', 'better', 'tapeWon']); assert.match(screen, /«Примерочной»/); assert.ok(!/tryOn/.test(page + screen)); });
