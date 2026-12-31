// Вид шаров: раскраска считается для каждой точки сферы, поэтому ни швов, ни кубиков нет. Сами раскраски в paint.js
import * as THREE from 'three';
import { W, H, unit } from './paint.js';
const LOOK = { classic: { roughness: .32, clearcoat: .7, clearcoatRoughness: .15, bumpScale: 1.5 }, football: { roughness: .42, clearcoat: .45, clearcoatRoughness: .3, bumpScale: 3 }, basketball: { roughness: .78, bumpScale: 3 }, jumper: { roughness: .12, clearcoat: 1, clearcoatRoughness: .04, bumpScale: 0 }, bowling: { roughness: .1, clearcoat: 1, clearcoatRoughness: .02, bumpScale: 4 }, beach: { roughness: .25, clearcoat: .9, clearcoatRoughness: .08, bumpScale: 1 }, jelly: { roughness: .08, clearcoat: 1, clearcoatRoughness: .03, bumpScale: 0, transparent: true, opacity: .86, emissive: 0x0c4a20 } };

const geo = new THREE.SphereGeometry(.75, 96, 64);
const url = URL.createObjectURL(new Blob([__PAINTER__], { type: 'text/javascript' }));
const paint = id => new Promise((ok, no) => { const w = new Worker(url); w.onmessage = e => { w.terminate(); ok(e.data.map(d => { const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').putImageData(new ImageData(d, W, H), 0, 0); return c; })); }; w.onerror = e => no(new Error(e.message)); w.postMessage(id); });
export async function makeLook(id, aniso) {
  const sheets = await paint(id), [a, b] = sheets.map(c => new THREE.CanvasTexture(c)); a.colorSpace = THREE.SRGBColorSpace; for (const x of [a, b]) { x.anisotropy = aniso; x.wrapS = THREE.RepeatWrapping; } const { bumpScale, ...rest } = LOOK[id];
  return { geo, mat: new THREE.MeshPhysicalMaterial({ map: a, ...(bumpScale ? { bumpMap: b, bumpScale } : {}), ...rest }), cubes: cubesOf(sheets[0]) };
}
function cubesOf(canvas) { // прежний вид для сравнения: шар из кубиков, как в игре на грубой сетке
  const n = 9, px = canvas.getContext('2d').getImageData(0, 0, W, H).data, list = [], has = (x, y, z) => Math.hypot(x + .5 - n / 2, y + .5 - n / 2, z + .5 - n / 2) <= n / 2;
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (!has(x, y, z) || [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].every(d => has(x + d[0], y + d[1], z + d[2]))) continue; const p = [x, y, z].map(v => (v + .5 - n / 2) / 6), d = unit(p), v = Math.min(H - 1, Math.floor((.5 - Math.asin(d[1]) / Math.PI) * H)), u = Math.floor(((Math.atan2(d[2], -d[0]) / (2 * Math.PI) + 1) % 1) * W), i = (v * W + u) * 4; list.push([p, [px[i], px[i + 1], px[i + 2]]]); }
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1 / 6, 1 / 6, 1 / 6), new THREE.MeshStandardMaterial({ roughness: .6 }), list.length), M = new THREE.Matrix4(), C = new THREE.Color(); list.forEach(([p, c], i) => { m.setMatrixAt(i, M.makeTranslation(...p)); m.setColorAt(i, C.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace)); }); m.castShadow = m.receiveShadow = true; return m;
}
