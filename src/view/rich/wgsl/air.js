// Воздух: облака под островом, светящаяся дымка, пар и пламя, пылинки, стрелка с курсором и праздничные кубики
import { base, skyFn, lightFn } from './base.js';
import { full } from './water.js';
import { fieldInk } from '../../field.js';
import { propsWGSL, looksWGSL } from '../../../materials.js';

// Фон считается вчетверо мельче: он мягкий и медленный
export const BACKDROP = c => base(c) + skyFn + full + `
fn puff(p:vec3f,lo:f32,hi:f32)->f32{ // облака слоем между lo и hi
  let t=V.eye.w; let q=p.xz*0.0105+t*vec2f(0.00055,0.00030); let a=noise4(q).r; let b=noise4(q*2.7+0.31-t*vec2f(0.0004,0.0)).r; let g=noise4(q*7.1+0.7).r; let n=a*0.60+b*0.28+g*0.12;
  let y=clamp((p.y-lo)/(hi-lo),0.0,1.0); let shape=smoothstep(0.0,0.22,y)*(1.0-smoothstep(0.35,1.0,y)); return smoothstep(V.hor.w,V.hor.w+0.12,n-(1.0-shape)*0.17)*shape;
}
@fragment fn fs(i:VO)->@location(0) vec4f{
  let ray=rayAt(i.uv); let d=normalize(ray); let o=V.eye.xyz/S+V.org.xyz; if(d.y>-0.015||V.zen.b<0.025){ return vec4f(sky(d),1.0); } // в космосе и внизу небо
  let ground=(-46.0-o.y)/d.y; let g=o+d*ground; let fog=1.0-exp(-max(ground-55.0,0.0)*0.0040); let ripple=noise4(g.xz*0.012+V.eye.w*0.0006).r; let glint=pow(noise4(g.xz*0.050+V.eye.w*vec2f(0.004,0.002)).r,6.0);
  var c=V.deep.rgb*(0.75+0.55*ripple)+V.sunC.rgb*glint*0.10*V.deep.rgb*4.0; if(V.cloud.w>0.0){ let r=noise4(g.xz*0.0060+V.eye.w*vec2f(0.0007,0.0004)); let q=noise4(g.xz*0.021-V.eye.w*vec2f(0.0005,0.0)); let m=pow(1.0-smoothstep(0.0,0.42,r.b+(q.r-0.45)*0.5),2.0); c+=vec3f(1.15,0.13,0.008)*m*V.cloud.w; } // лавовые реки далеко внизу
  c=mix(c,V.hor.rgb*0.86,fog);
  let y1=-10.5; let y0=-17.5; let t0=(y1-o.y)/d.y; let t1=(y0-o.y)/d.y; let n=16; let st=(t1-t0)/f32(n); var t=t0+st*dots(floor(i.p.xy)); var a=0.0; var light=vec3f(0.0);
  for(var k=0;k<n;k++){ let p=o+d*t; let m=puff(p,y0,y1); if(m>0.004){ let s=puff(p+V.sun.xyz*1.7,y0,y1)+0.6*puff(p+V.sun.xyz*4.2,y0,y1); let lit=exp(-s*1.55); let A=1.0-exp(-m*st*1.10); let col=V.cloud.rgb*(V.sunC.rgb*0.42*lit+V.zen.rgb*0.42+V.hor.rgb*0.16)+V.gnd.rgb*0.12*(1.0-(p.y-y0)/(y1-y0)); light+=col*A*(1.0-a); a+=A*(1.0-a); if(a>0.98){break;} } t+=st; }
  let far=1.0-exp(-max(t0-30.0,0.0)*0.0070); light=mix(light,V.hor.rgb*0.90*a,far*select(0.6,0.98,V.far.x>0.0)); // над страной облака у горизонта растворяются
  return vec4f(c*(1.0-a)+light,1.0);
}`;

