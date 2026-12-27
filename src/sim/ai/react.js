// AI 讀人：看對手的習慣和當下的動作做反應。隊友和對手的 AI 用同一套，對象是真人或 AI 都一樣。
//   攻擊習慣：記住每位攻手最近幾次打到哪裡，老是打同一個地方，攔網和防守會慢慢往那邊收
//   看肩膀：攻手起跳後身體朝哪邊，攔網手往那條球路靠
//   看起跳：球快到了攻手還站在地上＝打不了重扣，攔網不跳、防守往前收
//   提早起跳：舉球前就有攻手起跳（快攻或假動作），網前的攔網手有時會跟著跳
import { clamp, rnd } from '../../core/math.js';
import { SMARTR } from '../../data/balance.js';
import { D } from '../../data/difficulty.js';
import { HANDUP, M, PG } from '../../data/court.js';
import { aiBlockJumpMul, aiBlockTimingSpread } from '../../model/mechanics.js';
import { tg } from '../../model/tune.js';
import { predict } from '../ball/physics.js';
import { jumpProf } from '../player/motion.js';
import { WORLD, sd, team } from '../world.js';
import { talk } from '../feedback.js';
import { K, KP, kDone } from '../skills/kit.js';
import { hasT } from '../../data/traits.js';

export const RSTAT2={commit:0,free:0,replan:0,setRead:0,bite:0,seen:0,noB:0,mark:0,guess:0,guessHit:0}; // 測試用：各種反應發生的次數
// ---- 起跳騙不騙得到人（2026-12-02 使用者：「如果我起跳了，對面 AI 會被騙跳，但這是有機率的，可能我做太多次他就會反應過來」「舉球沒有要舉給我，我中途跑去扣了敵人好像都防不住」）----
//   每位攻手有一個「他跳起來是真的要打」的可信度 jb（0～1，一開始 0.5），對手看他「不是被舉球的人卻起跳」之後的結果慢慢修正：
//     跳了、球真的是他打的（搶球、快攻）→ 往 1 靠；跳了、球是別人打的（假跳）→ 往 0 靠。攔網手跟不跟他跳的機率照這個可信度。
//   所以：老是假跳 → 越來越騙不到；老是搶球 → 一起跳就有人跟，而且還在地上往網前跑的時候就先被盯上。
export const JB0=.5,JB_UP=.4,JB_DN=.8,JB_BACK=.3,JB_MARK=.62,BITE0=.9;   // BITE0：跟跳機率的底（乘上難度、攔網意願、可信度；一般難度第一次約七成）
export const jbOf=q=>q.jb??JB0;
const biteK=q=>clamp(jbOf(q)*2,.2,1.7);   // 可信度 0.5＝原本的機率
// 攻擊出手時結算：這一波起跳過、被對手看在眼裡的人（fkT），是真的打還是假跳
//   2026-12-02 使用者：「我假跳對面都不會跳」→ 原本第一次只有 38%、每假跳一次再乘 0.65，三四次之後剩一成；而且只在「舉球之後、還在往上升」那一小段才算。
//   改成：底從 .5 拉到 BITE0、每次假跳乘 JB_DN（.8）、正常被舉球扣球一次就往 0.5 回 JB_BACK（三成）＝有真有假就一直騙得到；一直假跳還是會越來越沒用。
//   被騙的攔網手事後會喊（被騙了），已經不信的時候也會喊（假的），看得出對手有在學。
function jbSettle(p){let any=0;for(const q of team(p.team)){if(!(q.fkT>0))continue;const live=WORLD.time-q.fkT<3,fb=q.fkB;q.fkT=0;q.fkB=null;if(!live)continue;const v=jbOf(q);if(q===p){any=1;q.jb=v+(1-v)*JB_UP;}else{q.jb=v*JB_DN;if(fb)talk(fb,['被騙了！','可惡！','假的啊！']);}}
  if(!any&&jbOf(p)<JB0)p.jb=jbOf(p)+(JB0-jbOf(p))*JB_BACK;}
