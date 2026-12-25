// Собирает всю игру в один файл: dist/Элементарный мир.html
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const here = new URL('.', import.meta.url), read = p => readFileSync(new URL(p, here)), OUT = 'dist/Элементарный мир.html';
const face = (part, range) => `@font-face{font-family:"Press Start 2P";font-display:block;src:url(data:font/woff2;base64,${read(`node_modules/@fontsource/press-start-2p/files/press-start-2p-${part}-400-normal.woff2`).toString('base64')}) format("woff2");unicode-range:${range}}`;
const fonts = [face('latin', 'U+0000-00FF,U+2000-206F,U+2212,U+2215'), face('cyrillic', 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116')].join('\n');
const code = await build({ entryPoints: [new URL('src/main.js', here).pathname], bundle: true, format: 'iife', write: false, charset: 'utf8', target: 'es2022', legalComments: 'none', minifyWhitespace: true, define: { 'import.meta.url': '""' }, logLevel: 'error' });
const js = code.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const page = read('src/page.html').toString().replace('/*FONT*/', () => fonts).replace('/*STYLE*/', () => read('src/style.css').toString()).replace('/*SCRIPT*/', () => js);
mkdirSync(new URL('dist/', here), { recursive: true }); writeFileSync(new URL(OUT, here), page);
console.log(OUT, (Buffer.byteLength(page) / 1e6).toFixed(2) + ' МБ');