// Дымка: шагаем по объёму света, где солнце пробивается между деревьями, а над лавой светится воздух
export const HAZE = c => base(c) + skyFn + full + `
@fragment fn fs(i:VO)->@location(0) vec4f{
  let ray=rayAt(i.uv); let o=V.eye.xyz; let box=vec3f(f32(NX),f32(NY),f32(NZ)); let inv=1.0/(ray+vec3f(1e-6)); let a=-o*inv; let b=(box-o)*inv; let t0=max(max(max(min(a.x,b.x),min(a.y,b.y)),min(a.z,b.z)),0.0); let t1=min(min(min(max(a.x,b.x),max(a.y,b.y)),max(a.z,b.z)),textureLoad(lin,vec2i(i.p.xy)*4,0).r);
  if(t1<=t0){ return vec4f(0.0); } let n=18; let st=(t1-t0)/f32(n); var t=t0+st*dots(i.p.xy); var s=0.0; var g=0.0; let len=length(ray)*st/S;
  for(var k=0;k<n;k++){ let p=o+ray*t; let L=textureSampleLevel(vol,smp,(p+0.5)/box,0.0); let low=exp(-max(p.y/S-3.6,0.0)*0.42); let air=1.0-clamp(L.a*1.4,0.0,1.0); s+=L.r*L.r*low*air*len; g+=L.g*L.g*air*len; t+=st; }
  let d=normalize(ray); let ph=0.35+1.6*pow(max(dot(d,V.sun.xyz),0.0),4.0); let D=V.gnd.w; return vec4f(V.sunC.rgb*ph*s*D*0.42+V.hor.rgb*s*D*0.25+vec3f(1.0,0.22,0.03)*g*0.34*V.zen.w,clamp(s*D*0.35,0.0,0.4));
}`;

// Пар мягкими клубами, раскалённый дым пламенем. Цвет уже умножен на прозрачность
export const PUFF = c => base(c) + skyFn + lightFn(c) + propsWGSL() + looksWGSL() + `
struct VO { @builtin(position) p:vec4f, @location(0) u:vec2f, @location(1) @interpolate(flat) c:vec4f, @location(2) @interpolate(flat) k:vec4f, @location(3) @interpolate(flat) l:vec3f }
@vertex fn vs(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->VO{
  var o:VO; let P=dsp[ii*2u+1u]; let m=matOf(P.w); let hv=hash(ii); var T=vel[ii].w; let burn=fuelOf(m)>0.0&&T>fuelOf(m)+30.0&&hash(ii*17u+9u)<0.45; if(u32(P.w+0.5)>=DEAD||(gasOf(m)<0.5&&!burn)){ o.p=vec4f(0.0,0.0,2.0,1.0); return o; }
  let Q=dsp[ii*2u]; var ctr=mix(Q.xyz,P.xyz,V.f.w); var life=lifeOf(m); var age=select(0.0,clamp(Q.w/max(life,1.0),0.0,1.0),life>0.0);
  if(burn){ let k=fract(V.eye.w*(1.1+0.9*hv)+hv*13.0); life=1.0; age=k*0.75; T=1150.0-420.0*k; ctr+=vec3f(sin(V.eye.w*3.1+hv*40.0)*0.10*k,0.10+0.95*k,cos(V.eye.w*2.7+hv*30.0)*0.10*k)*S; } // язычки пламени над горящим
  let fire=select(0.0,smoothstep(430.0,760.0,T),life>0.0);
  let r=select(mix(0.20,0.46,hv*hv)*mix(0.75,1.0,clamp((T-48.0)/60.0,0.0,1.0)),mix(mix(0.20,0.46,age),0.24*(1.0-age*0.6),fire),life>0.0)*S; let a=f32(vi)*0.5235988; o.u=vec2f(cos(a),sin(a))*1.035;
  o.p=V.vp*vec4f(ctr+(V.r.xyz*o.u.x+V.u.xyz*o.u.y)*r,1.0); o.c=vec4f(ctr,r); o.k=vec4f(T,hv,age,fire); let L=volAt(ctr); let deep=volAt(ctr+V.sun.xyz*1.6).b+volAt(ctr+vec3f(0.0,2.6,0.0)).b; let sh=shadowAt(ctr,vec3f(0.0,1.0,0.0))*exp(-deep*0.8); let body=(0.80+0.40*hash(ii*11u+4u))*select(vec3f(0.95,0.97,1.0),lin3(tint(m,hv))*2.2,life>0.0);
  o.l=body*(V.sunC.rgb*sh*0.42+mix(V.hor.rgb,V.zen.rgb,0.4)*0.62*exp(-deep*0.30)+vec3f(1.0,0.32,0.06)*L.g*L.g*1.6); return o;
}
@fragment fn fs(i:VO)->@location(0) vec4f{
  let rr=dot(i.u,i.u); if(rr>1.0){discard;} let z=dot(i.c.xyz-V.eye.xyz,V.f.xyz); let near=clamp((textureLoad(lin,vec2i(i.p.xy),0).r-z)/(0.45*S)+0.35,0.0,1.0);
  let n=noise4(i.u*0.055+i.k.y*7.3+V.eye.w*vec2f(0.0,-0.012)).r; let f=pow(1.0-rr,1.6)*smoothstep(0.22,0.66,n+0.40*(1.0-rr)); let nn=V.r.xyz*i.u.x+V.u.xyz*i.u.y-V.f.xyz*sqrt(1.0-rr); let top=0.62+0.46*dot(nn,V.sun.xyz)+0.10*n;
  let fire=i.k.w; let hot=clamp((i.k.x-430.0)/620.0,0.0,1.0); let flame=(vec3f(2.6,0.42,0.04)*hot+vec3f(2.4,1.35,0.25)*pow(hot,3.0))*f*near*0.85*(1.0-i.k.z*0.7); let a=f*near*mix(0.34,0.34*(1.0-i.k.z),step(0.001,i.k.z+fire)); return vec4f(i.l*top*a*(1.0-fire)+flame*fire*V.zen.w,a*(1.0-fire*0.85));
}`;

