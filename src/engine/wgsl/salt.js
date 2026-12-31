// Соль. Каждая капля помнит свою солёность (aff[1].w: 0 пресная, 1 рассол из только что растворённой крупинки) и делится ею
// с соседями через сетку, сумма соли при этом не меняется. Солёная вода это отдельное вещество: по нему её видят и ток, и рисование,
// и лента перемотки. Проходы работают только там, где соль есть
import { common, bodyFns, liveFn } from './common.js';
import { CHANGES, turnAtWGSL } from '../../materials.js';
import { thawWGSL } from '../../objects.js';

const ONE = 65536; // одна капля на сетке, целым числом
export const SALTED = { on: .06, off: .03 }; // с какой солёности вода становится солёной и когда снова пресной: между порогами вид не дрожит
const FULL = .5, THAW = .12, COLD = -21, turn = id => CHANGES.findIndex(c => c.id === id); // насыщенная вода соль не растворяет; какой рассол топит лёд; холоднее соль уже не помогает

// На сетку по восьми ближайшим узлам: сколько воды, сколько в ней соли, сколько льда
export const SOAK = c => common(c) + `
@group(0) @binding(0) var<storage,read> pos:array<vec4f>;
@group(0) @binding(1) var<storage,read> aff:array<vec4f>;
@group(0) @binding(2) var<storage,read_write> sea:array<atomic<i32>>;
@group(0) @binding(3) var<storage,read> cnt:array<u32>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g:vec3u){
  let i=g.x; if(i>=cnt[0]){return;} let P=pos[i]; if(u32(P.w+0.5)>=DEAD||!inside(P.xyz,0.0)){return;} let m=matOf(P.w); let wet=m==WATER||m==BRINE; if(!wet&&m!=ICE){return;}
  let b=vec3i(floor(P.xyz)); let f=P.xyz-vec3f(b); let n=numOf(P.w)*${ONE}.0; let s=clamp(aff[i*3u+1u].w,0.0,1.0);
  for(var k=0;k<8;k++){ let o=vec3i(k&1,(k>>1)&1,k>>2); let q=mix(1.0-f,f,vec3f(o)); let w=q.x*q.y*q.z*n; let a=nid(b.x+o.x,b.y+o.y,b.z+o.z)*4;
    if(!wet){ atomicAdd(&sea[a+2],i32(w+0.5)); continue; } atomicAdd(&sea[a],i32(w+0.5)); if(s>0.0){ atomicAdd(&sea[a+1],i32(w*s+0.5)); } }
}`;

// Крупинка в воде или на льду растворяется, капли делятся солью, лёд рядом с рассолом тает, а ледяная глыба получает тепло там, где её коснулась соль
export const SALTY = c => common(c) + liveFn + bodyFns + turnAtWGSL + thawWGSL() + `
@group(0) @binding(0) var<uniform> U:Par;
@group(0) @binding(1) var<storage,read_write> pos:array<vec4f>;
@group(0) @binding(2) var<storage,read_write> vel:array<vec4f>;
@group(0) @binding(3) var<storage,read_write> aff:array<vec4f>;
@group(0) @binding(4) var<storage,read> sea:array<i32>;
@group(0) @binding(5) var<storage,read> cnt:array<u32>;
@group(0) @binding(6) var<storage,read> B:array<Body>;
@group(0) @binding(7) var<storage,read_write> react:array<atomic<i32>>;
fn beside(b:u32,l:vec3f)->bool{ let h=0.75; return occ(b,l)||occ(b,l-vec3f(0.0,h,0.0))||occ(b,l+vec3f(0.0,h,0.0))||occ(b,l-vec3f(h,0.0,0.0))||occ(b,l+vec3f(h,0.0,0.0))||occ(b,l-vec3f(0.0,0.0,h))||occ(b,l+vec3f(0.0,0.0,h)); }
fn melt(i:u32,m:u32,s:f32,T:f32,k:u32){ pos[i].w=pos[i].w-f32(m)+f32(BRINE); aff[i*3u+1u].w=s; aff[i*3u+2u].w=0.0; vel[i].w=T; atomicAdd(&react[turnAt(k)],i32(numOf(pos[i].w))); }
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g:vec3u){
  let i=g.x; if(i>=cnt[0]){return;} let P=pos[i]; if(u32(P.w+0.5)>=DEAD||!live(P.xyz)){return;} let m=matOf(P.w); if(m!=WATER&&m!=BRINE&&m!=SALT&&m!=ICE){return;}
  let b=vec3i(floor(P.xyz)); let f=P.xyz-vec3f(b); var wet=0.0; var salt=0.0; var part=0.0; var ice=0.0; let T=vel[i].w; let dice=hash(i*7u+U.frame*131u);
  for(var k=0;k<8;k++){ let o=vec3i(k&1,(k>>1)&1,k>>2); let q=mix(1.0-f,f,vec3f(o)); let w=q.x*q.y*q.z; let a=nid(b.x+o.x,b.y+o.y,b.z+o.z)*4; let l=f32(sea[a]); wet+=w*l/${ONE}.0; ice+=w*f32(sea[a+2])/${ONE}.0; if(l>0.5){ salt+=w*f32(sea[a+1])/l; part+=w; } }
  let c=salt/max(part,0.00001);
  if(m==ICE){ if(wet>0.05&&c>${THAW}&&T>${COLD}.0&&dice<0.15){ melt(i,m,0.0,1.0,${turn('ice-brine')}u); } return; }
  let s=select(aff[i*3u+1u].w,1.0,m==SALT); var thaw=false; // соль топит и целую глыбу
  if(s>0.1&&T<100.0){ for(var k=0u;k<U.nb;k++){ let bp=B[k].p; if(bp.w<=0.0||B[k].e.w>0.5||thawB(u32(max(-B[k].e.w,0.0)+0.5))<0.5){continue;} let d=P.xyz-bp.xyz; if(any(abs(d)>vec3f(bp.w+1.0))||!beside(k,qrot(qinv(B[k].q),d))){continue;}
    thaw=true; let r=k*16u; let h=s*numOf(P.w); atomicAdd(&react[r+7u],i32(h*220.0)); let a=h*40.0; atomicAdd(&react[r+8u],i32(d.x*a)); atomicAdd(&react[r+9u],i32(d.y*a)); atomicAdd(&react[r+10u],i32(d.z*a)); atomicAdd(&react[r+11u],i32(a)); } }
  if(m==SALT){ if(wet>0.2&&c<${FULL}&&dice<0.25){ melt(i,m,1.0,T,${turn('salt-brine')}u); } else if((thaw||ice>0.2)&&T>${COLD}.0&&dice<0.10){ melt(i,m,1.0,T,${turn('ice-brine')}u); } return; }
  let now=s+(c-s)*0.35; aff[i*3u+1u].w=now; if(m==WATER&&now>${SALTED.on}){ pos[i].w=P.w+f32(BRINE)-f32(WATER); } else if(m==BRINE&&now<${SALTED.off}){ pos[i].w=P.w+f32(WATER)-f32(BRINE); }
}`;
