// Твёрдое: земля, украшения, кубики веществ, предметы. Каждый рисуется дважды: в карту теней и на экран
import { base, skyFn, lightFn, volFn } from './base.js';
import { propsWGSL, looksWGSL } from '../../../materials.js';
import { TILES } from '../tiles.js';
import { bodyLooksWGSL } from '../../../objects.js';
import { faceWGSL } from '../../faces.js';
import { MOTTLE, SPECK, starWGSL } from '../../wgsl.js';
import { LAYERED, skinWGSL, sphereWGSL } from '../../balls.js';
import { REACH } from '../meadow.js';
import { P as INK } from '../../../world/paint.js';

const at = shade => shade ? 'fn proj(w:vec3f)->vec4f{ return V.sh*vec4f(w,1.0); } fn toEye(c:vec3f)->vec3f{ return V.sun.xyz; }' : 'fn proj(w:vec3f)->vec4f{ return V.vp*vec4f(w,1.0); } fn toEye(c:vec3f)->vec3f{ return V.eye.xyz-c; }';
const corner = `fn corner(vi:u32,to:vec3f,n:ptr<function,vec3f>,q:ptr<function,vec3f>,uv:ptr<function,vec2f>){ let ax=vi/4u; let c=vi%4u; let sg=select(vec3f(-1.0),vec3f(1.0),to>vec3f(0.0)); *uv=vec2f(f32(c&1u),f32(c>>1u))*2.0-1.0; var a=vec3f(0.0); a[ax]=sg[ax]; *n=a; a[(ax+1u)%3u]=(*uv).x; a[(ax+2u)%3u]=(*uv).y; *q=a; }`; // три видимые грани кубика

