// Одна клавиатура на двоих: первый играет на буквах слева, второй на стрелках. Клавиши второго переводятся на язык первого
const SECOND = { ArrowUp: 'KeyW', ArrowDown: 'KeyS', ArrowLeft: 'KeyA', ArrowRight: 'KeyD', Enter: 'Space', NumpadEnter: 'Space', ShiftRight: 'ShiftLeft', Comma: 'KeyQ', Period: 'KeyE', Backspace: 'KeyR', Slash: 'KeyZ', ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => ['Numpad' + d, 'Digit' + d])) };
export const keysOf = (code, two) => two && SECOND[code] ? { who: 1, code: SECOND[code] } : { who: 0, code };
