// 撲救的整段畫面（2026-12-26 第二輪，暫時版）：還在跑就開始壓低 → 最後一腳蹬出去 → 碰球 → 手先著地、胸口貼地滑 → 邊撐起來邊往要去的方向踏。
//   片段是同事的 dive（蹬地、騰空）和 dive2（趴地滑行、撐起），內容不改；這裡決定從哪一格開始、播多快、左右腳、兩段怎麼接、整個人在場上走哪條路。
//   模擬的位置、判定一格都不改：畫面上的人走一條「速度連續」的路，碰球那一刻剛好把手送到球上，其他時間追著模擬的位置走。
//   單位：片段是像素（408＝1 公尺），場上是公尺
import { clamp, lerp } from '../../core/math.js';
import { BODY_CLIPS } from '../../data/bodyClips.js';
import { predict } from '../../sim/ball/physics.js';
import { spd } from '../../sim/player/motion.js';
import { INTENT, moveOf } from '../../sim/intent.js';
import { PRES } from '../../sim/pres.js';
import { WORLD, sd } from '../../sim/world.js';
import { predictRel } from './contact.js';

const dvS=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);},dvW=a=>Math.atan2(Math.sin(a),Math.cos(a));
const DV_LIFT=.43,DV_GAP=.245;   // 離地、片段原本碰球的時刻；dive2 比 dive 早這麼多秒趴到地上
const DV_PRONE=[.62,1.24],DV_RUN=1.72,DV_END=2.1;   // dive2：趴著不動的那段、可以直接跑出去的時刻、站好的時刻
// 這支檔案裡的時刻是「撲救進行到哪一步」，不是片段的秒數；下面兩張表換算成同事這版片段的秒數（逐格比對姿勢得到的）。換新版片段只要重對這兩張表
const DV_A=[[0,0],[.3,.267],[.43,.395],[.5,.467],[.595,.557],[.7,.667],[.8,.784],[.9,.884],[1.1,1.117],[1.4,1.584],[2.4,3.1]],DV_B=[[0,0],[.3,.3],[.4,.42],[.6,.685],[.7,.79],[.8,.845],[.9,.93],[1.2,1.217],[1.4,1.4],[1.6,1.65],[1.7,1.82],[1.8,2.02],[1.9,2.24],[2.1,2.72],[2.45,3.3]];
const dvMap=(L,t)=>{let i=0;while(i<L.length-2&&t>L[i+1][0])i++;const s=j=>j<0||j>L.length-2?null:(L[j+1][1]-L[j][1])/(L[j+1][0]-L[j][0]),m=j=>{const a=s(j-1),b=s(j);return a===null?b:b===null?a:2*a*b/(a+b);},h=L[i+1][0]-L[i][0],u=clamp((t-L[i][0])/h,0,1),u2=u*u,u3=u2*u;return(2*u3-3*u2+1)*L[i][1]+(u3-2*u2+u)*h*m(i)+(3*u2-2*u3)*L[i+1][1]+(u3-u2)*h*m(i+1);};
const dvA=(T,t)=>T.sampleBody(BODY_CLIPS.dive,dvMap(DV_A,t)),dvB=(T,t)=>T.sampleBody(BODY_CLIPS.dive2,dvMap(DV_B,t));
const dvHand=q=>[(q.L.w[0]+q.R.w[0])/2,(q.L.w[1]+q.R.w[1])/2,(q.L.w[2]+q.R.w[2])/2];
let dvTab=null;
// 球多高就用片段的哪一刻去碰：高的球剛離地就碰（身體還斜著、比較短的魚躍），低的球等身體往下掉時才碰
function dvKey(y,T){if(!dvTab){dvTab=[];for(let t=.47;t<.69;t+=.01)dvTab.push([t,dvHand(dvA(T,t))[1]/408]);}
  const h=y-.2;let b=dvTab[0];if(h>=.57)return lerp(.51,.48,dvS(.57,.72,h));for(const r of dvTab)if(r[0]>.51&&Math.abs(r[1]-h)<Math.abs(b[1]-h))b=r;return b[0];}
