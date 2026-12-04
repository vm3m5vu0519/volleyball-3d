// 碰球貼合（只影響畫面）：姿勢、重定向都做完之後，直接在「看得到的模型」骨頭上解手臂 IK，
// 讓手掌（扣球、發球、托球、攔網）或前臂（墊球、救球）在碰球那一格確實貼在畫出來的球面上。
//
// 兩個階段：
//   1) 球快到了：照球路預測「離擊球點最近的那一刻」球會在身體的哪裡（模擬也是在那一刻碰球，見 sim/step.js），
//      手提早往那個位置伸，越接近權重越高，碰球那一格剛好到。
//   2) 碰到了：模擬記下 p.hit（種類、位置、時間）。頓點停格期間手釘在球上，之後很快放開、接收手動作。
// 手臂不夠長時整個人往球的方向補一小段（R.g 的位置，最多 WARP_MAX），所以結果一定貼合。
import { clamp } from '../../core/math.js';
import { BR, BUMPY, G, HANDUP, OVERY, PG } from '../../data/court.js';
import { passReach, passReachUp } from '../../model/mechanics.js';
import { PRES } from '../../sim/pres.js';
import { WORLD, sd, tnet } from '../../sim/world.js';
import { TH } from '../renderer.js';

// 骨架離地板還有多少（公尺，負的＝陷進去）：骨盆、膝蓋、腳踝、腳尖各自要留的高度不一樣。要先更新過世界矩陣
const _fg={v:null};
export function floorGap(R){const v=_fg.v||(_fg.v=new TH.Vector3());let m=R.hips.getWorldPosition(v).y-.15;
  for(const g of R.legs){m=Math.min(m,g.kn.getWorldPosition(v).y-.07,g.ft.getWorldPosition(v).y-.05,v.set(0,-.04,.16).applyMatrix4(g.ft.matrixWorld).y-.03);}return m;}
export const CT={on:true,WARP_GND:.22,WARP_MAX:.6,WARP_DIVE:1.4,WARP_OVER:.8,WARP_BLOCK:1,PALM:.014,ARM:.036};   // PALM＝手掌半厚、ARM＝前臂半徑（公尺）
let V=null,FT=null,FQ=null;
const init=()=>{V={s:new TH.Vector3(),e:new TH.Vector3(),p:new TH.Vector3(),t:new TH.Vector3(),a:new TH.Vector3(),b:new TH.Vector3(),ax:new TH.Vector3(),c:new TH.Vector3(),n:new TH.Vector3(),w:new TH.Vector3(),
  q:new TH.Quaternion(),q1:new TH.Quaternion(),pq:new TH.Quaternion(),T:[new TH.Vector3(),new TH.Vector3()],sh:new TH.Vector3()};FT=[new TH.Vector3(),new TH.Vector3()];FQ=[new TH.Quaternion(),new TH.Quaternion()];EX=[new TH.Vector3(),new TH.Vector3()];};
const sstep=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
// 畫出來的球半徑（碰球瞬間球會放大一下）；render() 在擺完姿勢之後才把 ballPop 往下減，這裡先減好
export const ballR=dt=>BR*1.55*(1+.35*Math.max(0,(PRES.ballPop||0)-(dt||0)*7));
// 第 i 隻手的骨頭鏈（0＝骨架左臂 aL、1＝骨架右臂 aR＝擊球手）：上臂、前臂、手、中指根
export function armChain(R,i){const B=R.glb&&R.glb.B,sdn=i?'Left':'Right';
  if(B&&B[sdn+'Arm']&&B[sdn+'ForeArm']&&B[sdn+'Hand'])return{u:B[sdn+'Arm'],f:B[sdn+'ForeArm'],h:B[sdn+'Hand'],m:B[sdn+'HandMiddle1']||null};
  const A=R.arms[i];return{u:A.sh,f:A.el,h:A.hd,m:null};}
