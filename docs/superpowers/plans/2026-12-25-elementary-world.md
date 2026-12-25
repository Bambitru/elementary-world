# «Элементарный мир», выпуск 1: план сборки

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** один файл `Элементарный мир.html`, который открывается двойным щелчком без интернета: пять этапов, очки и рейтинг, песочница с наградами, перемотка времени.

**Architecture:** вещества (вода, песок, лава, лёд, пар) считает видеокарта частицами MLS-MPM в вычислительных шейдерах; крупные предметы и удары считает Rapier на процессоре; связь двусторонняя через сетку. Вещества, предметы и этапы заданы таблицами, из таблицы веществ собирается WGSL. Игровые правила (очки, награды, сохранение) чистые функции без видеокарты.

**Tech Stack:** JavaScript без фреймворков, WebGPU/WGSL, `@dimforge/rapier3d-compat` 0.21.0, `esbuild` (сборка в один файл), `node --test`, Playwright + Chrome с программной видеокартой.

**Spec:** https://claude.ai/artifact/167iLy1MDUVyG8UP6ZpfQF («Элементарный мир: описание игры»). Черновик-образец физики: `/home/claude/spike`.

## Global Constraints

- Открывается с диска (`file://`), ни одного обращения в сеть. Рекорды в `localStorage`, ключ `elementary-world`.
- Весь текст на экране русский, без длинных тире. Название: «Элементарный мир».
- Счёт: 1000 минус ресурсы, каждый толчок умножает остаток на 0,9, не меньше 1. Звёзды: 3 от 600, 2 от 400, иначе 1. Способ засчитан по инструменту, на который ушло больше всего очков. Рейтинг: сумма лучших.
- Награды в песочницу: 1 вода, песок; 2 рука, молот, камень; 3 деревянный ящик; 4 мороз, лава; 5 огонь, лёд; все 11 способов: железо. «Открыть всё» снимает замки.
- На этапе 2 или 3 инструмента. У каждого этапа минимум 2 проверенных способа в обоих режимах.
- Режимы: S=4 клетки на блок для мощных видеокарт, S=3 для встроенных. 60 шагов физики в секунду, G=20 блоков/с², сетка 16×11×16 блоков.
- Предел 40 000 мелких кубиков: выше одинаковые соседи склеиваются (до 8 в один), масса и тепло сохраняются. fps ниже 42 держится 1,5 с: предел сам снижается, не ниже 8000.
- Покой: на экране меньше 0,01 кубика/с.
- Перемотка: снимок каждые 10 шагов, 10 с при S=4, 5 с при S=3; возвращает очки и толчки.
- Вода рисуется шариками, остальное кубиками.

## Review Focus

1. Нажали на шар и не потянули (или потянули меньше 0,45 блока): толчок не засчитан, очки целы.
2. `localStorage` закрыт или испорчен: игра стартует с чистым сохранением.
3. Этап сменили, пока видеокарта считала прошлый: старые силы не толкают новые предметы.
4. Перемотка на пустой ленте, до начала этапа и после победы: без ошибок, раньше начала не уходит.
5. Вкладку свернули на минуту: мир не прыгает, лишние шаги не копятся.

## Файлы

- `build.mjs` собирает `src/page.html`, `src/style.css` и код в `dist/Элементарный мир.html`
- `src/config.js` размеры и режимы; `src/math.js` векторы и повороты; `src/bus.js` события движка (место для звуков)
- `src/materials.js` таблица веществ и WGSL из неё; `src/objects.js` таблица крупных предметов и их раскраска; `src/stages.js` этапы и песочница; `src/score.js` правила счёта и сохранение
- `src/engine/`: `gpu.js` видеокарта, `ground.js` остров, `matter.js` вещества и порядок проходов, `bodies.js` предметы, `rewind.js` лента снимков, `wgsl/*.js` шейдеры
- `src/view/`: `camera.js`, `draw.js`, `wgsl.js`
- `src/play/`: `tools.js` инструменты, `game.js` ход этапа
- `src/ui/`: `icons.js`, `screen.js`; `src/main.js` запуск и кадры; `src/testkit.js` ручки робота (`?test`)
- `test/unit/*.test.js`; `test/robot/*.mjs`

---

### Task 1: Основа и сборка в один файл

**Files:** Create `package.json`, `build.mjs`, `src/page.html`, `src/style.css`, `src/main.js`, `src/config.js`, `src/math.js`, `src/bus.js`, `test/unit/config.test.js`, `test/robot/robot.mjs`