// 球在身體前面多遠（公尺）：近的在低弓步時就撈到、順勢撲倒；遠的才是手伸長的魚躍。片段的手愈晚伸得愈長
let dvTz=null;
function dvNear(z,T){if(!dvTz){dvTz=[];for(let t=.45;t<=.5;t+=.01)dvTz.push([t,dvHand(dvA(T,t))[2]/408]);}for(const r of dvTz)if(r[1]+.06>=z)return r[0];return .5;}
// 快要撲了嗎（0～1）：玩家按了、還在等時機；電腦判斷跑過去來不及。先把重心壓低、步伐加大，不要站直著跑到最後一刻才蹲
export function diveSoon(p){const W=WORLD,b=W.ball;if(!b||W.state!=='play'||p.y>0||p.dive>0||p.rec>0||p.stun>0||b.lastTeam===p.team&&b.touches>=3)return 0;
  if(p.human&&!(p.diveQ&&p.diveQ.s===b.serial))return 0;if(!p.human&&!(b.call&&b.call[p.team]===p&&b.lastTeam!==p.team))return 0;
  const L=predict(.45);if(!L||Math.sign(L.x)!==sd(p.team))return 0;if(p.human)return .75*dvS(1.15,.66,L.t);
  const d=Math.hypot(L.x-p.x,L.z-p.z);return d<1.1||d/Math.max(1,spd(p))<L.t-.02?0:.8*dvS(1,.45,L.t);}