// 第 i 條腿的骨頭鏈：大腿、小腿、腳
export function legChain(R,i){const B=R.glb&&R.glb.B,sdn=i?'Left':'Right';
  if(B&&B[sdn+'UpLeg']&&B[sdn+'Leg']&&B[sdn+'Foot'])return{u:B[sdn+'UpLeg'],f:B[sdn+'Leg'],h:B[sdn+'Foot']};
  const g=R.legs[i];return{u:g.th,f:g.kn,h:g.ft};}
// 手掌中心（世界座標）：手腕往中指根部 70%；內建人偶沒有手指，用手腕往前 8 公分
export function palmOf(C,out){C.h.getWorldPosition(out);if(C.m){C.m.getWorldPosition(V.w);out.lerp(V.w,.7);}else{C.f.getWorldPosition(V.w);V.w.subVectors(out,V.w).normalize();out.addScaledVector(V.w,.08);}return out;}
// 前臂上的一點（u＝0 手肘、1 手腕）
export function foreOf(C,u,out){C.f.getWorldPosition(out);C.h.getWorldPosition(V.w);return out.lerp(V.w,u);}
// 把骨頭在世界座標裡多轉 q
function rotW(b,q){b.parent.getWorldQuaternion(V.pq);b.getWorldQuaternion(V.q1);V.q1.premultiply(q);b.quaternion.copy(V.pq.invert()).multiply(V.q1);b.updateMatrixWorld(true);}
// 兩節骨 IK：把「末端點」（eff＝取得末端點世界座標的函式）移到 T。回傳還差多少（公尺，伸直了也搆不到時 >0）
function solve(C,eff,T){
  C.u.getWorldPosition(V.s);C.f.getWorldPosition(V.e);eff(V.p);
  const l1=V.s.distanceTo(V.e),l2=V.e.distanceTo(V.p),D=V.s.distanceTo(T),d=clamp(D,Math.abs(l1-l2)+.01,l1+l2-.002);
  // 手肘：把夾角轉成三角形（l1, l2, d）該有的角度
  V.a.subVectors(V.s,V.e).normalize();V.b.subVectors(V.p,V.e).normalize();
  const a0=Math.acos(clamp(V.a.dot(V.b),-1,1)),a1=Math.acos(clamp((l1*l1+l2*l2-d*d)/(2*l1*l2),-1,1));
  V.ax.crossVectors(V.a,V.b);if(V.ax.lengthSq()<1e-6){V.ax.set(1,0,0).applyQuaternion(C.f.getWorldQuaternion(V.q1));}V.ax.normalize();
  if(Math.abs(a1-a0)>1e-4){V.q.setFromAxisAngle(V.ax,a1-a0);rotW(C.f,V.q);}
  // 肩膀：把「肩→末端點」轉到「肩→目標」
  C.u.getWorldPosition(V.s);eff(V.p);V.a.subVectors(V.p,V.s).normalize();V.b.subVectors(T,V.s).normalize();
  V.q.setFromUnitVectors(V.a,V.b);rotW(C.u,V.q);
  return Math.max(0,D-(l1+l2-.002));}
// 前臂切在球面上：手肘不動，把前臂轉到「從手肘對球作的切線」（球的下方、外側那一條）。手肘有點彎、人補位不完全時，前臂也不會插進球裡
function tangent(C,c,rho,s,p,w){C.f.getWorldPosition(V.e);C.h.getWorldPosition(V.p);V.a.subVectors(c,V.e);const D=V.a.length();if(D<rho+.01)return;V.a.multiplyScalar(1/D);
  const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw);V.n.set(fz*s*.4,-1,-fx*s*.4);V.n.addScaledVector(V.a,-V.n.dot(V.a));if(V.n.lengthSq()<1e-6)return;V.n.normalize();
  const th=Math.asin(clamp(rho/D,0,1));V.b.copy(V.a).multiplyScalar(Math.cos(th)).addScaledVector(V.n,Math.sin(th));   // 切線方向
  V.a.subVectors(V.p,V.e).normalize();V.q.setFromUnitVectors(V.a,V.b);if(w<1){V.q1.set(0,0,0,1).slerp(V.q,w);V.q.copy(V.q1);}rotW(C.f,V.q);}
