// Окно физики переехало: сдвигаем кубики, а накопленный свет переносим на новое место через свободные буферы
import { common } from './common.js';

export const MOVE = c => common(c) + `
@group(0) @binding(0) var<uniform> U:Par; // tdir: сдвиг в клетках; radius: дальше этого забытые кубики исчезают, 0 хранить все
@group(0) @binding(1) var<storage,read_write> pos:array<vec4f>;
@group(0) @binding(2) var<storage,read_write> vel:array<vec4f>;
@group(0) @binding(3) var<storage,read_write> dsp:array<vec4f>;
@group(0) @binding(4) var<storage,read_write> cnt:array<atomic<u32>>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g:vec3u){
  let i=g.x; if(i>=atomicLoad(&cnt[0])){return;} let P=pos[i]; if(u32(P.w+0.5)>=DEAD){return;} let p=P.xyz-U.tdir.xyz; let d=abs(p-vec3f(f32(NX),f32(NY),f32(NZ))*0.5);
  if((U.radius>0.0&&max(d.x,max(d.y,d.z))>U.radius)||(U.power>0.5&&p.x<-0.4*S)){ pos[i]=vec4f(0.0,-50.0,0.0,f32(DEAD)); vel[i]=vec4f(0.0); let k=atomicAdd(&cnt[1],1u); if(k<MAXP){ atomicStore(&cnt[16u+k],i); } return; }
  pos[i]=vec4f(p,P.w); let a=dsp[i*2u]; let b=dsp[i*2u+1u]; dsp[i*2u]=vec4f(a.xyz-U.tdir.xyz,a.w); if(b.w<8000.0&&b.w>=0.0){ dsp[i*2u+1u]=vec4f(b.xyz-U.tdir.xyz,b.w); }
}`;
const from = `fn src(n:i32)->i32{ let q=vec3i(n%NX,(n/NX)%NY,n/(NX*NY))+vec3i(round(U.tdir.xyz)); if(any(q<vec3i(0))||q.x>=NX||q.y>=NY||q.z>=NZ){return -1;} return nid(q.x,q.y,q.z); }`;
export const TAKE = c => common(c) + from + `
@group(0) @binding(0) var<uniform> U:Par;
@group(0) @binding(1) var<storage,read> glow:array<f32>;
@group(0) @binding(2) var<storage,read> lum:array<vec4f>;
@group(0) @binding(3) var<storage,read_write> tmpG:array<vec2f>;
@group(0) @binding(4) var<storage,read_write> tmpL:array<vec4f>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g:vec3u,@builtin(num_workgroups) nw:vec3u){ let n=i32(g.x+g.y*nw.x*64u); if(n>=NN){return;} let s=src(n); if(s<0){ tmpG[n]=vec2f(0.0); tmpL[n]=vec4f(1.0,0.0,0.0,0.0); } else { tmpG[n]=vec2f(glow[s],0.0); tmpL[n]=lum[s]; } }`;
export const GIVE = c => common(c) + `
@group(0) @binding(0) var<storage,read_write> glow:array<f32>;
@group(0) @binding(1) var<storage,read_write> lum:array<vec4f>;
@group(0) @binding(2) var<storage,read> tmpG:array<vec2f>;
@group(0) @binding(3) var<storage,read> tmpL:array<vec4f>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g:vec3u,@builtin(num_workgroups) nw:vec3u){ let n=g.x+g.y*nw.x*64u; if(n>=u32(NN)){return;} glow[n]=tmpG[n].x; lum[n]=tmpL[n]; }`;
