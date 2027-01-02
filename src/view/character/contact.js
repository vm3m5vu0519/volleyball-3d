// 碰球貼合（只影響畫面）：姿勢、重定向都做完之後，直接在「看得到的模型」骨頭上解手臂 IK，
// 讓手掌（扣球、發球、托球、攔網）或前臂（墊球、救球）在碰球那一格確實貼在畫出來的球面上。
//
// 兩個階段：
//   1) 球快到了：照球路預測「離擊球點最近的那一刻」球會在身體的哪裡（模擬也是在那一刻碰球，見 sim/step.js），
//      手提早往那個位置伸，越接近權重越高，碰球那一格剛好到。
//   2) 碰到了：模擬記下 p.hit（種類、位置、時間）。頓點停格期間手釘在球上，之後很快放開、接收手動作。
// 手臂不夠長時整個人往球的方向補一小段（R.g 的位置，最多 WARP_MAX），所以結果一定貼合。
import { clamp } from '../../core/math.js';
import { BR, BUMPY, G, HANDUP, OVERY, PG, SRVY } from '../../data/court.js';
import { BALLV } from '../size.js';
import { diveReachMul, passReach, passReachUp } from '../../model/mechanics.js';
import { PRES } from '../../sim/pres.js';
import { humanEta } from '../../sim/player/control.js';
import { jumpSrv, srvContact, srvHand } from '../../sim/actions/serve.js';
import { WORLD, sd, tnet } from '../../sim/world.js';
import { TH } from '../renderer.js';
import { footMark, footPin, reachPlan, turnClavicle, turnTrunk } from './bodyReach.js';

// 骨架離地板還有多少（公尺，負的＝陷進去）：骨盆、膝蓋、腳踝、腳尖各自要留的高度不一樣。要先更新過世界矩陣
const _fg={v:null};
export function floorGap(R){const v=_fg.v||(_fg.v=new TH.Vector3()),B=R.glb&&R.glb.B;let m;
  if(B&&B.Hips){m=B.Hips.getWorldPosition(v).y-.1;for(const s of['Left','Right'])m=Math.min(m,B[s+'Leg'].getWorldPosition(v).y-.06,B[s+'Foot'].getWorldPosition(v).y-.05,B[s+'ToeBase']?B[s+'ToeBase'].getWorldPosition(v).y-.02:9);return m;}
  m=R.hips.getWorldPosition(v).y-.15;for(const g of R.legs)m=Math.min(m,g.kn.getWorldPosition(v).y-.07,g.ft.getWorldPosition(v).y-.05);return m;}
export const CT={on:true,WARP_GND:.22,WARP_MAX:.6,WARP_DIVE:1.4,WARP_OVER:.8,WARP_BLOCK:1,PALM:.014,ARM:.036};   // PALM＝手掌半厚、ARM＝前臂半徑（公尺）
let V=null,FT=null,FQ=null;
const init=()=>{V={s:new TH.Vector3(),e:new TH.Vector3(),p:new TH.Vector3(),t:new TH.Vector3(),a:new TH.Vector3(),b:new TH.Vector3(),ax:new TH.Vector3(),c:new TH.Vector3(),n:new TH.Vector3(),w:new TH.Vector3(),
  q:new TH.Quaternion(),q1:new TH.Quaternion(),pq:new TH.Quaternion(),T:[new TH.Vector3(),new TH.Vector3()],sh:new TH.Vector3()};FT=[new TH.Vector3(),new TH.Vector3()];FQ=[new TH.Quaternion(),new TH.Quaternion()];EX=[new TH.Vector3(),new TH.Vector3()];};