export const LAND = (c, shade) => base(c) + at(shade) + faceWGSL + (shade ? '' : skyFn + lightFn(c)) + `
struct VO { @builtin(position) p:vec4f, @location(0) w:vec3f, @location(1) uv:vec2f, @location(2) @interpolate(flat) a:u32, @location(3) @interpolate(flat) b:u32, @location(4) @interpolate(flat) f:u32 }
@vertex fn vs(@builtin(vertex_index) vi:u32,@location(0) a:u32,@location(1) b:u32,@location(2) kind:u32,@location(3) fall:vec4f)->VO{
  var o:VO; var uv:vec2f; var n:vec3f; o.w=(tumble(sink(facePos(vi,a,&uv,&n),a,kind),a,fall)-V.org.xyz)*S; o.p=proj(o.w); o.a=b; o.b=kind; o.f=a>>25u; o.uv=uv; return o;
}` + (shade ? '' : `
fn lake(w:vec3f,q:vec3f,sh:f32,shore:f32)->vec3f{ // озёра и реки: небо в воде, рябь, блики и пена у берега
  let t=V.eye.w; let a=noise4(q.xz*0.043+t*vec2f(0.011,0.007)); let b=noise4(q.xz*0.107-t*vec2f(0.013,0.018)); let v=normalize(V.eye.xyz-w); let d=length(V.eye.xyz-w)/S; let calm=1.0/(1.0+d*0.012);
  let N=normalize(vec3f((a.r+b.g-1.0)*0.34*calm,1.0,(a.g+b.r-1.0)*0.34*calm)); let F=0.025+0.975*pow(1.0-max(dot(N,v),0.0),5.0); var R=reflect(-v,N); R.y=abs(R.y)+0.02; let h=normalize(v+V.sun.xyz); let nh=max(dot(N,h),0.0);
  let deep=mix(vec3f(0.006,0.105,0.170),vec3f(0.012,0.200,0.235),a.b)*(V.sunC.rgb*(0.20+0.30*sh)+V.zen.rgb*0.42); let foam=(1.0-smoothstep(0.55,0.98,shore))*smoothstep(0.42,0.62,b.b+0.10*sin(t*0.9+a.r*9.0));
  return mix(deep,sky(normalize(R))*(0.45+0.55*sh),F*0.95)+V.sunC.rgb*sh*(pow(nh,240.0)*2.6+pow(nh,40.0)*0.10)+vec3f(0.80,0.92,0.96)*foam*(V.sunC.rgb*sh*0.26+V.zen.rgb*0.30);
}
fn current(w:vec3f)->f32{ let q=vec3i(round(w)); if(any(q<vec3i(0))||q.x>=NX||q.y>=NY||q.z>=NZ){return 0.0;} return f32(elec[nid(q.x,q.y,q.z)]&255u); } // сколько тока в проводе под этой точкой
fn fat(t:vec2f,w:vec2f)->vec2f{ let s=floor(t+0.5); return (s+clamp((t-s)/w,vec2f(-0.5),vec2f(0.5)))/16.0; } // резкие, но гладкие края пикселей
@fragment fn fs(i:VO)->@location(0) vec4f{
  var at=i.uv; if(i.b>=${INK.SWIFTE}u&&i.b<=${INK.SWIFTN}u){ let k=i.b-${INK.SWIFTE}u; at=fract(i.uv-select(vec2f(0.0,1.0),vec2f(1.0,0.0),k<2u)*select(1.0,-1.0,(k&1u)==1u)*V.eye.w*1.1); } // стрелки разгонных плит бегут
  let t=at*16.0; let fw=max(fwidth(i.uv*16.0),vec2f(0.0001)); if(dots(i.p.xy)>=thin(i.w)){ discard; } let lv=clamp(log2(max(fw.x,fw.y)),0.0,4.0); let uv=fat(t,fw); let layer=i.a&255u; let face=i.f&7u; let sunny=f32(i.f>>3u)/15.0;
  var n=vec3f(0.0); n[face>>1u]=select(1.0,-1.0,(face&1u)==1u); var X=vec3f(1.0,0.0,0.0); var Y=vec3f(0.0,1.0,0.0); if(face<2u){X=vec3f(0.0,0.0,1.0);} else if(face<4u){Y=vec3f(0.0,0.0,1.0);}
  let C=textureSampleLevel(tiles,smp,uv,layer,lv); let D=textureSampleLevel(tileN,smp,uv,layer,lv); let near=1.0-smoothstep(1.5,3.0,lv);
  let e=vec4f(i.uv.x,1.0-i.uv.x,i.uv.y,1.0-i.uv.y); let on=vec4f(f32((i.a>>8u)&1u),f32((i.a>>9u)&1u),f32((i.a>>10u)&1u),f32((i.a>>11u)&1u)); let bev=on*(1.0-smoothstep(vec4f(0.02),vec4f(0.085),e)); // скруглённые рёбра
  let tn=D.xy*2.0-1.0; let N=normalize(n+(X*tn.x+Y*tn.y)*0.75*near+(X*(bev.y-bev.x)+Y*(bev.w-bev.z))*0.8);
  let c4=vec4f(f32((i.a>>12u)&3u),f32((i.a>>14u)&3u),f32((i.a>>16u)&3u),f32((i.a>>18u)&3u))/3.0; let k=mix(mix(c4.x,c4.y,i.uv.x),mix(c4.z,c4.w,i.uv.x),i.uv.y); let q=i.w/S+V.org.xyz;
  let A=volAt(i.w+n*1.7); let L=volOr(i.w+n*0.9,sunny); let occ=(0.40+0.60*k)*(1.0-0.25*A.a)*mix(0.72,1.0,D.w);
  var sh=1.0; let sp=V.sh*vec4f(i.w,1.0); let edge=smoothstep(0.84,0.97,max(abs(sp.x),abs(sp.y)))*step(0.001,V.far.x); if(edge<1.0){ sh=shadowAt(i.w,n); } sh=mix(sh,sunny,edge); // вдали тень берём из самой грани
  if(i.b==LAKE&&face==2u){ return vec4f(lake(i.w,q,sh,k),0.0); }
  let big=noise4(q.xz*0.031+vec2f(q.y*0.05)).r; var alb=C.rgb*(0.86+0.30*big)*(0.94+0.12*f32((i.a>>20u)&255u)/255.0); alb*=1.0+0.16*max(max(bev.x,bev.y),max(bev.z,bev.w));
  let wet=smoothstep(0.25,0.62,L.b)*max(n.y,0.35); alb*=1.0-0.28*wet; var o=light(alb,N,i.w,sh,L,occ,D.z*(1.0+wet),0.0);
  if(wet>0.01){ let s=q.xz+q.y*0.4; let t=V.eye.w; let a=noise4(s*0.083+t*vec2f(0.013,0.008)).b; let b=noise4(s*0.079-t*vec2f(0.010,0.014)+0.37).b; let ca=pow(1.0-min(a,b),6.0); o=vec4f(o.rgb+alb*V.sunC.rgb*ca*wet*sh*1.5*max(n.y,0.25),o.a); } // солнечная сетка на дне
  if(C.a>0.004){ var pulse=1.0; if(layer==${TILES.pad[0]}u){ pulse=0.62+0.38*sin(V.eye.w*2.4-length(q.xz-vec2f(V.pad.x+V.pad.y,V.pad.z+V.pad.w)*0.5)*1.6); } o=vec4f(o.rgb+C.rgb*C.a*pulse*1.25*V.zen.w,o.a*(1.0-C.a*0.8)); }
  if(i.b>=${INK.WIRE}u&&i.b<=${INK.COIL}u){ let v=current(i.w-n*0.6); if(v>0.0){ let p=fract(v/(S*2.4)+V.eye.w*2.6); let hot=0.30+1.7*pow(p,5.0); o=vec4f(o.rgb+vec3f(0.16,0.75,1.35)*hot*(0.05+1.3*C.g)*V.zen.w,o.a*0.4); } } // по проводу бегут огоньки от батареи к приёмнику
  if(i.b==${INK.WINDOW}u){ let night=smoothstep(1.55,1.85,V.zen.w); let on=step(0.28,f32((i.a>>20u)&255u)/255.0); o=vec4f(o.rgb+vec3f(2.5,1.30,0.42)*night*on*(0.55+0.9*C.b),o.a*(1.0-0.7*night*on)); } // ночью в окнах горит свет
  let low=smoothstep(V.org.w,V.org.w-3.6,q.y); return vec4f(mix(o.rgb,V.deep.rgb*1.4+V.hor.rgb*0.10,low*0.55),o.a*(1.0-low*0.5)); // низ острова тает в дымке
}`);

