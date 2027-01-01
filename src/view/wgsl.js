// Шейдеры света и рисования
import { SPECKS } from '../engine/grit.js';
import { common, bodyFns } from '../engine/wgsl/common.js';
import { propsWGSL, looksWGSL } from '../materials.js';
import { T } from '../stages.js';
import { bodyLooksWGSL } from '../objects.js';
import { P as INK, PAINT, SHINES } from '../world/paint.js';
import { faceWGSL } from './faces.js';
import { fieldInk } from './field.js';
import { BODIES, LAYERED, skinWGSL, sphereWGSL } from './balls.js';

// Свет: косые столбцы сверху вниз плюс свечение горячего. Заодно запоминает, где есть вещество, для курсора
export const LIGHT = c => common(c) + `
@group(0) @binding(0) var<uniform> U:Par;
@group(0) @binding(1) var<storage,read> grid:array<i32>;
@group(0) @binding(2) var<storage,read> stat:array<u32>;
@group(0) @binding(3) var<storage,read> B:array<Body>;
@group(0) @binding(4) var<storage,read> tg:array<f32>;
@group(0) @binding(5) var<storage,read_write> glow:array<f32>;
@group(0) @binding(6) var tex:texture_storage_3d<rgba8unorm,write>;
@group(0) @binding(7) var<storage,read_write> lum:array<vec4f>;
` + bodyFns + `
fn kindN(ip:vec3i)->u32{ let b=vec3i(floor((vec3f(ip)+0.5)/S)); if(b.x>=BX||b.y>=BY||b.z>=BZ){return 0u;} return stat[NN+b.x+BX*(b.y+BY*b.z)]; }
@compute @workgroup_size(8,8) fn main(@builtin(global_invocation_id) gid:vec3u){
  let ox=NY/2; let oz=NY/4; let c=vec2i(i32(gid.x)-ox,i32(gid.y)-oz);
  if(c.x>=NX||c.y>=NZ){return;}
  var L=1.0;
  for(var y=NY-1;y>=0;y--){
    let k=NY-1-y; let ip=vec3i(c.x+k/2,y,c.y+k/4);
    if(ip.x<0||ip.z<0||ip.x>=NX||ip.z>=NZ){continue;}
    let n=nid(ip.x,ip.y,ip.z); let x=vec3f(ip);
    var o=0.0; var a=0.0; var hot=0.0; var own=0.0;
    let kd=kindN(ip); if(kd==${T.GLASS}u){ a=0.06; } else if(kd!=0u){ o=1.0; a=1.6; if((stat[n]&128u)!=0u){hot=0.5;} }
    else {
      let m=f32(grid[n*5])/SM; let w=clamp(f32(grid[n*5+4])/SM,0.0,1.3);
      if(m>0.0005){ let r=m/max(w,0.0001); o=min(w,1.0); own=select(o,0.0,r<0.3); a=w*mix(0.09,1.1,smoothstep(1.05,1.45,r)); if(r<0.6){a=w*0.12;} }
      hot=clamp((tg[NN+n]-520.0)/700.0,0.0,1.0)*min(o*1.5,1.0);
      for(var b=0u;b<U.nb;b++){
        let bp=B[b].p; if(bp.w<=0.0){continue;} let d=x-bp.xyz; if(any(abs(d)>vec3f(bp.w))){continue;}
        var ins=false; if(B[b].e.w>0.5){ ins=length(d)<B[b].e.x; } else { ins=occ(b,qrot(qinv(B[b].q),d)); }
        if(ins){ o=1.0; a=1.3; hot=max(hot,clamp((B[b].w.w-450.0)/700.0,0.0,1.0)); }
      }
    }
    var gl=glow[n];
    if(ip.x>0&&ip.y>0&&ip.z>0&&ip.x<NX-1&&ip.y<NY-1&&ip.z<NZ-1){
      gl=(glow[n]*2.0+glow[n+1]+glow[n-1]+glow[n+NX]+glow[n-NX]+glow[n+NX*NY]+glow[n-NX*NY])*0.125*0.955;
    }
    gl=max(gl,hot); glow[n]=gl;
    let mid=L*exp(-a*0.5); L*=exp(-a);
    L=min(1.0,L+0.012);
    let lv=mix(lum[n],vec4f(mid,gl,own,o),U.power); lum[n]=lv; textureStore(tex,ip,lv);
  }
}`;