// Стекло: отражает небо, ловит косые блики. Пар и вода за ним видны
export const GLASS = c => base(c) + skyFn + lightFn(c) + `
struct VO { @builtin(position) p:vec4f, @location(0) w:vec3f, @location(1) @interpolate(flat) n:vec3f }
@vertex fn vs(@location(0) p:vec3f,@location(1) k:u32)->VO{ var o:VO; var n=vec3f(0.0); n[k&3u]=select(1.0,-1.0,(k&4u)!=0u); o.w=(p-V.org.xyz)*S; o.n=n; o.p=V.vp*vec4f(o.w,1.0); if(dot(V.eye.xyz-o.w,n)<=0.0){ o.p=vec4f(0.0,0.0,2.0,1.0); } return o; }
@fragment fn fs(i:VO)->@location(0) vec4f{
  let p=vec2i(i.p.xy); let z=dot(i.w-V.eye.xyz,V.f.xyz); let near=textureLoad(ws,p,0).r; if(z>textureLoad(lin,p,0).r+0.03||(near>0.0&&near<z-0.1)){discard;}
  let q=i.w/S; let v=normalize(V.eye.xyz-i.w); let c=max(dot(v,i.n),0.0); let F=0.04+0.96*pow(1.0-c,5.0); let sh=shadowAt(i.w,i.n); let h=normalize(v+V.sun.xyz);
  let s=fract((q.x+q.y*0.9+q.z)*0.21+V.eye.x*0.0011); let sheen=mix(0.12,1.0,smoothstep(0.03,0.24,V.zen.r+V.zen.g+V.zen.b))*(smoothstep(0.0,0.04,s)*(1.0-smoothstep(0.12,0.16,s))+0.5*smoothstep(0.20,0.22,s)*(1.0-smoothstep(0.24,0.26,s))); let dust=noise4(q.xz*0.09+q.y*0.13).r;
  let col=sky(reflect(-v,i.n))*(F*0.9+0.05*sheen+0.025)+V.sunC.rgb*sh*(pow(max(dot(i.n,h),0.0),160.0)*1.6+0.035*sheen)+mix(V.hor.rgb,V.zen.rgb,0.5)*(0.018+0.03*dust); return vec4f(col,0.05+0.55*F+0.05*sheen+0.03*dust);
}`;