export const ITEM = (c, shade) => base(c) + at(shade) + corner + (shade ? 'fn noise4(p:vec2f)->vec4f{ return textureSampleLevel(nz,rep,p,0.0); }' + volFn + 'fn volAt(w:vec3f)->vec4f{ return volOr(w,1.0); }' : skyFn + lightFn(c)) + `
struct Item { root:vec4f, off:vec4f, half:vec4f, col:vec4f }
struct VO { @builtin(position) p:vec4f, @location(0) w:vec3f, @location(1) c:vec3f, @location(2) @interpolate(flat) n:vec3f, @location(3) @interpolate(flat) k:vec4f, @location(4) uv:vec2f }
@vertex fn vs(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->VO{
  var o:VO; let d=items[ii]; var root=d.root.xyz-V.org.xyz; let ph=d.root.w; let sway=d.half.w; let look=d.col.w; let t=V.eye.w; let blade=look<-0.5;
  if(sway<0.0){ root+=vec3f(sin(t*0.23+ph*2.0)*0.4,sin(t*0.42+ph),0.0)*(-sway); }
  let cs=vec2f(cos(d.off.w),sin(d.off.w)); let to=toEye((root+d.off.xyz)*S); var n:vec3f; var q:vec3f; var uv:vec2f; corner(vi,vec3f(to.x*cs.x-to.z*cs.y,to.y,to.x*cs.y+to.z*cs.x),&n,&q,&uv);
  if(blade&&q.y>0.0){ q.x*=0.3; q.z*=0.3; } let a=q*d.half.xyz; var w=vec3f(a.x*cs.x+a.z*cs.y,a.y,a.z*cs.x-a.x*cs.y)+d.off.xyz; let N=vec3f(n.x*cs.x+n.z*cs.y,n.y,n.z*cs.x-n.x*cs.y); let h=max(d.off.y+select(0.0,a.y,blade||sway<0.9),0.0);
  if(sway>0.0){ // ветер
    let g=noise4(d.root.xz*0.028+t*vec2f(0.030,0.017)).rg-vec2f(0.42,0.5); var b=(g*1.5+vec2f(sin(t*1.9+ph),cos(t*1.5+ph*1.7))*0.12)*sway*h*1.25; if(blade){ b+=vec2f(cos(ph*5.0),sin(ph*5.0))*h*h*1.5; }
    if(sway>0.9){ // трава и цветы: расступаются перед шаром, прячутся под песком и лавой
      let v=root.xz-V.ball.xz/S; let R=V.ball.w/S*1.15; let l=length(v); if(l<R&&V.ball.y/S-root.y<1.3){ b+=v/max(l,0.05)*(R-l)*min(h*5.0,1.0); w.y*=0.35+0.65*l/R; }
      let cover=1.0-smoothstep(0.42,0.75,volAt((root+vec3f(0.0,0.42,0.0))*S).a); w*=cover; b*=cover;
    }
    w+=vec3f(b.x,-dot(b,b)*0.6,b.y);
  }
  ${shade ? '' : 'if(sway>=0.0){ w*=thin((root+vec3f(0.0,0.3,0.0))*S); }'}
  if(V.far.x>0.0){ w*=1.0-smoothstep(${REACH}.0-9.0,${REACH}.0-1.0,length(d.root.xz-V.far.zw)); } // дальше травы нет: у края она ниже
  o.w=(root+w)*S; o.p=proj(o.w); o.n=select(N,normalize(vec3f(N.x*0.35,1.0,N.z*0.35)),blade); o.uv=uv; o.k=vec4f(look,sway,ph,0.0); o.c=d.col.rgb*select(1.0,mix(0.42,1.18,clamp(h*3.2+0.12,0.0,1.0)),blade||sway>0.9); return o;
}` + (shade ? '' : `
@fragment fn fs(i:VO)->@location(0) vec4f{
  let look=i.k.x; let far=i.k.y<0.0; let L=volAt(i.w+i.n*0.9); let e=max(abs(i.uv.x),abs(i.uv.y)); var alb=i.c*(1.0+0.10*smoothstep(0.62,0.95,e)*step(-0.5,look));
  let wrap=select(0.0,0.45,i.k.y>0.0); var o=light(alb,i.n,i.w,select(shadowAt(i.w,i.n),1.0,far),select(L,vec4f(1.0,0.0,0.0,0.0),far),1.0-0.3*L.a,clamp(max(look,0.0)*select(0.7,0.0,look>1.0)+0.06,0.0,1.0),wrap);
  if(i.k.y>0.0){ let v=normalize(i.w-V.eye.xyz); o=vec4f(o.rgb+alb*V.sunC.rgb*pow(max(dot(v,V.sun.xyz),0.0),3.0)*0.5*L.r,o.a); } // листья просвечивают
  if(look>1.0){ o=vec4f(o.rgb+i.c*(look-0.6)*(2.0+0.7*sin(V.eye.w*1.3+i.k.z)),o.a*0.4); }
  let mist=select(0.0,0.16+0.30*smoothstep(-4.0,-22.0,i.w.y/S),far); return vec4f(mix(o.rgb,V.hor.rgb*0.55+V.deep.rgb*0.6,mist),o.a*(1.0-mist)); // дальние островки тонут в дымке
}`);

