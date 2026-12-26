// Электричество. Ток бежит по узлам сетки: у источника 255, у каждого следующего узла на единицу меньше. Соседа с большим числом нет,
// значит цепь разорвана, и число быстро падает. Работает только там, где ток нужен: на обычном этапе эти проходы не запускаются
import { common, bodyFns } from './common.js';
import { propsWGSL } from '../../materials.js';
import { wireWGSL } from '../../objects.js';
import { T } from '../../stages/blocks.js';
import { P } from '../../world/paint.js';

export const ACT = { VALUE: 255, WET: 256, FUEL: 512, WIRE: 1024, HEAD: 2048, SPARK: 4096 }; // младший байт: сколько тока; вода; горючее; железо и провод; источник; горючее, до которого достал ток
export const WIRES = [T.METAL, P.WIRE, P.BATTERY, P.COIL, P.WATER];
const REACH = .6, f1 = v => v.toFixed(3); // железный куб достаёт на треть блока вокруг себя: класть его точно в точку не нужно
const node = `let ni=gid.x+gid.y*nw.x*64u; if(ni>=u32(NN)){return;} let n=i32(ni);`;

// Новый шаг: оставляем только числа, заново ищем, что проводит, где источник. По числам прошлого шага считаем ток в отмеченных местах и в предметах
export const CHARGE = c => common(c) + `
@group(0) @binding(0) var<uniform> U:Par;
@group(0) @binding(1) var<storage,read_write> E:array<atomic<u32>>;
@group(0) @binding(2) var<storage,read> stat:array<u32>;
@group(0) @binding(3) var<storage,read> B:array<Body>;
@group(0) @binding(4) var<storage,read_write> react:array<atomic<i32>>;
` + bodyFns + wireWGSL() + `
fn lead(q:vec3i)->u32{ if(any(q<vec3i(0))||any(q>=vec3i(BX,BY,BZ))){return 0u;} let k=stat[NN+q.x+BX*(q.y+BY*q.z)]; if(k==${P.BATTERY}u){return ${ACT.WIRE | ACT.HEAD}u;} return select(0u,${ACT.WIRE}u,${WIRES.map(t => `k==${t}u`).join('||')}); }
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid:vec3u,@builtin(num_workgroups) nw:vec3u){
  ${node} let ip=vec3i(n%NX,(n/NX)%NY,n/(NX*NY)); let x=vec3f(ip); let v=atomicLoad(&E[n])&255u; var f=0u;
  let lo=vec3i(floor((x-0.01)/S)); let hi=vec3i(floor((x+0.01)/S)); // узел на грани блока принадлежит обоим соседям: провод проводит от края до края
  for(var i=0;i<8;i++){ let o=vec3<bool>((i&1)!=0,(i&2)!=0,(i&4)!=0); if(any(o&(lo==hi))){continue;} f|=lead(select(lo,hi,o)); }
  if(U.tool==5u&&length(x-U.tdir.xyz)<U.radius){ f|=${ACT.HEAD}u; }
  for(var b=0u;b<U.nb;b++){ let bp=B[b].p; if(bp.w<=0.0||B[b].e.w>0.5){continue;} let w=wireB(u32(max(-B[b].e.w,0.0)+0.5)); if(w<0.5){continue;} let d=x-bp.xyz; if(any(abs(d)>vec3f(bp.w+1.0))){continue;}
    if(!occ(b,qrot(qinv(B[b].q),d)*select(0.70,${f1(REACH)},w<1.5))){continue;} if(w<1.5){ f|=${ACT.WIRE}u; } if(v>0u){ atomicAdd(&react[268u+(b>>2u)*16u+(b&3u)],1); } } // железо проводит и достаёт до провода рядом с собой, бочка только чует. Счёт у предметов 16..27
  if(v>0u){ atomicAdd(&react[252],1); atomicAdd(&react[253],ip.x); atomicAdd(&react[254],ip.y); atomicAdd(&react[255],ip.z);
    for(var z=0u;z<3u;z++){ let a=U.zone[z*2u]; if(a.w<0.5||any(x<a.xyz)||any(x>U.zone[z*2u+1u].xyz)){continue;} atomicAdd(&react[204u+z*16u],1); } }
  atomicStore(&E[n],v|f);
}`;

// Где сейчас вода и где горючее
export const MARK = c => common(c) + propsWGSL() + `
@group(0) @binding(0) var<storage,read> pos:array<vec4f>;
@group(0) @binding(1) var<storage,read_write> E:array<atomic<u32>>;
@group(0) @binding(2) var<storage,read> cnt:array<u32>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g:vec3u){
  let i=g.x; if(i>=cnt[0]){return;} let P=pos[i]; if(u32(P.w+0.5)>=DEAD||!inside(P.xyz,0.0)){return;} let m=matOf(P.w); var f=0u; if(m==WATER){ f=${ACT.WET}u; } else if(fuelOf(m)>0.0){ f=${ACT.FUEL}u; } else { return; }
  let q=vec3i(round(P.xyz)); atomicOr(&E[nid(q.x,q.y,q.z)],f);
}`;

// Ток делает шаг к соседям. Горючее его дальше не пускает, но загорается
export const SPREAD = c => common(c) + `
@group(0) @binding(0) var<storage,read_write> E:array<atomic<u32>>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid:vec3u,@builtin(num_workgroups) nw:vec3u){
  ${node} let e=atomicLoad(&E[n]); let v=e&255u; let runs=(e&${ACT.WET | ACT.WIRE}u)!=0u; if(!runs&&(e&${ACT.FUEL}u)==0u){ if(v>0u){ atomicStore(&E[n],e&~255u); } return; }
  let x=n%NX; let y=(n/NX)%NY; let z=n/(NX*NY); var top=0u; if((e&${ACT.HEAD}u)!=0u){ top=256u; }
  else { if(x>0){top=max(top,atomicLoad(&E[n-1])&255u);} if(x<NX-1){top=max(top,atomicLoad(&E[n+1])&255u);} if(y>0){top=max(top,atomicLoad(&E[n-NX])&255u);} if(y<NY-1){top=max(top,atomicLoad(&E[n+NX])&255u);} if(z>0){top=max(top,atomicLoad(&E[n-NX*NY])&255u);} if(z<NZ-1){top=max(top,atomicLoad(&E[n+NX*NY])&255u);} }
  if(!runs){ atomicStore(&E[n],(e&~255u)|select(0u,${ACT.SPARK}u,top>0u)); return; }
  var now=0u; if(top>v){ now=top-1u; } else if(v>24u){ now=v-24u; } atomicStore(&E[n],(e&~255u)|now);
}`;
