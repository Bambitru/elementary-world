// Тепло: кубики -> сетка, растекание, обмен с воздухом и предметами, сетка -> кубики и превращения веществ
import { common, bodyFns, liveFn } from './common.js';
import { propsWGSL, changesWGSL } from '../../materials.js';
import { feelWGSL } from '../../objects.js';
import { ACT } from './power.js';

export const HP2G = c => common(c) + `
@group(0) @binding(0) var<storage,read> pos:array<vec4f>;
@group(0) @binding(1) var<storage,read> vel:array<vec4f>;
@group(0) @binding(2) var<storage,read_write> hg:array<atomic<i32>>;
@group(0) @binding(3) var<storage,read> blk:array<u32>;
@group(0) @binding(4) var<storage,read> idx:array<u32>;
var<workgroup> L:array<atomic<i32>,1458>;
@compute @workgroup_size(64) fn main(@builtin(workgroup_id) wid:vec3u,@builtin(local_invocation_index) li:u32){
  let bl=blk[QA+wid.x]; let st=blk[QS+bl]; let ct=blk[QS+bl+1u]-st; let q=i32(bl);
  let o=vec3i(q%QX,(q/QX)%QY,q/(QX*QY))*4-2;
  for(var j=li;j<ct;j+=64u){
    let i=idx[st+j]; let P=pos[i]; if(u32(P.w+0.5)>=DEAD){continue;} let VP=V0*numOf(P.w);
    let T=vel[i].w; let x=P.xyz; let b=vec3i(floor(x-0.5)); let fx=x-vec3f(b); let lb=b-o; let near=all(lb>=vec3i(0))&&all(lb<=vec3i(6));
    var W=array<vec3f,3>(0.5*(1.5-fx)*(1.5-fx),0.75-(fx-1.0)*(fx-1.0),0.5*(fx-0.5)*(fx-0.5));
    for(var kz=0;kz<3;kz++){ for(var ky=0;ky<3;ky++){ for(var kx=0;kx<3;kx++){
      let w=W[kx].x*W[ky].y*W[kz].z*VP; let a=i32(w*SM); let t=i32(select(w*T*ST,round(w*T*ST),numOf(P.w)<0.95)); /* песчинку округляем: её крохотная доля иначе обрезается и песок сам остывает. Остальное не трогаем: на этом держится лёд этапа 9 */
      if(near){ let n=((lb.x+kx)+9*((lb.y+ky)+9*(lb.z+kz)))*2; atomicAdd(&L[n],a); atomicAdd(&L[n+1],t); }
      else { let n=nid(b.x+kx,b.y+ky,b.z+kz)*2; atomicAdd(&hg[n],a); atomicAdd(&hg[n+1],t); }
    }}}
  }
  workgroupBarrier();
  for(var n=i32(li);n<729;n+=64){ let a=atomicLoad(&L[n*2]); if(a==0){continue;} let e=o+vec3i(n%9,(n/9)%9,n/81); let t=nid(e.x,e.y,e.z)*2; atomicAdd(&hg[t],a); atomicAdd(&hg[t+1],atomicLoad(&L[n*2+1])); }
}`;

export const HGRID = c => common(c) + `
@group(0) @binding(0) var<uniform> U:Par;
@group(0) @binding(1) var<storage,read> hg:array<i32>;
@group(0) @binding(2) var<storage,read_write> tg:array<f32>;
fn at(n:i32)->vec2f{ let w=f32(hg[n*2])/SM; if(w<0.0005){return vec2f(0.0,AMB);} return vec2f(w,f32(hg[n*2+1])/(ST*w)); }
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid:vec3u,@builtin(num_workgroups) nw:vec3u){
  let ni=gid.x+gid.y*nw.x*64u; if(ni>=u32(NN)){return;} let n=i32(ni); tg[n]=at(n).y;
}`;