export const CUBE = (c, shade) => base(c) + at(shade) + corner + propsWGSL() + looksWGSL() + MOTTLE + (shade ? '' : skyFn + lightFn(c)) + `
struct VO { @builtin(position) p:vec4f, @location(0) w:vec3f, @location(1) uv:vec2f, @location(2) @interpolate(flat) n:vec3f, @location(3) @interpolate(flat) c:vec4f, @location(4) @interpolate(flat) k:vec4f }
@vertex fn vs(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->VO{
  var o:VO; let P=dsp[ii*2u+1u]; let m=matOf(P.w); let fine=${shade ? 'false' : 'm==SAND&&V.fine.x>0.5'}; if(u32(P.w+0.5)>=DEAD||dropOf(m)>0.5||gasOf(m)>0.5||(fine&&numOf(P.w)<0.15)){ o.p=vec4f(0.0,0.0,2.0,1.0); return o; }
  let ctr=mix(dsp[ii*2u].xyz,P.xyz,V.f.w); let hv=hash(ii); let l=looseOf(m); let a=(hv-0.5)*l; let b=(hash(ii*7u+3u)-0.5)*l*0.7; let ca=cos(a); let sa=sin(a); let cb=cos(b); let sb=sin(b); // крошка лежит чуть вразнобой
  let R=mat3x3f(vec3f(ca,0.0,-sa),vec3f(sa*sb,cb,ca*sb),vec3f(sa*cb,-sb,ca*cb)); var n:vec3f; var q:vec3f; var uv:vec2f; corner(vi,toEye(ctr)*R,&n,&q,&uv);
  let h=(0.262+0.05*min(l,0.6)*hash(ii*3u+1u))*pow(numOf(P.w),0.3333)*select(1.0,0.8,fine); o.w=ctr+R*(q*h); o.p=proj(o.w); o.n=R*n; o.uv=uv; o.c=vec4f(lin3(tint(m,hv)),select(glossOf(m),-1.0,fine)); o.k=vec4f(vel[ii].w,flowOf(m),hv,glowOf(m)); return o;
}` + (shade ? '' : `
@fragment fn fs(i:VO)->@location(0) vec4f{
  let L=volAt(i.w+i.n*0.8); let A=volAt(i.w+i.n*1.6); let e=max(abs(i.uv.x),abs(i.uv.y)); let T=i.k.x; let q=i.w/S+V.org.xyz; let t=V.eye.w;
  let grit=i.c.a<0.0; let alb=i.c.rgb*select(1.0+0.10*smoothstep(0.55,0.95,e),mottle(i.w),grit); var o=light(alb,select(i.n,normalize(i.n*0.35+vec3f(0.0,0.75,0.0)),grit),i.w,shadowAt(i.w,i.n),L,(1.0-0.42*A.a)*select(1.0-0.10*smoothstep(0.7,1.0,e),1.0,grit),select(i.c.a,0.12,grit),0.0);
  if(i.k.y>0.5){ // лава: светлые реки между тёмными льдинами корки, всё медленно плывёт
    let s=q.xz+q.y*0.6; let d=noise4(s*0.045+t*vec2f(0.0030,-0.0022)).rg-0.5; let a=noise4(s*0.052+d*0.14+t*vec2f(0.0042,0.0028)); let b=noise4(s*0.145-t*vec2f(0.0060,0.0035)); let hot=clamp((T-860.0)/360.0,0.0,1.0);
    let river=1.0-smoothstep(0.02,0.46,a.b+(b.r-0.45)*0.50); let f=clamp(river*0.92+0.10+0.10*b.r,0.0,1.0)*hot; var glow=mix(vec3f(0.34,0.016,0.001),vec3f(2.15,0.25,0.012),smoothstep(0.06,0.52,f)); glow=mix(glow,vec3f(3.7,1.02,0.07),smoothstep(0.55,1.0,f))*(0.35+0.65*hot);
    o=vec4f(o.rgb*(1.0-0.80*f)+glow*(0.82+0.30*i.k.z)*V.zen.w,o.a*(1.0-f));
  } else if(T>470.0){ let g=incand(T)*i.k.w*(0.8+0.4*i.k.z); o=vec4f(o.rgb+g,o.a*(1.0-clamp((T-470.0)/500.0,0.0,1.0))); }
  return o;
}`);