// Что под курсором: идём лучом по сетке до первого вещества
// blind: свет в этом кадре не считали (черновая графика), поэтому, где есть вещество, берём прямо с сетки
export const PICK = (c, blind = false) => common(c) + `
@group(0) @binding(0) var<uniform> U:Par;
@group(0) @binding(1) var${blind ? '<storage,read> grid:array<i32>' : ' tex:texture_3d<f32>'};
fn seen(q:vec3i)->f32{ let a=clamp(q,vec3i(0),vec3i(NX-1,NY-1,NZ-1)); ${blind ? 'let n=nid(a.x,a.y,a.z)*5; let m=f32(grid[n])/SM; let w=clamp(f32(grid[n+4])/SM,0.0,1.3); return select(0.0,min(w,1.0),m>0.0005&&m/max(w,0.0001)>=0.3);' : 'return textureLoad(tex,a,0).b;'} }
@group(0) @binding(2) var<storage,read_write> pick:array<vec4f>;
@compute @workgroup_size(1) fn main(){
  let ro=U.ro.xyz; let rd=normalize(U.rd.xyz); let inv=1.0/(rd+vec3f(1e-7));
  let hi=vec3f(f32(NX)-1.0,f32(NY)-1.0,f32(NZ)-1.0); let ta=(vec3f(0.0)-ro)*inv; let tb=(hi-ro)*inv;
  let tn=max(max(min(ta.x,tb.x),min(ta.y,tb.y)),min(ta.z,tb.z)); let tf=min(min(max(ta.x,tb.x),max(ta.y,tb.y)),max(ta.z,tb.z));
  var t=max(tn,0.0)+0.05; pick[0]=vec4f(0.0);
  for(var k=0;k<420;k++){
    if(t>tf){return;} let p=ro+rd*t; let q=vec3i(round(p));
    if(seen(q)>0.42){ pick[0]=vec4f(p,1.0); return; }
    t+=0.45;
  }
}`;

// Куски, в которые песок собрался, покрыты таким же узором
export const MOTTLE = `fn mottle(w:vec3f)->f32{ let q=vec3i(floor(w*13.0)); return 0.68+0.52*hash(u32(q.x+4096)*73u+u32(q.y+4096)*7919u+u32(q.z+4096)*104729u); }`;
// Мелкий песок: на месте каждой расчётной песчинки горсть из ${SPECKS} крохотных, повёрнутых к глазу. В полёте горсть рассыпается шире
export const SPECK = `struct Speck { w:vec3f, n:vec3f, c:vec3f, ok:bool }
fn speck(vi:u32,ii:u32,P:vec4f,ctr:vec3f,sp:f32,X:vec3f,Y:vec3f,Z:vec3f)->Speck{
  var o:Speck; o.ok=u32(P.w+0.5)<DEAD&&matOf(P.w)==SAND; if(!o.ok){ return o; } let s=ii*${SPECKS}u+vi/6u; let e=pow(numOf(P.w),0.3333); let a=hash(s*3u+1u); let b=hash(s*3u+2u); let c=hash(s*3u+3u);
  let at=ctr+(vec3f(a,b,c)-0.5)*e*(0.78+min(sp*0.22,1.3)); let h=0.034*(0.75+0.6*hash(s*5u+4u))*max(1.0,e*1.1); let k=vi%6u; let uv=vec2f(select(-1.0,1.0,k==1u||k==2u||k==4u),select(-1.0,1.0,k==2u||k==4u||k==5u));
  o.w=at+(X*uv.x+Y*uv.y)*h; o.n=normalize(vec3f(0.0,0.75,0.0)+Z*0.45+(vec3f(b,c,a)-0.5)*1.1); o.c=tint(SAND,c)*(0.80+0.34*a)*mix(vec3f(1.0),vec3f(0.86,0.74,0.62),step(0.88,b)); return o; // изредка песчинка темнее
}`;

const rcommon = c => common(c) + `
struct Cam { vp:mat4x4f, eye:vec4f, sun:vec4f, view:vec4f, axes:mat4x4f, org:vec4f, amb:vec4f, day:vec4f, hor:vec4f, zen:vec4f, cut:vec4f, fine:vec4f } // fine.x: песок рисуем мелким; amb, day: оттенок неба и солнца; hor, zen: небо у горизонта и вверху; hor.w: ночь, zen.w: небо своё, а не дневное
fn litOr(tex:texture_3d<f32>,sm:sampler,p:vec3f,sun:f32)->vec4f{ // за окном физики в большой стране вещества нет, там светит sun
  let D=vec3f(f32(NX),f32(NY),f32(NZ)); let a=min(p,D-p); let k=clamp((min(a.x,min(a.y,a.z))-0.6)/(1.6*S),0.0,1.0); if(C.view.y>0.5&&k<=0.0){ return vec4f(sun,0.0,0.0,0.0); }
  let v=textureSampleLevel(tex,sm,(p+0.5)/D,0.0); if(C.view.y<0.5){return v;} return mix(vec4f(sun,0.0,0.0,0.0),v,k); }
fn veil(w:vec3f,px:vec2f)->bool{ // стены между глазом и шаром тают точками; cut: шар, w: нужно ли
  if(C.cut.w<0.5||w.y<C.cut.y-0.42*S){return false;} let v=C.cut.xyz-C.eye.xyz; let t=dot(w-C.eye.xyz,v)/dot(v,v); if(t<0.0||t>0.95){return false;} let d=length(w-C.eye.xyz-v*t)/S; return fract(52.9829189*fract(dot(px,vec2f(0.06711056,0.00583715))))>=smoothstep(1.0,2.1,d); }
fn lit(tex:texture_3d<f32>,sm:sampler,p:vec3f)->vec4f{ return litOr(tex,sm,p,1.0); }
fn heat(T:f32)->vec3f{ let t=clamp((T+20.0)/1300.0,0.0,1.0);
  return mix(mix(vec3f(0.10,0.18,0.55),vec3f(0.12,0.65,0.70),smoothstep(0.0,0.09,t)),mix(vec3f(0.95,0.80,0.20),vec3f(1.0,0.25,0.10),smoothstep(0.35,0.8,t)),smoothstep(0.08,0.35,t)); }
fn incand(T:f32)->vec3f{ let t=clamp((T-480.0)/800.0,0.0,1.0); return vec3f(1.25,0.36,0.05)*t*t*1.15+vec3f(0.35,0.42,0.12)*pow(t,5.0); }
fn faceShade(n:vec3f)->f32{ return 0.70+0.30*max(n.y,0.0)+0.10*n.x-0.12*n.z-0.18*max(-n.y,0.0); }
`;