// 身體一格最多走多遠：不管是趕著碰球還是補位置，都不能比真人衝刺還快（球快落地才撲的時候，剩下的時間趨近 0，照算會一格衝半公尺）
const dvCap=(D,x,z,h,m)=>{const dx=D.x-x,dz=D.z-z,l=Math.hypot(dx,dz),L=m*h+.002;if(l>L){D.x=x+dx*L/l;D.z=z+dz*L/l;}const v=Math.hypot(D.vx,D.vz);if(v>m){D.vx*=m/v;D.vz*=m/v;}};
// 等速追：位置用臨界阻尼的彈簧跟著目標走，速度不會一格跳掉
//   更新率低時一格拆成幾小步（跟 gmSway 一樣的理由：一步跨太大會越彈越遠）
const dvSpring=(D,x,z,vx,vz,w,H)=>{const n=Math.ceil(Math.min(H,.25)*60-.01)||1,h=H/n;for(let i=0;i<n;i++){const ax=w*w*(x-D.x)+2*w*(vx-D.vx),az=w*w*(z-D.z)+2*w*(vz-D.vz);D.vx+=ax*h;D.vz+=az*h;D.x+=D.vx*h;D.z+=D.vz*h;}};
const dvTurn=(D,y,w,h,m)=>{const a=clamp(w*w*dvW(y-D.y)-2*w*D.yv,-160,160);D.yv=clamp(D.yv+a*h,-m,m);D.y+=D.yv*h;};
// 上半身（胸、頭、手）先混進蹬地那格的前傾、手往前伸，腳和骨盆不動
function dvLean(q,w,m,T){if(!(w>.02))return q;let a=dvA(T,.27);if(m)a=T.mirrorBody(a);const o=[0,1,2].map(i=>q.hp[i]-a.hp[i]),sh=S=>({...a[S],w:a[S].w.map((n,i)=>n+o[i])}),x=T.mixBody(q,{...q,cq:a.cq,nq:a.nq,L:sh('L'),R:sh('R')},w),r={...q,cq:x.cq,nq:x.nq};for(const S of'LR'){const y=x[S];r[S]={...q[S],w:y.w,e:y.e,d:y.d,n:y.n};}return r;}
// 每一格呼叫。回傳 null＝不是撲救；否則 {q 姿勢, k 片段, t 時刻, cut 要不要重新銜接, len 銜接多久, plant 腳要不要踩地, ca 碰球時球相對身體在哪, sp 跑步速度, ref}
//   T＝bodyMotion.js 借來的工具
export function diveStep(p,R,dt,s,Y,M,Kw,T){const g=R.g.position,now=WORLD.time-(1-PRES.ALPHA)/60,on=p.dive>0&&s.pose==='dive',hs=PRES.hitstop>0;let D=M.D;if(p.dive>(M.dp||0)+.01)M.dN=(M.dN||0)+1;M.dp=p.dive;   // 第幾次撲：倒數變大＝又撲了一次（只看，不在模擬裡記）
  // 照比賽時間走（預設是真實時間的 0.85 倍，慢動作時更慢）：「還有多久碰球」是比賽時間，照真實時間播會先衝過頭、再停在半空等
  const dn=now-(M.dn0??now);M.dn0=now;if(!hs&&dt>0)M.dr=lerp(M.dr??.85,clamp(dn/dt,0,1.2),1-Math.exp(-dt*6));const h=hs||!(dt>0)?0:dn>0&&dn<dt*1.2?dn:dt*clamp(M.dr??.85,.2,1)/* 連線時比賽時間一段一段跳 */,ha=hs?dt*.4:h,rt=clamp(M.dr??.85,.3,1);M.gd=h;
  const far=D&&Math.hypot(D.x-g.x,D.z-g.z)>(p.human?3:5);if(far||s.pose==='stun'||s.intro)D=M.D=null;
  if(!on&&!(D&&(D.ph!==3&&s.pose==='getup'))){   // 不在撲：剩下的位置差、角度差慢慢收掉
    if(!D)return null;if(D.hand||D.ph===4){D.hand=0;M.k='up';M.s0=false;if(M.gm){M.gm.sx=p.vx;M.gm.sz=p.vz;}}/* 起跑接回平常的跑步：照新動作銜接，已經在跑了，不要再算一次「起步」往前壓 */if(D.ph!==3){D.ph=3;D.n=0;R.gup=0;}D.n+=h;const w=p.y>0||p.swing>0?16:lerp(p.human?5:4,13,dvS(0,p.human?.5:.9,D.n));const px=p.vx||0,pz=p.vz||0,x0=D.x,z0=D.z;
    dvSpring(D,g.x,g.z,px,pz,w,h);dvCap(D,x0,z0,h,p.y>0||p.swing>0?13:Math.max(p.human?9:7.6,Math.hypot(px,pz)*1.15));const vd=Math.hypot(D.vx,D.vz),back=!p.human&&vd>.6&&!(p.y>0)&&!(p.swing>0)&&Math.hypot(D.x-g.x,D.z-g.z)>.25;/* 電腦還在補位置：腳步、面向都照畫面上實際的速度，不會站著平移 */if(back){s.sp=vd;s.run=true;}dvTurn(D,back?Math.atan2(D.vx,D.vz):R.g.rotation.y,p.swing>0?16:lerp(8,14,dvS(0,.3,D.n)),h,p.swing>0?14:9);/* 腳步朝實際移動的方向踏，身體還沒轉完也不會倒著滑 */if(back){R.gd=1;R.gb=false;}if(back||Math.hypot(px,pz)>.8&&!R.gb)R.ga=clamp(dvW(Math.atan2(D.vx,D.vz)-D.y),-1.22,1.22);const e=Math.hypot(D.x-g.x,D.z-g.z);
    if(D.n>.12&&e<.012&&Math.abs(dvW(D.y-R.g.rotation.y))<.03||D.n>1.5){M.D=null;return null;}g.x=D.x;g.z=D.z;R.g.rotation.y=R.yv=D.y;R.yHold=null;return null;}
  if(on&&(!D||D.ph===3||D.id!==M.dN&&p.diveT-p.dive<.03&&D.ph>0)){const o=D,l=M.lp||{x:g.x,z:g.z,vx:p.vx,vz:p.vz,y:R.g.rotation.y};   // 開始：從上一格畫面的位置、速度、面向接下去
    D=M.D={ph:0,t:0,m:false,x:l.x,z:l.z,vx:l.vx/rt,vz:l.vz/rt,/* 起始速度不能比模擬快 */y:l.y,yv:o?o.yv:0,c:M.dw||0,hit:p.hit,r:1,t0:now,yb:.6,cut:0};D.id=M.dN;const vm=Math.hypot(p.vx,p.vz)+.6,v0=Math.hypot(D.vx,D.vz);if(v0>vm){D.vx*=vm/v0;D.vz*=vm/v0;}}
  const x0=D.x,z0=D.z;D.lf=null;
  // 自己操作的人按著方向鍵：不趴平、不慢慢滑，手撐一下就直接接成壓低的起跑，畫面要跟手。電腦、沒按方向鍵的照舊滑完再起來
  let want=null;if(p.human&&!on&&D.ph>0&&D.ph<4&&WORLD.state==='play'){const iv=dvIntent(p);if(Math.hypot(iv.x,iv.z)>.3)want=iv;}
  if(want||D.ph===4)return dvRun(p,R,dt,h,hs,Y,M,Kw,T,D,want);
  const got=D.hit!==p.hit,ux=Math.sin(D.y),uz=Math.cos(D.y);let cut=false,len=.14;
  // ---- 還有多久碰到球、球那時候在哪裡
  const pr=on&&!got&&!D.miss?predictRel(p,'dig',60):null;if(pr&&!pr.end){const k=p.human?.85:1;D.T=pr.tau+(1-PRES.ALPHA)/60;D.bx=p.x+p.vx*k*pr.tau+pr.x;D.bz=p.z+p.vz*k*pr.tau+pr.z;D.yb=pr.y+p.y;D.sure=1;}
  else if(!got&&!on)D.miss=1;   // 撲完了還是沒碰到球：照樣往下落地，不能停在半空
  else if(!got){D.T=(D.T??Math.max(.05,p.dive-.17))-h;if(D.T<-.03)D.miss=1;}
  // 照現在的速度，碰球前最少會往前多少：扣掉之後球離身體多遠，就用片段的哪一刻去碰。身體只會往前，不會為了對片段退回去
  if(D.ph<1){D.tk=dvKey(D.yb,T);if(D.sure){const dx=D.bx-D.x,dz=D.bz-D.z,L=Math.hypot(dx,dz)||1,v0=Math.max(0,(D.vx*dx+D.vz*dz)/L);D.zc=clamp(L-v0*Math.max(D.T,.02)/2.1,.42,1.2);if(D.zc<.96)D.tk=Math.min(D.tk,dvNear(D.zc,T));}}
  const tk=D.tk;
  if(D.ph<2&&!got&&!D.miss&&h>0&&!hs){const Tm=Math.max(D.T,.03);
    // 面向：轉到「身體 → 球」的方向；還有時間就慢慢轉
    const tx=D.sure?D.bx-D.x:p.vx,tz=D.sure?D.bz-D.z:p.vz;if(Math.hypot(tx,tz)>.35&&Tm>.06)dvTurn(D,Math.atan2(tx,tz),clamp(4/Tm,9,17),h,13);
    // 走的路：碰球那一刻身體要在「球往回退一個手臂片段距離」的地方；壓低的那一兩步先把速度收到「剛好到得了」，之後蹬地、騰空都維持這個速度，不會飛到一半停住；速度連續
    if(D.sure){const a=D.y,c=Math.cos(a),n=Math.sin(a),o=D.off||[0,0],sx=p.x+p.vx*D.T,sz=p.z+p.vz*D.T,ox=D.bx-(o[0]*c+o[1]*n)-sx,oz=D.bz-(o[1]*c-o[0]*n)-sz,ol=Math.min(1,.8/(Math.hypot(ox,oz)||1)),X=sx+ox*ol,Z=sz+oz*ol/* 最多離模擬 0.8 公尺，剩下的手臂伸過去 */,T2=Math.max(Tm,.05),lim=80,kk=Math.max(8,2.4/T2),fx=clamp(kk*((X-D.x)/T2-D.vx),-lim,lim),fz=clamp(kk*((Z-D.z)/T2-D.vz),-lim,lim);D.vx+=fx*h;D.vz+=fz*h;D.x+=D.vx*h;D.z+=D.vz*h;{const m=5*Math.max(0,D.T-h);D.lf=[clamp(X-D.x,-m,m),0,clamp(Z-D.z,-m,m)];}/* 碰球前還會走到的部分，貼球不用再補 */}
    else dvSpring(D,g.x,g.z,p.vx,p.vz,9,h);}
  else if(h>0&&!hs){const up=D.ph===2&&s.pose==='getup'&&!(p.rec>0),w=up?p.human?lerp(2.5,7.5,dvS(1.45,DV_RUN,D.t2||0)):lerp(.3,4,dvS(1.4,DV_RUN,D.t2||0)):4;if(!p.human&&(D.ph===2&&(D.t2||0)<1.33||D.ph===1&&D.t>.66)){const f=Math.exp(-h*3.4);D.vx*=f;D.vz*=f;D.x+=D.vx*h;D.z+=D.vz*h;}/* 電腦趴著：照摩擦自己往前滑、慢慢停，不跟著模擬一格停住 */else dvSpring(D,g.x,g.z,up&&!p.human?p.vx*dvS(1.4,DV_RUN,D.t2||0):p.vx,up&&!p.human?p.vz*dvS(1.4,DV_RUN,D.t2||0):p.vz,w,h);
    // 起身太慢、人已經跑遠：身體最多落後 1 公尺。電腦在模擬裡撲完 0.15 秒就全速跑，照跟的話是趴著被拖走：讓身體先留在原地（最多落後 2.6 公尺），站起來再用跑的追上
    const ex=D.x-g.x,ez=D.z-g.z,e=Math.hypot(ex,ez),mx=p.human?1:2.6;if(e>mx){const f=1-Math.exp(-h*10);D.x-=ex*(1-mx/e)*f;D.z-=ez*(1-mx/e)*f;}
    const ai=!p.human&&Math.hypot(p.tx-p.x,p.tz-p.z)>1;if(up&&(ai||Math.hypot(p.vx,p.vz)>1))dvTurn(D,ai?Math.atan2(p.tx-p.x,p.tz-p.z):Math.atan2(p.vx,p.vz),lerp(1.5,8,dvS(DV_PRONE[1]-.1,DV_RUN,D.t2||0)),h,p.human?9:6);else{D.yv*=Math.exp(-h*9);D.y+=D.yv*h;}}
  // 還在跑的時候就先算好碰球那一刻球會在身體前面多遠，手臂貼球（contact.js）才不會中途換算法、身體被拉一下
  if(D.ph===0&&D.sure){const c=dvHand(dvA(T,D.tk)),mm=D.m?-1:1;D.off=[c[0]*mm*Kw,dvReach((c[2]+26)*Kw,D.zc)];D.oy=(c[1]+70)*Kw;}
  const v=Math.hypot(D.vx,D.vz),vf=D.vx*ux+D.vz*uz;let q,k,t,plant=false,ref=null;
  // ---- 0：還在跑／站著，重心一路往下壓；腳對得上片段的蹬地腳、時間也對得上就接進去
  if(D.ph===0){const w=dvS(.6,.3,D.T);D.c=Math.min(Math.max(D.c,w),D.c+h*5);let best=null;const last=M.last;
    if(got||D.miss||p.dive<.14)best={t:Math.max(0,Math.min(DV_LIFT,tk-.05)),m:D.m,e:0};
    else if(last&&D.T<.62)for(const m of[false,true])for(let a=v>1.5?.22:0;a<=Math.min(.4,tk-.02);a+=.02){const r=dvNeed(a,tk,v),bad=Math.abs(Math.log(Math.max(.02,D.T)/r));if(bad>.45&&!(D.T<.24&&a>.3))continue;
      let c=dvA(T,a);if(m)c=T.mirrorBody(c);let e=Math.abs(c.hp[1]-last.hp[1])*.8;for(const S of'LR')e+=Math.hypot(c[S].b[0]-last[S].b[0],(c[S].b[1]-last[S].b[1])*1.4,c[S].b[2]-last[S].b[2]);e+=bad*(D.T<.3?500:260);if(!best||e<best.e)best={t:a,m,e};}
    const lim=v<1.5?900:lerp(900,260,dvS(.24,.44,D.T));
    if(best&&best.e<lim){D.ph=1;D.t=best.t;D.m=best.m;D.tk=Math.max(tk,D.t+.03);cut=true;len=clamp(D.T*.55,.1,.2);const c=dvHand(dvA(T,D.tk)),mm=D.m?-1:1;D.off=[c[0]*mm*Kw,dvReach((c[2]+26)*Kw,D.zc)];D.oy=(c[1]+70)*Kw;D.r=0;}
    else{k='loco';t=0;q=T.loco(D,v,h);/* 重心只往下、不往上：原本就蹲著的，從現在的高度接著往下壓 */if(last&&h>0)D.hy=Math.min(D.hy??last.hp[1],last.hp[1]);q=T.crouch(q,Math.max(1.25*D.c,D.hy?clamp((q.hp[1]-D.hy)/62,0,2):0));
      // 邊跑邊把手從擺臂換成往前伸：上半身先混一部分蹬地那格的姿勢，腳還是跑步的腳
      q=dvLean(q,.75*D.c,D.m,T);plant=true;if(!D.go0){D.go0=1;cut=true;len=.16;}}}
  // ---- 1：蹬地 → 騰空 → 碰球 → 往下掉。蹬地照實際的速度播（腳踩得住），騰空照還有多久碰球播
  if(D.ph===1){k='dive';const fl=(D.tk-DV_LIFT);let r;
    if(!got&&!D.miss){const T1=Math.max(D.T,.016);if(D.t<DV_LIFT&&D.tk>DV_LIFT)r=clamp((DV_LIFT-D.t)/Math.max(T1-Math.max(fl,0)/.7,.03),.7,2.8);else r=clamp((D.tk-D.t)/T1,.35,2.2);}else r=D.t<DV_LIFT?1.6:1.12;
    D.r=D.r?lerp(D.r,r,1-Math.exp(-dt*30)):r;if(got&&!D.g1){D.g1=1;if(D.t<D.tk-.09){cut=true;D.t=D.tk-.03;len=.14;}}   // 比預測早碰到：差很多才接過去，差一點就照播
    if(!cut||D.g1)D.t+=ha*D.r;if(!got&&!D.miss)D.t=Math.min(D.t,D.tk+.02);
    // 近的球在蹬出去的那一刻就碰到，碰完照樣低低地撲出去；手快著地時接到趴地那段
    const gap=DV_GAP,m0=clamp(D.tk-.03,.57,.63),w=dvS(m0,m0+.16,D.t);t=D.t;q=dvA(T,D.t);if(w>0)q=T.mixBody(q,dvB(T,Math.max(0,D.t-gap)),w);plant=D.t<DV_LIFT;/* 片段前面是從站著跨步，上身還直：先維持已經壓下去的前傾，到蹬地那格接上 */if(D.t<.3)q=dvLean(q,.8*(1-dvS(.2,.3,D.t)),false,T);ref=w>.5?['dive2',dvMap(DV_B,Math.max(0,D.t-gap)),D.m]:['dive',dvMap(DV_A,D.t),D.m];
    if(D.t>=m0+.18){D.ph=2;D.t2=D.t-gap;D.tg=now;}}
  // ---- 2：胸口貼地滑 → 撐起 → 踏出去。趴著不動那段照「還要滑多久」放快；要跑就快一點撐起來
  else if(D.ph===2){const go=!on&&(!(p.rec>0)&&Math.hypot(p.vx,p.vz)>.8||!p.human&&Math.hypot(p.tx-p.x,p.tz-p.z)>1);/* 電腦：滑完就開始撐，不要等模擬跑起來才動 */D.go=go?1:D.t2>1.5?0:D.go;const f=D.go?1:0;let r=D.t2<DV_PRONE[0]?1.1:D.t2<DV_PRONE[1]?(on?3:lerp(2.8,p.human?6:5.5,f)):lerp(1.15,p.human?2.1:2,f);
    if(D.t2>DV_PRONE[1]-.08&&on)r=0;D.r=lerp(D.r,r,1-Math.exp(-dt*14));D.t2+=ha*D.r;if(D.t2>1.22&&D.t2<1.33&&!on){D.t2=1.33;D.r=.7;cut=true;len=.22;}/* 片段裡手收回身體下面只花兩格，快播會像彈一下：改成從趴著慢慢混到撐地那格 */k='dive2';t=D.t2;q=dvB(T,t);ref=['dive2',dvMap(DV_B,t),D.m];
    if(t>=(D.go?DV_RUN:DV_END)){R.gup=0;D.ph=3;D.n=0;}else R.gup=Math.max(.02,(DV_END-t)/1.25);}
  if(D.m&&k!=='loco')q=T.mirrorBody(q);
  // 騰空、滑行時身體不會整格不動：背和手跟著氣勢輕輕動
  if(k!=='loco'){const a=now*9+D.t0*7,e=dvS(.4,.5,k==='dive'?D.t:1)*(k==='dive2'&&D.t2>1.25?0:1);for(const[S,m]of[['L',1],['R',-1]])q={...q,[S]:{...q[S],b:[q[S].b[0],Math.max(7,q[S].b[1]+5*e*Math.sin(a+m)),q[S].b[2]]}};}
  dvCap(D,x0,z0,h,Math.max(p.human?8:7.6,Math.hypot(p.vx,p.vz)*1.25));
  const rx=D.x-g.x,rz=D.z-g.z;/* 畫面比模擬偏多少，手貼球（contact.js）要用 */g.x=D.x;g.z=D.z;R.g.rotation.y=R.yv=R.yHold=D.y;
  let ca=null;if(D.miss&&!D.mt)D.mt=now;if(D.off&&!(D.mt&&now-D.mt>.3)&&(!got||now-(p.hit?p.hit.t:0)<.26)){const c=Math.cos(D.y),n=Math.sin(D.y);ca={m:'dig',x:D.off[0]*c+D.off[1]*n,y:D.oy,z:D.off[1]*c-D.off[0]*n};}
  return{q,k,t,cut,len,plant,ca,left:D.lf,sp:v,ref,rx,rz,hold:D.ph===0};}
