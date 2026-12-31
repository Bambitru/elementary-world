// Вещества. Новое вещество это одна запись в таблице: из неё собираются и физика, и превращения, и раскраска шейдеров.
// rho плотность; shear жёсткость на сдвиг (0 = жидкость или газ); mu трение; coh сцепление; bond сцеплено ли при появлении;
// grav доля притяжения (меньше нуля: поднимается); cond как быстро выравнивает температуру; rest сжатие, при котором нет давления;
// visc вязкость, от скорости не зависит: у воды она такая, чтобы лужа растекалась ровно и успокаивалась, масло гуще; thick { at, per } чем холоднее, тем дольше держит форму; grip цепляется за землю; gas газ; burns сжигает шар;
// look: цвет между a и b, shape капля или облачко, glow светится раскалённым, gloss блеск, loose как вразнобой лежит, flow течёт огненными реками, amber янтарная жидкость;
// у жидкостей bond это солёность капли: 0 пресная, 1 рассол из только что растворённой крупинки, см. engine/wgsl/salt.js; leaves что остаётся вместо пара, с вероятностью солёности;
// cool теряет градусов за шаг; life живёт столько шагов; fuel { over загорается, heat греется за шаг, top не жарче, steps горит шагов } горит; turns превращения: over/under порог, latent скрытая теплота, to во что.
import './lang.js';
export const GONE = 9000; // номер пустого места в списке кубиков

export const MATERIALS = [
  { key: 'water', name: I18N.t('Вода'), rho: 1.00, grav: 1, cond: .10, rest: .93, visc: .10,
    look: { a: [.07, .38, .80], b: [.18, .56, .94], shape: 'drop', foam: 1 },
    turns: [{ over: 100, latent: 330, to: 'steam', T: 135, phi: 1.3, bond: 0 }, { under: 0, latent: 60, to: 'ice', T: -8, bond: 1, phi: 1 }] },
  { key: 'lava', name: I18N.t('Лава'), rho: 2.30, shear: .22, coh: .60, bond: 1, grav: 1, cond: .10, grip: 1, burns: 1, thick: { at: 1150, per: 85 },
    look: { a: [.16, .09, .08], b: [.26, .143, .13], glow: 1, flow: 1, gloss: .3 }, turns: [{ under: 880, to: 'rock', bond: 1, phi: 1 }] },
  { key: 'sand', name: I18N.t('Песок'), rho: 1.60, shear: .40, mu: .80, coh: .015 /* только у слежавшегося, см. PACKED */, grav: 1, cond: .04, grip: 1,
    look: { a: [.80, .67, .42], b: [.95, .84, .60], glow: 1, loose: .38 }, turns: [{ over: 1450, to: 'lava', T: 1200, bond: 1 }] },
  { key: 'rock', name: I18N.t('Каменная крошка'), rho: 2.30, shear: .45, mu: .95, coh: .28, grav: 1, cond: .06, grip: 1,
    look: { a: [.33, .32, .36], b: [.50, .49, .53], glow: 1, loose: .9, gloss: .2 }, turns: [{ over: 1120, to: 'lava', bond: 1 }] },
  { key: 'ice', name: I18N.t('Ледяная крошка'), rho: .92, shear: .45, mu: .45, coh: .30, bond: 1, grav: 1, cond: .08,
    look: { a: [.62, .85, .97], b: [.86, .96, 1], loose: .8, gloss: .85 }, turns: [{ over: 0, latent: 60, to: 'water', T: 2, phi: 1, bond: 0 }] },
  { key: 'steam', name: I18N.t('Пар'), rho: .10, grav: -.35, cond: .12, rest: .6, gas: 1, cool: .14,
    look: { a: [.83, .865, .892], b: [.918, .959, .989], shape: 'puff' }, turns: [{ under: 44, spread: 36, to: 'water', T: 36, bond: 0 }] },
  { key: 'smoke', name: I18N.t('Дым'), rho: .08, grav: -.45, cond: .02, rest: .6, gas: 1, cool: 5, life: 150, look: { a: [.192, .184, .192], b: [.288, .276, .288], shape: 'fade', glow: 1 } },
  { key: 'chips', name: I18N.t('Щепки'), rho: .55, shear: .35, mu: .80, grav: 1, cond: .05,
    look: { a: [.55, .38, .20], b: [.74, .55, .33], glow: 1, loose: 1.4 }, fuel: { over: 300, heat: 9, steps: 70, to: 'smoke', T: 900 } },
  { key: 'powder', name: I18N.t('Порох'), rho: 1.30, shear: .40, mu: .75, grav: 1, cond: .32, grip: 1,
    look: { a: [.085, .08, .10], b: [.20, .185, .22], glow: 1, loose: .9 }, fuel: { over: 150, heat: 110, top: 1500, steps: 16, to: 'smoke', T: 1250 } },
  { key: 'oil', name: I18N.t('Масло'), rho: .80, grav: 1, cond: .06, rest: .93, visc: .25,
    look: { a: [.56, .33, .04], b: [.72, .47, .08], shape: 'drop', amber: 1, glow: 1 }, fuel: { over: 230, heat: 30, top: 1100, steps: 200, to: 'smoke', T: 950 } },
  { key: 'soil', name: I18N.t('Земля'), rho: 1.50, shear: .40, mu: .85, coh: .10, grav: 1, cond: .04, grip: 1,
    look: { a: [.30, .19, .11], b: [.47, .32, .20], glow: 1, loose: .7 }, turns: [{ over: 1400, to: 'lava', T: 1200, bond: 1 }] },
  { key: 'salt', name: I18N.t('Соль'), rho: 1.70, shear: .40, mu: .80, grav: 1, cond: .05, grip: 1,
    look: { a: [.86, .87, .92], b: [1, .99, .98], glow: 1, loose: .5, gloss: .45 } },
  { key: 'brine', name: I18N.t('Солёная вода'), rho: 1.08, bond: .35, grav: 1, cond: .10, rest: .93, visc: .10,
    look: { a: [.05, .50, .54], b: [.20, .74, .70], shape: 'drop', foam: 1 },
    turns: [{ over: 104, latent: 330, to: 'steam', T: 135, phi: 1.3, bond: 0, leaves: 'salt' }, { under: -20, latent: 60, to: 'saltice', T: -28, bond: 1, phi: 1 }] },
  { key: 'saltice', name: I18N.t('Солёный лёд'), rho: .94, shear: .45, mu: .45, coh: .30, bond: 1, grav: 1, cond: .08,
    look: { a: [.60, .88, .90], b: [.84, .98, .98], loose: .8, gloss: .8 }, turns: [{ over: -12, latent: 60, to: 'brine', T: -8, phi: 1, bond: .35 }] },
  { key: 'metal', name: I18N.t('Жидкий металл'), rho: 10, grav: 1, cond: .20, rest: .93, visc: .13, look: { a: [.52, .56, .62], b: [.74, .78, .84], shape: 'drop', metal: 1 },
    turns: [{ under: -5, latent: 40, to: 'ingot', T: -8, bond: 1, phi: 1 }] }, // тяжелее железа, поэтому оно в нём плавает
  { key: 'ingot', name: I18N.t('Застывший металл'), rho: 10, shear: .45, mu: .6, coh: .5, bond: 1, grav: 1, cond: .20, look: { a: [.50, .54, .60], b: [.70, .74, .80], loose: .2, gloss: .95 },
    turns: [{ over: 45, latent: 40, to: 'metal', T: 50, bond: 0, phi: 1 }] } // между −5 и 45 градусами остаётся таким, какой был: отливка не тает сама
];
export const M = Object.fromEntries(MATERIALS.map((m, i) => [m.key, i]));