// Мелкий песок. Тень от него отбрасывают прежние кубики: так дешевле, а на глаз то же
export const GRITTY = c => base(c) + propsWGSL() + looksWGSL() + SPECK + skyFn + lightFn(c) + `
struct VO { @builtin(position) p:vec4f, @location(0) w:vec3f, @location(1) @interpolate(flat) n:vec3f, @location(2) @interpolate(flat) c:vec3f }
@vertex fn vs(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->VO{
  var o:VO; let P=dsp[ii*2u+1u]; let q=speck(vi,ii,P,mix(dsp[ii*2u].xyz,P.xyz,V.f.w),length(vel[ii].xyz)/S,V.r.xyz,V.u.xyz,-V.f.xyz); if(!q.ok){ o.p=vec4f(0.0,0.0,2.0,1.0); return o; }
  o.w=q.w; o.p=V.vp*vec4f(q.w,1.0); o.n=q.n; o.c=lin3(q.c); return o;
}
@fragment fn fs(i:VO)->@location(0) vec4f{ let L=volAt(i.w+i.n*0.8); let A=volAt(i.w+i.n*1.6); return light(i.c,i.n,i.w,shadowAt(i.w,i.n),L,1.0-0.42*A.a,0.12,0.15); }`;

export const BODY = (c, shade) => base(c) + at(shade) + corner + (shade ? '' : skyFn + lightFn(c) + bodyLooksWGSL()) + `
struct VO { @builtin(position) p:vec4f, @location(0) w:vec3f, @location(1) uv:vec2f, @location(2) @interpolate(flat) n:vec3f, @location(3) @interpolate(flat) c:vec4f, @location(4) @interpolate(flat) k:vec4f, @location(5) l:vec3f }
@vertex fn vs(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->VO{
  var o:VO; let b=ii/${c.VSLOT}u; let d=vox[ii]; let bd=B[b]; if((d.x&0x80000000u)==0u||bd.p.w<=0.0){ o.p=vec4f(0.0,0.0,2.0,1.0); return o; }
  let l=(vec3f(f32(d.x&255u),f32((d.x>>8u)&255u),f32((d.x>>16u)&255u))+0.5)*0.5-bd.e.xyz; let iq=qinv(bd.q); let to=qrot(iq,toEye(bd.p.xyz+qrot(bd.q,l))); var n:vec3f; var q:vec3f; var uv:vec2f; corner(vi,to,&n,&q,&uv);
  o.l=l+q*0.2505; o.w=bd.p.xyz+qrot(bd.q,o.l); o.p=proj(o.w); o.uv=uv; let kind=round(max(-bd.e.w,0.0)); // 1 камень, 2 ящик, 3 лёд, 4 железо
  o.n=qrot(bd.q,n); o.c=vec4f(lin3(vec3f(f32(d.y&255u),f32((d.y>>8u)&255u),f32((d.y>>16u)&255u))/255.0),f32((d.y>>24u)&255u)*6.0); o.k=vec4f(kind,hash(ii),${shade ? '0.0' : 'f32(lookB(bd.e.w))'},0.0); return o;
}` + (shade ? '' : `
@fragment fn fs(i:VO)->@location(0) vec4f{
  let kind=i.k.x; let L=volAt(i.w+i.n*0.9); let A=volAt(i.w+i.n*1.8); let e=max(abs(i.uv.x),abs(i.uv.y)); let sh=shadowAt(i.w,i.n); let occ=(1.0-0.30*A.a)*(1.0-0.14*smoothstep(0.72,1.0,e));
  let kd=u32(i.k.z+0.5); let metal=metalB(kd); var gloss=glossB(kd); var alb=i.c.rgb*(1.0-0.45*metal); if(kind>2.5){ } else if(kind>1.5){ let g=noise4(vec2f(i.l.x+i.l.z,i.l.y*3.0)*0.21).r; alb*=0.80+0.42*g; } else { alb*=0.86+0.28*noise4(i.l.xz*0.17+i.l.y*0.11).r; }
  var o=light(alb,i.n,i.w,sh,L,occ,gloss,select(0.0,0.35,kind>2.5&&kind<3.5)); let v=normalize(V.eye.xyz-i.w);
  if(metal>0.0){ let m=sky(reflect(-v,i.n)); let r=mix(vec3f(dot(m,vec3f(0.30,0.59,0.11))),m,0.30); /* небо в железе почти серое: иначе над бирюзовым морем железо похоже на лёд */ o=vec4f(o.rgb*(1.0-0.45*metal)+r*vec3f(0.62,0.66,0.72)*occ*(0.35+0.65*L.r)*metal,o.a); }
  if(glowB(kd)>0.0||i.c.a>1500.0){ let on=step(1500.0,i.c.a); return vec4f(o.rgb+i.c.rgb*(0.25*glowB(kd)+1.9*on)*V.zen.w,o.a*(1.0-0.7*on)); } // кнопка: тлеет, а нажатая светит
  if(kind>2.5&&kind<3.5){ let f=pow(1.0-max(dot(i.n,v),0.0),3.0); o=vec4f(o.rgb+vec3f(0.10,0.34,0.52)*(V.zen.rgb*0.30+V.sunC.rgb*0.10*L.r)+sky(reflect(-v,i.n))*f*0.55+vec3f(0.8,0.95,1.0)*step(0.985,fract(i.k.y*17.3+V.eye.w*0.05))*sh*1.4,o.a*0.8); }
  if(i.c.a>470.0){ o=vec4f(o.rgb+incand(i.c.a)*(0.8+0.4*i.k.y),o.a*(1.0-clamp((i.c.a-470.0)/500.0,0.0,1.0))); }
  return o;
}`);

