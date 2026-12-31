// Список кубиков: появление, число, показ на экране и склейка лишних
import { common, liveFn } from './common.js';
import { PACKED } from '../../config.js';
import { SPECKS } from '../grit.js';
import { LIVE, propsWGSL, turnAtWGSL } from '../../materials.js';

// Сначала занимаем освободившиеся места, потом конец списка
export const SPAWN = c => common(c) + propsWGSL() + `
@group(0) @binding(0) var<uniform> U:Par;
@group(0) @binding(1) var<storage,read> req:array<vec4f>;
@group(0) @binding(2) var<storage,read_write> pos:array<vec4f>;
@group(0) @binding(3) var<storage,read_write> vel:array<vec4f>;
@group(0) @binding(4) var<storage,read_write> aff:array<vec4f>;
@group(0) @binding(5) var<storage,read_write> str:array<vec4f>;
@group(0) @binding(6) var<storage,read> cnt:array<u32>;
@group(0) @binding(7) var<storage,read_write> dsp:array<vec4f>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid:vec3u){
  let i=gid.x; if(i>=U.nspawn){return;}
  let fr=min(cnt[1],MAXP); var s=0u;
  if(i<fr){ s=cnt[16u+fr-1u-i]; } else { s=cnt[0]+(i-fr); }
  if(s>=MAXP){return;}
  var a=req[i*2u]; let packed=a.w>=${PACKED}.0; if(packed){ a.w-=${PACKED}.0; } let m=matOf(a.w); pos[s]=a; vel[s]=req[i*2u+1u];
  aff[s*3u]=vec4f(0.0,0.0,0.0,1.0); aff[s*3u+1u]=vec4f(0.0,0.0,0.0,select(bondOf(m),1.0,packed)); aff[s*3u+2u]=vec4f(0.0);
  str[s*2u]=vec4f(0.0); str[s*2u+1u]=vec4f(0.0); dsp[s*2u+1u]=vec4f(a.xyz,-1.0);
}`;

// Итоговое число кубиков и готовые команды рисования
export const COMMIT = c => common(c) + `
@group(0) @binding(0) var<uniform> U:Par;
@group(0) @binding(1) var<storage,read_write> cnt:array<u32>;
@group(0) @binding(2) var<storage,read_write> args:array<u32>;
@compute @workgroup_size(1) fn main(){
  let fr=min(cnt[1],MAXP); let used=min(U.nspawn,fr);
  cnt[1]=fr-used; cnt[0]=min(MAXP,cnt[0]+U.nspawn-used);
  args[0]=(cnt[0]+63u)/64u; args[1]=1u; args[2]=1u;
  args[4]=18u; args[5]=cnt[0]; args[6]=0u; args[7]=0u; args[8]=0u;
  args[16]=${SPECKS * 6}u; args[17]=cnt[0]; args[18]=0u; args[19]=0u; // песчинки, см. grit.js
  args[9]=30u; args[10]=cnt[0]; args[11]=18u; args[12]=0u; args[13]=0u;
}`;

