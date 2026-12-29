// Ветер и насос для веществ. Струи и насосы кладёт в параметры шага play/gear.js, порядок чисел там же, в airOf
import { common, liveFn } from './common.js';
import { propsWGSL } from '../../materials.js';

// Ветер на узле сетки: mean плотность вещества в узле, fill насколько узел полон. Пар уносит целиком, песок сдувает с поверхности, воду рябит
export const windFn = `
fn wind(x:vec3f,v0:vec3f,mean:f32,fill:f32)->vec3f{
  var v=v0;
  for(var j=0u;j<U.late.z;j++){
    let k=j*5u; let A=U.air[k]; let D=U.air[k+1u]; let E=U.air[k+4u]; let q=x-A.xyz; let t=dot(q,D.xyz); if(t<-0.5||t>=E.y){continue;}
    let h=length(D.xz); var a=vec3f(1.0,0.0,0.0); if(h>0.3){ a=vec3f(-D.z,0.0,D.x)/h; } let b=cross(D.xyz,a);
    let u=dot(q,a)/D.w; let w=dot(q,b)/D.w; if(abs(u)>1.0||abs(w)>1.0){continue;}
    let n=u32(clamp(round(u/0.66)+1.0,0.0,2.0))+3u*u32(clamp(round(w/0.66)+1.0,0.0,2.0)); var far=E.x; if(n<8u){ let r=U.air[k+2u+(n>>2u)]; far=r[n&3u]; } if(t>far+0.3*S){continue;}
    let s=max(t,0.0)/E.y; let W=A.w*(1.0-0.55*s*s)*min(1.0,(1.0-s)*6.0); let c=dot(v,D.xyz); if(c>=W){continue;}
    if(mean<0.35){ v=mix(v,D.xyz*W,1.0-exp(-U.dt*9.0)); continue; }
    let g=W/S; let dry=(mean>1.25)||(mean>0.4&&mean<0.7); let open=1.0-smoothstep(0.55,1.05,fill); let dv=min(g*g*select(0.35,0.75,dry)/mean*open*S*U.dt,W-c);
    v+=D.xyz*dv; if(dry){ v.y+=dv*0.45*(1.0-abs(D.y)); } // песчинки не ползут, а подлетают
  }
  return v;
}
`;

// Насос: жидкость, которая попала в место забора, появляется в струе на выходе. За шаг не больше, чем вмещает струя
export const PUMP = c => common(c) + liveFn + propsWGSL() + `
@group(0) @binding(0) var<uniform> U:Par;
@group(0) @binding(1) var<storage,read_write> pos:array<vec4f>;
@group(0) @binding(2) var<storage,read_write> vel:array<vec4f>;
@group(0) @binding(3) var<storage,read_write> aff:array<vec4f>;
@group(0) @binding(4) var<storage,read_write> str:array<vec4f>;
@group(0) @binding(5) var<storage,read_write> cnt:array<atomic<u32>>;
@group(0) @binding(6) var<storage,read_write> dsp:array<vec4f>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid:vec3u){
  let i=gid.x; if(i>=atomicLoad(&cnt[0])){return;} let P=pos[i]; if(u32(P.w+0.5)>=DEAD||!live(P.xyz)){return;} let m=matOf(P.w); if(shearOf(m)>0.0||gasOf(m)>0.5){return;}
  for(var k=0u;k<2u;k++){
    let o=20u+k*4u; let A=U.air[o]; let B=U.air[o+1u]; let n=u32(A.w+0.5); if(n==0u||any(P.xyz<A.xyz)||any(P.xyz>B.xyz)){continue;}
    let s=atomicAdd(&cnt[4u+k],1u); if(s>=n){continue;}
    let O=U.air[o+2u]; let D=U.air[o+3u]; let d=normalize(D.xyz); let h=length(d.xz); var a=vec3f(1.0,0.0,0.0); if(h>0.3){ a=vec3f(-d.z,0.0,d.x)/h; } let b=cross(d,a);
    let r=B.w*sqrt((f32(s)+0.5)/f32(n)); let t=f32(s)*2.39996+O.w; let x=O.xyz+(a*cos(t)+b*sin(t))*r-d*hash(i+U.frame*31u)*0.5;
    pos[i]=vec4f(x,P.w); vel[i]=vec4f(D.xyz,vel[i].w); aff[i*3u]=vec4f(0.0,0.0,0.0,1.0); aff[i*3u+1u]=vec4f(0.0,0.0,0.0,aff[i*3u+1u].w); aff[i*3u+2u]=vec4f(0.0,0.0,0.0,aff[i*3u+2u].w);
    str[i*2u]=vec4f(0.0); str[i*2u+1u]=vec4f(0.0); dsp[i*2u+1u]=vec4f(x,-1.0); return;
  }
}`;