// Шар и валун: гладкие сферы. Цвет, блеск и рельеф считаются в каждой точке экрана
export const BALL = (c, shade) => base(c) + at(shade) + sphereWGSL + (shade ? '' : skyFn + lightFn(c) + bodyLooksWGSL() + skinWGSL) + `
struct VO { @builtin(position) p:vec4f, @location(0) d:vec3f, @location(1) @interpolate(flat) b:u32 }
@vertex fn vs(@builtin(vertex_index) vi:u32,@builtin(instance_index) b:u32)->VO{ var o:VO; let bd=B[b]; o.d=globe(vi); o.p=proj(bd.p.xyz+qrot(bd.q,o.d)*bd.e.x); o.b=b; return o; }` + (shade ? '' : `
@fragment fn fs(i:VO)->@location(0) vec4f{
  let bd=B[i.b]; let kd=lookB(bd.e.w); ${LAYERED} let d=normalize(i.d); let lod=fineness(i.d,select(V.fine.y,V.fine.z,layer==1u)); let s=sheet(d,layer,lod); let N=qrot(bd.q,bumped(d,s.a,layer,lod,bumpB(kd))); let n=qrot(bd.q,d); let w=bd.p.xyz+n*bd.e.x;
  let L=volAt(w+n*0.9); let A=volAt(w+n*1.8); let metal=metalB(kd); let own=lin3(s.rgb); var alb=own*(1.0-0.45*metal); alb=mix(vec3f(dot(alb,vec3f(0.33))),alb,1.12)*0.80; let occ=1.0-0.30*A.a; let T=bd.w.w; let v=normalize(V.eye.xyz-w);
  var o=light(alb,N,w,shadowAt(w,n),L,occ,glossB(kd),0.0);
  if(metal>0.0){ let m=sky(reflect(-v,N)); let r=mix(vec3f(dot(m,vec3f(0.30,0.59,0.11))),m,0.30); let tone=own/max(max(own.r,own.g),max(own.b,0.05)); o=vec4f(o.rgb*(1.0-0.45*metal)+r*tone*0.86*occ*(0.35+0.65*L.r)*metal,o.a); } // отражение цветное: золото остаётся золотом
  if(glowB(kd)>0.0){ o=vec4f(o.rgb+own*0.25*glowB(kd)*V.zen.w,o.a); }
  if(T>470.0){ o=vec4f(o.rgb+incand(T),o.a*(1.0-clamp((T-470.0)/500.0,0.0,1.0))); }
  return o;
}`);

export const BACK = c => base(c) + starWGSL + `
struct VO { @builtin(position) p:vec4f, @location(0) uv:vec2f }
@vertex fn vs(@builtin(vertex_index) i:u32)->VO{ var o:VO; let p=vec2f(f32((i<<1u)&2u),f32(i&2u)); o.p=vec4f(p*vec2f(2.0,-2.0)+vec2f(-1.0,1.0),0.999999,1.0); o.uv=p; return o; }
@fragment fn fs(i:VO)->@location(0) vec4f{
  var c=textureSampleLevel(back,smp,i.uv,0.0).rgb; let d=normalize(rayAt(i.uv)); // звёзды чёткие, поэтому рисуем их здесь, а не в размытом фоне. Облака и сияние у горизонта их прячут
  if(V.zen.b<0.34&&(d.y>0.0||V.zen.b<0.025)){ c+=vec3f(0.80,0.90,1.10)*stars(d,70.0,0.2)*1.6*(1.0-smoothstep(0.22,0.34,V.zen.b))*(1.0-smoothstep(0.10,0.45,max(c.r,max(c.g,c.b)))); }
  return vec4f(c,0.0);
}`;
