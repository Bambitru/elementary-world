// Раскладка кубиков по блокам 4x4x4 клетки: счёт, суммы, список занятых блоков. Благодаря ей перенос на сетку идёт в местной памяти
import { common } from './common.js';

const qOf = `fn qOf(x:vec3f)->u32{ let q=clamp(vec3i(x*0.25),vec3i(0),vec3i(QX-1,QY-1,QZ-1)); return u32(q.x+QX*(q.y+QY*q.z)); }`;

export const QCLR = c => common(c) + `
@group(0) @binding(0) var<storage,read_write> blk:array<u32>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g:vec3u){ if(g.x<NQ){ blk[g.x]=0u; } }`;

export const QCOUNT = c => common(c) + qOf + `
@group(0) @binding(0) var<storage,read> pos:array<vec4f>;
@group(0) @binding(1) var<storage,read_write> blk:array<atomic<u32>>;
@group(0) @binding(2) var<storage,read> cnt:array<u32>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g:vec3u){
  if(g.x>=cnt[0]){return;} let P=pos[g.x]; if(u32(P.w+0.5)>=DEAD||!inside(P.xyz,0.0)){return;} atomicAdd(&blk[qOf(P.xyz)],1u);
}`;

export const QSUM = c => common(c) + `
@group(0) @binding(0) var<storage,read_write> blk:array<u32>;
@group(0) @binding(1) var<storage,read_write> qargs:array<u32>;
@compute @workgroup_size(1) fn main(){
  var s=0u; var n=0u; for(var b=0u;b<NQ;b++){ let c=blk[b]; blk[QS+b]=s; s+=c; if(c>0u){ blk[QA+n]=b; n++; } }
  blk[QS+NQ]=s; qargs[0]=n; qargs[1]=1u; qargs[2]=1u;
}`;

export const QPUT = c => common(c) + qOf + `
@group(0) @binding(0) var<storage,read> pos:array<vec4f>;
@group(0) @binding(1) var<storage,read_write> blk:array<atomic<u32>>;
@group(0) @binding(2) var<storage,read> cnt:array<u32>;
@group(0) @binding(3) var<storage,read_write> idx:array<u32>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g:vec3u){
  if(g.x>=cnt[0]){return;} let P=pos[g.x]; if(u32(P.w+0.5)>=DEAD||!inside(P.xyz,0.0)){return;} let b=qOf(P.xyz);
  let k=atomicSub(&blk[b],1u)-1u; idx[atomicLoad(&blk[QS+b])+k]=g.x;
}`;

// Своя очистка сетки: стандартная clearBuffer на встроенных видеокартах в десятки раз медленнее
export const CLEAR = c => common(c) + `
@group(0) @binding(0) var<storage,read_write> g:array<vec4i>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) i:vec3u,@builtin(num_workgroups) nw:vec3u){ let n=i.x+i.y*nw.x*64u; if(n<arrayLength(&g)){ g[n]=vec4i(0); } }`;
