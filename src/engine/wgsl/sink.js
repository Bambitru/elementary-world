// Оседание. Сетка двигает всё, что попало в один узел, с одной скоростью, поэтому песок в воде сам утонуть не может: вода несёт его с собой.
// Раз в шаг смотрим, что у кубика под ним и над ним. Тяжёлое в лёгкой жидкости опускается, лёгкое в тяжёлой всплывает, а вытесненную жидкость выдавливает давление.
// Скорость лежит у кубика в str[0].w, добавляет её проход «с сетки». Проходы работают, только когда в мире есть и жидкость, и что-то ещё
import { common, liveFn } from './common.js';
import { MATERIALS, propsWGSL } from '../../materials.js';

const ONE = 65536, SPEED = 2; // один мелкий кубик на сетке, целым числом; с какой скоростью, в блоках в секунду, тонет то, что тяжелее жидкости на единицу плотности
const LEAST = { wet: .10, dry: .02 }; // разница плотности, с которой вещество начинает тонуть: пресная вода и рассол не расслаиваются
export const layered = kinds => { // kinds: по биту на вещество. Есть ли чему тонуть и всплывать
  const here = MATERIALS.filter((m, i) => !m.gas && kinds >> i & 1), wet = here.filter(m => !m.shear); return wet.some(a => here.some(b => Math.abs(a.rho - b.rho) > (b.shear ? LEAST.dry : LEAST.wet)));
};

// На сетку по восьми ближайшим узлам: сколько жидкости, сколько она весит и сколько там всего остального, кроме газа
export const LAYERS = c => common(c) + propsWGSL() + `
@group(0) @binding(0) var<storage,read> pos:array<vec4f>;
@group(0) @binding(1) var<storage,read_write> lay:array<atomic<i32>>;
@group(0) @binding(2) var<storage,read> cnt:array<u32>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g:vec3u){
  let i=g.x; if(i>=cnt[0]){return;} let P=pos[i]; if(u32(P.w+0.5)>=DEAD||!inside(P.xyz,0.0)){return;} let m=matOf(P.w); if(gasOf(m)>0.5){return;}
  let b=vec3i(floor(P.xyz)); let f=P.xyz-vec3f(b); let n=numOf(P.w)*${ONE}.0; let wet=shearOf(m)<=0.0;
  for(var k=0;k<8;k++){ let o=vec3i(k&1,(k>>1)&1,k>>2); let q=mix(1.0-f,f,vec3f(o)); let w=q.x*q.y*q.z*n; let a=nid(b.x+o.x,b.y+o.y,b.z+o.z)*4;
    if(wet){ atomicAdd(&lay[a],i32(w+0.5)); atomicAdd(&lay[a+1],i32(w*rhoOf(m)+0.5)); } else { atomicAdd(&lay[a+2],i32(w+0.5)); } }
}`;

export const SINK = c => common(c) + liveFn + propsWGSL() + `
@group(0) @binding(0) var<uniform> U:Par;
@group(0) @binding(1) var<storage,read> aff:array<vec4f>;
@group(0) @binding(2) var<storage,read_write> str:array<vec4f>;
@group(0) @binding(3) var<storage,read> lay:array<i32>;
@group(0) @binding(4) var<storage,read> cnt:array<u32>;
@group(0) @binding(5) var<storage,read> pos:array<vec4f>;
fn at(x:vec3f)->vec3f{ // мелких кубиков жидкости в клетке, её плотность и её доля
  let b=vec3i(floor(x)); let f=x-vec3f(b); var l=0.0; var w=0.0; var s=0.0; if(any(b<vec3i(0))||any(b>vec3i(NX-2,NY-2,NZ-2))){ return vec3f(0.0); }
  for(var k=0;k<8;k++){ let o=vec3i(k&1,(k>>1)&1,k>>2); let q=mix(1.0-f,f,vec3f(o)); let e=q.x*q.y*q.z/${ONE}.0; let a=nid(b.x+o.x,b.y+o.y,b.z+o.z)*4; l+=e*f32(lay[a]); w+=e*f32(lay[a+1]); s+=e*f32(lay[a+2]); }
  return vec3f(l,w/max(l,0.0001),l/max(l+s,0.0001));
}
fn pace(e:f32,q:vec3f,least:f32)->f32{ return select(0.0,S*${SPEED}.0*sqrt(e)*q.z*smoothstep(0.20,0.45,q.z),q.x>0.8&&e>least); } // e: на сколько тяжелее или легче; в тесноте медленнее, а в слежавшейся куче никак: склон под водой не ползёт
fn whole(q:vec3f,e:f32)->bool{ return q.x>0.8&&q.z>0.5&&e>${LEAST.dry}; } // под куском или над ним жидкость, и он тяжелее или легче её
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g:vec3u){
  let i=g.x; if(i>=cnt[0]){return;} let P=pos[i]; if(u32(P.w+0.5)>=DEAD||!live(P.xyz)){return;} let m=matOf(P.w); let wet=shearOf(m)<=0.0; var s=0.0;
  if(gasOf(m)<0.5&&thickPer(m)<=0.0){ let rho=rhoOf(m); let up=vec3f(0.0,1.0,0.0);
    if(wet||aff[i*3u+1u].w<0.05){ let least=select(${LEAST.dry},${LEAST.wet.toFixed(2)},wet); let low=at(P.xyz-up); let top=at(P.xyz+up); s=pace(top.y-rho,top,least)-pace(rho-low.y,low,least); }
    else { for(var h=1.0;h<S+1.5&&s==0.0;h+=1.0){ let top=at(P.xyz+up*h); let low=at(P.xyz-up*h); if(whole(top,top.y-rho)){ s=S*${SPEED}.0*sqrt(top.y-rho); } else if(whole(low,rho-low.y)){ s=-S*${SPEED}.0*sqrt(rho-low.y); } } } // сцепленный кусок идёт весь сразу: льдина со дна вверх, каменная корка вниз
  }
  str[i*2u].w=s;
}`;
