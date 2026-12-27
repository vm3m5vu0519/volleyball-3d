// 自己操控：在整個球場上走、跑、跳、做動作。片段本來就知道腳往前走多遠，人就照那個距離前進
//   單位是片段的像素（408＝1 公尺）。每個動作：go 之後可以走開或接下一招，out 之後回到站著，off 球離手，hold＝按著不放會一直做
import { clamp } from '../../core/math.js';
import { lbAt, lbMix } from './actor.js';
import { lbHitAt, lbLen, lbPower } from './moves.js';
import { LBV, LB_COURT } from './stage.js';
import { LB, LBH, lbSm } from './state.js';

const LB_G=9.81*408,LB_WALK=534,LB_RUN=1056,LB_EDGE=1.4*408,LB_R=37;
const LB_DO={spike:[2.1,2.6,1.205],spike1:[1.85,2.38,1.195],spike2:[2,2.6,1.32],block:[1.55,1.93,.94],blockL:[1.4,1.56,.85],blockR:[1.48,1.64,.92],serve:[2.4,2.9,1.92],serve1:[1.75,2.4,1.29],spikeJ:[2.6,3.25,2.12],spikeF:[2.35,2.82,1.72],
  set:[1.4,2,.96],set1:[1.35,1.94,.93],set2:[1.4,2.04,.95],set3:[1.4,1.98,.88],bump:[1.55,2.09,.88],bump1:[1.5,2.09,.88],bumpLow:[2.4,2.7,.78],dive:[2,2.45,.617],dive1:[1.6,2,.517],dive2:[2.02,2.45,.717],cheer:[1.45,2.25,0],jump:[1.32,1.55,0]},lbFrom={jump:.2,cheer:.15};
const lbDo=k=>{const d=LB_DO[k];if(d)return d;const L=lbLen(k),h=lbHitAt(k)||0;return[Math.min(L-.1,h+.5),L-.02,0];};
const lbArc=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const lbDrive={on:false,x:0,z:0,yaw:0,v:0,ph:0,t:0,act:null,prev:null,next:null,fade:1,len:.3,free:null,was:null,last:''};
export function lbDriveHome(from){Object.assign(lbDrive,{x:0,z:0,yaw:0,v:0,ph:0,act:null,next:null,free:null,was:null,prev:from?{still:from}:null,fade:from?0:1,len:.4});}
export function lbDriveOn(from){if(lbDrive.on)return;lbDriveHome(from);lbDrive.on=true;}
// 回到跑道：人回原點、鏡頭一起搬，畫面不會跳；接著鏡頭慢慢轉回正面
export function lbDriveOff(){const D=lbDrive;D.on=false;LBV.yaw=lbArc(LBV.yaw-D.yaw);LBV.home=1;LBV.x=LBV.zz=0;LBV.hx=LBV.hz=0;Object.assign(D,{act:null,free:null,x:0,z:0,yaw:0});}
export function lbDriveDo(id,k){const D=lbDrive;D.last=id;if(D.act&&D.act.t<lbDo(D.act.k)[0])D.next=[id,k];else lbGo(id,k);}
function lbGo(id,k){const D=lbDrive;D.next=null;lbSwap({id,k,t:lbFrom[k]||0,v:k==='jump'?D.v:0,h:0},/^(serve|spike[JF])/.test(k)?.3:k==='jump'?.16:.2);}
function lbSwap(a,len){const D=lbDrive,A=D.act;if(A&&/^block[LR]$/.test(A.k)){const d=lbAt(A.k,A.t).q.hp[0];D.x+=Math.cos(D.yaw)*d;D.z-=Math.sin(D.yaw)*d;A.side=-d;}   // 往旁邊跨的攔網：人已經不在原地，把位置補上
  D.prev=D.fade<1&&D.now?{still:D.now}:A||{loco:1};D.act=a;D.fade=0;D.len=len;}
