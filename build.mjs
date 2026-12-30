// Собирает всю игру в один файл: dist/elemental.html
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const here = new URL('.', import.meta.url), read = p => readFileSync(new URL(p, here)), OUT = 'dist/elemental.html', two = n => String(n).padStart(2, '0'), day = new Date(), RELEASE = `${JSON.parse(read('package.json')).version.split('.')[0]} от ${two(day.getDate())}.${two(day.getMonth() + 1)}.${day.getFullYear()}`; // номер выпуска: первое число версии
const face = (part, range) => `@font-face{font-family:"Press Start 2P";font-display:block;src:url(data:font/woff2;base64,${read(`node_modules/@fontsource/press-start-2p/files/press-start-2p-${part}-400-normal.woff2`).toString('base64')}) format("woff2");unicode-range:${range}}`;
const fonts = [face('latin', 'U+0000-00FF,U+0152-0153,U+2000-206F,U+2212,U+2215'), face('latin-ext', 'U+0108-0151,U+0154-016D'), face('cyrillic', 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116')].join('\n');
const lang = { name: 'язык уже в начале страницы', setup(b) { b.onLoad({ filter: /[\\/]src[\\/]lang\.js$/ }, () => ({ contents: '' })); } };
// Rapier хранит свой движок строкой base64 на четыре мегабайта. Кладём его сжатым, при запуске браузер распакует сам
const tight = { name: 'Rapier сжатым', setup(b) { b.onLoad({ filter: /rapier\.mjs$/ }, a => {
  const text = readFileSync(a.path, 'utf8'); let n = 0; const contents = text.replace(/[\w$]+\.toByteArray\("([A-Za-z0-9+/=]{100000,})"\)\.buffer/g, (_, s) => { n++; return `unpackWasm("${deflateRawSync(Buffer.from(s, 'base64'), { level: 9 }).toString('base64')}")`; });
  if (n !== 1) throw new Error('Rapier устроен иначе: движок не нашёлся'); return { contents: contents + `\nfunction unpackWasm(s){const t=atob(s),a=new Uint8Array(t.length);for(let i=0;i<t.length;i++)a[i]=t.charCodeAt(i);return new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer()}`, loader: 'js' }; }); } };
const code = await build({ plugins: [lang, tight], entryPoints: [fileURLToPath(new URL('src/main.js', here))], bundle: true, format: 'iife', write: false, charset: 'utf8', target: 'es2022', legalComments: 'none', minifyWhitespace: true, define: { 'import.meta.url': '""', __RELEASE__: JSON.stringify(RELEASE) }, logLevel: 'error' });
const js = code.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const page = '\ufeff' /* метка UTF-8: сайт может назвать другую кодировку, а метка в самом файле важнее, и русские буквы не превратятся в кашу */ + read('src/page.html').toString().replace('/*FONT*/', () => fonts).replace('/*STYLE*/', () => read('src/style.css').toString()).replace('/*LANG*/', () => read('src/lang.js').toString().trim().replace(/<\/script/gi, '<\\/script')).replace('/*SCRIPT*/', () => js);
mkdirSync(new URL('dist/', here), { recursive: true }); writeFileSync(new URL(OUT, here), page);
console.log(OUT, (Buffer.byteLength(page) / 1e6).toFixed(2) + ' МБ');