// Растекание и предметы это две программы, а не одна: общую не собирал драйвер встроенной Intel 12-го поколения, видеокарта отключалась прямо при запуске.
// Поэтому здесь нет таблиц внутри программы: соседи и чуткость предметов перебраны по одному
export const HDIFF = c => common(c) + `
@group(0) @binding(0) var<uniform> U:Par;
@group(0) @binding(1) var<storage,read> hg:array<i32>;
@group(0) @binding(2) var<storage,read_write> tg:array<f32>;
@group(0) @binding(3) var<storage,read> stat:array<u32>;
@group(0) @binding(4) var<storage,read> pick:array<vec4f>;
@group(0) @binding(5) var<storage,read> elec:array<u32>;
fn flow(q:i32,T0:f32)->f32{ let wq=f32(hg[q*2])/SM; if(wq>0.02){ return (tg[q]-T0)*min(wq,1.0); } return 0.0; }
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid:vec3u,@builtin(num_workgroups) nw:vec3u){
  let ni=gid.x+gid.y*nw.x*64u; if(ni>=u32(NN)){return;} let n=i32(ni);
  let w=f32(hg[n*2])/SM; let T0=tg[n];
  if(w<0.0005){ tg[NN+n]=AMB; return; }
  let ip=vec3i(n%NX,(n/NX)%NY,n/(NX*NY)); let x=vec3f(ip);
  var T=T0;
  if(all(ip>vec3i(0)) && ip.x<NX-1 && ip.y<NY-1 && ip.z<NZ-1){
    var s=flow(n+1,T0); s+=flow(n-1,T0); s+=flow(n+NX,T0); s+=flow(n-NX,T0); s+=flow(n+NX*NY,T0); s+=flow(n-NX*NY,T0);
    T+=0.10*s;
  }
  // остывание на воздухе: чем меньше вещества вокруг, тем быстрее
  T-=(T0-AMB)*(1.0-clamp(w,0.0,1.0))*select(select(0.012,0.002,T0<190.0),0.0005,T0<45.0);
  if((elec[n]&${ACT.SPARK}u)!=0u){ T=max(T,680.0); } // ток достал до горючего
  if((stat[n]&128u)!=0u){ T=mix(T,1280.0,0.10); }          // горячее дно
  if(U.tool==3u && pick[0].w>0.5){ let d=length(x-pick[0].xyz); T+=U.power*(1.0-smoothstep(U.radius*0.3,U.radius,d)); }
  if(U.tool==4u && (pick[0].w>0.5||U.tdir.y>0.0)){ let d=length(x-select(pick[0].xyz,U.tdir.xyz,U.tdir.y>0.0)); /* tdir: мороз по воздуху над жерлом, пар под курсор не ловится */ let k=1.0-smoothstep(U.radius*0.3,U.radius,d); let was=T; T=mix(T,-160.0,k*U.power); if(U.tdir.y>0.0){ T=max(T,min(was,3.0)); } /* струю остужаем до воды, а не до льда: лёд забил бы жёлоб */ }
  tg[NN+n]=T;
}`;

// Предметы берут тепло у вещества вокруг и отдают своё. Работает сразу после растекания, по его ответу
export const HBODY = c => common(c) + `
@group(0) @binding(0) var<uniform> U:Par;
@group(0) @binding(1) var<storage,read> hg:array<i32>;
@group(0) @binding(2) var<storage,read_write> tg:array<f32>;
@group(0) @binding(3) var<storage,read> B:array<Body>;
@group(0) @binding(4) var<storage,read_write> react:array<atomic<i32>>;
` + bodyFns + feelWGSL() + `
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid:vec3u,@builtin(num_workgroups) nw:vec3u){
  let ni=gid.x+gid.y*nw.x*64u; if(ni>=u32(NN)){return;} let n=i32(ni);
  let w=f32(hg[n*2])/SM; if(w<0.0005){return;}
  let x=vec3f(vec3i(n%NX,(n/NX)%NY,n/(NX*NY))); var T=tg[NN+n]; var met=false;
  for(var b=0u;b<U.nb;b++){
    let bp=B[b].p; if(bp.w<=0.0){continue;} let d=x-bp.xyz; if(any(abs(d)>vec3f(bp.w))){continue;}
    let fe=feelB(u32(max(-B[b].e.w,0.0)+0.5)); var ins=false; if(B[b].e.w>0.5){ ins=length(d)<B[b].e.x+0.3; } else { ins=occ(b,qrot(qinv(B[b].q),d)*fe); }
    if(!ins){continue;} met=true;
    let q=(T-B[b].w.w)*0.06; if(b>0u||T<800.0){ T-=q; } let r=b*16u; // шар (предмет 0) раскалённое не студит: иначе каждый сгоревший шар клал бы в лаву каменный мост для следующего
    atomicAdd(&react[r+7u],i32(clamp(q*w,-1e3,1e3)*select(100.0,1200.0,fe<0.99&&q>5.0))); // чуткой бочке хватает и слабого огня
    let a=min(abs(q*w)*20.0,4000.0);
    atomicAdd(&react[r+8u],i32(d.x*a)); atomicAdd(&react[r+9u],i32(d.y*a)); atomicAdd(&react[r+10u],i32(d.z*a)); atomicAdd(&react[r+11u],i32(a));
  }
  if(met){ tg[NN+n]=T; }
}`;

