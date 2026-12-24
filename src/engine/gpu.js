// Доступ к видеокарте. Ошибки понятными словами: игрок увидит этот текст
const NAMES = { nvidia: 'NVIDIA', amd: 'AMD', intel: 'Intel, встроенная', apple: 'Apple', qualcomm: 'Qualcomm Adreno', arm: 'ARM Mali' };

export async function openGPU() {
  if (!navigator.gpu) throw new Error('Этот браузер не умеет WebGPU, а воду и песок считает именно он. Нужен свежий Chrome или Edge, на Mac подойдёт Safari 26 и новее.');
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new Error('Браузер не дал доступ к видеокарте. Проверьте, что в настройках браузера включено аппаратное ускорение.');
  const timing = adapter.features.has('timestamp-query'), info = adapter.info || {}, vendor = (info.vendor || '').toLowerCase();
  const dev = await adapter.requestDevice({ requiredFeatures: timing ? ['timestamp-query'] : [] });
  const gpu = {
    dev, timing, error: '',
    name: NAMES[vendor] || info.vendor || 'неизвестна',
    weak: /intel|qualcomm|arm|imagination|samsung|google/.test(vendor),                 // встроенная: сетка крупнее, без сглаживания
    windowsBuiltIn: vendor === 'intel' && /Windows/.test(navigator.userAgent),          // можно подсказать, как включить мощную
    buffer: (size, usage) => dev.createBuffer({ size: Math.ceil(size / 16) * 16, usage }),
    module(code, label) {
      const m = dev.createShaderModule({ code, label });
      m.getCompilationInfo().then(i => { for (const x of i.messages) if (x.type === 'error') { console.error(`WGSL ${label} ${x.lineNum}:${x.linePos} ${x.message} | ${code.split('\n')[x.lineNum - 1]}`); gpu.error ||= `${label}: ${x.message}`; } });
      return m;
    }
  };
  dev.addEventListener('uncapturederror', e => { if (!gpu.error) { gpu.error = e.error.message; console.error('GPU', gpu.error); } });
  return gpu;
}
