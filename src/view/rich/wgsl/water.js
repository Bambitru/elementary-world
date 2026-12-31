// Вода: шарики рисуются отдельно, слегка сглаживаются между собой и ложатся на готовую картинку с преломлением, отражением и бликами
import { base, skyFn, lightFn } from './base.js';
import { propsWGSL } from '../../../materials.js';

const ball = c => base(c) + propsWGSL() + `
struct VO { @builtin(position) p:vec4f, @location(0) u:vec2f, @location(1) @interpolate(flat) c:vec4f, @location(2) @interpolate(flat) foam:f32 }
@vertex fn vs(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->VO{
  var o:VO; let P=dsp[ii*2u+1u]; if(u32(P.w+0.5)>=DEAD||dropOf(matOf(P.w))<0.5){ o.p=vec4f(0.0,0.0,2.0,1.0); return o; }
  let Q=dsp[ii*2u]; let ctr=mix(Q.xyz,P.xyz,V.f.w)+(vec3f(hash(ii*3u+5u),hash(ii*3u+6u),hash(ii*3u+7u))-0.5)*vec3f(0.34,0.16,0.34); let r=(0.45+0.05*hash(ii))*pow(numOf(P.w),0.3333); let a=f32(vi)*0.5235988; o.u=vec2f(cos(a),sin(a))*1.035;
  o.p=V.vp*vec4f(ctr+(V.r.xyz*o.u.x+V.u.xyz*o.u.y)*r,1.0); o.c=vec4f(ctr,r); let k=matOf(P.w); o.foam=select(select(Q.w,0.80,k==BRINE&&Q.w<0.85),1.0,amberOf(k)>0.5); if(metalOf(k)>0.5){ o.foam=select(0.960,0.976,Q.w>0.5); } return o; // вместо пены: единица это масло, 0.9 вода под током, 0.8 солёная вода
}`;
// Ближняя поверхность: глубина, наклон, пена
export const FRONT = c => ball(c) + `
struct FO { @location(0) z:f32, @location(1) n:vec4f, @builtin(frag_depth) d:f32 }
@fragment fn fs(i:VO)->FO{
  let rr=dot(i.u,i.u); if(rr>1.0){discard;} let k=sqrt(1.0-rr); let z=dot(i.c.xyz-V.eye.xyz,V.f.xyz)-k*i.c.w; if(z>textureLoad(lin,vec2i(i.p.xy),0).r+0.12){discard;}
  let deep=step(0.953,i.foam)*step(i.foam,0.985)*1.3*S; /* металл на дне виден сквозь воду: пропускаем его вперёд на блок с лишним */ var o:FO; o.z=z; o.d=clamp(depthOf(max(z-deep,V.lens.x*1.01)),0.0,1.0); o.n=vec4f((V.r.xyz*i.u.x+V.u.xyz*i.u.y-V.f.xyz*k)*0.5+0.5,i.foam); return o;
}`;
// Толщина воды на луче, вполовину мельче
export const THICK = c => ball(c) + `
@fragment fn fs(i:VO)->@location(0) vec4f{ let rr=dot(i.u,i.u); if(rr>1.0||(i.foam>0.953&&i.foam<0.985)){discard;} /* толщина только у прозрачного */ let k=sqrt(1.0-rr); let z=dot(i.c.xyz-V.eye.xyz,V.f.xyz); if(z>textureLoad(lin,vec2i(i.p.xy)*2,0).r+0.3){discard;} return vec4f(k*i.c.w*1.1,0.0,0.0,1.0); }`;

const full = `
struct VO { @builtin(position) p:vec4f, @location(0) uv:vec2f }
@vertex fn vs(@builtin(vertex_index) i:u32)->VO{ var o:VO; let p=vec2f(f32((i<<1u)&2u),f32(i&2u)); o.p=vec4f(p*vec2f(2.0,-2.0)+vec2f(-1.0,1.0),0.5,1.0); o.uv=p; return o; }
`;
export { full };
// Сглаживание глубины соседних шариков, по одному направлению за проход
export const SMOOTH = dir => c => base(c) + full + `
@fragment fn fs(i:VO)->@location(0) f32{
  let p=vec2i(i.p.xy); let z=textureLoad(wz,p,0).r; if(z<=0.0){return 0.0;} let R=clamp(1.75*V.lens.z/z,2.0,34.0); let st=max(R/8.0,1.0); var a=z; var k=1.0; let top=vec2i(V.size.xy)-1;
  for(var j=-8;j<=8;j++){ if(j==0){continue;} let q=p+vec2i(round(vec2f(${dir})*f32(j)*st)); let s=textureLoad(wz,clamp(q,vec2i(0),top),0).r; if(s<=0.0||abs(s-z)>1.1){continue;} let w=exp(-f32(j*j)*0.042); a+=s*w; k+=w; } return a/k;
}`;

