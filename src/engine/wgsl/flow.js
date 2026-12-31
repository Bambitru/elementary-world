// Движение веществ, метод MLS-MPM: кубики отдают массу и импульс сетке, сетка считает силы, кубики забирают скорость обратно
import { common, bodyFns, liveFn } from './common.js';
import { windFn } from './air.js';
import { propsWGSL } from '../../materials.js';
import { P as INK } from '../../world/paint.js';

// Группа берёт один блок и копит вклад в местной памяти 9x9x9 узлов, а в общую сетку пишет один раз на узел.
// Улетевшие дальше окна кубики пишут напрямую
export const P2G = c => common(c) + liveFn + propsWGSL() + `
@group(0) @binding(0) var<uniform> U:Par;
@group(0) @binding(1) var<storage,read> pos:array<vec4f>;
@group(0) @binding(2) var<storage,read> vel:array<vec4f>;
@group(0) @binding(3) var<storage,read> aff:array<vec4f>;
@group(0) @binding(4) var<storage,read> str:array<vec4f>;
@group(0) @binding(5) var<storage,read_write> grid:array<atomic<i32>>;
@group(0) @binding(6) var<storage,read> blk:array<u32>;
@group(0) @binding(7) var<storage,read> idx:array<u32>;
var<workgroup> L:array<atomic<i32>,3645>;
@compute @workgroup_size(64) fn main(@builtin(workgroup_id) wid:vec3u,@builtin(local_invocation_index) li:u32){
  let bl=blk[QA+wid.x]; let st=blk[QS+bl]; let ct=blk[QS+bl+1u]-st; let q=i32(bl);
  let o=vec3i(q%QX,(q/QX)%QY,q/(QX*QY))*4-2;
  for(var j=li;j<ct;j+=64u){
    let i=idx[st+j]; let P=pos[i]; if(u32(P.w+0.5)>=DEAD){continue;} let m=matOf(P.w); let VP=V0*numOf(P.w);
    let x=P.xyz; var v=vel[i].xyz;
    var c0=aff[i*3u]; var c1=aff[i*3u+1u]; var c2=aff[i*3u+2u];
    var s0=str[i*2u]; var s1=str[i*2u+1u]; if(!live(x)){ v=vec3f(0.0); c0=vec4f(0.0,0.0,0.0,c0.w); c1=vec4f(0.0,0.0,0.0,c1.w); c2=vec4f(0.0); } // замершая кромка
    let rho=rhoOf(m); let mass=rho*VP;
    let vi=viscOf(m); if(vi>0.0){ let nu=S*S*vi; s0=vec4f(2.0*nu*vec3f(c0.x,c1.y,c2.z),0.0); s1=vec4f(nu*vec3f(c0.y+c1.x,c0.z+c2.x,c1.z+c2.y),0.0); }
    if(live(x)){ v.y-=U.g*gravOf(m)*U.dt; }
    let phi=c0.w;
    // давление: только сжатие, а у сцепленных материалов ещё и небольшое растяжение
    let ten=select(cohOf(m)*c1.w,U.sand.y,m==SAND&&U.sand.x>0.0)*0.5;
    let pr=U.K*rho*clamp(phi-restOf(m),-ten,1.2);
    let k=U.dt*4.0*VP/clamp(phi,0.6,3.0);
    // A = m*C - dt*4*V*sigma, sigma = -p*I + s
    var r0=mass*c0.xyz+k*vec3f(pr-s0.x,-s1.x,-s1.y);
    var r1=mass*c1.xyz+k*vec3f(-s1.x,pr-s0.y,-s1.z);
    var r2=mass*c2.xyz+k*vec3f(-s1.y,-s1.z,pr-s0.z);
    let lim=mass*0.45/U.dt;
    r0=clamp(r0,vec3f(-lim),vec3f(lim)); r1=clamp(r1,vec3f(-lim),vec3f(lim)); r2=clamp(r2,vec3f(-lim),vec3f(lim));
    let b=vec3i(floor(x-0.5)); let fx=x-vec3f(b);
    var W=array<vec3f,3>(0.5*(1.5-fx)*(1.5-fx),0.75-(fx-1.0)*(fx-1.0),0.5*(fx-0.5)*(fx-0.5));
    let mv=mass*v; let lb=b-o; let near=all(lb>=vec3i(0))&&all(lb<=vec3i(6));
    for(var kz=0;kz<3;kz++){ for(var ky=0;ky<3;ky++){ let wyz=W[ky].y*W[kz].z; for(var kx=0;kx<3;kx++){
      let w=W[kx].x*wyz; let d=vec3f(f32(kx),f32(ky),f32(kz))-fx;
      let h=w*(mv+vec3f(dot(r0,d),dot(r1,d),dot(r2,d)));
      let im=i32(w*mass*SM); let ih=vec3i(h*SP); let iv=i32(w*VP*SM);
      if(near){
        let n=((lb.x+kx)+9*((lb.y+ky)+9*(lb.z+kz)))*5;
        atomicAdd(&L[n],im); atomicAdd(&L[n+1],ih.x); atomicAdd(&L[n+2],ih.y); atomicAdd(&L[n+3],ih.z); atomicAdd(&L[n+4],iv);
      } else {
        let n=nid(b.x+kx,b.y+ky,b.z+kz)*5;
        atomicAdd(&grid[n],im); atomicAdd(&grid[n+1],ih.x); atomicAdd(&grid[n+2],ih.y); atomicAdd(&grid[n+3],ih.z); atomicAdd(&grid[n+4],iv);
      }
    }}}
  }
  workgroupBarrier();
  for(var n=i32(li);n<729;n+=64){
    let iv=atomicLoad(&L[n*5+4]); if(iv==0){continue;}
    let e=o+vec3i(n%9,(n/9)%9,n/81); let t=nid(e.x,e.y,e.z)*5;
    atomicAdd(&grid[t],atomicLoad(&L[n*5])); atomicAdd(&grid[t+1],atomicLoad(&L[n*5+1])); atomicAdd(&grid[t+2],atomicLoad(&L[n*5+2]));
    atomicAdd(&grid[t+3],atomicLoad(&L[n*5+3])); atomicAdd(&grid[t+4],iv);
  }
}`;