// Положение на экране: дрожь меньше волоса не показываем
export const SHOW = c => common(c) + liveFn + propsWGSL() + turnAtWGSL + `
@group(0) @binding(0) var<uniform> U:Par;
@group(0) @binding(1) var<storage,read> pos:array<vec4f>;
@group(0) @binding(2) var<storage,read> vel:array<vec4f>;
@group(0) @binding(3) var<storage,read> aff:array<vec4f>;
@group(0) @binding(4) var<storage,read> cnt:array<u32>;
@group(0) @binding(5) var<storage,read_write> dsp:array<vec4f>;
@group(0) @binding(6) var<storage,read> B:array<Body>;
@group(0) @binding(7) var<storage,read_write> react:array<atomic<i32>>;
@group(0) @binding(8) var<storage,read> elec:array<u32>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g:vec3u){
  let i=g.x; if(i>=cnt[0]){return;} let P=pos[i]; let m=matOf(P.w);
  if(u32(P.w+0.5)<DEAD&&!live(P.xyz)){ dsp[i*2u]=vec4f(P.xyz,dsp[i*2u].w); dsp[i*2u+1u]=P; return; } // за краем окна всё замерло
  // чего касается шар (он всегда предмет номер 0): лава, сыпучее, вода
  if(u32(P.w+0.5)<DEAD&&B[0].p.w>0.0&&gasOf(m)<0.5){
    let burn=burnsOf(m)>0.5; let wet=shearOf(m)<=0.0;
    if(length(P.xyz-B[0].p.xyz)<B[0].e.x+select(2.0,0.6,burn||wet)){ let k=tally(P.w,i*5u+U.frame*977u); if(burn){ atomicAdd(&react[12],k); } else if(wet){ atomicAdd(&react[14],k); } else { atomicAdd(&react[13],k); } }
  }
  // сколько вещества собралось в отмеченных местах: пар под колпаком, груз на плите. Место k пишет в предмет k+1
  if(u32(P.w+0.5)<DEAD){ for(var z=0u;z<3u;z++){ let a=U.zone[z*2u]; if(a.w<0.5||any(P.xyz<a.xyz)||any(P.xyz>U.zone[z*2u+1u].xyz)){continue;}
    let r=z*16u+28u; if(m==STEAM){ atomicAdd(&react[r],tally(P.w,i*5u+U.frame*977u)); } else if(gasOf(m)<0.5){ atomicAdd(&react[r+1u],i32(rhoOf(m)*numOf(P.w)*100.0)); if(shearOf(m)<=0.0){ atomicAdd(&react[r+2u],tally(P.w,i*5u+U.frame*977u)); } } if(vel[i].w>230.0){ atomicAdd(&react[r+3u],tally(P.w,i*5u+U.frame*977u)); }
  } }
  // что слышно: каждый четвёртый кубик по очереди. Текущая вода, лава, пар, горящее, сыпучее на ходу: сколько и где. Места 4..8
  if(u32(P.w+0.5)<DEAD&&((i+U.frame)&3u)==0u){
    let sp=length(vel[i].xyz)/S; let T=vel[i].w; var k=4u; var w=clamp((sp-0.9)*0.3,0.0,1.2);
    if(m==STEAM){ k=2u; w=1.0; } else if((fuelOf(m)>0.0&&T>fuelOf(m))||(m==SMOKE&&T>480.0)){ k=3u; w=1.0; } else if(m==SMOKE){ w=0.0; } else if(burnsOf(m)>0.5){ k=1u; w=0.35+min(sp*0.4,1.2); } else if(shearOf(m)<=0.0){ k=0u; w=clamp((sp-0.7)*0.35,0.0,1.5); }
    let q=i32(w*numOf(P.w)*4.0+select(0.5,0.999*hash(i*11u+U.frame*389u),numOf(P.w)<0.95)); if(q>0){ let r=76u+k*16u; atomicAdd(&react[r],q); atomicAdd(&react[r+1u],i32(P.x*f32(q))); atomicAdd(&react[r+2u],i32(P.y*f32(q))); atomicAdd(&react[r+3u],i32(P.z*f32(q))); }
  }
  let was=dsp[i*2u+1u]; if(u32(P.w+0.5)>=DEAD){ dsp[i*2u]=vec4f(P.xyz,0.0); dsp[i*2u+1u]=P; return; }
  let e=P.xyz-was.xyz; let L=length(e); var now=was.xyz; let fresh=L>4.0||was.w>8000.0||was.w<-0.5;
  if(fresh){ now=P.xyz; } else { now+=e*smoothstep(0.10,0.42,L); }
  var x=0.0; if(foamOf(m)>0.5){ let sp=length(vel[i].xyz); x=clamp((sp-22.0)/70.0,0.0,0.75)*step(aff[i*3u].w,0.92); if(!fresh&&dsp[i*2u].w<0.8){ x=mix(dsp[i*2u].w,x,0.12); } if(m==BRINE){ let q=vec3i(round(P.xyz)); if((elec[nid(q.x,q.y,q.z)]&255u)>0u){ x=0.9; atomicAdd(&react[turnAt(${LIVE}u)],1); } } } // 0.9 вместо пены: вода под током
  if(m==METAL){ let q=vec3i(round(P.xyz)); x=select(0.0,1.0,(elec[nid(q.x,q.y,q.z)]&255u)>0u); } // металл под током
  if(lifeOf(m)>0.0){ x=aff[i*3u+2u].w; }
  dsp[i*2u]=vec4f(select(was.xyz,now,fresh),x); dsp[i*2u+1u]=vec4f(now,P.w);
}`;