// 想往哪走：自己那位看按鍵（INTENT.cur 只有自己的），連線的其他人只看得到實際速度
const dvIntent=p=>p===WORLD.human?moveOf(INTENT.cur):Math.hypot(p.vx,p.vz)>.8?{x:p.vx,z:p.vz}:{x:0,z:0};
// 撐一下就跑（0.1 秒撐地 → 低姿勢起跑 → 0.4 秒內抬到跑步的高度）。位置緊跟模擬，腳步照實際速度踩
function dvRun(p,R,dt,h,hs,Y,M,Kw,T,D,want){const g=R.g.position,x0=D.x,z0=D.z,px=p.vx||0,pz=p.vz||0,L=M.last;let cut=false,len=.14,k,t=0,q;
  if(D.ph!==4){D.ph=4;D.n=0;D.lo=0;D.vs=undefined;cut=true;D.off=null;D.m4=D.m;}D.n+=h;const iv=dvIntent(p),go=Math.hypot(px,pz)>.8;
  if(h>0){dvSpring(D,g.x,g.z,px,pz,15,h);dvCap(D,x0,z0,h,Math.max(9,Math.hypot(px,pz)*1.3));const a=go?Math.atan2(px,pz):Math.hypot(iv.x,iv.z)>.3?Math.atan2(iv.x,iv.z):D.y;dvTurn(D,a,lerp(7,15,dvS(0,.12,D.n)),h,11);}
  const v=Math.hypot(D.vx,D.vz),push=!D.lo&&!(go&&D.n>.1)&&D.n<.3;
  if(push){k='dive2';t=1.4+Math.min(.34,D.n*2);q=dvB(T,t);if(D.m4)q=T.mirrorBody(q);}
  else{k='loco';if(!D.lo){D.lo=1;D.n=0;cut=true;len=.28;D.c4=clamp((350-(L?L.hp[1]:200))/62,.6,1.3);/* 壓太低（以前最多 35 公分）跑步擺動的那隻腳膝蓋會碰地，像跪著走；剩下的高低差交給銜接慢慢收 */}D.vs=lerp(D.vs??Math.min(v,1),v,1-Math.exp(-h*9));/* 模擬一格就有速度，步伐慢慢放大 */q=T.loco(D,D.vs,h);q=T.crouch(q,D.c4*(1-dvS(.05,.42,D.n)));}
  if(D.lo&&D.n>.42||D.n>.3&&!D.lo&&!go){R.gup=0;D.ph=3;D.n=.3;D.hand=1;}else R.gup=.1;
  const rx=D.x-g.x,rz=D.z-g.z;g.x=D.x;g.z=D.z;R.g.rotation.y=R.yv=R.yHold=D.y;return{q,k,t,cut,len,plant:true,ca:null,sp:v,ref:null,rx,rz,hold:false};}
// 球比片段的手近：手肘彎一點（最多短 32 公分），身體就不用為了對準球急煞到停
const dvReach=(z,zc)=>zc===undefined?z:Math.max(z-.32,Math.min(z,zc+.06));
// 從片段的 a 秒播到碰球要多久：蹬地那段身體跑多快就播多快，騰空照原速
const dvNeed=(a,tk,v)=>tk<DV_LIFT?Math.max(.02,tk-a)/clamp(v/2.9,.9,1.9):Math.max(0,DV_LIFT-a)/clamp(v/2.9,1,2.3)+Math.max(.02,(tk-Math.max(a,DV_LIFT))/.7);