// Сколько места вокруг узла занимает предмет: по этому поправляем плотность у его стенок
const roomFn = `
fn bodyRoom(b:u32,d:vec3f,room:ptr<function,f32>){
  var k=0.0; let iq=qinv(B[b].q);
  for(var i=0u;i<8u;i++){ let e=d+(vec3f(f32(i&1u),f32((i>>1u)&1u),f32(i>>2u))*2.0-1.0)*0.41;
    if(B[b].e.w>0.5){ if(length(e)<B[b].e.x){k+=0.125;} } else if(occ(b,qrot(iq,e))){ k+=0.125; } }
  *room=max(0.0,*room-k);
}
`;
// Процессор узнаёт о силах на 1–4 шага позже, чем они посчитаны, а вода жёсткая: шар раскачался бы до прыжков.
// Поэтому перед шагом сами доводим предметы туда, где они окажутся, когда процессор всё учтёт. ring хранит силы последних шагов
export const CATCHUP = c => common(c) + `
@group(0) @binding(0) var<uniform> U:Par;
@group(0) @binding(1) var<storage,read_write> B:array<Body>;
@group(0) @binding(2) var<storage,read_write> ring:array<i32>;
struct Gain { v:vec3f, w:vec3f } // на сколько изменил скорость и вращение шаг, который был k шагов назад
fn gain(b:u32,k:u32)->Gain{
  let s=(b*RING+(U.frame+RING-k)%RING)*8u; let add=f32(ring[s+6u])/(SQ*f32(SUB)); if(add<=0.01){ return Gain(vec3f(0.0),vec3f(0.0)); } let r=B[b].e.x; let I=select(4.0*r*r/6.0,0.4*r*r,B[b].e.w>0.5); let q=1.0/(SQ*(B[b].v.w+0.8*add));
  return Gain(vec3f(f32(ring[s]),f32(ring[s+1u]),f32(ring[s+2u]))*q,vec3f(f32(ring[s+3u]),f32(ring[s+4u]),f32(ring[s+5u]))*10.0*q/I);
}
@compute @workgroup_size(16) fn main(@builtin(global_invocation_id) g:vec3u){
  let b=g.x; if(b>=MAXB){return;} let step=U.dt*f32(SUB);
  if(b<U.nb&&B[b].p.w>0.0){
    var v=vec3f(0.0); var w=vec3f(0.0); var dx=vec3f(0.0); for(var k=min(U.late.x,RING-1u);k>0u;k--){ let g=gain(b,k); v+=g.v; w+=g.w; dx+=v*step; }
    v-=B[b].gv.xyz; w-=B[b].gw.xyz; dx-=B[b].gv.xyz*step*0.5*f32(U.late.x+1u); // без того, что процессор уже добавил наугад
    B[b].p=vec4f(B[b].p.xyz+dx,B[b].p.w); B[b].v=vec4f(B[b].v.xyz+v,B[b].v.w); B[b].w=vec4f(B[b].w.xyz+w,B[b].w.w);
  }
  let n=(b*RING+U.frame%RING)*8u; for(var i=0u;i<8u;i++){ ring[n+i]=0; }
}`;