// Склейка. Группа берёт блок 4x4x4 клетки и в каждой клетке собирает одинаковые кубики в один крупный.
// Масса, импульс, тепло и центр сохраняются. U.first: 0 = только скрытые в глубине, 1 = любые в покое, 2 = почти любые.
// U.radius: 1 = собираем только песчинки, и не больше чем в обычный кубик. Размеры в сумме считаем десятыми
export const GROUP = c => common(c) + propsWGSL() + `
@group(0) @binding(0) var<uniform> U:Par;
@group(0) @binding(1) var<storage,read_write> pos:array<vec4f>;
@group(0) @binding(2) var<storage,read_write> vel:array<vec4f>;
@group(0) @binding(3) var<storage,read_write> aff:array<vec4f>;
@group(0) @binding(4) var<storage,read> gv:array<vec4f>;
@group(0) @binding(5) var<storage,read_write> cnt:array<atomic<u32>>;
@group(0) @binding(6) var<storage,read> blk:array<u32>;
@group(0) @binding(7) var<storage,read> idx:array<u32>;
var<workgroup> kind:array<atomic<u32>,64>;
var<workgroup> room:array<atomic<u32>,64>;
var<workgroup> lead:array<atomic<u32>,64>;
var<workgroup> sum:array<atomic<i32>,640>; // на клетку: размер, штук, x, y, z, vx, vy, vz, T, сжатие
fn full(x:i32,y:i32,z:i32)->bool{ if(x<0||y<0||z<0||x>=NX||y>=NY||z>=NZ){return false;} var w=gv[nid(x,y,z)].w; if(w>=HEAVY){ w-=HEAVY; } return w<0.0||w>0.72; }
fn cellOf(x:vec3f,o:vec3i)->i32{ let q=vec3i(floor(x))-o; if(any(q<vec3i(0))||any(q>vec3i(3))){return -1;} return q.x+4*(q.y+4*q.z); }
fn fits(i:u32)->bool{
  let P=pos[i]; if(u32(P.w+0.5)>=DEAD){return false;} let m=matOf(P.w); if(gasOf(m)>0.5){return false;}
  if(numOf(P.w)>select(4.5,0.95,U.radius>0.5)){return false;} let sp=length(vel[i].xyz); let ph=aff[i*3u].w;
  if(U.first<2u){ if(sp>select(0.7,2.6,shearOf(m)<=0.0)||ph<0.9){return false;} } else if(sp>14.0||ph<0.7){return false;}
  if(U.first==0u){ let q=vec3i(round(P.xyz)); let h=select(2,1,U.radius>0.5); return full(q.x+h,q.y,q.z)&&full(q.x-h,q.y,q.z)&&full(q.x,q.y+h,q.z)&&full(q.x,q.y-h,q.z)&&full(q.x,q.y,q.z+h)&&full(q.x,q.y,q.z-h); }
  return true;
}
@compute @workgroup_size(64) fn main(@builtin(workgroup_id) wid:vec3u,@builtin(local_invocation_index) li:u32){
  let bl=blk[QA+wid.x]; let st=blk[QS+bl]; let ct=min(blk[QS+bl+1u]-st,2048u); let q=i32(bl);
  let o=vec3i(q%QX,(q/QX)%QY,q/(QX*QY))*4; var ok=0u; var inn=0u;
  atomicStore(&kind[li],99u); atomicStore(&lead[li],0xffffffffu);
  workgroupBarrier();
  for(var j=li;j<ct;j+=64u){ let i=idx[st+j]; let c=cellOf(pos[i].xyz,o); if(c<0){continue;}
    if(hash(bl*64u+u32(c)+U.frame*7919u)>U.power){continue;} // за раз трогаем только часть клеток, чтобы не склеить лишнего
    if(fits(i)){ ok|=1u<<(j/64u); atomicMin(&kind[c],matOf(pos[i].w)); } }
  workgroupBarrier();
  for(var j=li;j<ct;j+=64u){ if(((ok>>(j/64u))&1u)==0u){continue;}
    let i=idx[st+j]; let P=pos[i]; let c=cellOf(P.xyz,o); if(matOf(P.w)!=atomicLoad(&kind[c])){continue;}
    let k=u32(numOf(P.w)*10.0+0.5); if(atomicAdd(&room[c],k)+k>select(80u,10u,U.radius>0.5)){continue;}
    inn|=1u<<(j/64u); atomicMin(&lead[c],i); let V=vel[i]; let f=f32(k)*0.1; let d=(P.xyz-vec3f(o))*f; let s=c*10;
    atomicAdd(&sum[s],i32(k)); atomicAdd(&sum[s+1],1); atomicAdd(&sum[s+2],i32(d.x*1e4)); atomicAdd(&sum[s+3],i32(d.y*1e4)); atomicAdd(&sum[s+4],i32(d.z*1e4));
    atomicAdd(&sum[s+5],i32(V.x*f*1e4)); atomicAdd(&sum[s+6],i32(V.y*f*1e4)); atomicAdd(&sum[s+7],i32(V.z*f*1e4)); atomicAdd(&sum[s+8],i32(V.w*f*1e3)); atomicAdd(&sum[s+9],i32(aff[i*3u].w*f*1e4));
  }
  workgroupBarrier();
  for(var j=li;j<ct;j+=64u){ if(((inn>>(j/64u))&1u)==0u){continue;}
    let i=idx[st+j]; let c=cellOf(pos[i].xyz,o); let s=c*10; if(atomicLoad(&sum[s+1])<2){continue;}
    if(i==atomicLoad(&lead[c])){
      let t=u32(atomicLoad(&sum[s])); let n=f32(t)*0.1; let m=atomicLoad(&kind[c]);
      let x=vec3f(f32(atomicLoad(&sum[s+2])),f32(atomicLoad(&sum[s+3])),f32(atomicLoad(&sum[s+4])))/(1e4*n)+vec3f(o);
      vel[i]=vec4f(f32(atomicLoad(&sum[s+5]))/1e4,f32(atomicLoad(&sum[s+6]))/1e4,f32(atomicLoad(&sum[s+7]))/1e4,f32(atomicLoad(&sum[s+8]))/1e3)/n;
      aff[i*3u].w=f32(atomicLoad(&sum[s+9]))/(1e4*n); pos[i]=vec4f(x,f32(m+16u*select(t+7u,t/10u-1u,t%10u==0u)));
    } else { pos[i]=vec4f(0.0,-50.0,0.0,f32(DEAD)); vel[i]=vec4f(0.0); let k=atomicAdd(&cnt[1],1u); if(k<MAXP){ atomicStore(&cnt[16u+k],i); } }
  }
}`;
