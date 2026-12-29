// Снимок мира: 32 байта на кубик. Место и скорость в 16 битах, напряжение в половинной точности
import { common } from './common.js';
import { propsWGSL } from '../../materials.js';

export const SNAP = c => common(c) + `
const CAP=${c.snap.cap}u;
@group(0) @binding(0) var<uniform> U:Par; // nb: место на ленте
@group(0) @binding(1) var<storage,read> pos:array<vec4f>;
@group(0) @binding(2) var<storage,read> vel:array<vec4f>;
@group(0) @binding(3) var<storage,read> aff:array<vec4f>;
@group(0) @binding(4) var<storage,read> str:array<vec4f>;
@group(0) @binding(5) var<storage,read> cnt:array<u32>;
@group(0) @binding(6) var<storage,read_write> tape:array<u32>;
fn half(a:f32,b:f32)->u32{ return pack2x16float(clamp(vec2f(a,b),vec2f(-60000.0),vec2f(60000.0))); }
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g:vec3u){
  let i=g.x; if(i>=min(cnt[0],CAP)){return;} let P=pos[i]; let o=(U.nb*CAP+i)*8u; let code=u32(P.w+0.5);
  if(code>=DEAD){ tape[o+1u]=0xffff0000u; return; }
  let V=vel[i]; let a=str[i*2u]; let b=str[i*2u+1u];
  let q=(P.xyz+U.sub)/U.dt; tape[o]=pack2x16unorm(q.xy); tape[o+1u]=(pack2x16unorm(vec2f(q.z,0.0))&0xffffu)|(code<<16u); // dt: размах мест, sub: сдвиг
  tape[o+2u]=half(V.x,V.y); tape[o+3u]=half(V.z,V.w); tape[o+4u]=half(a.x,a.y); tape[o+5u]=half(a.z,b.x); tape[o+6u]=half(b.y,b.z);
  let press=u32(clamp(aff[i*3u].w/2.56,0.0,1.0)*4095.0+0.5); var b0=clamp(aff[i*3u+1u].w,0.0,1.0); if((code&15u)==WATER||(code&15u)==BRINE){ b0=sqrt(b0); } let bond=u32(b0*15.0+0.5); // солёность через корень: так малая не теряется
  tape[o+7u]=press|(bond<<12u)|(half(aff[i*3u+2u].w,0.0)<<16u);
}`;

// Вернуть снимок A. На экране кубики стоят между A и B, если B ближайший более поздний снимок
export const RESTORE = c => common(c) + propsWGSL() + `
const CAP=${c.snap.cap}u;
@group(0) @binding(0) var<uniform> U:Par; // nb: снимок A, nspawn: снимок B
@group(0) @binding(1) var<storage,read> tape:array<u32>;
@group(0) @binding(2) var<storage,read> many:array<vec4u>;
@group(0) @binding(3) var<storage,read_write> pos:array<vec4f>;
@group(0) @binding(4) var<storage,read_write> vel:array<vec4f>;
@group(0) @binding(5) var<storage,read_write> aff:array<vec4f>;
@group(0) @binding(6) var<storage,read_write> str:array<vec4f>;
@group(0) @binding(7) var<storage,read_write> dsp:array<vec4f>;
@group(0) @binding(8) var<storage,read_write> cnt:array<atomic<u32>>;
fn place(o:u32)->vec4f{ let b=tape[o+1u]; return vec4f(vec3f(unpack2x16unorm(tape[o]),unpack2x16unorm(b&0xffffu).x)*U.dt-U.sub,f32(b>>16u)); }
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g:vec3u){
  let i=g.x; if(i>=min(many[U.nb].x,CAP)){return;} let o=(U.nb*CAP+i)*8u; let P=place(o);
  if(P.w>60000.0){ let gone=vec4f(0.0,-50.0,0.0,f32(DEAD)); pos[i]=gone; vel[i]=vec4f(0.0); dsp[i*2u]=vec4f(gone.xyz,0.0); dsp[i*2u+1u]=gone; let k=atomicAdd(&cnt[1],1u); atomicStore(&cnt[16u+k],i); return; }
  let v0=unpack2x16float(tape[o+2u]); let v1=unpack2x16float(tape[o+3u]); let a=unpack2x16float(tape[o+4u]); let b=unpack2x16float(tape[o+5u]); let q=unpack2x16float(tape[o+6u]); let w=tape[o+7u]; let e=unpack2x16float(w>>16u).x;
  pos[i]=P; vel[i]=vec4f(v0,v1); str[i*2u]=vec4f(a,b.x,0.0); str[i*2u+1u]=vec4f(b.y,q,0.0);
  aff[i*3u]=vec4f(0.0,0.0,0.0,f32(w&4095u)/4095.0*2.56); var b0=f32((w>>12u)&15u)/15.0; if(matOf(P.w)==WATER||matOf(P.w)==BRINE){ b0*=b0; } aff[i*3u+1u]=vec4f(0.0,0.0,0.0,b0); aff[i*3u+2u]=vec4f(0.0,0.0,0.0,e);
  var N=P; if(i<min(many[U.nspawn].x,CAP)){ var B=place((U.nspawn*CAP+i)*8u); B=vec4f(B.xyz+U.blast.xyz,B.w); if(B.w==P.w&&length(B.xyz-P.xyz)<8.0){ N=B; } }
  dsp[i*2u]=vec4f(P.xyz,select(0.0,e,lifeOf(matOf(P.w))>0.0)); dsp[i*2u+1u]=N;
}`;
