// Общее для всех шейдеров. Длины в клетках сетки: большой блок = S клеток, мелкий кубик = полклетки.
// Номер в pos.w: вещество + 16 * k, размер по k считают numOf здесь и bulkOf в config.js: от песчинки 0.1 до куска в 8 кубиков
import { idsWGSL } from '../../materials.js';

const f = x => { const s = String(x); return /[.e]/.test(s) ? s : s + '.0'; };

export function common(c) {
  return `
const NX=${c.NX}; const NY=${c.NY}; const NZ=${c.NZ}; const NN=${c.NX * c.NY * c.NZ};
const S=${f(c.S)}; const BX=${c.BX}; const BY=${c.BY}; const BZ=${c.BZ};
const MAXP=${c.MAXP}u; const MAXB=${c.MAXB}u;
const QX=${c.QX}; const QY=${c.QY}; const QZ=${c.QZ}; const NQ=${c.QX * c.QY * c.QZ}u; const QS=NQ; const QA=2u*NQ+1u;
const SM=1000000.0; const SP=200000.0; const SQ=1000.0; const ST=2000.0;
const V0=0.125; const AMB=20.0; const SUB=${c.SUB}u; const RING=16u; const HEAVY=16.0;
${c.ids || idsWGSL()}
struct Par {
  dt:f32, sub:f32, g:f32, K:f32,
  time:f32, nb:u32, nspawn:u32, frame:u32,
  tool:u32, power:f32, radius:f32, first:u32,
  tdir:vec4f,
  ro:vec4f, rd:vec4f, // глаз и луч под курсором
  late:vec4u,         // x: сколько прошлых шагов процессор ещё не учёл; y: радиус взрыва; z: сколько струй ветра; w: 1 пар у потолка улетает в небо, 2 мир только что насыпан и ещё оседает
  blast:vec4f,        // взрыв на этом шаге: место и сила
  zone:array<vec4f,6>, // до трёх мест, где считают вещества: угол (w: место занято) и противоположный угол
  org:vec4f,          // начало окна в клетках мира; w: 1, если мир больше окна: ушедшие за край замирают, а не пропадают
  sand:vec4f,         // песок на этапе со своим песком, см. grit.js: трение (0: обычный песок), сцепление, свободный полёт, воздух
  air:array<vec4f,28>, // ветер и насосы, см. air.js
  grit:vec4f          // он же: разлёт от удара, успокоение, сухое торможение (доля притяжения), трение на ходу (доля от трения в покое)
}
struct Body { p:vec4f, q:vec4f, v:vec4f, w:vec4f, e:vec4f, bits:array<vec4u,4>, gv:vec4f, gw:vec4f } // gv, gw: скорость и вращение, добавленные наугад за шаги, про которые процессор ещё не знает
fn matOf(w:f32)->u32{ return u32(w+0.5)&15u; }
fn numOf(w:f32)->f32{ let k=u32(w+0.5)>>4u; return select(f32(k)-7.0,f32(k+1u)*10.0,k<8u)*0.1; }
fn inside(p:vec3f,e:f32)->bool{ return all(p>=vec3f(1.6+e))&&all(p<=vec3f(f32(NX),f32(NY),f32(NZ))-2.6-e); } // помещается ли в сетку
fn nid(x:i32,y:i32,z:i32)->i32{ return x+NX*(y+NY*z); }
fn qrot(q:vec4f,v:vec3f)->vec3f{ return v+2.0*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
fn qinv(q:vec4f)->vec4f{ return vec4f(-q.xyz,q.w); }
fn hash(n:u32)->f32{ var x=n*747796405u+2891336453u; x=((x>>((x>>28u)+4u))^x)*277803737u; x=(x>>22u)^x; return f32(x&0xffffffu)/16777215.0; }
fn tally(w:f32,n:u32)->i32{ return i32(numOf(w)+0.001+0.998*hash(n)); } // размер целым числом для счётчиков: песчинка попадает в счёт в одном случае из десяти
`;
}

// Кто движется. В большом мире у края окна есть кромка: замершие там кубики стоят стенкой и держат воду, которую край окна разрезал пополам
export const liveFn = `fn live(p:vec3f)->bool{ return inside(p,2.4*U.org.w); }
`;

// Занятость предмета мелкими кубиками: бит на каждый кубик 8x8x8
export const bodyFns = `
fn occ(b:u32,l:vec3f)->bool{
  let g=vec3i(floor((l+B[b].e.xyz)*2.0));
  if(any(g<vec3i(0))||any(g>=vec3i(8))){return false;}
  let k=u32(g.x+8*(g.y+8*g.z));
  return ((B[b].bits[k>>7u][(k>>5u)&3u]>>(k&31u))&1u)==1u;
}
fn bnormal(b:u32,l:vec3f)->vec3f{
  var n=vec3f(0.0); let h=0.8;
  if(!occ(b,l+vec3f(h,0,0))){n.x+=1.0;} if(!occ(b,l-vec3f(h,0,0))){n.x-=1.0;}
  if(!occ(b,l+vec3f(0,h,0))){n.y+=1.0;} if(!occ(b,l-vec3f(0,h,0))){n.y-=1.0;}
  if(!occ(b,l+vec3f(0,0,h))){n.z+=1.0;} if(!occ(b,l-vec3f(0,0,h))){n.z-=1.0;}
  return n;
}
fn occV(b:u32,g:vec3i)->bool{
  if(any(g<vec3i(0))||any(g>=vec3i(8))){return false;} let k=u32(g.x+8*(g.y+8*g.z));
  return ((B[b].bits[k>>7u][(k>>5u)&3u]>>(k&31u))&1u)==1u;
}
fn bexit(b:u32,l:vec3f)->vec4f{
  let g=(l+B[b].e.xyz)*2.0; let i=vec3i(floor(g)); let fr=g-vec3f(i); var best=vec4f(0.0,1.0,0.0,9.0);
  for(var a=0;a<3;a++){ for(var s=0;s<2;s++){
    let sg=1-2*s; var d=select(fr[a],1.0-fr[a],s==0)*0.5; var q=i; var ok=false;
    for(var k=0;k<4;k++){ q[a]+=sg; if(!occV(b,q)){ok=true;break;} d+=0.5; }
    if(ok&&d<best.w){ var n=vec3f(0.0); n[a]=f32(sg); best=vec4f(n,d); }
  }}
  return best;
}
`;
