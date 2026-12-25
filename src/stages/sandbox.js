// Песочница: огромная страна, по которой можно лететь и катить шар. Задач и очков нет, инструменты приходят с этапов.
// Земля строится кодом при первом входе, см. world/russia.js; места и предметы в них записаны в world/places.js
export const SANDBOX = {
  id: 'sandbox', n: 0, name: 'Песочница', theme: 0, light: 'country', times: [['country', 'день'], ['dusk', 'закат'], ['midnight', 'ночь']], tools: [], price: {}, gives: [], world: 'russia',
  hint: 'Летайте: клавиши WASD или стрелки. Правая кнопка мыши поворачивает, колесо приближает. Карта: кнопка «Места»',
  ball: [84.5, 20.76, 232.5], pad: null, trap: null, cam: { yaw: .35, pitch: .47, dist: 15.5, tx: 84.5, tz: 232.5 }, kick: { max: 16, up: .36 }, help: () => '', bodies: [], fills: []
};