// Силовое поле вокруг места, где можно лить. Там, где стенка входит в песок, воду или предмет, она светится ярче
export const FIELD = c => base(c) + fieldInk + `
struct VO { @builtin(position) p:vec4f, @location(0) a:vec4f, @location(1) @interpolate(flat) c:vec4f, @location(2) @interpolate(flat) k:f32, @location(3) z:f32 }
@vertex fn vs(@location(0) p:vec3f,@location(1) a:vec4f,@location(2) c:vec4f,@location(3) k:f32)->VO{ var o:VO; let w=(p-V.org.xyz)*S; o.p=V.vp*vec4f(w,1.0); o.a=a; o.c=c; o.k=k; o.z=dot(w-V.eye.xyz,V.f.xyz); return o; }
@fragment fn fs(i:VO)->@location(0) vec4f{
  let p=vec2i(i.p.xy); let far=textureLoad(lin,p,0).r; let sea=textureLoad(ws,p,0).r; if(i.z>far+0.05||(sea>0.0&&sea<i.z-0.1)){discard;}
  var touch=exp(-max(far-i.z,0.0)/(0.07*S)); if(sea>0.0){ touch=max(touch,exp(-abs(sea-i.z)/(0.07*S))); }
  let v=min(1.0,fieldInk(i.a,i.k,V.eye.w)+0.55*touch)*i.c.a; return vec4f(lin3(mix(i.c.rgb,vec3f(1.0),v*v*0.30))*v*1.5,v*0.86);
}`;

// Пылинки: днём пыльца, у вулкана искры, зимой снег. Последние поднимаются над площадкой
export const MOTE = c => base(c) + `
const N0=${c.motes}u;
struct VO { @builtin(position) p:vec4f, @location(0) u:vec2f, @location(1) @interpolate(flat) c:vec4f, @location(2) @interpolate(flat) z:f32 }
@vertex fn vs(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->VO{
  var o:VO; let a=hash(ii*5u+1u); let b=hash(ii*5u+2u); let d=hash(ii*5u+3u); let e=hash(ii*5u+4u); let t=V.eye.w; let kind=V.sun.w; var w=vec3f(0.0); var r=0.03; var col=vec4f(0.0);
  if(ii<N0){
    if(kind<0.5){ let k=fract(t*0.011*(0.5+a)+b); w=vec3f(-1.0+18.0*a+sin(t*0.4+e*9.0)*0.9,3.6+5.5*fract(d+0.12*sin(t*0.13+a*20.0)),0.5+15.0*fract(b+k*0.25)); r=0.016+0.020*e; col=vec4f(vec3f(1.5,1.35,0.75)*(0.5+0.5*sin(t*(0.7+a)+b*20.0)),0.75); }
    else if(kind<1.5){ let k=fract(t*(0.05+0.07*a)+b); w=vec3f(1.0+14.0*a+sin(t*0.9+e*20.0)*0.5*k,3.9+k*6.5,3.5+9.0*d+cos(t*0.7+a*20.0)*0.5*k); r=0.018+0.026*e*(1.0-k); col=vec4f(vec3f(6.0,1.7,0.22)*(1.0-k)*(0.6+0.4*sin(t*9.0*a+e*9.0)),1.0-k); }
    else { let k=fract(t*(0.030+0.028*a)+b); w=vec3f(-3.0+22.0*a+sin(t*0.6+e*20.0)*0.7,13.0-k*13.5,-2.0+19.0*d+cos(t*0.5+a*20.0)*0.6); r=0.026+0.036*e; col=vec4f(vec3f(1.0,1.02,1.08)*1.15,0.85*smoothstep(0.0,0.1,k)*(1.0-smoothstep(0.82,1.0,k))); }
  } else { let k=fract(t*(0.16+0.12*a)+b); if(V.pad.y<=V.pad.x){ o.p=vec4f(0.0,0.0,2.0,1.0); return o; } w=vec3f(mix(V.pad.x,V.pad.y-1.0,d),V.deep.w+0.05+k*(1.6+1.2*a),mix(V.pad.z,V.pad.w,e)); r=0.022+0.022*a; col=vec4f(vec3f(3.6,2.2,0.45)*(1.0-k),(1.0-k)*0.9); }
  if(V.far.x>0.0){ let D=vec3f(26.0,9.0,26.0); let c=vec3f(V.far.z,V.org.y+8.5,V.far.w); let k=fract((w/vec3f(18.0,6.0,16.0)*D-c)/D); w=c-V.org.xyz+(k-0.5)*D; col.a*=smoothstep(0.0,0.12,0.5-max(abs(k.x-0.5),abs(k.z-0.5))); } // над страной пылинки держатся своих мест, пока мы летим
  let ctr=w*S; let ang=f32(vi)*0.5235988; o.u=vec2f(cos(ang),sin(ang))*1.035; o.p=V.vp*vec4f(ctr+(V.r.xyz*o.u.x+V.u.xyz*o.u.y)*r*S*2.0,1.0); o.c=col; o.z=dot(ctr-V.eye.xyz,V.f.xyz); return o;
}
@fragment fn fs(i:VO)->@location(0) vec4f{ let rr=dot(i.u,i.u); if(rr>1.0||i.z>textureLoad(lin,vec2i(i.p.xy),0).r){discard;} let k=pow(1.0-rr,1.5)*i.c.a; return vec4f(i.c.rgb*k,k*select(0.0,0.6,V.sun.w>1.5&&i.c.r<1.3)); }`; // закрывает фон только снег, остальное светится