// Узлы сетки: силы инструментов, упор в предметы (и ответный толчок им), неподвижная земля
export const GRID = c => common(c) + `
@group(0) @binding(0) var<uniform> U:Par;
@group(0) @binding(1) var<storage,read> grid:array<i32>;
@group(0) @binding(2) var<storage,read> stat:array<u32>;
@group(0) @binding(3) var<storage,read> B:array<Body>;
@group(0) @binding(4) var<storage,read_write> react:array<atomic<i32>>;
@group(0) @binding(5) var<storage,read> pick:array<vec4f>;
@group(0) @binding(6) var<storage,read_write> gv:array<vec4f>;
@group(0) @binding(7) var<storage,read_write> ring:array<atomic<i32>>;
// SKIN: какую долю скорости вдоль стенки жидкость отдаёт за подшаг, о землю и о предмет. GLIDE: шар всего в три клетки радиусом, и на такой сетке вода забирает у него ход вчетверо быстрее настоящей.
// Поэтому вбок шару достаётся только эта доля толчка: он скользит по инерции, а течение всё равно разгоняет его до своей скорости. Вверх вода толкает в полную силу
// LIFT: на грубой сетке вода подходит к стенкам ближе, чем должна, и предмет вытесняет меньше, чем занимает: без поправки лёд и бочка медленно тонули. Подобрано так, чтобы осадка сошлась с законом Архимеда
const SKIN=0.002; const SKINB=0.008; const GLIDE=0.3; const LIFT=1.4;
` + bodyFns + roomFn + windFn + `
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid:vec3u,@builtin(num_workgroups) nw:vec3u){
  let ni=gid.x+gid.y*nw.x*64u; if(ni>=u32(NN)){return;}
  let n=i32(ni); let g=n*5;
  let m=f32(grid[g])/SM; if(m<0.00002){ gv[n]=vec4f(0.0); return; }
  let ip=vec3i(n%NX,(n/NX)%NY,n/(NX*NY)); let x=vec3f(ip);
  var v=vec3f(f32(grid[g+1]),f32(grid[g+2]),f32(grid[g+3]))/(SP*m);
  // инструменты действуют на вещество рядом с точкой под курсором
  if(U.tool>0u && pick[0].w>0.5){
    let d=x-pick[0].xyz; let r=length(d); let k=1.0-smoothstep(U.radius*0.35,U.radius,r);
    if(k>0.0){
      if(U.tool==1u){ v=mix(v,U.tdir.xyz,k*0.35); }                              // рука гребёт
      if(U.tool==2u && U.first==1u){ v+=normalize(d+vec3f(0.0,1.2,0.0))*k*U.power; }  // молот
    }
  }
  if(U.blast.w>0.0 && U.first==1u){ let d=x-U.blast.xyz; let R=f32(U.late.y); let k=1.0-smoothstep(R*0.35,R,length(d)); if(k>0.0){ v+=normalize(d+vec3f(0.0,1.0,0.0))*k*U.blast.w; } }
  var vol=f32(grid[g+4])/SM; if(U.late.z>0u){ v=wind(x,v,m/max(vol,0.00001),vol); } let s=stat[n]; var room=1.0-f32((s>>16u)&255u)/255.0;
  // Сухое трение, доля от силы прижима, бывает у сыпучего и густого. Жидкость трения покоя не знает: она лишь слегка тянет за собой, тем сильнее, чем быстрее скользит (SKIN).
  // С сухим трением плывущий шар вставал бы как в песке, а лужа застывала бы с уклоном
  let mean=m/max(f32(grid[g+4])/SM,0.00001); let dry=(mean>1.25&&mean<4.0)||(mean>0.4&&mean<0.7); /* жидкий металл тяжёлый, но скользкий */ let rub=select(0.0,0.35,dry); let skin=select(SKIN,0.0,dry); let skinb=select(SKINB,0.0,dry);
  // большие предметы: вещество упирается в них, а они получают ответный толчок
  for(var b=0u;b<U.nb;b++){
    let bp=B[b].p; if(bp.w<=0.0){continue;}
    let ctr=bp.xyz+B[b].v.xyz*U.sub; let d=x-ctr;
    if(any(abs(d)>vec3f(bp.w))){continue;}
    bodyRoom(b,d,&room); // и для узлов снаружи у самой стенки, иначе предмет вытесняет меньше, чем занимает
    let paddle=B[b].v.w>1e8; let hold=select(rub,0.35,paddle); let slip=select(skinb,0.0,paddle); // лопасти, ворота и поршни с бортиками: вода за них цепляется и крутит колесо
    let ty=B[b].e.w; let vb=B[b].v.xyz+cross(B[b].w.xyz,d); let old=v; let vr=v-vb;
    if(ty>0.5){
      let r=length(d); if(r>=B[b].e.x){continue;}
      if(r<B[b].e.x-1.6){ v=vb; }
      else { let nrm=d/max(r,0.001); let vn=dot(vr,nrm); if(vn<0.0){ let vt=vr-vn*nrm; let lt=length(vt); v=vb+vt*max(0.0,1.0-slip+hold*vn/max(lt,0.0001)); } }
    } else {
      let iq=qinv(B[b].q); let l=qrot(iq,d); if(!occ(b,l)){continue;}
      let q=bnormal(b,l);
      if(dot(q,q)<0.01){ v=vb; }
      else {
        var u=qrot(iq,vr); var push=0.0;
        for(var a=0;a<3;a++){ if(q[a]*u[a]<0.0){ push+=abs(u[a]); u[a]=0.0; } }
        let lt=length(u); u*=max(0.0,1.0-slip*step(0.0001,push)-hold*push/max(lt,0.0001)); v=vb+qrot(B[b].q,u);
      }
    }
    var J=(old-v)*m; if(!dry&&!paddle){ J.y*=LIFT; } let L=cross(d,J); let r=b*16u; if(ty>0.5&&!dry){ J.x*=GLIDE; J.z*=GLIDE; }
    atomicAdd(&react[r],i32(J.x*SQ)); atomicAdd(&react[r+1u],i32(J.y*SQ)); atomicAdd(&react[r+2u],i32(J.z*SQ));
    atomicAdd(&react[r+3u],i32(L.x*SQ*0.1)); atomicAdd(&react[r+4u],i32(L.y*SQ*0.1)); atomicAdd(&react[r+5u],i32(L.z*SQ*0.1));
    atomicAdd(&react[r+6u],i32(m*SQ)); let h=(b*RING+U.frame%RING)*8u;
    atomicAdd(&ring[h],i32(J.x*SQ)); atomicAdd(&ring[h+1u],i32(J.y*SQ)); atomicAdd(&ring[h+2u],i32(J.z*SQ)); atomicAdd(&ring[h+3u],i32(L.x*SQ*0.1)); atomicAdd(&ring[h+4u],i32(L.y*SQ*0.1)); atomicAdd(&ring[h+5u],i32(L.z*SQ*0.1)); atomicAdd(&ring[h+6u],i32(m*SQ));
  }
  // неподвижная земля
  if((s&64u)!=0u){
    let nn=vec3f(f32(s&3u),f32((s>>2u)&3u),f32((s>>4u)&3u))-1.0;
    if(dot(nn,nn)<0.5){ v=vec3f(0.0); }
    else {
      var push=0.0; for(var a=0;a<3;a++){ if(nn[a]*v[a]<0.0){ push+=abs(v[a]); v[a]=0.0; } }
      let lt=length(v); v*=max(0.0,1.0-skin*step(0.0001,push)-select(0.0,select(0.85,0.06,(s&256u)!=0u),dry)*push/max(lt,0.0001));
    }
  }
  if(room>0.1){ vol/=room; } else { vol=-1.0; }
  let vm=0.55/U.dt; v=clamp(v,vec3f(-vm),vec3f(vm));
  if(vol>=0.0&&m/max(f32(grid[g+4])/SM,0.00001)>0.35){ vol+=HEAVY; } // узел, где есть что-то тяжелее газа
  gv[n]=vec4f(v,vol);
}`;

