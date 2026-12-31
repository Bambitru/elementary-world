// Губка пьёт жидкость, которая её касается, а магнит игрока тянет жидкий металл. Проходы работают, только когда есть чему
import { common, bodyFns, liveFn } from './common.js';
import { propsWGSL } from '../../materials.js';

export const SIPS = 16, sipAt = q => (31 + (q >> 2)) * 16 + 12 + (q & 3); // сколько губок пьют сразу; где в ответе процессору выпитое: у предметов 31..42, по три числа на губку: вода, рассол, масло
export const DRINK = c => common(c) + liveFn + bodyFns + propsWGSL() + `
@group(0) @binding(0) var<uniform> U:Par;
@group(0) @binding(1) var<storage,read_write> pos:array<vec4f>;
@group(0) @binding(2) var<storage,read_write> vel:array<vec4f>;
@group(0) @binding(3) var<storage,read_write> cnt:array<atomic<u32>>;
@group(0) @binding(4) var<storage,read> B:array<Body>;
@group(0) @binding(5) var<storage,read_write> react:array<atomic<i32>>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g:vec3u){
  let i=g.x; if(i>=atomicLoad(&cnt[0])){return;} let P=pos[i]; if(u32(P.w+0.5)>=DEAD||!live(P.xyz)){return;} let m=matOf(P.w); var k=0u; if(m==BRINE){ k=1u; } else if(m==OIL){ k=2u; } else if(m!=WATER){ return; }
  if(hash(i*17u+U.frame*271u)>0.14){return;}
  for(var b=0u;b<U.nb;b++){ if(B[b].gw.w<0.5||B[b].gv.w<=0.0){continue;} let d=P.xyz-B[b].p.xyz; if(any(abs(d)>vec3f(B[b].p.w+1.0))||!occ(b,qrot(qinv(B[b].q),d)*0.76)){continue;}
    let q=(u32(B[b].gw.w+0.5)-1u)*3u+k; atomicAdd(&react[(31u+(q>>2u))*16u+12u+(q&3u)],tally(P.w,i*5u+U.frame*977u));
    pos[i]=vec4f(0.0,-50.0,0.0,f32(DEAD)); vel[i]=vec4f(0.0); let n=atomicAdd(&cnt[1],1u); if(n<MAXP){ atomicStore(&cnt[16u+n],i); } return; }
}`;

export const LURE = c => common(c) + liveFn + `
@group(0) @binding(0) var<uniform> U:Par;
@group(0) @binding(1) var<storage,read> pos:array<vec4f>;
@group(0) @binding(2) var<storage,read_write> vel:array<vec4f>;
@group(0) @binding(3) var<storage,read> cnt:array<u32>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g:vec3u){
  let i=g.x; if(i>=cnt[0]){return;} let P=pos[i]; if(u32(P.w+0.5)>=DEAD||matOf(P.w)!=METAL||!live(P.xyz)){return;}
  let d=U.tdir.xyz-P.xyz; let r=length(d); if(r>U.radius){return;} let v=vel[i].xyz; let want=d*min(6.0,5.0*S*U.power/max(r,0.3)); vel[i]=vec4f(mix(v,want,0.22*(1.0-0.6*r/U.radius)),vel[i].w); // чем ближе, тем крепче держит
}`;