// Кубики веществ
export const PART = c => rcommon(c) + propsWGSL() + looksWGSL() + MOTTLE + `
@group(0) @binding(0) var<uniform> C:Cam;
@group(0) @binding(1) var<storage,read> dsp:array<vec4f>;
@group(0) @binding(2) var<storage,read> vel:array<vec4f>;
@group(0) @binding(4) var tex:texture_3d<f32>;
@group(0) @binding(5) var sm:sampler;
struct VO { @builtin(position) p:vec4f, @location(0) w:vec3f, @location(1) @interpolate(flat) n:vec3f, @location(2) @interpolate(flat) c:vec3f, @location(3) @interpolate(flat) e:vec3f }
@vertex fn vs(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->VO{
  var o:VO; let P=dsp[ii*2u+1u]; let Q=dsp[ii*2u]; let m=matOf(P.w);
  let fine=m==SAND&&C.fine.x>0.5; if(u32(P.w+0.5)>=DEAD||dropOf(m)>0.5||(fine&&numOf(P.w)<0.15)){ o.p=vec4f(0.0,0.0,2.0,1.0); return o; }
  let V=vel[ii]; let ctr=mix(Q.xyz,P.xyz,C.view.z);
  let h=sizeOf(m,V.w,Q.w)*pow(numOf(P.w),0.3333)*select(1.0,0.8,fine);
  let ax=vi/4u; let c=vi%4u; let to=C.eye.xyz-ctr; let sg=select(vec3f(-1.0),vec3f(1.0),to>vec3f(0.0));
  var n=vec3f(0.0); n[ax]=sg[ax]; var q=n; q[(ax+1u)%3u]=f32(c&1u)*2.0-1.0; q[(ax+2u)%3u]=f32(c>>1u)*2.0-1.0;
  let w=ctr+q*h; o.p=C.vp*vec4f(w,1.0); o.w=w; o.n=n;
  let hv=hash(ii);
  o.c=tint(m,hv)*select(1.0,-1.0,fine); o.e=glowOf(m)*incand(V.w)*(0.85+0.3*hv);
  if(C.view.w>0.5){ o.c=heat(V.w); o.e=vec3f(0.0); }
  return o;
}
@fragment fn fs(i:VO)->@location(0) vec4f{
  let L=lit(tex,sm,i.w+i.n*0.8); let A=lit(tex,sm,i.w+i.n*1.6);
  let sky=L.r; let ao=1.0-0.38*A.a; let f=faceShade(i.n); let tone=abs(i.c)*select(1.0,mottle(i.w),i.c.x<0.0);
  var c=tone*(vec3f(0.36,0.42,0.52)*C.amb.rgb*ao+vec3f(0.86,0.80,0.70)*C.day.rgb*C.sun.y*sky*f)+tone*vec3f(1.7,0.55,0.12)*L.g*1.1+i.e;
  if(C.view.w>0.5){ c=abs(i.c)*(0.55+0.45*f); }
  return vec4f(c,1.0);
}`;

// Мелкий песок простой картинки
export const GRITTY = c => rcommon(c) + propsWGSL() + looksWGSL() + SPECK + `
@group(0) @binding(0) var<uniform> C:Cam;
@group(0) @binding(1) var<storage,read> dsp:array<vec4f>;
@group(0) @binding(2) var<storage,read> vel:array<vec4f>;
@group(0) @binding(4) var tex:texture_3d<f32>;
@group(0) @binding(5) var sm:sampler;
struct VO { @builtin(position) p:vec4f, @location(0) @interpolate(flat) c:vec3f, @location(1) w:vec3f, @location(2) @interpolate(flat) n:vec3f }
@vertex fn vs(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->VO{
  var o:VO; let P=dsp[ii*2u+1u]; let q=speck(vi,ii,P,mix(dsp[ii*2u].xyz,P.xyz,C.view.z),length(vel[ii].xyz)/S,C.axes[0].xyz,C.axes[1].xyz,-C.axes[2].xyz); if(!q.ok){ o.p=vec4f(0.0,0.0,2.0,1.0); return o; }
  o.p=C.vp*vec4f(q.w,1.0); o.w=q.w; o.n=q.n; o.c=select(q.c,heat(vel[ii].w),C.view.w>0.5); return o;
}
@fragment fn fs(i:VO)->@location(0) vec4f{
  let L=lit(tex,sm,i.w+i.n*0.8); let A=lit(tex,sm,i.w+i.n*1.6); return vec4f(i.c*(vec3f(0.36,0.42,0.52)*C.amb.rgb*(1.0-0.38*A.a)+vec3f(0.86,0.80,0.70)*C.day.rgb*C.sun.y*L.r*faceShade(i.n))+i.c*vec3f(1.7,0.55,0.12)*L.g*1.1,1.0);
}`;

