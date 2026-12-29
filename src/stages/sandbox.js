// Песочница: огромная страна, по которой можно лететь и катить шар. Задач и очков нет, инструменты приходят с этапов.
// Земля строится кодом при первом входе, см. world/russia.js; места и предметы в них записаны в world/places.js
import '../lang.js';
export const SANDBOX = {
  id: 'sandbox', n: 0, name: I18N.t('Песочница'), theme: 0, light: 'country', times: [['country', I18N.t('день')], ['dusk', I18N.t('закат')], ['midnight', I18N.t('ночь')]], tools: [], price: {}, gives: [], world: 'russia',
  hint: I18N.t('Летайте: клавиши WASD или стрелки. Правая кнопка мыши поворачивает, колесо приближает. Карта: кнопка «Места»'),
  ball: [84.5, 20.76, 232.5], pad: null, trap: null, cam: { yaw: .35, pitch: .47, dist: 15.5, tx: 84.5, tz: 232.5 }, kick: { max: 16, up: .36 }, help: () => '', bodies: [], fills: []
};
