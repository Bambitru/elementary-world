// Ролик: снимает показ записи с экрана игры и отдаёт видеофайл. Сервер не нужен. Кадр берём сразу после рисования, пока он ещё на холсте, и подписываем названием игры
// frame() после каждого кадра; start({ title, score, name, restart }) снимать с начала; stop() бросить. say(текст) сообщить, busy(да ли) идёт ли съёмка
const KINDS = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42E01F', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'], WIDE = 1280, FPS = 30, RATE = 4e6, LONG = 60, HOLD = .8, JUMP = 8; // mp4 первым: его открывают все мессенджеры; секунд в ролике не больше LONG; HOLD: ещё постоять на последнем кадре; JUMP: шагов за кадр, больше бывает только при прыжке
export const kindOf = (R = globalThis.MediaRecorder, C = globalThis.HTMLCanvasElement) => R && R.isTypeSupported && C && C.prototype.captureStream ? KINDS.find(t => R.isTypeSupported(t)) || '' : ''; // '': браузер так не умеет
export function createClip({ canvas, replay, say, busy }) {
  const me = { get on() { return !!run; } }; let run = null;
  const save = (blob, name) => { const a = document.createElement('a'), url = URL.createObjectURL(blob); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000); };
  const end = text => { if (!run) return; const r = run; run = null; try { if (r.rec.state !== 'inactive') r.rec.stop(); } catch { /* съёмка уже кончилась сама */ } for (const t of r.stream.getTracks()) t.stop(); busy(false); say(text); };
  me.start = ({ title, score, name, restart }) => {
    if (run) return; const type = kindOf(); if (!type) { say(I18N.t('Этот браузер не умеет записывать видео. Отправьте запись строкой или откройте игру в свежем Chrome')); return; }
    const k = Math.min(1, WIDE / canvas.width), even = v => Math.max(2, Math.round(v * k / 2) * 2), sheet = document.createElement('canvas'); sheet.width = even(canvas.width); sheet.height = even(canvas.height); const ink = sheet.getContext('2d'), parts = [];
    let rec, stream; try { stream = sheet.captureStream(FPS); rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: RATE }); } catch { say(I18N.t('Ролик не получился. Отправьте запись строкой')); return; }
    const mine = run = { sheet, ink, rec, stream, title, score, at: 0, n: 0, last: 0, over: 0, begun: false, cut: false, kept: false }; rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); }; rec.onerror = () => end(I18N.t('Ролик не получился. Отправьте запись строкой'));
    rec.onstop = () => { if (!mine.kept) return; const blob = new Blob(parts, { type: type.split(';')[0] }); if (!blob.size) { say(I18N.t('Ролик не получился. Отправьте запись строкой')); return; } save(blob, name + (type.includes('mp4') ? '.mp4' : '.webm')); me.last = blob; say(mine.cut ? I18N.t('Ролик сохранён: первая минута записи') : I18N.t('Ролик сохранён')); };
    busy(true); say(I18N.t('Снимаю ролик, досмотрите до конца…')); restart();
  };
  function sign({ ink, sheet: { width: w, height: h }, title, score }) { // подпись внизу: игра, этап и очки
    const s = Math.max(9, Math.round(Math.min(w / 46, h / 26))), pad = Math.round(s * .9), H = s + pad * 2; ink.fillStyle = '#0b1522cc'; ink.fillRect(0, h - H, w, H); ink.textBaseline = 'middle'; ink.font = `${s}px "Press Start 2P","PingFang SC","Microsoft YaHei",monospace`; const y = h - H / 2 + 1, game = I18N.t('Элементарный мир'), left = ink.measureText(game).width; ink.textAlign = 'left'; ink.fillStyle = '#ffd54a'; ink.fillText(game, pad, y); ink.textAlign = 'right'; ink.fillStyle = '#fff8ea'; const text = [title, score].filter(Boolean).join('  '), room = w - left - pad * 4; ink.fillText(ink.measureText(text).width > room ? score : text, w - pad, y, Math.max(1, room));
  }
  me.frame = (now, still) => { // still: игра на паузе, ролик ждёт вместе с ней
    if (!run) return; const r = run; if (!replay.on) { end(''); return; } const n = replay.at().n, jump = r.begun && (n < r.n || n - r.n > JUMP); r.n = n; /* короткий прыжок к действию кончается раньше кадра */ if (replay.seeking || jump) { if (r.begun) end(I18N.t('Съёмка прервана: ролик снимается подряд, с начала до конца')); return; }
    r.ink.drawImage(canvas, 0, 0, r.sheet.width, r.sheet.height); sign(r); if (!r.begun) { r.begun = true; r.rec.start(1000); r.last = now; } if (still) { if (r.rec.state === 'recording') r.rec.pause(); r.last = now; return; } if (r.rec.state === 'paused') r.rec.resume();
    r.at += Math.min(.25, (now - r.last) / 1000); r.last = now; if (replay.over) r.over ||= r.at; r.cut = r.at >= LONG && !r.over; if (r.cut || r.over && r.at - r.over >= HOLD) { r.kept = true; end(I18N.t('Сохраняю ролик…')); }
  };
  me.stop = () => end(''); return me;
}