// Капли: двенадцатиугольник лицом к камере, выпуклость и блик считаются в каждой точке
export const DROP = c => rcommon(c) + propsWGSL() + looksWGSL() + `
@group(0) @binding(0) var<uniform> C:Cam;
@group(0) @binding(1) var<storage,read> dsp:array<vec4f>;
@group(0) @binding(2) var<storage,read> vel:array<vec4f>;
@group(0) @binding(4) var tex:texture_3d<f32>;
@group(0) @binding(5) var sm:sampler;
struct VO { @invariant @builtin(position) p:vec4f, @location(0) u:vec2f, @location(1) @interpolate(flat) o:vec4f, @location(2) @interpolate(flat) c:vec4f, @location(3) @interpolate(flat) e:vec3f }
@vertex fn vs(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->VO{
  var o:VO; let P=dsp[ii*2u+1u];
  if(u32(P.w+0.5)>=DEAD||dropOf(matOf(P.w))<0.5){ o.p=vec4f(0.0,0.0,2.0,1.0); return o; }
  let Q=dsp[ii*2u]; let ctr=mix(Q.xyz,P.xyz,C.view.z); let hv=hash(ii); let r=(0.36+0.05*hv)*pow(numOf(P.w),0.3333);
  let a=f32(vi)*0.5235988; o.u=vec2f(cos(a),sin(a))*1.015;
  let w=ctr+(C.axes[0].xyz*o.u.x+C.axes[1].xyz*o.u.y)*r; o.p=C.vp*vec4f(w,1.0); o.o=vec4f(ctr,r);
  let T=vel[ii].w; o.e=glowOf(matOf(P.w))*incand(T+180.0); o.c=vec4f(mix(tint(matOf(P.w),hv),vec3f(0.88,0.96,1.0),Q.w),Q.w); if(Q.w>0.86){ let z=step(0.72,hash(ii*31u+u32(C.view.x*14.0))); o.c=vec4f(mix(vec3f(0.10,0.42,0.95),vec3f(0.80,0.97,1.0),z),0.3); o.e=vec3f(0.02,0.10,0.22)+vec3f(0.42,0.75,0.95)*z; } // вода под током искрит
  if(C.view.w>0.5){ o.c=vec4f(heat(T),1.0); }
  return o;
}
@fragment fn fs(i:VO)->@location(0) vec4f{
  let z=sqrt(max(0.0,1.0-dot(i.u,i.u))); let n=C.axes[0].xyz*i.u.x+C.axes[1].xyz*i.u.y-C.axes[2].xyz*z; let w=i.o.xyz+n*i.o.w;
  let f=faceShade(n); if(C.view.w>0.5){ return vec4f(i.c.rgb*(0.45+0.55*z)*(0.55+0.45*f)*0.9,0.9); }
  let L=lit(tex,sm,w+n*0.7); let A=lit(tex,sm,w+n*1.5); let sky=L.r; let ao=1.0-0.38*A.a;
  let a=mix(0.94,0.70,z*z)+i.c.a*0.2*z;
  var c=i.c.rgb*(vec3f(0.36,0.42,0.52)*C.amb.rgb*ao+vec3f(0.86,0.80,0.70)*C.day.rgb*C.sun.y*sky*f)*(0.62+0.44*z)+i.c.rgb*vec3f(1.7,0.55,0.12)*L.g*1.1;
  let h=normalize(vec3f(-0.436,0.873,-0.218)-C.axes[2].xyz); let g=pow(max(dot(n,h),0.0),46.0)*(0.25+0.65*sky)*C.sun.y;
  let k=min(a,1.0); return vec4f((c+i.e)*k+vec3f(g),min(1.0,k+g));
}
@fragment fn fz(i:VO)->@location(0) vec4f{ return vec4f(0.0); }`;