// Стрелка толчка, кольцо курсора, отвес, конфетти и пыль от ударов
export const BITS = c => base(c) + `
struct Bit { p:vec4f, c:vec4f, a:vec4f } // место и половина стороны; цвет; поворот и свет: >0 свой, 0 от солнца
struct VO { @builtin(position) p:vec4f, @location(0) @interpolate(flat) c:vec4f, @location(1) @interpolate(flat) z:f32 }
@vertex fn vs(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->VO{
  var o:VO; let b=bits[ii]; let ca=cos(b.a.x); let sa=sin(b.a.x); let cb=cos(b.a.y); let sb=sin(b.a.y); let R=mat3x3f(vec3f(ca,0.0,-sa),vec3f(sa*sb,cb,ca*sb),vec3f(sa*cb,-sb,ca*cb)); let to=(V.eye.xyz-b.p.xyz)*R; let ax=vi/4u; let k=vi%4u; let sg=select(vec3f(-1.0),vec3f(1.0),to>vec3f(0.0));
  var n=vec3f(0.0); n[ax]=sg[ax]; var q=n; q[(ax+1u)%3u]=f32(k&1u)*2.0-1.0; q[(ax+2u)%3u]=f32(k>>1u)*2.0-1.0; let w=b.p.xyz+R*(q*b.p.w*vec3f(1.0,b.a.w,1.0)); let N=R*n;
  let lit=mix(V.gnd.rgb,V.zen.rgb,N.y*0.5+0.5)*0.8+V.sunC.rgb*max(dot(N,V.sun.xyz),0.0)*0.8+0.15; o.p=V.vp*vec4f(w,1.0); o.c=vec4f(b.c.rgb*select(lit,vec3f(b.a.z),b.a.z>0.0),b.c.a); o.z=dot(w-V.eye.xyz,V.f.xyz); return o;
}
@fragment fn fs(i:VO)->@location(0) vec4f{ if(i.z>textureLoad(lin,vec2i(i.p.xy),0).r+0.4){discard;} return vec4f(i.c.rgb*i.c.a,i.c.a); }`;
