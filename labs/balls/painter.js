// Поток, который красит шары
import { maps } from './paint.js';
onmessage = e => { const [p, q] = maps(e.data); postMessage([p, q], [p.buffer, q.buffer]); };
