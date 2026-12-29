// Почему игра не открылась или остановилась: вид сбоя, понятные слова и что попробовать самому
import './lang.js';
export function fault(kind, text) { const e = new Error(text); e.kind = kind; return e; }
export const kindOf = (e, lost) => { // что случилось, по словам браузера и видеокарты
  if (e && e.kind) return e.kind; const t = String(e && e.message || e); return lost || /DEVICE_(REMOVED|HUNG|RESET|LOST)|DRIVER_INTERNAL|device (is |was )?lost/i.test(t) ? 'lost' : /OUT_?OF_?MEMORY|out of memory|E_OUTOFMEMORY|0x8007000E/i.test(t) ? 'memory' : 'program';
};

const DRIVER = I18N.t('Обновите драйвер видеокарты и сам браузер'), CLOSE = I18N.t('Закройте другие игры и тяжёлые вкладки'), RESTART = I18N.t('Перезапустите браузер и откройте игру снова');
const android = nav => /Android/.test(nav.userAgent), chrome = nav => (nav.userAgentData && nav.userAgentData.brands || []).some(b => /Google Chrome/.test(b.brand)), OUTSIDE = I18N.t('Откройте игру в Chrome: браузер внутри телефона или мессенджера видеокарту не даёт. Сохраните файл, потом «Открыть с помощью» и Chrome');
const foxPhone = nav => android(nav) && /Firefox\//.test(nav.userAgent); // Firefox на Android не даёт WebGPU ни одному телефону
export const noneOf = nav => foxPhone(nav) ? [I18N.t('Браузер не подходит'), I18N.t('В Firefox на Android пока нет WebGPU, а без него не посчитать воду и песок. Телефон тут ни при чём.'), [I18N.t('Откройте игру в Chrome: ту же ссылку или тот же файл')]] : [I18N.t('Браузер не подходит'), I18N.t('Этот браузер не умеет WebGPU, а воду и песок считает именно он.'), android(nav) && !chrome(nav) ? [OUTSIDE] : [I18N.t('Откройте игру в свежем Chrome или Edge'), I18N.t('На Mac подойдёт Safari 26 и новее, на iPad система iPadOS 26 и новее')]];
const REAL = card => !!card && !/^(нет|ошибка)|SwiftShader|llvmpipe|Basic Render|software/i.test(card); // WebGL рисует настоящей видеокартой, а не процессором
export function hiddenOf(nav, webgl = '') { // браузер не дал видеокарту: на телефоне это часто браузер внутри мессенджера, а в самом Chrome старая версия или старый Android. webgl: какую видеокарту видит WebGL
  const title = I18N.t('Нет доступа к видеокарте');
  if (!android(nav) && REAL(webgl)) return [title, I18N.t('Сама видеокарта работает, но WebGPU браузер на ней сейчас не даёт. Так бывает после её сбоя, и обновлять страницу тогда бесполезно.'), [chrome(nav) ? I18N.t('Перезапустите Chrome целиком: наберите в адресной строке chrome://restart. Вкладки вернутся сами') : I18N.t('Закройте все окна браузера и откройте игру снова'), I18N.t('Не поможет, перезагрузите компьютер: драйвер видеокарты запустится заново'), DRIVER]]; // после нескольких сбоев Chrome не даёт WebGPU до перезапуска, хотя ускорение включено
  if (!android(nav)) return [title, I18N.t('Браузер не дал игре видеокарту.'), [I18N.t('Включите в настройках браузера аппаратное ускорение и перезапустите его'), DRIVER]];
  return [title, I18N.t('Браузер не дал игре видеокарту, даже в режиме для старых телефонов.'), [chrome(nav) ? I18N.t('Обновите Chrome до последней версии и перезапустите его') : OUTSIDE, I18N.t('Если есть обновление Android, установите его: с Android 12 игра идёт лучше'), I18N.t('Не поможет, откройте игру на другом устройстве')]];
}
export const WORDS = { // вид: [заголовок, что случилось, что попробовать]
  lost: [I18N.t('Видеокарта отключилась'), I18N.t('Она перестала отвечать браузеру, пока игра запускалась. Обычно дело в драйвере.'), [CLOSE, RESTART, DRIVER]],
  memory: [I18N.t('Не хватило памяти'), I18N.t('Видеокарте не хватило памяти, чтобы собрать остров.'), [CLOSE, RESTART]],
  program: [I18N.t('Не получилось'), I18N.t('Видеокарта не приняла одну из программ игры.'), [DRIVER, RESTART]],
  none: noneOf(navigator),
  insecure: [I18N.t('Нужен адрес https'), I18N.t('Воду и песок считает видеокарта, а браузер даёт её только страницам с защищённым адресом.'), [I18N.t('Откройте игру по адресу, который начинается с https://'), I18N.t('Если сайт ваш, включите на нём сертификат SSL: у хостинга он обычно бесплатный')]],
  hidden: hiddenOf(navigator),
  start: [I18N.t('Игра не запустилась'), I18N.t('Что-то сломалось ещё до острова.'), [I18N.t('Обновите страницу'), RESTART]],
  play: [I18N.t('Игра остановилась'), I18N.t('Она дважды подряд не выдержала.'), [I18N.t('Обновите страницу'), CLOSE]],
  tired: [I18N.t('Видеокарта отключилась'), I18N.t('Она дважды подряд не выдержала игру.'), [CLOSE, RESTART, DRIVER]]
};