// Сетка -> кубики: скорость, напряжение, трение, шаг со столкновениями
export const G2P = c => common(c) + liveFn + propsWGSL() + `
const LAKE=${INK.WATER}u;
@group(0) @binding(0) var<uniform> U:Par;
@group(0) @binding(1) var<storage,read_write> pos:array<vec4f>;
@group(0) @binding(2) var<storage,read_write> vel:array<vec4f>;
@group(0) @binding(3) var<storage,read_write> aff:array<vec4f>;
@group(0) @binding(4) var<storage,read_write> str:array<vec4f>;
@group(0) @binding(5) var<storage,read> gv:array<vec4f>;
@group(0) @binding(6) var<storage,read> stat:array<u32>;
@group(0) @binding(7) var<storage,read> B:array<Body>;
@group(0) @binding(8) var<storage,read_write> cnt:array<atomic<u32>>;
` + bodyFns + `
fn gone(i:u32){ pos[i]=vec4f(0.0,-50.0,0.0,f32(DEAD)); vel[i]=vec4f(0.0); let k=atomicAdd(&cnt[1],1u); if(k<MAXP){ atomicStore(&cnt[16u+k],i); } }
fn kindAt(p:vec3f)->u32{ let b=vec3i(floor(p/S)); if(any(b<vec3i(0))||b.x>=BX||b.y>=BY||b.z>=BZ){return 0u;} return stat[NN+b.x+BX*(b.y+BY*b.z)]; }
fn solid(p:vec3f)->bool{ return kindAt(p)!=0u; }
fn drown(i:u32,m:u32,w:f32,x:vec3f)->bool{ // озеро принимает воду и песок, лава в нём шипит и парит, лёд, щепки и масло остаются на поверхности
  if(rhoOf(m)<0.97){return false;} if(burnsOf(m)>0.5&&hash(i*31u+U.frame)<0.4){ pos[i]=vec4f(x+vec3f(0.0,0.3,0.0),w-f32(m)+f32(STEAM)); vel[i]=vec4f(0.0,2.5*S,0.0,160.0); aff[i*3u]=vec4f(0.0,0.0,0.0,1.0); aff[i*3u+1u]=vec4f(0.0); aff[i*3u+2u]=vec4f(0.0); return true; }
  gone(i); return true;
}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid:vec3u){
  let i=gid.x; if(i>=atomicLoad(&cnt[0])){return;}
  let P=pos[i]; if(u32(P.w+0.5)>=DEAD){return;} if(!live(P.xyz)){ if(U.org.w<0.5){ gone(i); } return; } let m=matOf(P.w); let big=pow(numOf(P.w),0.3333);
  let x=P.xyz; let T=vel[i].w; let old0=aff[i*3u]; let bond0=aff[i*3u+1u].w; let extra=aff[i*3u+2u].w;
  let b=vec3i(floor(x-0.5)); let fx=x-vec3f(b);
  let w0=0.5*(1.5-fx)*(1.5-fx); let w1=0.75-(fx-1.0)*(fx-1.0); let w2=0.5*(fx-0.5)*(fx-0.5);
  var W=array<vec3f,3>(w0,w1,w2);
  var v=vec3f(0.0); var r0=vec3f(0.0); var r1=vec3f(0.0); var r2=vec3f(0.0); var den=0.0; var free=0.0; var thick=0.0;
  for(var kz=0;kz<3;kz++){ for(var ky=0;ky<3;ky++){ let wyz=W[ky].y*W[kz].z; for(var kx=0;kx<3;kx++){
    let w=W[kx].x*wyz; let d=vec3f(f32(kx),f32(ky),f32(kz))-fx;
    let g=gv[nid(b.x+kx,b.y+ky,b.z+kz)]; let q=g.xyz*w; v+=q; r0+=q.x*d; r1+=q.y*d; r2+=q.z*d;
    if(g.w>=HEAVY){ den+=(g.w-HEAVY)*w; free+=w; thick+=w; } else if(g.w>=0.0){ den+=g.w*w; free+=w; }
  }}}
  r0*=4.0; r1*=4.0; r2*=4.0; den/=max(free,0.2);
  let dt=U.dt; let grit=m==SAND&&U.sand.x>0.0;
  if(grit){ // свой песок: в воздухе каждая песчинка летит сама, а не вместе с соседями по узлу, и от удара разлетается
    let own=vel[i].xyz-vec3f(0.0,U.g*dt,0.0); let thin=1.0-smoothstep(0.10,0.42,den); let hit=max(0.0,v.y-own.y)/S; let a=thin*U.sand.z; v=mix(v,own,a); r0*=1.0-a; r1*=1.0-a; r2*=1.0-a;
    if(hit>0.6&&den<0.75){ v+=(vec3f(hash(i*3u+U.frame*31u),0.35*hash(i*5u+U.frame*37u)+0.5,hash(i*7u+U.frame*41u))-0.5)*min(hit,5.0)*S*U.grit.x; }
    v*=1.0-min(0.5,dt*U.sand.w*thin); if(U.sand.w>1.0){ v+=(vec3f(hash(i*11u+U.frame/9u),0.5,hash(i*13u+U.frame/9u))-0.5)*dt*S*22.0*thin; } // лёгкий ещё и кружит
  }
  let tr=r0.x+r1.y+r2.z; let rho=rhoOf(m);
  var phi:f32; var bond=bond0;
  var s0=str[i*2u]; var s1=str[i*2u+1u]; let sink=vec3f(0.0,s0.w,0.0); // тонет или всплывает в жидкости, см. sink.js
  let G=shearOf(m)*U.K*rho; let gas=gasOf(m)>0.5; let per=thickPer(m);
  if(G>0.0){
    // сыпучее и твёрдое: сжатие копим по самой частице, иначе у края кучи пропадает трение
    phi=old0.w*(1.0-dt*tr); phi=clamp(max(phi,den),0.05,2.5);
    if(den<0.25){ phi=min(phi,1.0); bond=min(bond,0.0); }
    if(grit&&den>0.35){ phi=max(phi,0.999); } // разошлись и снова сошлись: песчинки упираются сразу. Иначе поверхность кучи без трения, и песок течёт как вода
    let dg=vec3f(r0.x,r1.y,r2.z)-tr/3.0; let do3=0.5*vec3f(r0.y+r1.x,r0.z+r2.x,r1.z+r2.y);
    let w=0.5*vec3f(r0.y-r1.x,r0.z-r2.x,r1.z-r2.y);
    // поворот накопленного напряжения вместе с веществом
    let M00=w.x*s1.x+w.y*s1.y; let M11=-w.x*s1.x+w.z*s1.z; let M22=-w.y*s1.y-w.z*s1.z;
    let M01=w.x*s0.y+w.y*s1.z; let M10=-w.x*s0.x+w.z*s1.y;
    let M02=w.x*s1.z+w.y*s0.z; let M20=-w.y*s0.x-w.z*s1.x;
    let M12=-w.x*s1.y+w.z*s0.z; let M21=-w.y*s1.x-w.z*s0.y;
    var a=s0.xyz+dt*(2.0*G*dg+2.0*vec3f(M00,M11,M22));
    var o=s1.xyz+dt*(2.0*G*do3+vec3f(M01+M10,M02+M20,M12+M21));
    let pr=U.K*rho*max(phi-1.0,0.0);
    var Y=cohOf(m)*bond*U.K*rho+muOf(m)*pr; if(grit){ Y=U.sand.y*smoothstep(0.3,0.7,den)*U.K*rho+U.sand.x*mix(1.0,U.grit.w,smoothstep(0.25,1.2,length(v)/S))*pr; } // стронуть песок труднее, чем вести
    if(per>0.0){
      // чем холоднее лава, тем дольше она помнит форму
      let tau=0.012*exp(clamp((thickAt(m)-T)/per,0.0,6.0)); let k=exp(-dt/tau); a*=k; o*=k; Y=0.5*U.K*rho;
    }
    let j=sqrt(0.5*dot(a,a)+dot(o,o));
    if(j>Y){ let k=Y/max(j,0.00001); a*=k; o*=k; if(bond>0.0 && per<=0.0 && j>Y*1.05){ bond=max(0.0,bond-dt*14.0); } }
    s0=vec4f(a,0.0); s1=vec4f(o,0.0);
  } else {
    phi=max(den,0.02)*(1.0-dt*tr); s0=vec4f(0.0); s1=vec4f(0.0);
  }
  if(gas){ v*=1.0-dt*3.0; let h=hash(i*7u+U.frame/6u); let h2=hash(i*13u+U.frame/6u); v+=vec3f(h-0.5,0.0,h2-0.5)*dt*90.0; if(thick>0.25){ v.y=max(v.y,0.8*S); } } // пузырь сам всплывает сквозь воду, но не спеша: по дороге он забирает жар у лавы и отдаёт воде
  let sp=length(v);
  if(bond>0.0&&G>0.0&&cohOf(m)<0.05&&sp>0.3&&(U.late.w&2u)==0u){ bond=max(0.0,bond-dt*4.0); } // слежавшийся песок рыхлеет, как только его сдвинули: иначе ветер не возьмёт верхний слой
  // улёгшееся вещество успокаивается, чтобы в покое ничего не дрожало
  if(gas){}
  else if(G<=0.0){ if(den>0.7&&sp<1.6){ let q=1.0-sp/1.6; v*=1.0-0.07*q*q; } }
  else if(per>0.0){ if(den>0.6&&sp<0.5){ v*=0.86; } }
  else if(den>0.55&&phi>0.97&&sp<0.9&&abs(sink.y)<0.001){ let c=select(0.8,U.grit.y,grit); v*=c; r0*=c; r1*=c; r2*=c; } // то, что тонет, ещё не улеглось
  if(grit&&den>0.35){ let c=max(0.0,1.0-U.grit.z*U.g*dt*smoothstep(1.0,1.002,phi)/max(length(v),0.0001)); v*=c; r0*=c; r1*=c; r2*=c; } // сухое трение: придавленная песчинка останавливается совсем, а не ползёт всё медленнее
  // шаг со столкновениями о блоки земли по каждой оси отдельно
  let u=v+sink; var p=x+dt*u; let r=0.22*big;
  if(solid(x)){ p=x+vec3f(0.0,0.12,0.0); v=vec3f(0.0); }
  else {
    if(solid(vec3f(p.x+sign(v.x)*r,x.y,x.z))){ p.x=x.x; v.x=0.0; }
    if(solid(vec3f(p.x,p.y+sign(u.y)*r,x.z))){ p.y=x.y; v.y=0.0; if(gripOf(m)>0.5){ v.x*=0.94; v.z*=0.94; } }
    if(solid(vec3f(p.x,p.y,p.z+sign(v.z)*r))){ p.z=x.z; v.z=0.0; }
  }
  for(var k=0u;k<U.nb;k++){
    let bp=B[k].p; if(bp.w<=0.0){continue;}
    let ctr=bp.xyz+B[k].v.xyz*(U.sub+dt); let d=p-ctr; if(any(abs(d)>vec3f(bp.w))){continue;}
    var nrm=vec3f(0.0); var pen=0.0;
    if(B[k].e.w>0.5){ let q=length(d); pen=B[k].e.x+0.12*big-q; if(pen<=0.0){continue;} nrm=d/max(q,0.001); }
    else { let l=qrot(qinv(B[k].q),d); if(!occ(k,l)){continue;} let q=bexit(k,l); nrm=qrot(B[k].q,q.xyz); pen=q.w+0.02; }
    p+=nrm*min(pen,0.3); let vb=B[k].v.xyz+cross(B[k].w.xyz,d); let vn=dot(v-vb,nrm); if(vn<0.0){ v-=vn*nrm; }
  }
  if(U.org.w<0.5&&p.y>f32(NY)-2.7){ if(gas&&(U.late.w&1u)>0u){ gone(i); return; } /* на этапе с гейзером пар улетает в небо, иначе он остыл бы и залил остров дождём */ p.y=f32(NY)-2.7; v.y=min(v.y,0.0); }
  if(U.org.w>0.5&&!gas&&kindAt(vec3f(p.x,p.y-r-0.7,p.z))==LAKE&&drown(i,m,P.w,p)){ return; }
  if(U.org.w>0.5&&G<=0.0&&!gas&&den<0.5){ let a=min(min(p.x,p.z),min(f32(NX)-p.x,f32(NZ)-p.z))/S; if(a<2.6&&hash(i*19u+U.frame*7u)<(2.6-a)*0.02){ gone(i); return; } } // тонкая плёнка воды у края окна впитывается, а не обрывается по линейке
  if(!live(p)||!(p.y<1e5)){ gone(i); return; } // улетело с острова или утекло за край окна
  pos[i]=vec4f(p,P.w); vel[i]=vec4f(v,T);
  aff[i*3u]=vec4f(r0,phi); aff[i*3u+1u]=vec4f(r1,bond); aff[i*3u+2u]=vec4f(r2,extra);
  str[i*2u]=vec4f(s0.xyz,sink.y); str[i*2u+1u]=s1;
}`;
