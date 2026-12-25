# Элементарный мир

Браузерная головоломка с физикой: шар, вода, песок, лава, лёд, огонь. Вся игра собирается в один файл, интернет ей не нужен.

## Собрать

```
npm install
npm run build        # dist/Элементарный мир.html
```

Открывать двойным щелчком в свежем Chrome или Edge, на Mac ещё в Safari 26. Нужен WebGPU.

## Проверить

```
npm test                                  # правила, предметы, свет, украшения: без видеокарты
node test/robot/ways.mjs                  # робот проходит все 11 способов на три звезды
node test/robot/ways.mjs --fine           # то же на мелкой сетке
LAG=2 node test/robot/ways.mjs            # то же с опаздывающей видеокартой
node test/robot/world.mjs                 # покой, склейка, пар, толчки
node test/robot/rewind.mjs                # перемотка
node test/robot/sandbox.mjs               # песочница
node test/robot/live.mjs                  # настоящая игра мышью, сохранение, сбои
node test/robot/beauty.mjs                # красивая графика, снимки в shots/
node test/robot/screen.mjs --shots        # ничего не наезжает в окнах девяти размеров
```

Роботу нужны Chrome и Playwright: пути в `test/robot/robot.mjs`, меняются через `CHROME` и `PLAYWRIGHT_DIR`.

## Что где

- `src/stages.js` этапы и песочница. Новый этап это одно описание: остров, шар, площадка, цены, подсказки
- `src/materials.js` вещества. Новое вещество это одна запись: из неё собираются физика, превращения и раскраска
- `src/objects.js` крупные предметы; `src/score.js` очки, звёзды, награды, сохранение
- `src/engine/` движок: `matter.js` и `wgsl/` вещества на видеокарте, `bodies.js` предметы на Rapier, `rewind.js` перемотка, `pace.js` подстройка под видеокарту
- `src/view/` картинка: `simple.js` простая, `rich/` красивая (`lights.js` свет этапов, `tiles.js` рисунок блоков, `decor.js` трава и деревья)
- `src/play/` инструменты, ход этапа, мышь; `src/ui/` экран; `src/main.js` запуск
- `src/bus.js` события `hit`, `splash`, `crack`, `kick`, `burn`, `win` с местом и силой: сюда подключатся звуки

Адрес с `?rich=0` открывает простую картинку, `?s=3` и `?s=4` крупную и мелкую сетку, `?stage=lava` нужный этап.