// 手臂伸直最遠搆得到多遠（肩到末端點）
function reachOf(C,eff){C.u.getWorldPosition(V.s);C.f.getWorldPosition(V.e);eff(V.p);return V.s.distanceTo(V.e)+V.e.distanceTo(V.p)-.004;}

// 預測：照現在的球路和人的速度，球離擊球點最近的那一刻在「人的腳下原點」的哪裡。回傳 {tau 秒, x,y,z（相對位置）}，不會靠近或太遠回傳 null
// 距離的算法和 sim/actions/pass.js zoneOf 相同
export function predictRel(p,mode){const B=WORLD.ball,dt=1/60,fx=Math.sin(p.yaw),fz=Math.cos(p.yaw);
  let bx=B.x,by=B.y,bz=B.z,vy=B.vy,px=p.x,py=p.y,pz=p.z,pvy=p.vy,pd=1e9,prev=null;
  // 攔網：球穿過網面（x=0）的那一刻、位置；要落在這個人的手臂範圍附近（見 sim/duel/attackBlock.js blockRects）
  if(mode==='block'){if(!(B.vx*sd(p.team)>1))return null;const t=-B.x/B.vx;if(!(t>=0&&t<.3))return null;const yc=B.y+B.vy*t-.5*G*t*t,zc=B.z+B.vz*t;
    let y=p.y,v=p.vy;for(let i=0;i<Math.round(t*60);i++){v-=PG*dt;y=Math.max(0,y+v*dt);}
    if(Math.abs(zc-p.z)>.8||yc-y<1.75||yc-y>2.7)return null;return{tau:t,x:-p.x,y:yc-y,z:zc-p.z,d:0};}
  // AI 發球：球掉到手的高度就打（sim/step.js）
  if(mode==='serve'&&!p.human){for(let i=0;i<=18;i++){if(vy<0&&by<=py+HANDUP+.2)return{tau:i*dt,x:bx-px,y:by-py,z:bz-pz,d:0};vy-=G*dt;bx+=B.vx*dt;by+=vy*dt;bz+=B.vz*dt;px+=p.vx*dt;pz+=p.vz*dt;if(py>0||pvy>0){pvy-=PG*dt;py=Math.max(0,py+pvy*dt);}}return null;}
  const srv=mode==='serve',dig=mode==='dig',ox=srv?tnet(p.team)*.3:dig?fx*.9:mode==='spike'?fx*.3:mode==='bump'?fx*.35:0,oz=srv?0:dig?fz*.9:mode==='spike'?fz*.3:mode==='bump'?fz*.35:0,
    oy=srv?HANDUP+.12:dig?.4:mode==='spike'?HANDUP+.05:mode==='bump'?BUMPY:OVERY,ky=mode==='spike'?.9:srv||dig?1:.8,
    r=srv?1.4:dig?1.9:mode==='spike'?(p.human?1.3:passReachUp(p)):mode==='bump'?passReach(p):(p.human?1.25:.85);
  for(let i=0;i<=18;i++){const d=Math.hypot(bx-px-ox,bz-pz-oz,(by-py-oy)*ky);
    if(d>pd-.0005){if(i<=1&&!prev)return null;break;}
    pd=d;prev={tau:i*dt,x:bx-px,y:by-py,z:bz-pz,d};
    vy-=G*dt;bx+=B.vx*dt;by+=vy*dt;bz+=B.vz*dt;px+=p.vx*dt;pz+=p.vz*dt;if(py>0){pvy-=PG*dt;py=Math.max(0,py+pvy*dt);}
    if(dig&&by<=.3)break;}   // 飛撲：球快落地了就不等了（sim/actions/pass.js）
  if(!prev||prev.d>r)return null;
  // 玩家扣球：模擬會把球吸到手上（control.js humanAir），擊球點幾乎就是手的位置
  if(p.human&&mode==='spike'){prev.x+=(ox-prev.x)*.9;prev.y+=(oy-prev.y)*.9;prev.z+=(oz-prev.z)*.9;}
  return prev;}
