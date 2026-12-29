// Одна клавиатура на двоих: первый играет на буквах слева, второй на стрелках. Клавиши второго переводятся на язык первого
import '../lang.js';
const SECOND = { ArrowUp: 'KeyW', ArrowDown: 'KeyS', ArrowLeft: 'KeyA', ArrowRight: 'KeyD', Enter: 'Space', NumpadEnter: 'Space', ShiftRight: 'ShiftLeft', Quote: 'ShiftLeft', /* правый Shift Windows не даёт держать дольше восьми секунд: спрашивает про фильтрацию ввода */ Comma: 'KeyQ', Period: 'KeyE', Backspace: 'KeyV', Slash: 'KeyZ', Semicolon: 'KeyC', ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => ['Numpad' + d, 'Digit' + d])) };
export const keysOf = (code, two) => two && SECOND[code] ? { who: 1, code: SECOND[code] } : { who: 0, code };
const CAPS = { V: 'Backspace', ...I18N.CAP2 }; // та же клавиша у второго
export const capOf = (key, who) => who !== 1 ? I18N.CAP[key] || key : CAPS[key] || (/^\d$/.test(key) ? 'Num ' + key : ''); // что написать на подсказке: клавиша своего игрока или пусто