**Interfaces — Produces:**
- `makeConfig(S:3|4) → {S,SUB,VB,BX,BY,BZ,NX,NY,NZ,NN,QX,QY,QZ,NQ,KK,MAXP,MAXB,VSLOT,snap:{every,count,cap}}`; константы `G, DT, LIMIT`
- `math.js`: `cross, norm3, qmul(q,v), qconj, mixPose, hash3`; `createBus() → {on(type,fn), emit(type,data)}`
- `robot.mjs`: `open({s,w,h,q}) → {page, ev, shot(name), close}`

- [x] Тест: `makeConfig(3)` даёт `NX 48, NY 33, NZ 48, QX 12, KK 5040, snap.count 30`; `makeConfig(4)` даёт `NX 64, snap.count 60`
- [x] `node --test test/unit` падает, затем проходит
- [x] `node build.mjs` создаёт файл; в нём нет `src=`, `href=http`, `import(`; размер меньше 7 МБ
- [x] Коммит

### Task 2: Правила счёта

**Files:** Create `src/score.js`, `test/unit/score.test.js`

**Interfaces — Produces:** `points(spent,kicks)`, `stars(p)`, `mainWay(spent)`, `emptySave()`, `readSave(text)`, `finish(save,id,spent,kicks) → {save,points,stars,way,before,rewards}`, `rating(save)`, `isOpen(save,id)`, `openTools(save) → string[]`

- [x] Тесты: `points({water:240},2)===616`; `points({},0)===1000`; `points({sand:5000},3)===1`; `stars(600)===3, stars(599)===2, stars(399)===1`; `mainWay({water:10,sand:90})==='sand'`, `mainWay({})===null`
- [x] Тесты: худший результат не портит рекорд; этап открывает следующий; награды выдаются один раз; железо только после 11 способов; `readSave('{bad')`, `readSave(null)`, `readSave('{"best":5}')` дают чистое сохранение; `all:true` открывает всё
- [x] Падает, реализовать, проходит, коммит

### Task 3: Этапы

**Files:** Create `src/stages.js`, `test/unit/stages.test.js`

**Interfaces — Produces:** `STAGES[5]`, `SANDBOX`, `stageById(id)`, `groundOf(stage) → Uint8Array(BX*BY*BZ)`. Поля этапа: `id,n,name,theme,tools,price,ball,back,pad,trap,cam,kick:{max,up},pour,hint,help(s),bodies:[kind,x,y,z][],fills:[box,matter,T][],gives[]`. Размеры и цены взять из проверенного черновика

- [x] Тесты для каждого этапа: 2–3 инструмента, у каждого цена; шар, `back` и предметы не внутри земли; площадка на твёрдом; вокруг дорожки нет дыр в бортах; всего способов 11
- [x] Падает, реализовать, проходит, коммит

### Task 4: Вещества

**Files:** Create `src/materials.js`, `src/engine/{gpu,ground,matter}.js`, `src/engine/wgsl/{common,bins,flow,heat,life}.js`, `test/unit/materials.test.js`, `test/robot/matter.mjs`

**Interfaces — Produces:** `MATERIALS[]`, `M.{water,lava,sand,rock,ice,steam,smoke,chips}`, `materialsWGSL()`, `changesWGSL()`; `createMatter({dev,cfg,module}) → {buf, add(x,y,z,m,vx,vy,vz,T), fill(box,m,T), setGround(map), reset(), step(o), light(enc,o), readback(enc), collect(), near, pick, count(), budget}`

- [x] Unit: в таблице у каждого превращения есть цель; WGSL содержит ветку для каждого вещества; новое вещество добавляется одной строкой (тест добавляет «масло» и проверяет, что шейдер собрался)
- [x] Робот: вода в яме за 6 с успокаивается, сдвиг на экране < 0,01 куб/с; песок держит горку (верх выше 1 блока при ширине меньше 5); вода на лаве даёт пар и камень; 9000 кубиков при пределе 3000 склеиваются меньше чем в 3600, сумма размеров прежняя
- [x] Реализовать, пройти, коммит

### Task 5: Крупные предметы

**Files:** Create `src/objects.js`, `src/engine/bodies.js`, `test/unit/bodies.test.js`

**Interfaces — Produces:** `KINDS.{ball,stone,crate,ice,iron}`; `createBodies({RAPIER,cfg,spit,bus}) → {reset(map), make(kind,x,y,z), kill(o), chip(o,test,opt), strike(p,R), heat(o,p,dt,'fire'|'cold'), push(react,steps), step(dt), ray(from,dir,except), list, ball, pack(start,mix), save(), load(state)}`; события `hit`, `crack`

- [x] Unit (Rapier в Node): камень 216 кубиков, после `chip` уцелевшие плюс крошки равны 216; удар молота по верху раскалывает камень не больше чем за 3 удара; отрезанный пополам камень становится двумя предметами; лёд греется и отдаёт воду; `save()`, 60 шагов, `load()`: положения и формы как были
- [x] Реализовать, пройти, коммит