// 舉球之後：不是被舉球的人也起跳了（搶球或假跳）→ 離他最近、還在地上的攔網手有機率丟下原本的攻手去跟他跳；
//   已經被認定「會搶球」的人（可信度高）在地上往網前衝的時候就先派一個人貼過去（盯人）。回傳值不用，結果記在攔網手的 b.mark。
export function biteBlock(t,front,hh,pre){const B=WORLD.ball,o=1-t,S=B.serial,DT=B.defT&&B.defT.s===S?B.defT:(B.defT={s:S,q:[null,null]}),free=b=>!b.human&&b.stun<=0&&b.y===0&&!(b.jumpAt>0)&&Math.abs(b.x)<2.4;
  for(const q of team(o)){if(q===hh||q===B.lastP||q.stun>0||Math.abs(q.x)>3.6||pre&&(q===B.setter||q.role==='set'))continue;
    const near=()=>front.filter(b=>free(b)&&Math.abs(b.z-q.z)<3.4&&!(b.mark&&b.mark.s===S&&b.mark.q!==q)).sort((a,c)=>Math.abs(a.z-q.z)-Math.abs(c.z-q.z))[0];
    if(q.y>.05&&q.vy>-1.5){ /* 一次起跳只看一次（biteT）；舉球前就跳的也算（pre，以前另外算、機率更低、要離攔網手 1.8 公尺內） */
      if(!pre&&q['biteS'+t]!==S){q['biteS'+t]=S;if(!DT.q[t]&&rnd()<clamp(.2+jbOf(q)*.8,0,.95)*clamp(D(q).read,.5,1.2))DT.q[t]=q;}
      if(WORLD.time-(q['biteT'+t]??-9)<1.1)continue;q.fkT=WORLD.time;
      // 後排也看到了：照可信度決定要不要改成防他（站位、分區以他為中心）。一開始約六成、搶過幾次之後幾乎一定
      const b=front.find(b=>b.mark&&b.mark.s===S&&b.mark.q===q&&free(b))||near();if(!b){RSTAT2.noB++;continue;} /* 這一格沒有空的攔網手（還沒回到網前、已經要跳別人）：他還在空中就下一格再看 */q['biteT'+t]=WORLD.time;RSTAT2.seen++;
      const marked=b.mark&&b.mark.s===S,pr=hasT(b,'reader')?jbOf(q)*jbOf(q)*1.6:BITE0*tg('fake')*D(b).blk*aiBlockJumpMul(b)*biteK(q)*(1+(KP(q,'fake').bite||0)); /* 讀心：只在他常常真的打的時候才跟 */
      if(rnd()>(marked?Math.max(pr,.85):pr)){if(marked)b.mark=null;else if(jbOf(q)<.36&&rnd()<.6)talk(b,['假的！','不會再上當！','別理他！']);continue;}RSTAT2.bite++;q.fkB=b;K(q,'fake');kDone(q,'fake',{q:1,foe:b});if(!marked&&jbOf(q)>=JB_MARK)talk(b,['又是他！','他要打！']);b.mark={s:S,q};b.blockTried=S;
      const th=q.vy/PG,tb=jumpProf(b,0,'blk').tApex;b.jumpAt=WORLD.time+Math.max(.02,th-tb+.12+(rnd()-.5)*aiBlockTimingSpread(b));}
    else if(!pre&&q.y===0&&jbOf(q)>=JB_MARK&&q.markS!==S&&Math.abs(q.x)<3.2&&(q.loadT>0||(q.vx||0)*-sd(o)>1.5)){q.markS=S;const b=near();if(!b||rnd()>clamp((jbOf(q)-.4)*1.6,0,.9)*D(b).read)continue;RSTAT2.mark++;b.mark={s:S,q};talk(b,['盯住他！','看好他！']);}}
  return DT.q[t];}
// 攻擊習慣（指數平均）：d 離網距離、z 左右、sp 落點分散的程度；n 次數
// ---- 落點分布（2026-12-02 使用者：「我會扣得很垂直，幾乎定在三米或者邊邊角角，離 AI 很遠的地方」「我沒辦法感受到學習行為，對應每個行為的機率計算」）----
//   上面的「攻擊習慣」只記一個平均落點，輪流打兩三個地方平均就落在中間、分散程度變大，等於沒學到。
//   這裡把對方場地切成 9 格（離網 短／中／深 × 左／中／右），記每位攻手打每一格的次數（越舊的越不算，每次 ×0.88，大約記得最近 8 球）和那一格裡實際的落點。
//   防守時每一球「猜一格」：有 conf 的機率會猜（看過越多球越敢猜，最多 90%），猜哪一格照次數的 1.5 次方抽籤 → 一位後排提早站到那一格的落點。
//   所以：老是打同一個地方 → 幾乎每球都有人等在那；兩三個地方輪流打 → 照比例猜，猜錯的那幾球才有空檔。
export const HAB={decay:.88,pow:1.5,conf:.9,n0:1,nFull:5,p2:.25};
export const habCell=(d,z)=>(d<3.6?0:d<6.2?1:2)*3+(z<-1.5?0:z>1.5?2:1);
function habNote(p,d,z,wt=1){const H=p.hab||(p.hab={n:0,c:[0,0,0,0,0,0,0,0,0],d:[],z:[]}),k=habCell(d,z);for(let i=0;i<9;i++)H.c[i]*=HAB.decay;H.c[k]+=wt;
  if(H.d[k]===undefined){H.d[k]=d;H.z[k]=z;}else{H.d[k]+=(d-H.d[k])*.5;H.z[k]+=(z-H.z[k])*.5;}H.n+=wt;}
