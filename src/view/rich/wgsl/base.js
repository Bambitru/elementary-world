// Общее для шейдеров красивой графики: камера, свет, небо, тени. Длины в клетках сетки, цвета линейные
import { common } from '../../../engine/wgsl/common.js';

export const VIEW_FLOATS = 104;
export const base = c => common(c) + `
struct View {
  vp:mat4x4f, sh:mat4x4f,
  eye:vec4f,   // глаз; w: время в секундах
  r:vec4f, u:vec4f, f:vec4f,  // вправо, вверх, вперёд; w: половина экрана по ширине и высоте, доля между шагами
  sun:vec4f,   // направление к солнцу; w: какие пылинки в воздухе
  sunC:vec4f, zen:vec4f, hor:vec4f, gnd:vec4f, // солнце, небо сверху, небо у горизонта, отсвет земли; w: выдержка, свечение, облачность, дымка
  deep:vec4f, cloud:vec4f, // глубина под островом (w: высота площадки), облака
  size:vec4f,  // ширина, высота, 1/ширина, 1/высота
  ball:vec4f,  // шар: место, радиус
  lens:vec4f,  // ближняя и дальняя плоскость, точек экрана на единицу вблизи, сдвиг от собственной тени
  pad:vec4f,   // площадка в блоках: x0, x1, z0, z1
  tone:vec4f,  // оттенок кадра; w: идёт перемотка, 0..1
  org:vec4f,   // начало окна физики в блоках; w: ниже этой высоты низ острова тает в дымке
  far:vec4f    // большая страна: на каком расстоянии густеет воздух, в блоках (0: это остров); y: сила; z, w: куда смотрит камера
}
fn rayAt(uv:vec2f)->vec3f{ return V.f.xyz+V.r.xyz*((uv.x*2.0-1.0)*V.r.w)-V.u.xyz*((uv.y*2.0-1.0)*V.u.w); } // шаг луча на единицу глубины
fn depthOf(z:f32)->f32{ return V.lens.y*(z-V.lens.x)/(z*(V.lens.y-V.lens.x)); }
fn zOf(d:f32)->f32{ return V.lens.x*V.lens.y/(V.lens.y-d*(V.lens.y-V.lens.x)); }
fn dots(p:vec2f)->f32{ return fract(52.9829189*fract(dot(p,vec2f(0.06711056,0.00583715)))); } // ровный узор случайных сдвигов
fn thin(w:vec3f)->f32{ // лабиринт: стены между глазом и шаром тают. 0 не видно, 1 на месте
  if(V.pad.x>-0.5||w.y<V.ball.y-0.42*S){return 1.0;} let v=V.ball.xyz-V.eye.xyz; let t=dot(w-V.eye.xyz,v)/dot(v,v); if(t<0.0||t>0.95){return 1.0;} return smoothstep(1.0,2.1,length(w-V.eye.xyz-v*t)/S);
}
fn lin3(c:vec3f)->vec3f{ return c*c*(c*0.305306+0.682171)+c*0.012523; }
`;

// Небо: для фона, отражений и бликов
export const skyFn = `
fn noise4(p:vec2f)->vec4f{ return textureSampleLevel(nz,rep,p,0.0); }
fn dome(d:vec3f)->vec3f{
  let h=d.y; var c=mix(V.hor.rgb,V.zen.rgb,pow(clamp(h,0.0,1.0),0.6)); c=mix(c,mix(V.hor.rgb*0.8,V.deep.rgb*2.2,smoothstep(0.0,0.6,-h)),smoothstep(0.03,-0.12,h));
  let s=max(dot(d,V.sun.xyz),0.0); return c+V.sunC.rgb*(pow(s,420.0)*9.0+pow(s,24.0)*0.16+pow(s,5.0)*0.05);
}
fn sky(d:vec3f)->vec3f{ // небо с лёгкими облаками над головой
  var c=dome(d); if(V.zen.b<0.07&&d.y>-0.3){ let a=abs(d); let m=max(a.x,max(a.y,a.z)); let q=d/m*90.0; let k=floor(q); let h=fract(sin(dot(k,vec3f(12.9898,78.233,37.719)))*43758.5453); if(h>0.985){ c+=vec3f(0.8,0.88,1.0)*smoothstep(0.5,0.0,length(q-k-0.5))*(h-0.985)*150.0; } } // звёзды там, где небо чёрное
  if(d.y>0.02){ let p=d.xz/(d.y+0.22); let n=noise4(p*0.10+V.eye.w*vec2f(0.0016,0.0009)).r*0.7+noise4(p*0.27-V.eye.w*vec2f(0.0021,0.0)).r*0.3; c=mix(c,V.cloud.rgb*(V.zen.rgb*0.45+V.sunC.rgb*0.26),smoothstep(0.52,0.78,n)*smoothstep(0.02,0.30,d.y)*0.8); }
  return c;
}
`;