const sstep=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
// 畫出來的球半徑（碰球瞬間球會放大一下）；render() 在擺完姿勢之後才把 ballPop 往下減，這裡先減好
export const ballR=dt=>BR*BALLV*(1+.35*Math.max(0,(PRES.ballPop||0)-(dt||0)*7));
// 用哪隻手扣球、發球：0＝真正的右手、1＝左手（左撇子）。骨架面向 +Z 時 +X 是人的左手邊，隱形骨架的「aR」其實在左邊：
// 2026-12-25 使用者問左右手扣球才發現全部的人都用左手打。隱形骨架不動（模擬會讀它），只在看得到的模型上左右翻過來
export const hitHand=p=>p.lefty||p.traits&&p.traits.includes('lefty')?1:0;
// 第 i 隻手的骨頭鏈（0＝人的右手、1＝人的左手；沒有模型時用隱形骨架）：上臂、前臂、手、中指根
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
function solve(C,eff,T,top,st){
  C.u.getWorldPosition(V.s);C.f.getWorldPosition(V.e);eff(V.p);
  const l1=V.s.distanceTo(V.e),l2=V.e.distanceTo(V.p),D=V.s.distanceTo(T),d=clamp(D,Math.abs(l1-l2)+.01,l1+l2-.002);
  // 手肘：把夾角轉成三角形（l1, l2, d）該有的角度
  V.a.subVectors(V.s,V.e).normalize();V.b.subVectors(V.p,V.e).normalize();
  const a0=Math.acos(clamp(V.a.dot(V.b),-1,1)),a10=Math.acos(clamp((l1*l1+l2*l2-d*d)/(2*l1*l2),-1,1)),a1=st?Math.max(a10,Math.min(a0,2.53)):a10;   // st＝前臂接球：手肘最多再彎到 35 度，不會為了貼球折起來

  V.ax.crossVectors(V.a,V.b);const hx=C.f.userData;C.u.getWorldQuaternion(V.q1);if(V.ax.lengthSq()<.0025&&hx.hx)V.ax.copy(hx.hx).applyQuaternion(V.q1);else if(V.ax.lengthSq()<1e-6)V.ax.set(0,1,0).cross(V.b);else{V.ax.normalize();(hx.hx||(hx.hx=new TH.Vector3())).copy(V.ax).applyQuaternion(V.q1.invert());}V.ax.normalize();   // 接近打直時彎曲平面不穩：用上一次還有彎的時候記住的軸

  if(Math.abs(a1-a0)>1e-4){V.q.setFromAxisAngle(V.ax,a1-a0);rotW(C.f,V.q);}
  // 肩膀：把「肩→末端點」轉到「肩→目標」
  C.u.getWorldPosition(V.s);eff(V.p);V.a.subVectors(V.p,V.s).normalize();V.b.subVectors(T,V.s).normalize();
  V.q.setFromUnitVectors(V.a,V.b);const an=2*Math.acos(Math.min(1,Math.abs(V.q.w)));if(top&&an>top){V.q1.set(0,0,0,1).slerp(V.q,top/an);V.q.copy(V.q1);rotW(C.u,V.q);eff(V.p);return V.p.distanceTo(T);}/* 肩膀為了貼球最多轉這麼多，差的就讓手離球一點 */rotW(C.u,V.q);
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
export function predictRel(p,mode,far=18){const B=WORLD.ball,dt=1/60,fx=Math.sin(p.yaw),fz=Math.cos(p.yaw);
  let bx=B.x,by=B.y,bz=B.z,vy=B.vy,px=p.x,py=p.y,pz=p.z,pvy=p.vy,pd=1e9,prev=null;
  // 攔網：球穿過網面（x=0）的那一刻、位置；要落在這個人的手臂範圍附近（見 sim/duel/attackBlock.js blockRects）
  if(mode==='block'){if(!(B.vx*sd(p.team)>1))return null;const t=-B.x/B.vx;if(!(t>=0&&t<.3))return null;const yc=B.y+B.vy*t-.5*G*t*t,zc=B.z+B.vz*t;
    let y=p.y,v=p.vy;for(let i=0;i<Math.round(t*60);i++){v-=PG*dt;y=Math.max(0,y+v*dt);}
    if(Math.abs(zc-p.z)>.8||yc-y<1.75||yc-y>2.7)return null;return{tau:t,x:-p.x,y:yc-y,z:zc-p.z,d:0};}
  // AI 發球：球掉到手的高度就打（sim/step.js）
  // 玩家：按下擊球之後手才去找球；球往上飛的時候不去抓（以前整個人被拉離地，兩手舉著等球）
  if(mode==='serve'&&p.srvReq)return{tau:Math.max(0,p.srvReq.t-WORLD.time),x:tnet(p.team)*.3,y:srvHand(p,p.srvReq.tk),z:srvContact(p,'stand').z-p.z,d:0};
  if(mode==='serve'&&p.human&&far<=18)return null;
  if(mode==='serve'){const js=jumpSrv(B.tossKind);for(let i=0;i<=far;i++){if(vy<0&&by<=py+(js?HANDUP+.2:SRVY+.04))return{tau:i*dt,x:bx-px,y:by-py,z:bz-pz,d:0};vy-=G*dt;bx+=B.vx*dt;by+=vy*dt;bz+=B.vz*dt;px+=p.vx*dt;pz+=p.vz*dt;if(py>0||pvy>0){pvy-=PG*dt;py=Math.max(0,py+pvy*dt);}}return null;}
  if(mode==='spike'&&p.human){const t=humanEta(p);if(t===null||t>far*dt)return null;const q=p.airReq,k=q?q.pull:1;   // 已經算好擊球：球最後停在哪裡是固定的（晚按、球很低的時候只拉過來一半，不會到手的最高點）
    return{tau:t,x:q?(q.x-p.x)*(1-k)+fx*.3*k:fx*.3,y:q?(q.y-p.y)*(1-k)+(HANDUP+.05)*k:HANDUP+.05,z:q?(q.z-p.z)*(1-k)+fz*.3*k:fz*.3,d:0};}   // 玩家扣球：碰球的時刻跟模擬的判定同一套，球會被帶到手上，手就在擊球點等
  const srv=mode==='serve',dig=mode==='dig',ox=srv?tnet(p.team)*.3:dig?fx*.9:mode==='spike'?fx*.3:mode==='bump'?fx*.35:0,oz=srv?0:dig?fz*.9:mode==='spike'?fz*.3:mode==='bump'?fz*.35:0,
    oy=srv?HANDUP+.12:dig?.4:mode==='spike'?HANDUP+.05:mode==='bump'?BUMPY:OVERY,ky=mode==='spike'?.9:srv||dig?1:.8,
    r=srv?1.4:dig?1.9:mode==='spike'?(p.human?1.3:passReachUp(p)):mode==='bump'?passReach(p):(p.human?1.25:.85);
  // 玩家飛撲：球一進到伸手的範圍、低於 0.95 公尺就救到（sim/actions/pass.js zoneOf、step.js），不會等到最靠近的那一刻。手要照這個時刻伸到
  if(dig&&p.human&&p.arm){const rr=diveReachMul(p),e0=(p.diveT||0)-p.dive;for(let i=0;i<=far;i++){if(by<.95&&vy<.5&&e0+i*dt>=.1&&Math.hypot(bx-px-ox,bz-pz-oz)<rr)return{tau:i*dt,x:bx-px,y:by-py,z:bz-pz,d:0};vy-=G*dt;bx+=B.vx*dt;by+=vy*dt;bz+=B.vz*dt;px+=p.vx*dt*.85;pz+=p.vz*dt*.85;if(by<=.1)break;}return null;}
  for(let i=0;i<=far;i++){const d=Math.hypot(bx-px-ox,bz-pz-oz,(by-py-oy)*ky);
    if(d>pd-.0005){if(i<=1&&!prev)return null;break;}
    pd=d;prev={tau:i*dt,x:bx-px,y:by-py,z:bz-pz,d};
    vy-=G*dt;bx+=B.vx*dt;by+=vy*dt;bz+=B.vz*dt;px+=p.vx*dt;pz+=p.vz*dt;if(py>0){pvy-=PG*dt;py=Math.max(0,py+pvy*dt);}
    if(dig&&by<=.3)break;}   // 飛撲：球快落地了就不等了（sim/actions/pass.js）
  if(!prev||prev.d>r)return null;prev.end=prev.tau>=far*dt-1e-6;   // end：看到這麼遠還在靠近，最近點還沒算到，位置和高度先不要相信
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
function targets(p,R,mode,c,r){const yw=mode==='serve'&&R.glb&&R.glb.body?R.g.rotation.y:p.yaw,fx=Math.sin(yw),fz=Math.cos(yw),rx=fz,rz=-fx;   // f＝面向、r＝骨架的 +X（arms[1] 那一側）
  if(mode==='spike'||mode==='serve'){const hh=R.glb?hitHand(p):1,C=armChain(R,hh);C.u.getWorldPosition(V.s);
    // 手掌打在球的後上方（不是從下面托著）
    V.n.set(-fx*.86,mode==='serve'&&p.y<=0&&R.glb&&R.glb.body?-.6:.42,-fz*.86).normalize();/* 站著發球：手打在球的後方偏下，擊球點比站直的手高，這樣人不用離地 */V.T[hh].copy(c).addScaledVector(V.n,r+CT.PALM);return[hh];}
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
// 照片段的手形碰球：手（前臂）已經在球旁邊，只沿著「球心→手」的方向移到剛好貼住球面，不改手從哪一邊碰
function near(p,R,mode,c,r,ar){const fore=mode==='bump'||mode==='dig',s=sd(p.team);for(const i of [0,1]){const C=armChain(R,i);if(!fore){palmOf(C,V.p);UU[i]=1;}else{C.f.getWorldPosition(V.e);C.h.getWorldPosition(V.p);V.a.subVectors(V.p,V.e);UU[i]=clamp(V.b.subVectors(c,V.e).dot(V.a)/Math.max(1e-6,V.a.lengthSq()),.35,1);V.p.copy(V.e).addScaledVector(V.a,UU[i]);}
    if(ar)V.p.add(ar);   // 先把手照「整個人還差多少」移過去，再貼到球面：手跟球的相對位置跟片段一樣，不會兩隻手擠到球的同一邊
    V.n.subVectors(V.p,c);if(V.n.lengthSq()<1e-6)V.n.set(0,-1,0);V.n.normalize();if(mode==='block'&&V.n.x*s<.6){V.n.x=s*.6;V.n.normalize();}if(mode==='over'&&ar){const y=R.g.rotation.y,m=i?1:-1,x=Math.cos(y),z=-Math.sin(y),e=.5-(V.n.x*x+V.n.z*z)*m;if(e>0){V.n.x+=x*m*e;V.n.z+=z*m*e;V.n.normalize();}}/* 托球：兩手各在球的一邊。臨時托球時手還在身體旁邊，照最近的點貼會疊在一起 */
    if(fore&&V.n.y>-.5){V.n.y=-.5;V.n.normalize();}V.T[i].copy(c).addScaledVector(V.n,r+(fore?CT.ARM:CT.PALM));}
  if(mode==='dig'){const d=[0,1].map(i=>{const C=armChain(R,i);C.h.getWorldPosition(V.p);return V.p.distanceTo(c);});if(Math.abs(d[0]-d[1])>.3)return[d[0]<d[1]?0:1];}   // 單手貼地、滾翻：片段只有一隻手去碰球，另一隻手不動
  return[0,1];}
const effOf=(C,mode,u)=>mode==='bump'||mode==='dig'||mode==='blockArm'?(o=>foreOf(C,u,o)):(o=>palmOf(C,o));

// 再過多久會用前臂碰到球（秒）和那時候球的高度；不會用低手接就回 null。全身動作拿來提前擺好姿勢（bodyMotion.js）
export function bumpSoon(p,far=34){if(!CT.on||!WORLD.ball)return null;if(!V)init();const m=intentOf(p);if(m!=='bump'&&m!=='rcv')return null;if(m==='rcv'){const o=predictRel(p,'over');if(o&&1-o.d/.85>=.45)return null;}const r=predictRel(p,'bump',far);return r&&!r.end&&!(WORLD.ball.vy>1.2&&r.tau<.05)?{tau:r.tau,y:r.y+p.y}:null;}
// 身體往球補位時，不能擠進隊友身體裡（兩個攔網的一起往同一顆球靠，畫面上會疊在一起）：會讓兩個人近到 42 公分內的那一段補位拿掉，剩下的交給手臂
const WARPED=new WeakMap();
// 往上補的高度最多到離地高度的 1.2 倍：快落地時補位要跟著收完，不能人已經著地、身體還浮在上面（攔網落地馬上托球時以前會浮 34 公分）
const vy_=(m,dt)=>PRES.hitstop>0&&(m==='block'||m==='spike')?0:m==='block'?dt:1.8*dt;   // 補位上下一秒最多幾公尺。攔網碰球定格時不動（以前定格那幾格人會往上浮 15 公分）
const capY=(p,y,k=1.2)=>p.dive>0||p.rec>0?y:Math.min(y,Math.max(0,p.y)*(k<1?k+.25*sstep((p.y-.12)/.36):k)+.035);   // 攔網（k .5）：還高的時候多補一點，手貼近球；快落地時照樣提早收完
function mateRoom(p,R){const a=PRES.ALPHA,g=R.g.position;for(const q of WORLD.players){if(q===p||q.team!==p.team||Math.abs(q.y-p.y)>1.4||q.dive>0)continue;const w=WARPED.get(q),qx=q.ox+(q.x-q.ox)*a+(w?w.warp.x:0),qz=q.oz+(q.z-q.oz)*a+(w?w.warp.z:0);
    const dx=g.x+V.sh.x-qx,dz=g.z+V.sh.z-qz,d=Math.sqrt(dx*dx+dz*dz),d0=Math.sqrt((g.x-qx)**2+(g.z-qz)**2),lim=Math.min(.42,d0);if(d>=lim)continue;
    let nx=g.x-qx,nz=g.z-qz;if(d0<.02){nx=0;nz=1;}else{nx/=d0;nz/=d0;}const t=V.sh.x*nx+V.sh.z*nz,need=lim-d0;if(t<need){V.sh.x+=nx*(need-t);V.sh.z+=nz*(need-t);}}}
// 每一格在 retarget 之後呼叫。回傳這一格的權重（給手指、平台等後續步驟參考）
export function contactIK(p,R,dt){if(!CT.on||!WORLD.ball||window.__noct)return 0;if(!V)init();
  const S=R.ct||(R.ct={w:0,mode:null,rel:new TH.Vector3(),warp:new TH.Vector3(),tr:new TH.Vector3(),ar:new TH.Vector3(),pl:{hip:0,turn:new TH.Vector3(),move:new TH.Vector3(),arm:new TH.Vector3()}}),B=WORLD.ball,h=p.hit,a=PRES.ALPHA,_w=WARPED.set(p,S),nb=!!(R.glb&&R.glb.body),lg=nb?(1-a)/60:0,rx=R.rx||0,ry=R.ry||0,rz=R.rz||0,ca=nb&&R.glb.body.ca,ba=nb?a:1;   // lg：計時換算到畫面現在（只有新規格的角色；手的位置會回饋給模擬，舊角色照舊才不會改到比賽結果）
  let w=0,wa=-1,mode=null,lock=false;const c=V.c;
  const age=h?WORLD.time-h.t:9,REL=h&&(h.k==='spike'||h.k==='serve')?(nb?.034:.07):h&&h.k==='dig'?(nb?.24:.3):h&&h.k==='over'?(nb?.2:.13):h&&h.k==='bump'?(nb?.24:.18):h&&h.k==='block'&&nb?.24:.1;   /* 墊球放開得慢一點（.1→.2 秒）：身體補位退回去的那一下以前一格就彈回直立 */
  if(h&&age>=-1e-6&&age<REL&&WORLD.state!=='menu'){lock=true;mode=h.k;
    // 碰球那一格（含頓點停格）：球還畫在碰球的位置（內插中）→ 對準畫出來的球；之後球飛走了，手留在碰球點、很快放開
    if(age<1e-6){w=1;c.set(B.ox+(B.x-B.ox)*a,B.oy+(B.y-B.oy)*a,B.oz+(B.z-B.oz)*a);if(B.lastP!==p)c.set(h.x,h.y,h.z);}
    // 球離手之後：手順著出球方向跟一小段再放開（托球是把球推出去、扣球是揮過去），不是停在原地
    else{w=1-sstep(Math.max(0,age-lg)/REL);c.set(h.x,h.y,h.z);const K=h.k==='over'?.24:h.k==='spike'||h.k==='serve'?.3:h.k==='bump'?.1:0;
      if(K&&B.lastP===p){V.w.set(B.ox+(B.x-B.ox)*ba-h.x,B.oy+(B.y-B.oy)*ba-h.y,B.oz+(B.z-B.oz)*ba-h.z);const L=V.w.length();if(L>1e-4)c.addScaledVector(V.w,Math.min(L,K)/L);}}
    S.rel.set(c.x-R.g.position.x+rx,c.y-R.g.position.y+ry,c.z-R.g.position.z+rz);}
  else{mode=intentOf(p);let pr=null;
    // AI 接對方來球：球會先經過頭上的高手區，夠正（品質 0.45 以上）就用高手接，不然等球掉到腰用低手（跟 sim/step.js 的規則一樣）
    if(mode==='rcv'){pr=predictRel(p,'over');if(pr&&1-pr.d/.85>=.45)mode='over';else{mode='bump';pr=predictRel(p,'bump');}}
    else pr=mode&&predictRel(p,mode);
    if(nb&&mode==='bump'&&B.vy>1.2&&!(p.y>0))pr=null;   // 球從身上彈開、已經往上飛了：手臂不要再追著球舉到頭上
    if(pr){const Tin=mode==='spike'?.085:mode==='serve'?.085:mode==='over'?(nb?.18:.2):mode==='dig'?(R.glb&&R.glb.body?.3:.26):mode==='block'?(R.glb&&R.glb.body?.2:.16):R.glb&&R.glb.body?.26:.16;w=sstep(1-(pr.tau+lg)/Tin);wa=sstep(1-(pr.tau+lg)/(mode==='spike'||mode==='serve'?.045:.085));
      // 目標相對於身體的位置稍微平滑（預測每格會抖一點）
      if(S.mode===mode&&S.w>0)S.rel.lerp(V.w.set(pr.x,pr.y,pr.z),!nb||Math.abs(dt*60-1)<1e-6?.5:1-Math.pow(.5,dt*60));else S.rel.set(pr.x,pr.y,pr.z);
      // 已經到了（tau=0）：直接對準畫出來的球
      if(pr.tau<1e-6)S.rel.set(B.ox+(B.x-B.ox)*a-R.g.position.x+rx,B.oy+(B.y-B.oy)*a-R.g.position.y+ry,B.oz+(B.z-B.oz)*a-R.g.position.z+rz);
      {c.copy(R.g.position).add(S.rel);c.x-=rx;c.y-=ry;c.z-=rz;}}
    else{mode=null;}
    S.pt=pr?pr.tau:-1;
    // 權重不要一格跳太多（碰球那一格例外：一定要到）
    const lim=dt*14,lo=nb&&S.mode==='dig'?dt*4.5:lim;/* 撲空：身體慢慢退回自己的路線，不要一格彈開 */if(w>S.w+lim)w=S.w+lim;else if(w<S.w-lo){w=S.w-lo;mode=mode||S.mode;if(!pr){c.copy(R.g.position).add(S.rel);c.x-=rx;c.y-=ry;c.z-=rz;}}}
  S.w=w=clamp(w,0,1);S.mode=w>0?mode:null;
  // 軀幹為了貼球轉的角度：一秒最多 290 度，放開球也是慢慢轉回來
  const lean=k=>{V.w.copy(S.pl.turn).multiplyScalar(k).sub(S.tr);const l=V.w.length(),m=(PRES.hitstop>0?1.5:5)*dt;if(l>m)V.w.multiplyScalar(m/l);S.tr.add(V.w);if(S.tr.lengthSq()>1e-5)turnTrunk(R,S.tr);};
  if(!(w>0)||!mode){if(nb&&S.tr.lengthSq()>1e-5){R.g.updateMatrixWorld(true);lean(0);}S.warp.set(0,0,0);S.need=0;/* 撲救放開球：身體剩下的左右、前後差慢慢退回去 */{const l=Math.hypot(S.hx||0,S.hz||0);if(nb&&l>.004&&dt>0&&(p.dive>0||R.gup>0)){const k=Math.max(0,1-(1+l*6)*dt/l);S.hx*=k;S.hz*=k;R.g.position.x+=S.hx;R.g.position.z+=S.hz;R.g.updateMatrixWorld(true);}else S.hx=S.hz=0;}   /* 放開球以後，剩下的高低差慢慢收掉，不要一格歸零 */if(nb&&S.wy&&dt>0){S.wy-=Math.sign(S.wy)*Math.min(Math.abs(S.wy),(.25+Math.abs(S.wy)*9)*dt);S.wy=capY(p,S.wy);if(p.y>0||S.wy<0){R.g.position.y+=S.wy;R.g.updateMatrixWorld(true);}}return 0;}
  const r=ballR(dt);R.g.updateMatrixWorld(true);
  const fore=mode==='bump'||mode==='dig',ground=p.y<=0&&!(p.dive>0)&&!(p.stun>0)&&!(p.rec>0);UU[0]=UU[1]=mode==='blockArm'?.5:0;
  const WM=mode==='dig'?CT.WARP_DIVE:mode==='over'?CT.WARP_OVER:mode==='block'||mode==='blockArm'?CT.WARP_BLOCK:CT.WARP_MAX;
  // 站在地上：先記下兩隻腳的位置和方向，身體補位之後用腿的 IK 把腳放回原地（身體可以往後坐、蹲低、側移，腳不會滑、不會陷進地板）
  const LG=ground?[legChain(R,0),legChain(R,1)]:null,FM=S.fm||(S.fm=[{},{}]);if(LG&&nb)LG.forEach((_,i)=>footMark(R,i?'L':'R',FM[i]));else if(LG)LG.forEach((C,i)=>{C.h.getWorldPosition(FT[i]);C.h.getWorldQuaternion(FQ[i]);});
  S.warp.set(0,0,0);const wy0=S.wy||0;
  const shift=()=>{const n=V.sh.length();if(n<.002)return;const left=(ground?Math.min(nb&&mode==='bump'?.42:WM,nb&&mode==='bump'?.42:CT.WARP_GND):WM)-S.warp.length();   /* 站在地上腳是釘住的：身體補位超過 22 公分腿就被拉直、整個人像木板往前倒（2026-12-02 獨立複查 bump1、bump2），所以地上的補位另外設上限 */if(left<=0)return;if(n>left)V.sh.multiplyScalar(left/n);if(mode==='dig'&&S.warp.y+V.sh.y>.12)V.sh.y=.12-S.warp.y;if(!ground&&V.sh.y<0)V.sh.y=Math.max(V.sh.y,-Math.max(0,floorGap(R)));   /* 飛撲、起身：身體往球補位不能把人壓到地板下面（以前肩膀被拉到離地 16 公分，骨盆跟著到地板下 20 公分、腳到地板下 1 公尺） */   /* 飛撲：身體最多往上補 12 公分，剩下的讓手臂去搆（以前整個人被抬到球的高度，趴著浮在地板上、跟影子分開） */mateRoom(p,R);   /* 新規格的角色：站在地上不把人往上抬（腳會離地），差的給手臂；其他時候身體上下一格最多多動 3 公分，不會碰到球那一格整個人跳一下 */
    if(nb){const v=vy_(mode,dt),y=mode==='block'?Math.min(S.warp.y+V.sh.y,lock?wy0:Math.max(0,.34-ry))/* 碰球之後只會愈補愈少 */:S.warp.y+V.sh.y,g=capY(p,clamp(ground?Math.min(y,fit?.07:mode==='serve'?.035:.015):y,wy0-v,wy0+v),mode==='block'?.5:1.2);V.sh.y=g-S.warp.y;}
    R.g.position.add(V.sh);S.warp.add(V.sh);S.wy=S.warp.y;R.g.updateMatrixWorld(true);};
  // 墊球（站著）：肩膀要在球的後上方，手臂伸直斜向前下（跟水平夾 20°～46°）才放得到球下面。肩膀太高就蹲低、太靠前就往後坐、球偏一邊就側移
  // 新規格的角色：整個人移到「片段裡的球」跟場上的球重疊（大部分在 bodyMotion.js 的 bmRoot 就走到了，這裡補最後幾公分和高低），手臂維持真人片段的樣子
  const fit=ca&&ca.m===mode&&mode!=='spike'&&mode!=='serve';
  // 手臂只在碰球前後各幾格貼住球（wa），其他時間照片段；碰完球之後身體從碰球時的位置慢慢放開
  if(fit){if(lock&&age>1e-6){wa=1-sstep(Math.max(0,age-lg)/(mode==='block'?REL:.06));/* 攔網：手壓完慢慢放開，不要馬上又彈回頭上 */if(S.hk!==h){S.hk=h;S.w0=null;}}else if(lock){wa=1;if(S.hk!==h){S.hk=h;S.w0=null;}}else if(wa<0)wa=w;}else wa=nb&&!lock&&wa>=0&&(mode==='spike'||mode==='serve')?Math.min(wa,w):w;   /* 扣球、發球：身體先慢慢補位，手最後三格才去貼球。揮臂最快的就是這三格，手太早貼過去會在球旁邊先慢下來 */
  const sp=fit&&mode!=='block';   // 差距分給軀幹、鎖骨、手臂的做法只給墊球、托球、撲救。攔網試過，平移和手離球都變遠（2026-12-30 量測），照原本的補位
  const lf=sp&&!lock&&R.glb.body.left||null,todo=o=>{const u=mode==='dig'&&lock&&h?h:c;o.set(u.x-R.g.position.x-ca.x,u.y-R.g.position.y-ca.y,u.z-R.g.position.z-ca.z);if(lf){o.x-=lf[0];o.y-=lf[1];o.z-=lf[2];}return o;};   // 還差多少（腳步還會自己走到的 left 不算，以前重複補了一次，先衝過頭再退回來）
  if(fit&&lock&&age>1e-6&&S.w0){V.sh.copy(S.w0).multiplyScalar(w);shift();}
  else if(fit){/* 差距分給骨盆高低、軀幹、手臂，剩下的才平移（bodyReach.js）。撲救：身體對準真正的碰球點，畫面上的球還差一點點（內插）就讓手臂去補，不然整個人會橫著抖一下 */todo(V.sh);if(sp){reachPlan(R,mode,V.sh,ground,S.pl);V.sh.copy(S.pl.move);}else S.pl.hip=0;V.sh.y=clamp(V.sh.y,mode==='dig'?-.3:-.34,mode==='dig'?.12:mode==='block'?.4:.16)+S.pl.hip;if(sp&&ground&&V.sh.y<0)/* 片段本來就蹲很低時，骨盆不再壓到離地 60 公分以下，大腿才不會貼到肚子 */V.sh.y=Math.max(V.sh.y,-Math.max(0,R.glb.body.b.hips.getWorldPosition(V.w).y-.6));V.sh.multiplyScalar(w);shift();if(lock)S.w0=(S.w0||new TH.Vector3()).copy(S.warp);}
  else if(mode==='bump'&&ground){const A0=armChain(R,0),A1=armChain(R,1);A0.u.getWorldPosition(V.s);A1.u.getWorldPosition(V.e);V.s.add(V.e).multiplyScalar(.5);
    A0.u.getWorldPosition(V.a);A0.f.getWorldPosition(V.b);A0.h.getWorldPosition(V.p);const L=V.a.distanceTo(V.b)+.72*V.b.distanceTo(V.p),qy=c.y-(r+CT.ARM)*.9,
      dy=clamp(V.s.y-qy,L*.34,L*(nb?.82:.72)),hd=Math.sqrt(L*L-dy*dy),fx=Math.sin(p.yaw),fz=Math.cos(p.yaw);
    V.sh.set(c.x-fx*(hd+.04)-V.s.x,qy+dy-V.s.y,c.z-fz*(hd+.04)-V.s.z).multiplyScalar(w);shift();}
  if(mode==='dig'&&!fit){const A0=armChain(R,0),A1=armChain(R,1);A0.u.getWorldPosition(V.s);A1.u.getWorldPosition(V.e);V.s.add(V.e).multiplyScalar(.5);
    A0.u.getWorldPosition(V.a);A0.f.getWorldPosition(V.b);A0.h.getWorldPosition(V.p);const L=V.a.distanceTo(V.b)+.75*V.b.distanceTo(V.p),fx=Math.sin(p.yaw),fz=Math.cos(p.yaw),qy=c.y-(r+CT.ARM)*.95;
    V.sh.set(c.x-fx*L*.97-V.s.x,Math.max(qy-L*.22,.16)-V.s.y,c.z-fz*L*.97-V.s.z).multiplyScalar(w);shift();}
  if(nb)lean(sp?w:0);
  // 手臂還要補多少：身體實際移動、轉動完之後，片段裡的球離場上的球還有多遠
  const rest=()=>{if(!sp)return null;const b=R.glb.body.b;todo(S.ar);b.handL.getWorldPosition(V.a);b.handR.getWorldPosition(V.b);V.a.add(V.b).multiplyScalar(.5).sub(b.spine2.getWorldPosition(V.b));S.ar.sub(V.w.crossVectors(S.tr,V.a));const l=S.ar.length();if(l>.45)S.ar.multiplyScalar(.45/l);return S.ar;};
  let arms=fit?near(p,R,mode,c,r,rest()):targets(p,R,mode,c,r);const CH=arms.map(i=>armChain(R,i));
  // 還搆不到的部分：整個人往球補。手掌：只補伸直了還不夠的（兩隻手取比較多的）；前臂：太近太遠都補，照「比較擠」的那隻手（寧可另一隻手碰不到，也不要手肘插進球裡）
  V.sh.set(0,0,0);let need=0;
  if(fit){if(!fore)arms.forEach((i,j)=>{const C=CH[j],eff=effOf(C,mode,UU[i]),L=reachOf(C,eff);C.u.getWorldPosition(V.s);V.a.subVectors(V.T[i],V.s);const D=V.a.length();if(D>L&&D-L>need){need=D-L;V.sh.copy(V.a).multiplyScalar((D-L)/D);}});}
  else if(fore){V.sh.copy(EX[ES[0]<ES[1]?0:1]);need=V.sh.length();}
  else arms.forEach((i,j)=>{const C=CH[j],eff=effOf(C,mode,UU[i]),L=reachOf(C,eff);C.u.getWorldPosition(V.s);V.a.subVectors(V.T[i],V.s);const D=V.a.length();if(D>L&&D-L>need){need=D-L;V.sh.copy(V.a).multiplyScalar((D-L)/D);}});
  const wb=mode==='spike'||mode==='serve'||nb&&mode==='block'&&!lock?w:wa;if(need>.002&&wb>0){V.sh.multiplyScalar(wb);shift();arms=fit?near(p,R,mode,c,r,rest()):targets(p,R,mode,c,r);}   // 人動了，目標重算一次
  // 上面有些情況不會動到身體（差很少、已經到上限），高低的限速還是要算：不然補了十幾公分的那一下會一格歸零、下一格又彈回來
  if(nb&&mode){const v=vy_(mode,dt),g=capY(p,clamp(S.warp.y,wy0-v,wy0+v),mode==='block'?.5:1.2);if(Math.abs(g-S.warp.y)>1e-4){R.g.position.y+=g-S.warp.y;S.warp.y=g;R.g.updateMatrixWorld(true);}S.wy=g;}
  // 攔網：身體左右、前後的補位也限速，定格時不動。以前對方扣球的那幾格一格滑 18 公分、碰球那格再跳 20 公分，人像被球吸過去；剩下的距離讓手臂去搆
  /* 撲救也一樣：球快落地才撲、最後一刻球路一變，整個人會被拉著一格衝半公尺；身體跟得上多少算多少，剩下的手伸過去 */const dgv=nb&&p.dive>0&&mode==='dig';
  if(nb&&(fit||mode==='block'||mode==='blockArm'||dgv)){let v=(sp&&lock&&ground?12/* 臨時才接球、來不及先補位：用三四格退到位，定格時也照走 */:PRES.hitstop>0?0:4)*dt,ox=S.hx||0,oz=S.hz||0;let dx=S.warp.x-ox,dz=S.warp.z-oz,L=Math.hypot(dx,dz);/* 撲救：照還有多久碰球平均分配 */if(dgv&&PRES.hitstop<=0)v=clamp(L/Math.max(lock||!(S.pt>=0)?.12:S.pt+dt,dt),4,13)*dt;/* 最多為了貼球移 1 公尺，再遠就是救不到的球，不要追 */if(dgv){const e=Math.hypot(S.warp.x,S.warp.z);if(e>1){const k=1-1/e,mx=S.warp.x*k,mz=S.warp.z*k;R.g.position.x-=mx;R.g.position.z-=mz;S.warp.x-=mx;S.warp.z-=mz;dx=S.warp.x-ox;dz=S.warp.z-oz;L=Math.hypot(dx,dz);R.g.updateMatrixWorld(true);}}if(L>v){const k=1-v/L,mx=dx*k,mz=dz*k;R.g.position.x-=mx;R.g.position.z-=mz;S.warp.x-=mx;S.warp.z-=mz;R.g.updateMatrixWorld(true);}S.hx=S.warp.x;S.hz=S.warp.z;}else S.hx=S.hz=0;
  S.need=S.warp.length();
  // 腳放回原地（身體升高超過 10 公分＝小跳，不釘腳）
  const pin=nb?1-sstep((S.warp.y-.04)/.14):S.warp.y<.1?1:0;   // 新規格的角色：慢慢放開，不在 10 公分上下來回切換
  if(LG&&nb&&mode==='bump'){const l=Math.hypot(S.warp.x,S.warp.z),k=l>.1?1-.1/l:0;if(k>0)for(const F of FM){F.toe.x+=S.warp.x*k;F.toe.z+=S.warp.z*k;}}   // 墊球：身體平移 10 公分以內腳釘在原地；超過的部分腳才跟著退，屁股不會懸在後面像要坐下去
  if(LG&&nb&&S.warp.lengthSq()>1e-6&&pin>0){const px=1/(R.glb.body.u*R.glb.m.scale.x);LG.forEach((C,i)=>{const s=i?'L':'R',F=FM[i],eff=o=>C.h.getWorldPosition(o);if(pin<1){R.glb.body.b['toe'+s].getWorldPosition(V.w);F.toe.lerp(V.w,1-pin);}footPin(R,s,F,px,(at,q)=>{solve(C,eff,at);solve(C,eff,at);C.h.parent.getWorldQuaternion(V.pq);C.h.quaternion.copy(V.pq.invert()).multiply(q);C.h.updateMatrixWorld(true);});});}
  else if(LG&&S.warp.lengthSq()>1e-6&&pin>0)LG.forEach((C,i)=>{const eff=o=>C.h.getWorldPosition(o);if(pin<1){eff(V.w);FT[i].lerp(V.w,1-pin);C.h.getWorldQuaternion(V.q);FQ[i].slerp(V.q,1-pin);}solve(C,eff,FT[i]);solve(C,eff,FT[i]);C.h.parent.getWorldQuaternion(V.pq);C.h.quaternion.copy(V.pq.invert()).multiply(FQ[i]);C.h.updateMatrixWorld(true);});
  let miss=0;
  // 墊球：先把手肘打直（沒先擺接球姿勢的人，碰球那一格手肘還彎著，直接解 IK 手肘會頂進球裡）
  if(fore&&!fit){CH.forEach(C=>{C.u.getWorldPosition(V.s);C.f.getWorldPosition(V.e);C.h.getWorldPosition(V.p);V.a.subVectors(V.p,V.e).normalize();V.b.subVectors(V.e,V.s).normalize();V.q.setFromUnitVectors(V.a,V.b);if(w<1){V.q1.set(0,0,0,1).slerp(V.q,w);V.q.copy(V.q1);}rotW(C.f,V.q);});}
  arms.forEach((i,j)=>{const C=CH[j],eff=effOf(C,mode,UU[i]);eff(V.p);
    // 照權重混合：目標＝現在的位置往真正的目標走 w
    if(!(wa>0))return;V.t.copy(V.p).lerp(V.T[i],wa);if(sp){turnClavicle(R,i?'L':'R',V.p,V.t);eff(V.p);}const top=sp&&mode!=='over'?.8:0;/* 托球不限：臨時托球手要從身體旁邊舉到頭上 */miss=Math.max(miss,solve(C,eff,V.t,top,fit&&fore));
    if(wa>.98)solve(C,eff,V.t,top,fit&&fore);   // 第二次修掉手腕、末端點不在一直線上的小誤差
    if(fore&&!fit)tangent(C,c,r+CT.ARM,i?1:-1,p,w);});
  S.miss=miss;return w;}