// 每一格的機率（給測試和畫面看）
export function habProb(h){const H=h&&h.hab;if(!H)return null;const w=H.c.map(c=>Math.pow(c,HAB.pow)),s=w.reduce((a,b)=>a+b,0)||1;return w.map(x=>x/s);}
// t 隊這一球猜攻手 h 會打哪：回傳 {k 第幾格,d,z,p 這一格的機率} 或 null（不猜）。同一球同一位攻手只抽一次
export function habGuess(h,t){const B=WORLD.ball,H=h&&h.hab;if(!B.habG||B.habG.s!==B.serial)B.habG={s:B.serial,h:[null,null],g:[null,null]};const G=B.habG;
  if(G.h[t]!==h){G.h[t]=h;G.g[t]=null;
    const nF=team(t).some(q=>D(q).smart)?SMARTR.hab:HAB.nFull; /* 困難以上的對手很快就記住落點 */
    if(H&&H.n>HAB.n0&&rnd()<clamp((H.n-HAB.n0)/(nF-HAB.n0),0,1)*HAB.conf){const P=habProb(h);let r=rnd(),k=0;for(;k<8;k++){r-=P[k];if(r<=0)break;}if(H.d[k]!==undefined){G.g[t]={k,d:H.d[k],z:H.z[k],p:P[k]};RSTAT2.guess++;
        // 第二個人：另外還有一格也常打（機率 HAB.p2 以上）→ 再派一個人守那一格
        let k2=-1;for(let i=0;i<9;i++)if(i!==k&&P[i]>=HAB.p2&&(k2<0||P[i]>P[k2]))k2=i;if(k2>=0&&H.d[k2]!==undefined)G.g[t].g2={k:k2,d:H.d[k2],z:H.z[k2],p:P[k2]};}}
    (B.habL||(B.habL=[null,null]))[t]=G.g[t];}
  return G.g[t];}
export function noteAtk(p,d,z,wt=1){jbSettle(p);habNote(p,d,z,wt); /* wt：吊球只算 TIPR.hab 球 */const T=p.tend||(p.tend={n:0,d,z,sp:3});
  if(T.n>0){T.sp+=(Math.hypot(d-T.d,z-T.z)-T.sp)*.35;T.d+=(d-T.d)*.35;T.z+=(z-T.z)*.35;}T.n++;}
// 有把握的程度 c（0～1）：至少看過 3 球，而且落點集中（分散超過 2.5 公尺就當作沒有固定習慣）
export function tendOf(h){const T=h&&h.tend;if(!T||T.n<3)return null;const c=clamp((T.n-2)/3,0,1)*clamp(1.15-T.sp/2.2,0,1);return c>.05?{c,d:T.d,z:T.z}:null;}
// 攻手站在 hz、打向習慣落點時，球大約從網子的哪裡過
export const tendCross=(h,T)=>{const hx=Math.max(.6,Math.abs(h.x));return h.z+(T.z-h.z)*hx/(hx+T.d);};
// 看肩膀：空中的攻手身體朝向延伸到網子的位置（真人＝鏡頭方向，AI＝起跳時決定的落點方向）
export function shoulderZ(h){const sx=Math.sin(h.yaw),cz=Math.cos(h.yaw);if(sx*-sd(h.team)<.25)return null; /* 沒有朝對面 */
  return clamp(h.z+cz/Math.abs(sx)*Math.abs(h.x),h.z-1.3,h.z+1.3);}
// 看起跳：球已經在往下掉、馬上就到站著伸手的高度，攻手還在地上 → 這球跳不起來扣，是推過來的球（每一球每隊判斷一次，八成看得出來）
export function freeRead(t,h){const B=WORLD.ball;if(!h||h.y>.05||h.jumpAt>0||h.loadT>0||B.vy>=0)return false;
  const L=predict(HANDUP+.2);if(L&&L.t>jumpProf(h,.6).tApex*.55)return false;
  if(!B.freeRd||B.freeRd.s!==B.serial)B.freeRd={s:B.serial};if(B.freeRd[t]===undefined){B.freeRd[t]=rnd()<.8;if(B.freeRd[t])RSTAT2.free++;}return B.freeRd[t];}
// 場上某個落點有多空：離最近的防守者幾公尺（站在網前跳起來攔網的人不算）
export function openAt(t,d,z){const x=sd(1-t)*d;let m=9;for(const q of team(1-t)){if(q.stun>0||q.y>.3&&Math.abs(q.x)<1.5)continue;m=Math.min(m,Math.hypot(q.x-x,q.z-z));}return m;}
// 在一塊區域裡找最空的點（試 n 個）
export function openSpot(t,d0,d1,n=4,zw=M.wid-.8){let best=null,bs=-1;for(let i=0;i<n;i++){const d=d0+rnd()*(d1-d0),z=(rnd()-.5)*2*zw,s=openAt(t,d,z)+rnd()*.6;if(s>bs){bs=s;best={d,z};}}return best;}