// Мелкие кубики крупных предметов
export const VOX = c => rcommon(c) + bodyLooksWGSL() + `
@group(0) @binding(0) var<uniform> C:Cam;
@group(0) @binding(1) var<storage,read> B:array<Body>;
@group(0) @binding(2) var<storage,read> vox:array<vec2u>;
@group(0) @binding(4) var tex:texture_3d<f32>;
@group(0) @binding(5) var sm:sampler;
struct VO { @builtin(position) p:vec4f, @location(0) w:vec3f, @location(1) @interpolate(flat) n:vec3f, @location(2) @interpolate(flat) c:vec3f, @location(3) @interpolate(flat) e:vec3f }
@vertex fn vs(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->VO{
  var o:VO; let b=ii/${c.VSLOT}u; let d=vox[ii]; let bd=B[b];
  if((d.x&0x80000000u)==0u||bd.p.w<=0.0){ o.p=vec4f(0.0,0.0,2.0,1.0); return o; }
  let l=(vec3f(f32(d.x&255u),f32((d.x>>8u)&255u),f32((d.x>>16u)&255u))+0.5)*0.5-bd.e.xyz;
  let ctr=bd.p.xyz; let to=qrot(qinv(bd.q),C.eye.xyz-ctr)-l; let sg=select(vec3f(-1.0),vec3f(1.0),to>vec3f(0.0));
  let ax=vi/4u; let c=vi%4u; var n=vec3f(0.0); n[ax]=sg[ax]; var q=n; q[(ax+1u)%3u]=f32(c&1u)*2.0-1.0; q[(ax+2u)%3u]=f32(c>>1u)*2.0-1.0;
  let w=ctr+qrot(bd.q,l+q*0.2505); o.p=C.vp*vec4f(w,1.0); o.w=w; o.n=qrot(bd.q,n);
  o.c=vec3f(f32(d.y&255u),f32((d.y>>8u)&255u),f32((d.y>>16u)&255u))/255.0;
  let T=f32((d.y>>24u)&255u)*6.0; o.e=select(incand(T)*(0.85+0.3*hash(ii)),o.c*step(1500.0,T)*0.7,T>1500.0||glowB(lookB(bd.e.w))>0.0);
  if(C.view.w>0.5){ o.c=heat(select(T,20.0,T>1500.0)); o.e=vec3f(0.0); }
  return o;
}
@fragment fn fs(i:VO)->@location(0) vec4f{
  let L=lit(tex,sm,i.w+i.n*0.9); let A=lit(tex,sm,i.w+i.n*1.7); let ao=1.0-0.38*A.a; let f=faceShade(i.n);
  var c=i.c*(vec3f(0.36,0.42,0.52)*C.amb.rgb*ao+vec3f(0.86,0.80,0.70)*C.day.rgb*C.sun.y*L.r*f)+i.c*vec3f(1.7,0.55,0.12)*L.g*1.1+i.e;
  if(C.view.w>0.5){ c=i.c*(0.55+0.45*f); }
  return vec4f(c,1.0);
}`;

// Шар и валун: гладкие сферы
export const BALL = (c, old) => rcommon(c) + bodyLooksWGSL() + sphereWGSL + `
@group(0) @binding(0) var<uniform> C:Cam;
@group(0) @binding(1) ${BODIES(old)};
@group(0) @binding(4) var tex:texture_3d<f32>;
@group(0) @binding(5) var sm:sampler;
@group(0) @binding(6) var skins:texture_2d_array<f32>;
@group(0) @binding(7) var ssmp:sampler;` + skinWGSL + `
struct VO { @builtin(position) p:vec4f, @location(0) d:vec3f, @location(1) w:vec3f, @location(2) @interpolate(flat) b:u32 }
@vertex fn vs(@builtin(vertex_index) vi:u32,@builtin(instance_index) b:u32)->VO{ var o:VO; let bd=B[b]; o.d=globe(vi); o.w=bd.p.xyz+qrot(bd.q,o.d)*bd.e.x; o.p=C.vp*vec4f(o.w,1.0); o.b=b; return o; }
@fragment fn fs(i:VO)->@location(0) vec4f{
  let bd=B[i.b]; let kd=lookB(bd.e.w); ${LAYERED} let d=normalize(i.d); let lod=fineness(i.d,select(C.fine.y,C.fine.z,layer==1u)); let s=sheet(d,layer,lod); let N=qrot(bd.q,bumped(d,s.a,layer,lod,bumpB(kd))); let n=qrot(bd.q,d); let w=bd.p.xyz+n*bd.e.x;
  let L=lit(tex,sm,w+n*0.9); let A=lit(tex,sm,w+n*1.7); let ao=1.0-0.38*A.a; let sun=vec3f(-0.436,0.873,-0.218); let f=0.50+0.48*max(dot(N,sun),0.0); if(C.view.w>0.5){ return vec4f(heat(bd.w.w)*(0.55+0.45*f),1.0); }
  let v=normalize(C.eye.xyz-w); let g=glossB(kd); let shine=pow(max(dot(N,normalize(sun+v)),0.0),8.0+90.0*g)*g*(0.15+0.65*L.r)*C.sun.y; let rim=pow(1.0-max(dot(N,v),0.0),4.0)*g*0.22;
  let mirror=mix(1.0,0.72+0.75*smoothstep(-0.15,0.75,reflect(-v,N).y),metalB(kd)); // металл светлеет там, где отражает небо
  return vec4f(s.rgb*mirror*(vec3f(0.36,0.42,0.52)*C.amb.rgb*ao+vec3f(0.86,0.80,0.70)*C.day.rgb*C.sun.y*L.r*f)+s.rgb*vec3f(1.7,0.55,0.12)*L.g*1.1+C.day.rgb*shine+vec3f(0.60,0.75,0.95)*C.amb.rgb*rim*ao+incand(bd.w.w)*0.9+s.rgb*glowB(kd)*0.07*smoothstep(0.45,0.85,s.r),1.0);
}`;