// Свет на поверхности. Возвращает цвет и долю рассеянного света: её потом гасит тень в щелях
// r: видно ли солнце сквозь вещество, g: свечение, b: вещество, a: занято. За окном физики вещества нет: там sun, далёкая тень
export const volFn = `fn volOr(w:vec3f,sun:f32)->vec4f{ let D=vec3f(f32(NX),f32(NY),f32(NZ)); let v=textureSampleLevel(vol,smp,(w+0.5)/D,0.0); if(V.far.x<=0.0){return v;} let a=min(w,D-w); return mix(vec4f(sun,0.0,0.0,0.0),v,clamp((min(a.x,min(a.y,a.z))-0.6)/(1.6*S),0.0,1.0)); }`;
export const lightFn = c => `
const SHN=${c.shadow}.0;
${volFn}
fn volAt(w:vec3f)->vec4f{ return volOr(w,1.0); }
fn shadowAt(w:vec3f,n:vec3f)->f32{
  let p=V.sh*vec4f(w+n*V.lens.w,1.0); let uv=p.xy*vec2f(0.5,-0.5)+0.5; if(any(uv<vec2f(0.003))||any(uv>vec2f(0.997))||p.z>1.0){return 1.0;}
  var s=0.0; for(var j=-1;j<=1;j++){ for(var i=-1;i<=1;i++){ s+=textureSampleCompareLevel(shm,cmp,uv+vec2f(f32(i),f32(j))*(1.35/SHN),p.z-0.0008); } } return s/9.0;
}
fn incand(T:f32)->vec3f{ let t=clamp((T-470.0)/780.0,0.0,1.0); return vec3f(2.9,0.62,0.06)*t*t*2.1+vec3f(1.2,1.25,0.35)*pow(t,5.0)*1.5; }
fn light(alb:vec3f,n:vec3f,w:vec3f,sh:f32,L:vec4f,occ:f32,gloss:f32,wrap:f32)->vec4f{
  let v=normalize(V.eye.xyz-w); let l=V.sun.xyz; let nl=dot(n,l); let vis=0.42+0.58*L.r;
  let sun=V.sunC.rgb*sh*clamp((nl+wrap)/(1.0+wrap),0.0,1.0); let amb=mix(V.gnd.rgb,mix(V.hor.rgb,V.zen.rgb,0.5)*0.78,n.y*0.5+0.5)*vis*occ*0.92;
  let g=vec3f(1.0,0.24,0.035)*L.g*L.g*3.2*V.zen.w; let h=normalize(l+v); let pw=exp2(2.5+7.0*gloss); let fr=0.04+0.96*pow(1.0-max(dot(n,v),0.0),5.0);
  let spec=V.sunC.rgb*sh*step(0.0,nl)*pow(max(dot(n,h),0.0),pw)*gloss*(0.05+pw*0.012); let env=sky(reflect(-v,n))*fr*gloss*occ*vis*0.9;
  let back=alb*(amb+g*0.6)+env; let col=alb*(sun+g*0.4)+spec+back; let y=vec3f(0.33); return vec4f(col,clamp(dot(back,y)/max(dot(col,y),0.0001),0.0,1.0));
}
`;