const f = x => { const s = String(+x); return /[.e]/.test(s) ? s : s + '.0'; }, vec = a => `vec3f(${a.map(f).join(',')})`, ID = k => k.toUpperCase();
// имя функции в шейдере → откуда берётся число
const PROPS = {
  rhoOf: m => m.rho, shearOf: m => m.shear || 0, muOf: m => m.mu || 0, cohOf: m => m.coh || 0, bondOf: m => m.bond || 0, gravOf: m => m.grav, condOf: m => m.cond,
  restOf: m => m.rest ?? 1, viscOf: m => m.visc || 0, thickAt: m => m.thick ? m.thick.at : 0, thickPer: m => m.thick ? m.thick.per : 0, gripOf: m => m.grip || 0,
  gasOf: m => m.gas || 0, looseOf: m => m.look.loose || 0, glossOf: m => m.look.gloss ?? .15, flowOf: m => m.look.flow || 0, burnsOf: m => m.burns || 0, lifeOf: m => m.life || 0, foamOf: m => m.look.foam || 0, dropOf: m => m.look.shape === 'drop' ? 1 : 0, metalOf: m => m.look.metal || 0, amberOf: m => m.look.amber || 0, fuelOf: m => m.fuel ? m.fuel.over : 0
};
export const idsWGSL = (list = MATERIALS) => list.map((m, i) => `const ${ID(m.key)}=${i}u;`).join(' ') + ` const DEAD=${GONE}u;`;
export const propsWGSL = (list = MATERIALS) => Object.entries(PROPS).map(([name, get]) => `fn ${name}(m:u32)->f32{ var a=array<f32,${list.length}>(${list.map(m => f(get(m))).join(',')}); return a[m]; }`).join('\n') + '\n';