// Земля, пиксельная раскраска
export const TERR = c => rcommon(c) + faceWGSL + `
@group(0) @binding(0) var<uniform> C:Cam;
@group(0) @binding(4) var tex:texture_3d<f32>;
@group(0) @binding(5) var sm:sampler;
@group(0) @binding(6) var<storage,read> elec:array<u32>;
fn current(w:vec3f)->f32{ let q=vec3i(round(w)); if(any(q<vec3i(0))||q.x>=NX||q.y>=NY||q.z>=NZ){return 0.0;} return f32(elec[nid(q.x,q.y,q.z)]&255u); } // сколько тока в проводе под этой точкой
struct VO { @builtin(position) p:vec4f, @location(0) w:vec3f, @location(1) @interpolate(flat) n:vec3f, @location(2) @interpolate(flat) t:u32, @location(3) q:vec3f }
@vertex fn vs(@builtin(vertex_index) vi:u32,@location(0) a:u32,@location(1) b:u32,@location(2) kind:u32,@location(3) fall:vec4f)->VO{ var o:VO; var uv:vec2f; var n:vec3f; let p=tumble(sink(facePos(vi,a,&uv,&n),a,kind),a,fall); o.q=p; o.w=(p-C.org.xyz)*S; o.p=C.vp*vec4f(o.w,1.0); o.n=n; o.t=kind|((a>>28u)<<8u); return o; }
fn h3(p:vec3i)->f32{ return hash(u32(p.x*73856093)^u32(p.y*19349663)^u32(p.z*83492791)); }
@fragment fn fs(i:VO)->@location(0) vec4f{
  let kd=i.t&255u; let sunny=f32(i.t>>8u)/15.0; if(veil(i.w,i.p.xy)){ discard; }
  // пиксельная раскраска: 8 точек на сторону блока
  let q=vec3i(floor((i.q-i.n*0.02)*8.0)); let h=h3(q); let h2=h3(q/2+vec3i(91,7,33)); let top=i.n.y>0.5; let fy=q.y&7;
  var b=vec3f(0.5);
  let dirt=mix(vec3f(0.44,0.29,0.19),vec3f(0.56,0.39,0.26),h); let grass=mix(vec3f(0.33,0.60,0.24),vec3f(0.47,0.74,0.31),h*0.7+h2*0.3);
  switch kd {
    case 1u: { b=dirt; if(top||fy>=6-i32(h2*2.2)){ b=grass; } }
    case 2u: { b=dirt; }
    case 3u: { b=mix(vec3f(0.42,0.42,0.45),vec3f(0.57,0.57,0.60),h*0.6+h2*0.4); }
    case 4u: { b=mix(vec3f(0.15,0.10,0.11),vec3f(0.26,0.16,0.15),h); }
    case 5u: { b=mix(vec3f(0.80,0.70,0.48),vec3f(0.90,0.81,0.60),h); }
    case 6u: { let e=vec3f(fract(i.q)); let ring=max(abs(e.x-0.5),abs(e.z-0.5)); b=mix(vec3f(0.98,0.80,0.22),vec3f(1.0,0.90,0.45),h); if(!top){ b=mix(vec3f(0.80,0.58,0.14),vec3f(0.90,0.68,0.2),h); } }
    case 7u: { b=mix(vec3f(0.36,0.24,0.14),vec3f(0.48,0.33,0.20),step(0.5,fract(f32(q.x+q.z)*0.5))*0.6+h*0.4); }
    case 9u: { b=mix(vec3f(0.80,0.88,0.96),vec3f(0.97,0.99,1.0),h*0.6+h2*0.4); if(!top&&fy<5-i32(h2*2.0)){ b=dirt; } }
    case 10u: { b=mix(vec3f(0.19,0.17,0.20),vec3f(0.32,0.29,0.32),h*0.6+h2*0.4); }
    case 11u: { b=mix(vec3f(0.55,0.62,0.70),vec3f(0.72,0.79,0.86),h*0.6+h2*0.4); }
    case 12u: { b=mix(vec3f(0.13,0.34,0.24),vec3f(0.22,0.47,0.33),h*0.6+h2*0.4); if(top||fy>=6-i32(h2*2.4)){ b=mix(vec3f(0.84,0.90,0.97),vec3f(0.98,0.99,1.0),h); } }
    case 8u: { b=mix(vec3f(0.16,0.42,0.17),vec3f(0.30,0.60,0.24),h*0.6+h2*0.4); }
    case 14u: { b=mix(vec3f(0.26,0.28,0.34),vec3f(0.40,0.43,0.50),h*0.5+h2*0.5); }
    case 15u: { b=mix(vec3f(0.86,0.70,0.42),vec3f(0.96,0.83,0.56),h*0.5+h2*0.5); }
    case 16u: { b=mix(vec3f(0.50,0.33,0.18),vec3f(0.68,0.48,0.28),h*0.5+f32((q.x+q.z)&2)*0.18+h2*0.2); }
${PAINT.map(p => `    case ${p.id}u: { b=vec3f(${[1, 3, 5].map(k => (parseInt(p.color.slice(k, k + 2), 16) / 255).toFixed(3)).join(',')})*(${SHINES.includes(p.style) ? '1.25' : '0.86'}+0.24*h*0.6+0.24*h2*0.4); }`).join('\n')}
    default: { b=vec3f(0.6); }
  }
  if(kd>=${INK.SWIFTE}u&&kd<=${INK.SWIFTN}u){ let e=(vec3f(q&vec3i(7))+0.5)/8.0; let k=kd-${INK.SWIFTE}u; let way=select(e.z*select(1.0,-1.0,k==3u)+abs(e.x-0.5),e.x*select(1.0,-1.0,k==1u)+abs(e.z-0.5),k<2u); b*=select(0.42,1.15,fract(way*2.0-C.view.x*2.2)<0.5); } // стрелки разгонных плит бегут
  if(kd==${INK.SPRING}u){ let e=(vec3f(q&vec3i(7))+0.5)/8.0-0.5; let r=max(abs(e.x),abs(e.z)); b*=select(0.5,1.15,(r>0.3&&r<0.44)||r<0.19); }
  let L=litOr(tex,sm,i.w+i.n*0.9,0.22+0.78*sunny); let A=lit(tex,sm,i.w+i.n*1.7); let ao=1.0-0.45*A.a; let f=faceShade(i.n);
  var c=b*(vec3f(0.36,0.42,0.52)*C.amb.rgb*ao+vec3f(0.86,0.80,0.70)*C.day.rgb*C.sun.y*L.r*f)+b*vec3f(1.7,0.55,0.12)*L.g*1.1;
  if(kd==4u){ c+=vec3f(0.75,0.16,0.02)*step(0.80,h2)*0.8; }
  if(kd==6u&&top){ c+=b*(0.16+0.12*sin(C.view.x*3.0)); }
  if(kd>=${INK.WIRE}u&&kd<=${INK.COIL}u){ let v=current(i.w-i.n*0.6); if(v>0.0){ c+=vec3f(0.10,0.50,0.75)*(0.35+1.3*pow(fract(v/(S*2.4)+C.view.x*2.6),5.0)); } } // огоньки по проводу
  if(kd==${INK.WINDOW}u&&C.hor.w>0.5&&h3(vec3i(floor(i.q-i.n*0.02))+vec3i(5,3,9))>0.28){ c=vec3f(1.0,0.78,0.40)*(0.75+0.25*h); } // ночью в окнах горит свет
  if(C.view.w>0.5){ c=vec3f(0.16,0.18,0.24)*(0.6+0.5*f); if(kd==4u){c=heat(1200.0)*0.8;} }
  if(C.view.y>0.5){ let d=length(C.eye.xyz-i.w)/S/430.0; let far=select(select(vec3f(0.62,0.76,0.88),mix(C.hor.rgb,C.zen.rgb,0.25),C.zen.w>0.5),vec3f(0.08,0.10,0.16),C.view.w>0.5); c=mix(c,far,1.0-exp(-d*d*1.2)); } // даль тает в воздухе
  return vec4f(c,1.0);
}`;