// 這個人現在準備用什麼方式碰球（還沒碰到）
function intentOf(p){const B=WORLD.ball;if(!B)return null;
  if(WORLD.state==='serve')return WORLD.server===p&&B.toss?'serve':null;
  if(WORLD.state!=='play'||p.stun>0||p.rec>0)return null;
  if(B.lastP===p&&!B.blockTouch)return null;
  const own=B.lastTeam===p.team;
  if(!own&&p.y>.12&&Math.abs(p.x)<1.15&&(B.atk||B.tip)&&B.lastTeam!==null)return'block';
  if(Math.sign(B.x)!==sd(p.team)&&Math.abs(B.x)>.4)return null;
  if(p.y>.2){if(own&&B.touches===1&&B.setter===p&&p.jset)return p.jset==='dump'?'spike':'over';
    if(own&&B.touches>=1&&(p.human?!!p.swingReq:!!(B.setInfo&&B.setInfo.hitter===p)))return'spike';return null;}
  if(p.dive>0)return'dig';
  if(p.human)return p.arm&&own&&B.touches>=1?'over':p.ready?'bump':null;
  // AI：照模擬的規則（sim/step.js）——第二球只有舉球員碰、第三球誰在球旁邊誰碰、對方來球是喊球的人接
  if(own&&!B.blockTouch){if(B.touches===1)return B.setter===p?(B.bumpSet?'bump':'over'):null;return B.touches===2?'rcv':null;}
  return B.call&&B.call[p.team]===p||own?'rcv':null;}
// 每種碰球方式：用哪幾隻手、末端點在哪、目標點在球面的哪裡。回傳用到的手（陣列），目標寫進 V.T[i]
function targets(p,R,mode,c,r){const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw),rx=fz,rz=-fx;   // f＝面向、r＝骨架的 +X（arms[1] 那一側）
  if(mode==='spike'||mode==='serve'){const C=armChain(R,1);C.u.getWorldPosition(V.s);
    // 手掌打在球的後上方（不是從下面托著）
    V.n.set(-fx*.86,.42,-fz*.86).normalize();V.T[1].copy(c).addScaledVector(V.n,r+CT.PALM);return[1];}
  if(mode==='over'){for(const i of [0,1]){const s=i?1:-1;V.n.set(-fx*.78+rx*s*.55,-.3,-fz*.78+rz*s*.55).normalize();   // 手指在球的後方偏下、左右各一邊（不是從下面捧著：那樣看起來像持球）
      V.T[i].copy(c).addScaledVector(V.n,r+CT.PALM);}return[0,1];}
  if(mode==='block'||mode==='blockArm'){const s=sd(p.team),k=mode==='block'?CT.PALM:CT.ARM;for(const i of [0,1]){const sg=i?1:-1;V.n.set(s,-.15,0).normalize();V.T[i].copy(c).addScaledVector(V.n,r+k);V.T[i].x+=rx*sg*.085;V.T[i].z+=rz*sg*.085;}return[0,1];}
  // 墊球、救球：球坐在兩條前臂上（左下、右下各一條）。前臂要「切」在球面上：接觸方向 m 跟前臂方向 a 垂直，
  // 不然手臂斜斜伸過去時，手腕那一頭會插進球裡。從肩膀對球作切線：a＝肩→切點，m＝（往下、往外側）扣掉 a 方向的分量，來回修正三次
  for(const i of [0,1]){const s=i?1:-1,C=armChain(R,i),rho=r+CT.ARM;C.u.getWorldPosition(V.s);C.f.getWorldPosition(V.e);C.h.getWorldPosition(V.p);
    const l1=V.s.distanceTo(V.e),lf=V.e.distanceTo(V.p);V.a.subVectors(c,V.s).normalize();
    for(let k=0;k<3;k++){V.n.set(rx*s*.4,-1,rz*s*.4);V.n.addScaledVector(V.a,-V.n.dot(V.a)).normalize();V.T[i].copy(c).addScaledVector(V.n,rho);V.a.subVectors(V.T[i],V.s).normalize();}
    // 切點落在前臂的哪裡（0 手肘、1 手腕）；太近或太遠就夾在前臂範圍內，差的距離（EX，沿手臂方向，正＝要往前）由整個人前後補
    const tl=V.s.distanceTo(V.T[i]),u=clamp((tl-l1)/lf,.45,.95);UU[i]=u;ES[i]=tl-(l1+u*lf);EX[i].copy(V.a).multiplyScalar(ES[i]);}
  return[0,1];}