### Task 6: Картинка и экран

**Files:** Create `src/view/{camera,draw,wgsl}.js`, `src/ui/{icons,screen}.js`; Modify `src/main.js`, `src/page.html`, `src/style.css`

**Interfaces — Produces:** `createCamera() → {set(c), turn(dx,dy), zoom(k), update(aspect), ray(x,y), project(p), uniform(cfg,o)}`; `createDraw(...) → {frame(o), resize()}`; `createScreen(...) → {score(o), ways(o), hint(t,ms), stages(save,id), toolbar(tools,price), won(o), pop(t,xy), info(t), fail(t)}`

- [x] Робот снимает этап 1 в 1440×860 и 390×844: счёт, инструменты и меню не перекрываются (проверка прямоугольников)
- [x] Реализовать, посмотреть снимки, коммит

### Task 7: Игра

**Files:** Create `src/play/{tools,game}.js`, `src/testkit.js`, `test/robot/{actions,ways}.mjs`

**Interfaces — Produces:** `createGame(...) → {load(id), restart(), returnBall(), step(dt), state, meta(), setMeta(m)}`; `createTools(...) → {choose(id), step(dt)}`

- [x] Робот: 11 способов при S=3 и S=4 доводят шар до площадки; сухой толчок на этапе 1 через яму не перелетает; нажатие без потягивания оставляет 1000 очков и 0 толчков; в лаве шар сгорает и возвращается; смена этапа посреди расчёта не двигает новый шар
- [x] Реализовать, пройти, коммит

### Task 8: Перемотка

**Files:** Create `src/engine/rewind.js`, `src/engine/wgsl/rewind.js`, `test/robot/rewind.mjs`; Modify `src/main.js`, `src/play/game.js`

**Interfaces — Produces:** `createRewind({matter,bodies,cfg,meta}) → {tick(), back(dt) → секунд до начала, release(), clear(), length}`

- [x] Робот: налить воду, толкнуть, перемотать: шар ближе 0,1 блока к прежнему месту, число кубиков, очки и толчки прежние; после отпускания вода в покое не прыгает (сдвиг < 0,3 куб за 0,5 с); пустая лента и начало этапа без ошибок
- [x] Реализовать, пройти, коммит

### Task 9: Песочница, устойчивость, отдача

**Files:** Modify `src/play/*`, `src/ui/*`, `src/main.js`; Create `test/robot/{sandbox,live}.mjs`

- [x] Робот: песочница показывает только открытое; «Открыть всё» даёт 11 инструментов; молот, огонь, мороз, вода на лаву работают; 60 000 кубиков не роняют игру; настоящий цикл кадров живёт 15 с без ошибок; свёрнутая вкладка не копит шаги
- [x] Подсказка про встроенную видеокарту на Windows; повторный запуск полегче после сбоя
- [x] Полный прогон unit и робота, снимки, файл отдан

---

Добавлено по ходу работы, 25 декабря

### Task 10: Красивая графика

Просьба: графика намного лучше, переключатель в настройках, включена по умолчанию, видеокарту можно нагружать.

**Files:** `src/view/draw.js` выбирает художника, `src/view/simple.js` прежняя простая картинка, `src/view/rich/` красивая: `index.js` порядок проходов, `lights.js` свет этапов, `tiles.js` и `noise.js` рисунок блоков и шумы, `mesh.js` остров, `decor.js` трава, деревья, островки, `effects.js` конфетти и пыль, `wgsl/` шейдеры

- [x] Тени от солнца, тень в щелях, вода с преломлением, лава, дымка, облака, пар, сияние, плёночная кривая
- [x] Свой свет у каждого этапа; трава и цветы расступаются перед шаром и прячутся под песком и лавой
- [x] Кнопка в «Ещё» и клавиша G, выбор помнится; не подошла видеокарте: игра идёт с простой и объясняет это словами
- [x] Чёткость подстраивается под видеокарту, сама красота не выключается
- [x] `test/unit/rich.test.js`, `test/unit/camera.test.js`, `test/robot/beauty.mjs`, проверки в `live.mjs`

### Task 11: Опаздывающий ответ видеокарты

Найдено проверкой: если силы воды приходят на 2–4 шага позже, лёгкий шар раскачивается. На настоящей видеокарте так и бывает.

- [x] `CATCHUP` в `wgsl/flow.js`: видеокарта сама учитывает силы, о которых процессор ещё не знает
- [x] `bodies.push`: пока ответа нет, спокойная догадка, потом исправление скорости и пути
- [x] Проверки с задержкой: `test/unit/bodies.test.js`, `world.mjs`, `LAG=2 ways.mjs`