// Небо: день, вулкан, зима
export const starWGSL = `fn stars(d:vec3f,n:f32,big:f32)->f32{ // звёзды прибиты к небу: клетки на гранях куба, в одной из сорока звезда. n: клеток на грань, big: размер
  let a=abs(d); var p=d.xy/a.z; var f=5.0+step(0.0,d.z); if(a.x>a.y&&a.x>a.z){ p=d.yz/a.x; f=1.0+step(0.0,d.x); } else if(a.y>a.z){ p=d.xz/a.y; f=3.0+step(0.0,d.y); }
  let q=p*n; let k=floor(q); let h=fract(sin(dot(vec3f(k,f*17.0),vec3f(12.9898,78.233,37.719)))*43758.5453); if(h<0.975){return 0.0;} let s=(h-0.975)*40.0; return smoothstep(big*(0.6+0.7*s),0.0,length(q-k-0.3-0.4*vec2f(fract(h*913.7),fract(h*577.3))))*(0.35+1.3*s*s);
}`;
export const SKY = c => rcommon(c) + starWGSL + `
@group(0) @binding(0) var<uniform> C:Cam;
struct VO { @builtin(position) p:vec4f, @location(0) u:vec2f }
@vertex fn vs(@builtin(vertex_index) i:u32)->VO{ var o:VO; let p=vec2f(f32((i<<1u)&2u),f32(i&2u))*2.0-1.0; o.p=vec4f(p,0.99999,1.0); o.u=p; return o; }
@fragment fn fs(i:VO)->@location(0) vec4f{
  let t=i.u.y*0.5+0.5; var c=mix(vec3f(0.93,0.80,0.66),vec3f(0.36,0.60,0.80),smoothstep(0.0,0.75,t)); c=mix(c,vec3f(0.20,0.38,0.62),smoothstep(0.6,1.0,t));
  if(C.sun.x>0.5&&C.sun.x<1.5){ c=mix(vec3f(0.62,0.25,0.12),vec3f(0.26,0.13,0.18),smoothstep(0.0,0.6,t)); c=mix(c,vec3f(0.09,0.07,0.14),smoothstep(0.5,1.0,t)); }
  if(C.sun.x>1.5){ c=mix(vec3f(0.90,0.94,0.98),vec3f(0.62,0.78,0.90),smoothstep(0.0,0.7,t)); c=mix(c,vec3f(0.34,0.52,0.72),smoothstep(0.6,1.0,t)); }
  if(C.zen.w>0.5){ c=mix(C.hor.rgb,C.zen.rgb,smoothstep(0.0,0.95,t)); }
  if(C.zen.w>0.5&&C.zen.b<0.4){ c+=vec3f(0.85,0.92,1.0)*stars(normalize(C.axes[2].xyz+C.axes[0].xyz*i.u.x*C.axes[0].w+C.axes[1].xyz*i.u.y*C.axes[1].w),70.0,0.2)*(1.0-smoothstep(0.24,0.4,C.zen.b)); } // ночью и на Луне
  if(C.view.w>0.5){ c=mix(vec3f(0.06,0.07,0.12),vec3f(0.10,0.12,0.20),t); }
  return vec4f(c,1.0);
}`;

