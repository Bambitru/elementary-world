// Доступ к видеокарте. Ошибки понятными словами: игрок увидит этот текст
const NAMES = { nvidia: 'NVIDIA', amd: 'AMD', intel: 'Intel, встроенная', apple: 'Apple', qualcomm: 'Qualcomm Adreno', arm: 'ARM Mali' };
const WEAK = /intel|qualcomm|arm|img|imagination|samsung|google|mesa|microsoft/; // встроенные, телефонные и программные

export function gpuKind(info, agent) { // weak: сетка крупнее, без сглаживания; windowsBuiltIn: можно подсказать, как включить мощную
  const vendor = (info && info.vendor || '').toLowerCase(), arc = vendor === 'intel' && /hp/.test(info.architecture || ''), weak = !arc && WEAK.test(vendor);
  return { name: arc ? 'Intel Arc' : NAMES[vendor] || info && info.vendor || 'неизвестна', weak, windowsBuiltIn: weak && vendor === 'intel' && /Windows/.test(agent) };
}

export async function openGPU() {
  if (!navigator.gpu) throw new Error('Этот браузер не умеет WebGPU, а воду и песок считает именно он. Нужен свежий Chrome или Edge, на Mac подойдёт Safari 26 и новее.');
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new Error('Браузер не дал доступ к видеокарте. Проверьте, что в настройках браузера включено аппаратное ускорение.');
  const timing = adapter.features.has('timestamp-query');
  const dev = await adapter.requestDevice({ requiredFeatures: timing ? ['timestamp-query'] : [] });
  const gpu = {
    dev, timing, error: '',
    ...gpuKind(adapter.info, navigator.userAgent),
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
