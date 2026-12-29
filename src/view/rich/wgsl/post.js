// Обработка кадра: глубина, тень в щелях, сияние ярких мест, плёночная кривая
import { base } from './base.js';
import { full } from './water.js';

export const LINEAR = many => c => base(c) + full + `
@fragment fn fs(i:VO)->@location(0) f32{ return zOf(textureLoad(${many ? 'depthM' : 'depth1'},vec2i(i.p.xy),0)); }`;

// Тень в щелях: сколько соседних точек нависает над этой. Считается вполовину мельче
export const AO = c => base(c) + full + `
fn zAt(p:vec2i)->f32{ return textureLoad(lin,clamp(p,vec2i(0),vec2i(V.size.xy)-1),0).r; }
fn posAt(p:vec2i,z:f32)->vec3f{ return rayAt((vec2f(p)+0.5)*V.size.zw)*z; }
@fragment fn fs(i:VO)->@location(0) vec4f{
  let p=vec2i(i.p.xy)*2; let z=zAt(p); if(z>min(V.lens.y*0.6,95.0*S)){ return vec4f(1.0); } let P=posAt(p,z); let l=zAt(p-vec2i(1,0)); let r=zAt(p+vec2i(1,0)); let u=zAt(p-vec2i(0,1)); let d=zAt(p+vec2i(0,1));
  var X=posAt(p+vec2i(1,0),r)-P; if(abs(l-z)<abs(r-z)){ X=P-posAt(p-vec2i(1,0),l); } var Y=posAt(p+vec2i(0,1),d)-P; if(abs(u-z)<abs(d-z)){ Y=P-posAt(p-vec2i(0,1),u); } var N=normalize(cross(X,Y)); if(dot(N,P)>0.0){ N=-N; }
  let R=0.62*S; let px=clamp(R*V.lens.z/z,5.0,90.0); let turn=dots(i.p.xy)*6.2831853; var s=0.0; let n=10;
  for(var k=0;k<n;k++){ let f=(f32(k)+0.5)/f32(n); let a=turn+f32(k)*2.399963; let q=p+vec2i(vec2f(cos(a),sin(a))*px*f); let v=posAt(q,zAt(q))-P; let vv=dot(v,v); s+=max(dot(v,N)-0.035-0.0035*z,0.0)/(vv+0.10)*max(1.0-vv/(R*R),0.0)*step(vv,R*R); }
  return vec4f(clamp(1.0-s*S*0.40/f32(n)*1.9*(1.0-smoothstep(55.0,95.0,z/S)),0.0,1.0));
}`;
export const AOBLUR = c => base(c) + full + `
@fragment fn fs(i:VO)->@location(0) vec4f{
  let p=vec2i(i.p.xy); let top=vec2i(textureDimensions(ao))-1; let z=textureLoad(lin,clamp(p*2,vec2i(0),vec2i(V.size.xy)-1),0).r; var a=0.0; var k=0.0001;
  for(var y=-2;y<=1;y++){ for(var x=-2;x<=1;x++){ let q=clamp(p+vec2i(x,y),vec2i(0),top); let w=1.0/(0.02+abs(textureLoad(lin,clamp(q*2,vec2i(0),vec2i(V.size.xy)-1),0).r-z)); a+=textureLoad(ao,q,0).r*w; k+=w; } } return vec4f(pow(a/k,1.25));
}`;

// Сияние: уменьшаем кадр по лесенке и складываем обратно
export const DOWN = first => c => base(c) + full + `
@fragment fn fs(i:VO)->@location(0) vec4f{
  let e=1.0/vec2f(textureDimensions(src)); var s=vec3f(0.0); var k=0.0;
  for(var y=-1;y<=1;y++){ for(var x=-1;x<=1;x++){ var c=textureSampleLevel(src,smp,i.uv+vec2f(f32(x),f32(y))*e*1.5,0.0).rgb; var w=f32((2-abs(x))*(2-abs(y))); ${first ? 'c=min(c,vec3f(40.0)); let m=max(c.r,max(c.g,c.b)); c*=smoothstep(1.0,3.2,m); w/=1.0+m*0.25;' : ''} s+=c*w; k+=w; } } return vec4f(s/k,1.0);
}`;
export const UP = c => base(c) + full + `
@fragment fn fs(i:VO)->@location(0) vec4f{ let e=1.0/vec2f(textureDimensions(src)); var s=vec3f(0.0); for(var y=-1;y<=1;y++){ for(var x=-1;x<=1;x++){ s+=textureSampleLevel(src,smp,i.uv+vec2f(f32(x),f32(y))*e,0.0).rgb*f32((2-abs(x))*(2-abs(y))); } } return vec4f(s/16.0*0.85,1.0); }`;

// Последний проход: сияние, выдержка, плёночная кривая, лёгкое затемнение к краям. На слабых видеокартах заодно сглаживает края
export const LAST = soft => c => base(c) + full + `
fn film(x:vec3f)->vec3f{ let c=x*V.sunC.w; let a=(c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14); return clamp(a,vec3f(0.0),vec3f(1.0)); }
fn look(uv:vec2f)->vec3f{ let c=textureSampleLevel(mixed,smp,uv,0.0).rgb+textureSampleLevel(bloom,smp,uv,0.0).rgb*0.30; var o=film(c*V.tone.rgb); let y=dot(o,vec3f(0.2126,0.7152,0.0722)); o=mix(vec3f(y),o,1.10); return pow(clamp(o,vec3f(0.0),vec3f(1.0)),vec3f(1.0/2.2)); }
@fragment fn fs(i:VO)->@location(0) vec4f{
  let e=V.size.zw; var c=look(i.uv);
  ${soft ? `let g=vec3f(0.299,0.587,0.114); let m=dot(c,g); let a=dot(look(i.uv+vec2f(-0.5,-0.5)*e),g); let b=dot(look(i.uv+vec2f(0.5,-0.5)*e),g); let f=dot(look(i.uv+vec2f(-0.5,0.5)*e),g); let h=dot(look(i.uv+vec2f(0.5,0.5)*e),g); let lo=min(m,min(min(a,b),min(f,h))); let hi=max(m,max(max(a,b),max(f,h)));
  if(hi-lo>max(0.045,hi*0.11)){ var d=vec2f(-((a+b)-(f+h)),(a+f)-(b+h)); d=clamp(d/(min(abs(d.x),abs(d.y))+max((a+b+f+h)*0.03,0.004)),vec2f(-6.0),vec2f(6.0))*e; let x=0.5*(look(i.uv+d*(-0.1667))+look(i.uv+d*0.1667)); let y=x*0.5+0.25*(look(i.uv-d*0.5)+look(i.uv+d*0.5)); let q=dot(y,g); c=select(y,x,q<lo||q>hi); }` : ''}
  let q=i.uv-0.5; let tape=V.tone.w; if(tape>0.003){ let y=dot(c,vec3f(0.30,0.59,0.11)); c=mix(c,vec3f(y)*vec3f(0.78,0.94,1.16),tape*0.62)*(1.0-0.05*tape*step(0.5,fract(i.uv.y*70.0-V.eye.w*3.0))); } // перемотка: кадр холоднее, бегут строки, как на старой плёнке
  c*=1.0-dot(q,q)*(0.34+0.5*tape); return vec4f(c+(dots(i.p.xy)-0.5)/255.0,1.0);
}`;