// Сборка: сцена с тенями в щелях и светящимся воздухом, поверх неё вода
export const COMPOSE = c => base(c) + skyFn + lightFn(c) + full + `
fn sceneAt(uv:vec2f)->vec3f{ let c=textureSampleLevel(hdr,smp,uv,0.0); let a=textureSampleLevel(ao,smp,uv,0.0).r; return c.rgb*mix(1.0,a,clamp(c.a*1.15,0.0,1.0)); }
fn posAt(uv:vec2f,z:f32)->vec3f{ return V.eye.xyz+rayAt(uv)*z; }
@fragment fn fs(i:VO)->@location(0) vec4f{
  let p=vec2i(i.p.xy); let uv=i.uv; let top=vec2i(V.size.xy)-1; var col=sceneAt(uv); let z=textureLoad(ws,p,0).r;
  if(z>0.0){
    let P=posAt(uv,z); let e=V.size.zw; let zl=textureLoad(ws,clamp(p-vec2i(1,0),vec2i(0),top),0).r; let zr=textureLoad(ws,clamp(p+vec2i(1,0),vec2i(0),top),0).r; let zu=textureLoad(ws,clamp(p-vec2i(0,1),vec2i(0),top),0).r; let zd=textureLoad(ws,clamp(p+vec2i(0,1),vec2i(0),top),0).r;
    let fl=select(1e3,abs(z-zl),zl>0.0); let fr=select(1e3,abs(zr-z),zr>0.0); let fu=select(1e3,abs(z-zu),zu>0.0); let fd=select(1e3,abs(zd-z),zd>0.0);
    var nb=textureLoad(wn,p,0); let oil=step(0.986,nb.w); let metal=step(0.953,nb.w)*(1.0-oil); let live=step(0.968,nb.w)*metal; let zap=step(0.84,nb.w)*(1.0-oil)*(1.0-metal)+live; let sea=step(0.77,nb.w)*(1.0-oil)*(1.0-metal); nb.w*=1.0-max(max(oil,sea),metal); let nB=normalize(nb.xyz*2.0-1.0); var N=nB; var lone=1.0;
    if(min(fl,fr)<1.2&&min(fu,fd)<1.2){
      var X=posAt(uv+vec2f(e.x,0.0),zr)-P; if(fl<fr){ X=P-posAt(uv-vec2f(e.x,0.0),zl); } var Y=posAt(uv+vec2f(0.0,e.y),zd)-P; if(fu<fd){ Y=P-posAt(uv-vec2f(0.0,e.y),zu); }
      var s=normalize(cross(X,Y)); if(dot(s,V.f.xyz)>0.0){ s=-s; } lone=nb.w; N=normalize(mix(s,nB,0.10+0.50*lone)); // спокойная вода почти гладкая, в брызгах видны шарики
    }
    let t=V.eye.w; let w2=(P.xz/S); let rip=(noise4(w2*0.11+t*vec2f(0.012,0.009)).rg+noise4(w2*0.23-t*vec2f(0.010,0.016)).rg-1.0)*0.16*max(N.y,0.0); N=normalize(N+vec3f(rip.x,0.0,rip.y));
    let ray=rayAt(uv); let len=length(ray); let d=ray/len; let v=-d; let behind=textureLoad(lin,p,0).r; let chord=textureSampleLevel(wt,smp,uv,0.0).r; let th=clamp(min((behind-z)*len,chord*0.62+0.25)/S,0.0,4.0);
    let off=vec2f(dot(N,V.r.xyz)/V.r.w,-dot(N,V.u.xyz)/V.u.w)*(0.055+0.10*min(th,1.5))*S/z*0.8; var ub=clamp(uv+off,e,1.0-e); if(textureLoad(lin,vec2i(ub*V.size.xy),0).r<z-0.1){ ub=uv; }
    let L=volAt(P+N*1.2); let sh=shadowAt(P,N)*(0.35+0.65*L.r); let T=exp(-mix(mix(vec3f(1.75,0.46,0.20),vec3f(1.90,0.20,0.85),sea),vec3f(0.42,1.15,3.6),oil)*th*1.5); let amb=mix(V.hor.rgb,V.zen.rgb,0.5)*(0.35+0.65*L.r);
    let glow=vec3f(1.0,0.30,0.055)*L.g*L.g*3.0*V.zen.w; let deepC=mix(mix(vec3f(0.006,0.150,0.330),vec3f(0.020,0.330,0.130),sea),vec3f(0.42,0.17,0.012),oil); let inner=deepC*(amb*0.95+V.sunC.rgb*sh*(0.30+0.40*max(dot(N,V.sun.xyz),0.0)))+glow*0.12;
    var c=sceneAt(ub)*T+inner*(1.0-T)*1.55; let F=0.025+0.975*pow(1.0-max(dot(N,v),0.0),5.0); var R=reflect(d,N); if(R.y<0.0){ R.y=-R.y*0.4; } c=mix(c,sky(normalize(R))*(0.30+0.70*L.r)+glow*0.4,F*0.92);
    let h=normalize(V.sun.xyz+v); let nh=max(dot(N,h),0.0); let hb=max(dot(nB,h),0.0); c+=V.sunC.rgb*sh*(pow(nh,260.0)*3.4+pow(hb,70.0)*(0.05+0.55*lone)+pow(nh,22.0)*0.05);
    let edge=pow(1.0-max(dot(nB,v),0.0),2.5); c+=(amb+V.sunC.rgb*sh*0.35)*mix(vec3f(0.35,0.62,0.72),vec3f(0.90,0.62,0.22),oil)*edge*(0.03+0.24*lone); // светлый ободок шарика
    if(metal>0.5){ // полированное серебро: светлое сверху, тёмное по бокам, воду сквозь него не видно. Наклон берём шире, чем у воды: зеркало выдаёт каждую ступеньку глубины
      var X=vec3f(0.0); var Y=vec3f(0.0); for(var j=2;j<=8;j+=2){ let g=vec2f(f32(j)); let l=textureLoad(ws,clamp(p-vec2i(j,0),vec2i(0),top),0).r; let r=textureLoad(ws,clamp(p+vec2i(j,0),vec2i(0),top),0).r; let u=textureLoad(ws,clamp(p-vec2i(0,j),vec2i(0),top),0).r; let o=textureLoad(ws,clamp(p+vec2i(0,j),vec2i(0),top),0).r;
        if(l>0.0&&r>0.0&&abs(l-r)<1.6){ X+=posAt(uv+vec2f(e.x*g.x,0.0),r)-posAt(uv-vec2f(e.x*g.x,0.0),l); } if(u>0.0&&o>0.0&&abs(u-o)<1.6){ Y+=posAt(uv+vec2f(0.0,e.y*g.y),o)-posAt(uv-vec2f(0.0,e.y*g.y),u); } }
      var m=nB; if(dot(X,X)>0.0&&dot(Y,Y)>0.0){ m=normalize(cross(X,Y)); if(dot(m,V.f.xyz)>0.0){ m=-m; } m=normalize(mix(m,nB,0.10)); } m=normalize(m+vec3f(rip.x,0.0,rip.y)*1.6);
      let up=normalize(reflect(d,m)); let mh=max(dot(m,h),0.0); let env=mix(vec3f(0.07,0.075,0.085),sky(up)*(0.45+0.55*L.r),smoothstep(-0.25,0.75,up.y)); let lum=dot(env,vec3f(0.3,0.5,0.2)); let side=pow(1.0-max(dot(m,v),0.0),1.5);
      c=mix(vec3f(0.30,0.31,0.33)*(amb*0.55+V.sunC.rgb*sh*(0.10+0.30*max(dot(m,V.sun.xyz),0.0))),mix(env,vec3f(lum),0.75)*vec3f(0.80,0.82,0.86),0.45+0.35*side)*(1.0-0.55*side)*0.86+V.sunC.rgb*sh*(pow(mh,160.0)*4.5+pow(mh,14.0)*0.10)+glow*0.5;
      let wet=exp(-vec3f(1.75,0.46,0.20)*min(chord*0.62/S,1.2)*0.14); let dim=1.0-wet.r; c=c*mix(vec3f(1.0),wet,0.7)*(1.0+dim*2.2)+vec3f(0.10,0.115,0.125)*amb*dim*3.0; } // над металлом вода: чуть синее, но серебро видно
    if(zap>0.5){ let a=noise4(w2*0.21+vec2f(floor(t*13.0)*0.37,t*0.31)); let b=noise4(w2*0.47-vec2f(t*0.23,floor(t*17.0)*0.29)); let arc=pow(1.0-abs(a.r*1.3+b.g*0.7-1.0),18.0)+0.7*pow(1.0-abs(a.b*0.8+b.b*1.2-1.0),22.0); c+=(vec3f(0.02,0.16,0.42)*(1.0-metal)+vec3f(0.55,1.15,1.9)*arc*(1.6-1.1*metal))*V.zen.w; } // по воде бегут молнии
    let foam=clamp(nb.w*1.25,0.0,0.88); c=mix(c,vec3f(0.86,0.95,1.0)*(amb*0.75+V.sunC.rgb*sh*0.30*(0.55+0.45*max(dot(nB,V.sun.xyz),0.0))),foam); col=c;
  }
  if(V.far.x>0.0){ let zb=textureLoad(lin,p,0).r; let zf=select(zb,z,z>0.0); if(zf<V.lens.y*0.97){ // даль тает в воздухе
    let ray=rayAt(uv); let l=length(ray); let D=zf*l/S/V.far.x; let d=ray/l; let s=max(dot(d,V.sun.xyz),0.0); col=mix(col,mix(V.hor.rgb,V.zen.rgb,0.14)*0.92+V.sunC.rgb*pow(s,6.0)*0.10,(1.0-exp(-D*D*1.15))*V.far.y); } }
  let H=textureSampleLevel(haze,smp,uv,0.0); return vec4f(col*(1.0-H.a)+H.rgb,1.0);
}`;