function lbLoco(){const v=lbDrive.v,st=lbAt('stand',lbDrive.t);if(v<4)return{...st,sp:0};const w=lbAt('walk',lbDrive.ph*lbLen('walk')),k=clamp((v-LB_WALK)/(LB_RUN-LB_WALK),0,1);const o=v<LB_WALK?lbMix(st,w,v/LB_WALK):lbMix(w,lbAt('run',lbDrive.ph*lbLen('run')),k);return{...o,sp:v};}
const lbSlide=(o,d)=>{const m=v=>[v[0]+d,v[1],v[2]],q={...o.q,hp:m(o.q.hp)};for(const s of'LR')q[s]={...q[s],w:m(q[s].w),b:m(q[s].b)};return{...o,q,ball:{...o.ball,p:m(o.ball.p)}};};
const lbPosOf=s=>{if(s.still)return s.still;if(s.loco)return lbLoco();const o=lbAt(s.k,s.t);return s.side?lbSlide(o,s.side):o;};
// 鍵盤要往哪走（照鏡頭的方向）
export function lbDriveWish(){const f=(LBH.keyOn('KeyW')?1:0)-(LBH.keyOn('KeyS')?1:0),r=(LBH.keyOn('KeyD')?1:0)-(LBH.keyOn('KeyA')?1:0);if(!f&&!r)return{x:0,z:0};const a=LBV.yaw+Math.PI+Math.atan2(-r,f);return{x:Math.sin(a),z:Math.cos(a),run:LBH.keyOn('ShiftLeft')};}
export function lbDriveStep(dt,w){const D=lbDrive,mv=!!(w.x||w.z);D.t+=dt;let hit=0;
  if(D.act){const A=D.act,[go,out,off]=lbDo(A.k),t0=A.t,h=lbHitAt(A.k),pw=lbPower(A.k),keep=/^(set|bump)/.test(A.k)&&LBH.keyOn(A.id)&&!mv;A.t+=dt;if(pw&&h!==null&&t0<h&&A.t>=h)hit=pw;
    if(off&&t0<off&&A.t>=off&&/^(spike|serve|block|set|bump|dive)/.test(A.k))A.off=1;
    if(A.t>=go&&D.next)lbGo(...D.next);else if(A.t>=out&&keep)lbGo(A.id,A.k);
    else if(A.t>=go&&mv||A.t>=out){const run=A.k==='jump'&&A.v>330&&mv;D.v=run?A.v*.85:0;if(run)D.ph=.02;lbSwap(null,run?.22:mv?.28:.42);}}
  if(D.prev&&D.prev.k)D.prev.t+=dt;
  let goal=0;if(!D.act&&mv){const d=lbArc(Math.atan2(w.x,w.z)-D.yaw);D.yaw+=d*(1-Math.exp(-dt*9));goal=(w.run?LB_RUN:LB_WALK)*Math.max(.15,Math.cos(Math.min(1.5,Math.abs(d))))*(D.wall?0:1);}
  if(!D.act){D.v+=clamp(goal-D.v,-2400*dt,1500*dt);if(!goal&&D.v<4)D.v=0;if(goal&&D.v<30)D.ph=.02;D.ph+=(.9775+.3340*clamp((D.v-LB_WALK)/(LB_RUN-LB_WALK),0,1))*dt;}
  D.fade=Math.min(1,D.fade+dt/D.len);if(D.fade>=1)D.prev=null;let o=lbPosOf(D.act||{loco:1});const own=D.act?o.ball.s:0;if(D.prev)o=lbMix(lbPosOf(D.prev),o,lbSm(0,1,D.fade));D.now={q:o.q,ball:o.ball,sp:o.sp};
  // 跑著起跳：在空中照原本的速度往前飄
  let sp=o.sp;if(D.act&&D.act.k==='jump'&&D.act.v>0)sp=D.act.v*(1-.5*lbSm(1.1,1.5,D.act.t));
  const nx=D.x+Math.sin(D.yaw)*sp*dt,nz=D.z+Math.cos(D.yaw)*sp*dt,X=LB_COURT.w/2+LB_EDGE,Z0=LB_COURT.z-LB_COURT.l/2-LB_EDGE,Z1=LB_COURT.z+LB_COURT.l/2+LB_EDGE,ox=D.x,oz=D.z;D.x=clamp(nx,-X,X);D.z=clamp(nz,Z0,Z1);D.wall=mv&&(D.x!==nx||D.z!==nz)&&Math.hypot(D.x-ox,D.z-oz)<.35*Math.abs(sp)*dt;
  return{...o,hit,world:lbBall(dt,o,own,sp)};}
// 球離手之後自己飛：重力、彈地，三秒後消失
function lbBall(dt,o,own,sp){const D=lbDrive,c=Math.cos(D.yaw),n=Math.sin(D.yaw),at=p=>[D.x+p[0]*c+p[2]*n,p[1],D.z+p[2]*c-p[0]*n],b=o.ball,p=at(b.p),A=D.act;
  if(A&&A.off===1){A.off=2;const e=lbAt(A.k,A.t+.05).ball.p,a=at(e);D.free={p:p.slice(),v:a.map((v,i)=>(v-p[i])/.05+[n*sp,0,c*sp][i]),t:0,spin:b.spin,of:A};}
  else if(D.free&&A!==D.free.of&&own>.6)D.free=null;
  const w=D.was;D.was={p,v:w&&dt>0?p.map((v,i)=>(v-w.p[i])/dt):[0,0,0],s:own};
  if(!D.free&&w&&w.s>.9&&!own)D.free={p:w.p.slice(),v:w.v.map(v=>clamp(v,-1500,1500)),t:.6,spin:b.spin};
  const L=D.free;if(!L)return{p,s:b.s,spin:b.spin};
  L.t+=dt;L.v[1]-=LB_G*dt;L.p=L.p.map((v,i)=>v+L.v[i]*dt);if(L.p[1]<LB_R){L.p[1]=LB_R;L.v[1]=Math.abs(L.v[1])*.66;if(L.v[1]<160)L.v[1]=0;L.v[0]*=.74;L.v[2]*=.74;}
  L.spin-=Math.hypot(L.v[0],L.v[2])*dt/LB_R*.5;if(L.t>3.1)D.free=null;return{p:L.p,s:1-lbSm(2.6,3.1,L.t),spin:L.spin};}
// 鏡頭看哪裡：身體現在的位置（飛撲、跨步攔網時身體會離開腳原本站的地方）；趴在地上時看低一點
export function lbDriveAt(){const D=lbDrive,h=LB.q?LB.q.hp:[0,400,0],c=Math.cos(D.yaw),n=Math.sin(D.yaw);return[(D.x+h[0]*c+h[2]*n)*LB.K,.62+.24*lbSm(120,340,h[1]),(D.z+h[2]*c-h[0]*n)*LB.K];}