// Все превращения по порядку: под этим номером их считает видеокарта, по нему же узнаёт книга открытий
export const CHANGES = [...MATERIALS.flatMap(m => [...(m.fuel ? [m.fuel] : []), ...(m.turns || [])].flatMap(t => [t.to, ...(t.leaves ? [t.leaves] : [])].map(to => ({ id: m.key + '-' + to, from: m.key, to, rule: t })))),
  ...[['salt', 'brine'], ['ice', 'brine']].map(([from, to]) => ({ id: from + '-' + to, from, to }))]; // два последних делает соль, см. engine/wgsl/salt.js
export const LIVE = 21; // последнее место в счёте превращений: солёная вода под током
export const turnAtWGSL = `fn turnAt(k:u32)->u32{ return select(156u+(k>>2u)*16u,460u+((k-12u)>>2u)*16u,k>=12u)+(k&3u); } // где в ответе процессору счёт превращения k: у предметов 9..11 и 28..30
`;
// Превращения. Скрытая теплота копится в e: вода не вскипает и не мёрзнет мгновенно. how: номер случившегося превращения
export function changesWGSL(list = MATERIALS) {
  const num = (t, to) => Math.max(0, CHANGES.findIndex(c => c.rule === t && c.to === to)), dry = t => t.leaves ? `if(hash(i*13u+u32(abs(x.x*517.0)+abs(x.z*911.0)))<bond0){ m=${ID(t.leaves)}; e=0.0; how=${num(t, t.leaves)}u; bond=0.0; phi=1.0; } else { ${plain(t)} }` : plain(t);
  const become = t => dry(t), plain = t => `m=${ID(t.to)}; e=0.0; how=${num(t, t.to)}u;` + (t.T !== undefined ? ` T=${f(t.T)};` : '') + (t.bond !== undefined ? ` bond=${f(t.bond)};` : '') + (t.phi !== undefined ? ` phi=${f(t.phi)};` : '');
  const body = m => {
    const s = []; if (m.cool) s.push(`T=max(T-${f(m.cool)},min(T,20.0));` + (m.life ? '' : ' if(x.y>f32(NY)-5.0){ T-=1.2; }')); if (m.life) s.push(`e+=1.0; if(e>${f(m.life)}){ m=DEAD; }`);
    if (m.fuel) s.push(`if(T>${f(m.fuel.over)}){ T=max(T,min(T+${f(m.fuel.heat)},${f(m.fuel.top || 1700)})); e+=1.0; if(e>${f(m.fuel.steps)}){ ${become(m.fuel)} } } else { e=0.0; }`);
    const slow = (m.turns || []).filter(t => t.latent), fast = (m.turns || []).filter(t => !t.latent);
    if (slow.length) s.push(slow.map(t => { const up = t.over !== undefined, at = up ? t.over : t.under, L = f(at); return `if(T${up ? '>' : '<'}${L}){ e+=(T${at < 0 ? '+' + f(-at) : '-' + L})/${f(t.latent)}; T=${L}; if(e${up ? '>=1.0' : '<=-1.0'}){ ${become(t)} } }`; }).join(' else ') + (slow.length > 1 ? ' else { e*=0.995; }' : ' else { e*=0.99; }'));
    for (const t of fast) s.push(`if(T${t.over !== undefined ? '>' + f(t.over) : '<' + f(t.under)}${t.spread ? `+${f(t.spread)}*hash(i)` : ''}){ ${become(t)} }`);
    return s.join(' ');
  };
  return turnAtWGSL + `struct Turn { m:u32, T:f32, e:f32, bond:f32, phi:f32, how:u32 }
fn turn(m0:u32,T0:f32,e0:f32,bond0:f32,phi0:f32,x:vec3f,i:u32)->Turn{
  var m=m0; var T=T0; var e=e0; var bond=bond0; var phi=phi0; var how=0u;
  switch m0 {
${list.map((m, i) => `    case ${i}u: { ${body(m)} }`).join('\n')}
    default: {}
  }
  return Turn(m,T,e,bond,phi,how);
}
`;
}
// Раскраска: цвет между a и b, размер кубика, светится ли раскалённое
export const looksWGSL = (list = MATERIALS) => `fn tint(m:u32,h:f32)->vec3f{ switch m {
${list.map((m, i) => `  case ${i}u: { return mix(${vec(m.look.a)},${vec(m.look.b)},h); }`).join('\n')}
  default: { return vec3f(0.5); } } }
fn sizeOf(m:u32,T:f32,x:f32)->f32{ switch m {
${list.map((m, i) => m.look.shape === 'puff' ? `  case ${i}u: { return 0.13+0.10*clamp((T-62.0)/70.0,0.0,1.0); }` : m.look.shape === 'fade' ? `  case ${i}u: { return 0.24*(1.0-x/${f((m.life || 150) + 20)}); }` : '').filter(Boolean).join('\n')}
  default: { return 0.27; } } }
fn glowOf(m:u32)->f32{ var a=array<f32,${list.length}>(${list.map(m => f(m.look.glow || 0)).join(',')}); return a[m]; }
`;