export const REACT = c => common(c) + liveFn + propsWGSL() + changesWGSL() + `
@group(0) @binding(0) var<uniform> U:Par;
@group(0) @binding(1) var<storage,read_write> pos:array<vec4f>;
@group(0) @binding(2) var<storage,read_write> vel:array<vec4f>;
@group(0) @binding(3) var<storage,read_write> aff:array<vec4f>;
@group(0) @binding(4) var<storage,read_write> str:array<vec4f>;
@group(0) @binding(5) var<storage,read> tg:array<f32>;
@group(0) @binding(6) var<storage,read> pick:array<vec4f>;
@group(0) @binding(7) var<storage,read_write> cnt:array<atomic<u32>>;
@group(0) @binding(8) var<storage,read_write> react:array<atomic<i32>>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid:vec3u){
  let i=gid.x; if(i>=atomicLoad(&cnt[0])){return;}
  let P=pos[i]; if(u32(P.w+0.5)>=DEAD||!live(P.xyz)){return;} var m=matOf(P.w); let extra=u32(P.w+0.5)-m;
  let x=P.xyz; var T=vel[i].w; var bond=aff[i*3u+1u].w; var e=aff[i*3u+2u].w; var phi=aff[i*3u].w;
  let b=vec3i(floor(x-0.5)); let fx=x-vec3f(b);
  var W=array<vec3f,3>(0.5*(1.5-fx)*(1.5-fx),0.75-(fx-1.0)*(fx-1.0),0.5*(fx-0.5)*(fx-0.5));
  var t0=0.0; var t1=0.0;
  for(var kz=0;kz<3;kz++){ for(var ky=0;ky<3;ky++){ for(var kx=0;kx<3;kx++){
    let w=W[kx].x*W[ky].y*W[kz].z; let n=nid(b.x+kx,b.y+ky,b.z+kz); t0+=w*tg[n]; t1+=w*tg[NN+n];
  }}}
  let raw=T+(t1-t0)+(t1-T)*condOf(m); if(gasOf(m)>0.5){ T=clamp(raw,min(T,t1),max(T,t1)); } else { T=raw; } // пар рядом с горячим не остывает; у остальных поток тепла через сетку не режем, иначе лава под водой не стынет
  T=clamp(T,-200.0,1700.0);
  let was=m; let q=turn(m,T,e,bond,phi,x,i); m=q.m; T=q.T; e=q.e; bond=q.bond; phi=q.phi;
  // удар молота рвёт сцепление
  if(U.tool==2u && pick[0].w>0.5){ if(shearOf(m)>0.0&&length(x-pick[0].xyz)<U.radius){ bond=0.0; } } // у жидкости здесь солёность, её молот не трогает
  if(m==DEAD){ pos[i]=vec4f(0.0,-50.0,0.0,f32(DEAD)); vel[i]=vec4f(0.0); let k=atomicAdd(&cnt[1],1u); if(k<MAXP){ atomicStore(&cnt[16u+k],i); } return; }
  if(m!=was){ atomicAdd(&react[turnAt(q.how)],tally(P.w,i*3u+U.frame*613u)); str[i*2u]=vec4f(0.0); str[i*2u+1u]=vec4f(0.0); pos[i].w=f32(m+extra); }
  vel[i].w=T; aff[i*3u].w=phi; aff[i*3u+1u].w=bond; aff[i*3u+2u].w=e;
}`;
