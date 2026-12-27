# План: запись, наряды, этапы 21–30

Спецификация: docs/superpowers/specs/2026-12-27-replay-skins-stages-design.md. Делаю сам, каждая часть с тестом до кода, потом робот в настоящей игре.

1. `src/play/recorder.js`: запись (createRecorder: start, stop, input, frame, act, mark, resume, done), ключи мест, обрезка, пропуск раздумий, список действий `steps(rec)`. Тест recorder.test.js.
2. `bodies.lead`, `mech.lead`: вести предметы и механизмы по записи. Тесты bodies, mech.
3. `src/play/replay.js`: показ записи (поверх startShow/endShow), `tools.aim`, лента в screen, кнопки в окне победы и в «Ещё». Сохранение `tapes`, хранилище. Тесты replay, score, robot replay.mjs.
4. `src/skins.js`, «Примерочная», блеск на видеокарте, сохранение `skin`, `gems`. Тесты skins, robot screen.
5. Отдать первую часть файлом.
6. `src/engine/wgsl/air.js` (ветер и насос), `src/play/gear.js` (магнит, ветер, насос: кто включён, силы на предметы), инструменты magnet и wind. Тесты gear, wgsl, robot gear.mjs.
7. Этапы 21–30 в `src/stages/fourth.js`, способы в ways.js, подсказки, награды, книга. Тесты stages, ways.
8. Роботы: ways, idle, replay, live, tablet, two players, naga; картинки; описание; страница; файл.