// Служебные кубики: курсор, стрелка толчка, отвес
export const GIZ = c => rcommon(c) + `
@group(0) @binding(0) var<uniform> C:Cam;
@group(0) @binding(1) var<storage,read> G:array<vec4f>;
struct VO { @builtin(position) p:vec4f, @location(0) @interpolate(flat) c:vec4f }
@vertex fn vs(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->VO{
  var o:VO; let P=G[ii*2u]; let to=C.eye.xyz-P.xyz; let sg=select(vec3f(-1.0),vec3f(1.0),to>vec3f(0.0));
  let ax=vi/4u; let c=vi%4u; var q=vec3f(0.0); q[ax]=sg[ax]; q[(ax+1u)%3u]=f32(c&1u)*2.0-1.0; q[(ax+2u)%3u]=f32(c>>1u)*2.0-1.0;
  o.p=C.vp*vec4f(P.xyz+q*P.w,1.0); o.c=G[ii*2u+1u]; return o;
}
@fragment fn fs(i:VO)->@location(0) vec4f{ return vec4f(i.c.rgb*i.c.a,i.c.a); }`;

// Стекло: лёгкий голубой отблеск с косыми бликами, видна только обращённая к нам сторона
export const GLASS = c => rcommon(c) + `
@group(0) @binding(0) var<uniform> C:Cam;
struct VO { @builtin(position) p:vec4f, @location(0) w:vec3f, @location(1) @interpolate(flat) n:vec3f }
@vertex fn vs(@location(0) p:vec3f,@location(1) k:u32)->VO{ var o:VO; var n=vec3f(0.0); n[k&3u]=select(1.0,-1.0,(k&4u)!=0u); o.w=(p-C.org.xyz)*S; o.n=n; o.p=C.vp*vec4f(o.w,1.0); if(dot(C.eye.xyz-o.w,n)<=0.0||C.view.w>0.5){ o.p=vec4f(0.0,0.0,2.0,1.0); } return o; }
@fragment fn fs(i:VO)->@location(0) vec4f{ let q=i.w/S; let v=normalize(C.eye.xyz-i.w); let f=pow(1.0-abs(dot(v,i.n)),3.0); let s=fract((q.x+q.y+q.z)*0.27); let g=smoothstep(0.0,0.05,s)*(1.0-smoothstep(0.13,0.18,s))*0.13; let a=0.07+0.30*f+g; return vec4f(vec3f(0.80,0.94,1.0)*a,a*0.75); }`;

// Силовое поле вокруг места, где можно лить
export const FIELD = c => rcommon(c) + fieldInk + `
@group(0) @binding(0) var<uniform> C:Cam;
struct VO { @builtin(position) p:vec4f, @location(0) a:vec4f, @location(1) @interpolate(flat) c:vec4f, @location(2) @interpolate(flat) k:f32 }
@vertex fn vs(@location(0) p:vec3f,@location(1) a:vec4f,@location(2) c:vec4f,@location(3) k:f32)->VO{ var o:VO; o.p=C.vp*vec4f((p-C.org.xyz)*S,1.0); o.a=a; o.c=c; o.k=k; if(C.view.w>0.5){ o.p=vec4f(0.0,0.0,2.0,1.0); } return o; }
@fragment fn fs(i:VO)->@location(0) vec4f{ let v=min(1.0,fieldInk(i.a,i.k,C.view.x)*1.3)*i.c.a; return vec4f(mix(i.c.rgb,vec3f(1.0),v*v*0.35)*v,v*0.86); }`;

// Рейки стеклянного каркаса: коробочка на экземпляр
export const BARS = c => rcommon(c) + `
@group(0) @binding(0) var<uniform> C:Cam;
struct VO { @builtin(position) p:vec4f, @location(0) @interpolate(flat) n:vec3f }
@vertex fn vs(@builtin(vertex_index) vi:u32,@location(0) a:vec3f,@location(1) b:vec3f)->VO{
  var o:VO; let f=vi/6u; let k=vi%6u; let ax=f>>1u; let u=f32(k==1u||k==4u||k==5u); let v=f32(k==2u||k==3u||k==5u); var q=vec3f(0.0); q[ax]=f32(f&1u); q[(ax+1u)%3u]=u; q[(ax+2u)%3u]=v; var n=vec3f(0.0); n[ax]=f32(f&1u)*2.0-1.0; o.n=n; o.p=C.vp*vec4f((mix(a,b,q)-C.org.xyz)*S,1.0); return o;
}
@fragment fn fs(i:VO)->@location(0) vec4f{ return vec4f(vec3f(0.42,0.33,0.20)*(0.4+0.8*faceShade(i.n)*C.sun.y),1.0); }`;