const UU=[0,0],ES=[0,0];let EX=null;
const effOf=(C,mode,u)=>mode==='bump'||mode==='dig'||mode==='blockArm'?(o=>foreOf(C,u,o)):(o=>palmOf(C,o));

// 每一格在 retarget 之後呼叫。回傳這一格的權重（給手指、平台等後續步驟參考）
export function contactIK(p,R,dt){if(!CT.on||!WORLD.ball||window.__noct)return 0;if(!V)init();
  const S=R.ct||(R.ct={w:0,mode:null,rel:new TH.Vector3(),warp:new TH.Vector3()}),B=WORLD.ball,h=p.hit,a=PRES.ALPHA;
  let w=0,mode=null,lock=false;const c=V.c;
  const age=h?WORLD.time-h.t:9,REL=h&&(h.k==='spike'||h.k==='serve')?.07:h&&h.k==='dig'?.3:h&&h.k==='over'?.13:h&&h.k==='bump'?.18:.1;   /* 墊球放開得慢一點（.1→.2 秒）：身體補位退回去的那一下以前一格就彈回直立 */
  if(h&&age>=-1e-6&&age<REL&&WORLD.state!=='menu'){lock=true;mode=h.k;
    // 碰球那一格（含頓點停格）：球還畫在碰球的位置（內插中）→ 對準畫出來的球；之後球飛走了，手留在碰球點、很快放開
    if(age<1e-6){w=1;c.set(B.ox+(B.x-B.ox)*a,B.oy+(B.y-B.oy)*a,B.oz+(B.z-B.oz)*a);if(B.lastP!==p)c.set(h.x,h.y,h.z);}
    // 球離手之後：手順著出球方向跟一小段再放開（托球是把球推出去、扣球是揮過去），不是停在原地
    else{w=1-sstep(age/REL);c.set(h.x,h.y,h.z);const K=h.k==='over'?.24:h.k==='spike'||h.k==='serve'?.3:h.k==='bump'?.1:0;
      if(K&&B.lastP===p){V.w.set(B.x-h.x,B.y-h.y,B.z-h.z);const L=V.w.length();if(L>1e-4)c.addScaledVector(V.w,Math.min(L,K)/L);}}
    S.rel.set(c.x-R.g.position.x,c.y-R.g.position.y,c.z-R.g.position.z);}
  else{mode=intentOf(p);let pr=null;
    // AI 接對方來球：球會先經過頭上的高手區，夠正（品質 0.45 以上）就用高手接，不然等球掉到腰用低手（跟 sim/step.js 的規則一樣）
    if(mode==='rcv'){pr=predictRel(p,'over');if(pr&&1-pr.d/.85>=.45)mode='over';else{mode='bump';pr=predictRel(p,'bump');}}
    else pr=mode&&predictRel(p,mode);
    if(pr){const Tin=mode==='spike'?.085:mode==='serve'?.085:mode==='over'?.2:mode==='dig'?.26:mode==='block'?.16:.16;w=sstep(1-pr.tau/Tin);
      // 目標相對於身體的位置稍微平滑（預測每格會抖一點）
      if(S.mode===mode&&S.w>0)S.rel.lerp(V.w.set(pr.x,pr.y,pr.z),.5);else S.rel.set(pr.x,pr.y,pr.z);
      // 已經到了（tau=0）：直接對準畫出來的球
      if(pr.tau<1e-6)S.rel.set(B.ox+(B.x-B.ox)*a-R.g.position.x,B.oy+(B.y-B.oy)*a-R.g.position.y,B.oz+(B.z-B.oz)*a-R.g.position.z);
      c.copy(R.g.position).add(S.rel);}
    else{mode=null;}
    // 權重不要一格跳太多（碰球那一格例外：一定要到）
    const lim=dt*14;if(w>S.w+lim)w=S.w+lim;else if(w<S.w-lim){w=S.w-lim;mode=mode||S.mode;if(!pr)c.copy(R.g.position).add(S.rel);}}
  S.w=w=clamp(w,0,1);S.mode=w>0?mode:null;
  if(!(w>0)||!mode){S.warp.set(0,0,0);S.need=0;return 0;}
  const r=ballR(dt);R.g.updateMatrixWorld(true);
  const fore=mode==='bump'||mode==='dig',ground=p.y<=0&&!(p.dive>0)&&!(p.stun>0)&&!(p.rec>0);UU[0]=UU[1]=mode==='blockArm'?.5:0;
  const WM=mode==='dig'?CT.WARP_DIVE:mode==='over'?CT.WARP_OVER:mode==='block'||mode==='blockArm'?CT.WARP_BLOCK:CT.WARP_MAX;
  // 站在地上：先記下兩隻腳的位置和方向，身體補位之後用腿的 IK 把腳放回原地（身體可以往後坐、蹲低、側移，腳不會滑、不會陷進地板）
  const LG=ground?[legChain(R,0),legChain(R,1)]:null;if(LG)LG.forEach((C,i)=>{C.h.getWorldPosition(FT[i]);C.h.getWorldQuaternion(FQ[i]);});
  S.warp.set(0,0,0);
  const shift=()=>{const n=V.sh.length();if(n<.002)return;const left=(ground?Math.min(WM,CT.WARP_GND):WM)-S.warp.length();   /* 站在地上腳是釘住的：身體補位超過 22 公分腿就被拉直、整個人像木板往前倒（2026-12-02 獨立複查 bump1、bump2），所以地上的補位另外設上限 */if(left<=0)return;if(n>left)V.sh.multiplyScalar(left/n);if(mode==='dig'&&S.warp.y+V.sh.y>.12)V.sh.y=.12-S.warp.y;if(!ground&&!(p.y>0)&&V.sh.y<0)V.sh.y=Math.max(V.sh.y,-Math.max(0,floorGap(R)));   /* 飛撲、起身：身體往球補位不能把人壓到地板下面（以前肩膀被拉到離地 16 公分，骨盆跟著到地板下 20 公分、腳到地板下 1 公尺） */   /* 飛撲：身體最多往上補 12 公分，剩下的讓手臂去搆（以前整個人被抬到球的高度，趴著浮在地板上、跟影子分開） */R.g.position.add(V.sh);S.warp.add(V.sh);R.g.updateMatrixWorld(true);};
  // 墊球（站著）：肩膀要在球的後上方，手臂伸直斜向前下（跟水平夾 20°～46°）才放得到球下面。肩膀太高就蹲低、太靠前就往後坐、球偏一邊就側移
  if(mode==='bump'&&ground){const A0=armChain(R,0),A1=armChain(R,1);A0.u.getWorldPosition(V.s);A1.u.getWorldPosition(V.e);V.s.add(V.e).multiplyScalar(.5);
    A0.u.getWorldPosition(V.a);A0.f.getWorldPosition(V.b);A0.h.getWorldPosition(V.p);const L=V.a.distanceTo(V.b)+.72*V.b.distanceTo(V.p),qy=c.y-(r+CT.ARM)*.9,
      dy=clamp(V.s.y-qy,L*.34,L*.72),hd=Math.sqrt(L*L-dy*dy),fx=Math.sin(p.yaw),fz=Math.cos(p.yaw);
    V.sh.set(c.x-fx*(hd+.04)-V.s.x,qy+dy-V.s.y,c.z-fz*(hd+.04)-V.s.z).multiplyScalar(w);shift();}
  if(mode==='dig'){const A0=armChain(R,0),A1=armChain(R,1);A0.u.getWorldPosition(V.s);A1.u.getWorldPosition(V.e);V.s.add(V.e).multiplyScalar(.5);
    A0.u.getWorldPosition(V.a);A0.f.getWorldPosition(V.b);A0.h.getWorldPosition(V.p);const L=V.a.distanceTo(V.b)+.75*V.b.distanceTo(V.p),fx=Math.sin(p.yaw),fz=Math.cos(p.yaw),qy=c.y-(r+CT.ARM)*.95;
    V.sh.set(c.x-fx*L*.97-V.s.x,Math.max(qy-L*.22,.16)-V.s.y,c.z-fz*L*.97-V.s.z).multiplyScalar(w);shift();}
  let arms=targets(p,R,mode,c,r);const CH=arms.map(i=>armChain(R,i));
  // 還搆不到的部分：整個人往球補。手掌：只補伸直了還不夠的（兩隻手取比較多的）；前臂：太近太遠都補，照「比較擠」的那隻手（寧可另一隻手碰不到，也不要手肘插進球裡）
  V.sh.set(0,0,0);let need=0;
  if(fore){V.sh.copy(EX[ES[0]<ES[1]?0:1]);need=V.sh.length();}
  else arms.forEach((i,j)=>{const C=CH[j],eff=effOf(C,mode,UU[i]),L=reachOf(C,eff);C.u.getWorldPosition(V.s);V.a.subVectors(V.T[i],V.s);const D=V.a.length();if(D>L&&D-L>need){need=D-L;V.sh.copy(V.a).multiplyScalar((D-L)/D);}});
  if(need>.002){V.sh.multiplyScalar(w);shift();arms=targets(p,R,mode,c,r);}   // 人動了，目標重算一次
  S.need=S.warp.length();
  // 腳放回原地（身體升高超過 10 公分＝小跳，不釘腳）
  if(LG&&S.warp.lengthSq()>1e-6&&S.warp.y<.1)LG.forEach((C,i)=>{const eff=o=>C.h.getWorldPosition(o);solve(C,eff,FT[i]);solve(C,eff,FT[i]);C.h.parent.getWorldQuaternion(V.pq);C.h.quaternion.copy(V.pq.invert()).multiply(FQ[i]);C.h.updateMatrixWorld(true);});
  let miss=0;
  // 墊球：先把手肘打直（沒先擺接球姿勢的人，碰球那一格手肘還彎著，直接解 IK 手肘會頂進球裡）
  if(fore){CH.forEach(C=>{C.u.getWorldPosition(V.s);C.f.getWorldPosition(V.e);C.h.getWorldPosition(V.p);V.a.subVectors(V.p,V.e).normalize();V.b.subVectors(V.e,V.s).normalize();V.q.setFromUnitVectors(V.a,V.b);if(w<1){V.q1.set(0,0,0,1).slerp(V.q,w);V.q.copy(V.q1);}rotW(C.f,V.q);});}
  arms.forEach((i,j)=>{const C=CH[j],eff=effOf(C,mode,UU[i]);eff(V.p);
    // 照權重混合：目標＝現在的位置往真正的目標走 w
    V.t.copy(V.p).lerp(V.T[i],w);miss=Math.max(miss,solve(C,eff,V.t));
    if(w>.98)solve(C,eff,V.t);   // 第二次修掉手腕、末端點不在一直線上的小誤差
    if(fore)tangent(C,c,r+CT.ARM,i?1:-1,p,w);});
  S.miss=miss;return w;}
