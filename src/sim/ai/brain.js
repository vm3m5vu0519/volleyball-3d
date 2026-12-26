// 隊伍 AI：接發分配、跑位、進攻、防守
import { psOf } from '../../data/playstyles.js';
import { blkMul } from './mood.js';
import { brkSkip, dumpWant } from '../feats/effects.js';
import { clamp, rnd } from '../../core/math.js';
import { BUMPY, HANDUP, LINES, M, OVERY, PG } from '../../data/court.js';
import { D } from '../../data/difficulty.js';
import { aiBlockJumpMul, aiBlockReadErr, aiBlockTimingSpread, aiDiveRange, diveSpeedCap } from '../../model/mechanics.js';
import { chooseSetter, laneFor, magicSetter } from '../actions/set.js';
import { isFastT, isQ } from '../../data/sets.js';
import { aiPlan, planAim, softShot } from './planner.js';
import { defPlan } from './defense.js';
import { coverBy, isCover } from './cover.js';
import { tipBlind, tipDrag, tipMem } from './tipRead.js';
import { SMARTR, SPACE, TIPR } from '../../data/balance.js';
import { RSTAT2, biteBlock, habGuess, freeRead, shoulderZ, tendCross, tendOf } from './react.js';
import { predict, stepB } from '../ball/physics.js';
import { talk } from '../feedback.js';
import { startDive } from '../player/dive.js';
import { JSTAT, b0read, doJump } from '../player/jump.js';
import { jumpProf, spd } from '../player/motion.js';
import { spot } from '../rules/rally.js';
import { DEF6, backRow, is6 } from '../rules/rotation.js';
import { WORLD, sd, team, zm } from '../world.js';
import { hasT, leftyFools } from '../traits.js';
import { SYNC_LATE, syncOn, syncers } from '../skills/team.js';

// ---- 怪招（2026-12-03 使用者：「當然要有些奇怪的怪招才好玩」「不要單純調數值沒有遊戲性」）----
//   只有修羅難度的對手會（data/difficulty.js 的 trick）。都是玩家自己也做得到、看得出來、有辦法對付的招：
//   decoy 假跳：球舉給別人，另一位前排也助跑起跳，把攔網騙走（機率＝每一次進攻）
//   舉球員：每一位都像「魔術舉球」那樣常跳舉、常直接吊二次球（下面 mg）
//   （試過「第二球直接扣」：一傳 0.6 秒就到，攻手起跳到最高點也要 0.63 秒，量到一次都打不到，沒做）
//   kill  網前打掉：對方送過來的球（一傳過網、舉球飄過來、推太靠網）落下來經過離網 1～3.6 公尺的上空 → 前排直接跳起來扣回去（太貼網的球量過打不到，先不做）
export const TRICK={decoy:.45,kill:.85};
export const TSTAT={decoy:0,kill:0};   // 測試用：各怪招決定要用的次數
// 隊伍大腦：接發球誰接、舉球手跑位、攻手退到助跑點再衝、對方進攻時兩人攔網其他人分區防守
// ---- 起步有先後（2026-12-04 使用者：「每個人的行為都是一個行為觸發過後大家一起動，看起來很奇怪…不夠連貫不夠自然」）----
//   以前：有人碰到球的那一格，全隊的目標位置同時換、同時起步。現在把「大腦想去哪」（brain0 算的 p.tx／p.tz）和「腳實際往哪走」分開：
//   要處理這一球的人（喊球去接的、舉球員、攻手、快攻手、假跳的、攔網手、要閃球的、在空中或飛撲中的）馬上跟上；
//   其他只是補位、換站位的人：目標一次跳超過 LAG.jump 公尺才算「換了新位置」，各自晚 LAG.min～LAG.max 秒才起步（每個人、每一球不一樣，不用亂數、不影響其他隨機結果）；
//   小幅度的微調照樣每一格跟著，移動才連續。
export const LAG={jump:.7,min:.05,max:.3};
// 補位的人挑不同的點：想去的地方離玩家（看他 SPACE.lead 秒後的位置）、離要打球的人或排在前面的隊友太近，就往旁邊挪
function spread(T,U){for(let i=0;i<T.length;i++){const p=T[i];if(p.human||p.tx===undefined||U[i]||p===WORLD.server)continue;
  for(let j=0;j<T.length;j++){const q=T[j];if(q===p||!q.human&&!U[j]&&j>i||!q.human&&q.tx===undefined)continue;
    const qx=q.human?q.x+(q.vx||0)*SPACE.lead:q.tx,qz=q.human?q.z+(q.vz||0)*SPACE.lead:q.tz;let dx=p.tx-qx,dz=p.tz-qz,d=Math.hypot(dx,dz);if(d>=SPACE.gap)continue;
    if(d<.05){dx=p.x-qx;dz=p.z-qz;d=Math.hypot(dx,dz);if(d<.05){dx=0;dz=i%2?1:-1;d=1;}}
    const m=SPACE.gap-Math.min(SPACE.gap,Math.hypot(p.tx-qx,p.tz-qz));p.tx+=dx/d*m;p.tz+=dz/d*m;if(Math.abs(p.tx)<.4||Math.sign(p.tx)!==sd(p.team))p.tx=sd(p.team)*.4;}}}
function settle(t){const U=[];settle0(t,U);if(WORLD.state==='play')spread(team(t),U);}
function settle0(t,U){const B=WORLD.ball,now=WORLD.time,play=WORLD.state==='play'&&!!B,T=team(t);
  for(let i=0;i<T.length;i++){const p=T[i];if(p.human||p.tx===undefined)continue;const dx=p.tx,dz=p.tz;
    if(WORLD.state==='serve'&&p===WORLD.server){p.gx=dx;p.gz=dz;p.gT=0;continue;}   /* 發球員不延遲：站位和助跑終點只設一次，被延遲蓋掉就會走進場內發球（2026-12-05 修） */
    const urgent=play&&(B.call[t]===p||B.setter===p||B.quickMB===p||B.setInfo&&B.setInfo.hitter===p||p.approach||p.mark&&p.mark.s===B.serial||p.dgS===B.serial||p.y>0||p.dive>0||p.jumpAt>0
      ||B.lastTeam!==t&&B.lastTeam!==null&&B.touches>=1&&Math.abs(p.x)<2.4||B.dcy&&B.dcy.p===p||B.nk&&B.nk.p[t]===p||isCover(p)||tipBlind(p));
    U[i]=!!urgent;
    if(p.gx===undefined||urgent){p.gx=dx;p.gz=dz;p.gT=0;continue;}
    if(p.gT>0){if(now>=p.gT){p.gx=dx;p.gz=dz;p.gT=0;}}
    else if(Math.hypot(dx-p.gx,dz-p.gz)>LAG.jump)p.gT=now+(LAG.min+((i*7+t*3+(B?B.serial:0)*13)%10)/9*(LAG.max-LAG.min))*(play&&(B.atk||B.tip)&&B.lastTeam!==t?.4:1);   /* 對方扣球、吊球過來：補位的人也要快一點（延遲打四折） */
    else{p.gx=dx;p.gz=dz;}
    p.tx=p.gx;p.tz=p.gz;}}
export function brain(t){brain0(t);settle(t);}
function brain0(t){
  const mine=team(t),sdt=sd(t),ai=mine.filter(p=>!p.human);
  const go=(p,d,z)=>{p.tx=sdt*d;p.tz=z;};
  ai.forEach(p=>p.approach=false);
  const TK=ai.length?D(ai[0]).trick||0:0,canHit=p=>!backRow(p)&&p.y===0&&p.stun<=0&&p.rec<=0&&!(p.dive>0);
  // 怪招用：球會掉到 p 跳起來打得到的高度的地方（要在自己這邊、離網 lo～hi 公尺、跑得到）
  const hitAt=(p,lo,hi,dy=0)=>{const J=jumpProf(p,.7),L=predict(HANDUP+J.hApex-.05-dy);return L&&Math.sign(L.x)===sdt&&Math.abs(L.x)>lo&&Math.abs(L.x)<hi&&Math.abs(L.z)<M.wid&&Math.max(0,Math.hypot(p.x-L.x,p.z-L.z)-.7)/spd(p)+J.tApex+Math.sqrt(2*dy/PG)<L.t-.03?L:null;};
  // dy：在最高點往下 dy 公尺的地方打（太靠網的球到最高點的高度時還在對面，等它掉下來一點、過了網再打；提早跳，人往下掉的時候碰球）
  const hitRun=(h,ok,dy=0)=>{if(h.y!==0||h.stun>0)return;const J=jumpProf(h,.7),Lh=predict(HANDUP+J.hApex-.05-dy);if(!Lh||Math.sign(Lh.x)!==sdt)return;const sx=Math.abs(Lh.x)+.3,lead=Lh.t-J.tApex-Math.sqrt(2*dy/PG);
    if(lead>.55)go(h,sx+1.2,Lh.z);else{go(h,sx,Lh.z);h.approach=true;h.run=Math.max(h.run,.7);}
    if(ok&&Math.hypot(h.x-sdt*sx,h.z-Lh.z)<.8&&lead<=.04&&lead>-.2){doJump(h,true,.7);planAtk(h);}};
  if(WORLD.state==='serve'){ai.forEach(p=>{if(p!==WORLD.server){const s=spot(p,'r');go(p,s.d,s.z);}});return;}
  if(WORLD.state!=='play')return;
  // 攔網碰到球之後（自己隊 touches=0）跟對方打過來的球一樣：要去救，不能當成自己的球而呆站
  // 掛網但球還活著（rules/rally.js 的 netLive）：自己隊還有次數，跟對方打過來的球一樣去救（剛碰過球的人不能連擊，不派他）
  const netSave=WORLD.ball.netLive===WORLD.ball.serial&&WORLD.ball.lastTeam===t&&WORLD.ball.touches<3;
  const ours=WORLD.ball.lastTeam===t&&WORLD.ball.touches>0&&!netSave;WORLD.ball.call[t]=null;
  if(!ours){
    const o=1-t,oT=WORLD.ball.lastTeam===o?WORLD.ball.touches:0,onTheirSide=Math.sign(WORLD.ball.x)!==sdt;
    // 對方在組織進攻：兩個網前的人攔網，其他人照攻手的位置分區防守
    if(WORLD.ball.lastTeam===o&&oT>=1&&oT<=2&&onTheirSide){
      const hh=WORLD.ball.setInfo&&WORLD.ball.setInfo.hitter,hz=hh?hh.z:(oT===1?0:WORLD.ball.z);
      const byZ=(a,b)=>Math.abs(a.z-hz)-Math.abs(b.z-hz),si0=WORLD.ball.setInfo;
      // 6 人制：只有前排能攔；高球打邊線、第三個前排離得不遠時三人攔網
      // 玩家要自己走到網前（離網 2.6 公尺內）才算攔網手；玩家留在後面防守，就由電腦補上攔網（2026-11-28）
      const atNet=p=>!p.human||Math.abs(p.x)<2.6;
      const front=is6()?(fr=>fr.slice(0,si0&&si0.type==='high'&&fr[2]&&Math.abs(fr[2].z-hz)<2.6?3:2))(mine.filter(p=>!backRow(p)&&atNet(p)).sort(byZ)):(()=>{// 這一球的攔網手選好就不換（防守的人會站到攻手正面的三公尺區，每一格重選會變成他跟攔網手互換，量到兩人攔網從 77% 掉到 54%）；玩家走到網前或離開才重選
        const W=WORLD.ball,hk=mine.filter(p=>p.human&&atNet(p)).map(p=>p.id).join(),M0=W.frontM&&W.frontM.s===W.serial?W.frontM:(W.frontM={s:W.serial,f:[null,null],k:['','']});
        if(!M0.f[t]||M0.k[t]!==hk||M0.f[t].some(p=>p.stun>0)){M0.f[t]=mine.filter(p=>(p.role!=='set'||Math.abs(p.x)<2)&&atNet(p)).sort(byZ).slice(0,2);M0.k[t]=hk;}return M0.f[t];})();
      const fOrd=front.slice().sort((a,b)=>a.z-b.z);
      // 攔網站位：對準「球會過網的地方」，邊線攻手大多打斜線，所以往場中間收 25%；判斷誤差看攔網能力
      let cz=Math.abs(hz)>1.2?hz*.62:hz;if(b0read.s!==WORLD.ball.serial){b0read.s=WORLD.ball.serial;b0read.e={};}
      // 讀人（ai/react.js）：這位攻手老是打同一條球路 → 攔網往那條球路收；攻手起跳後看他身體朝哪邊再靠過去（攔網能力越好跟得越多）
      //   球快到了攻手還沒跳 → 不是重扣，攔網不跳、退一步，後面的人往前收；一傳時就有人提早起跳 → 有時跟著跳
      const TD=oT===2?tendOf(hh):null,fool=hh&&leftyFools(hh,t),sh0=oT===2&&hh&&hh.y>.25?shoulderZ(hh):null,sh=sh0!==null&&fool?2*hh.z-sh0:sh0,free=oT===2&&freeRead(t,hh); // 左撇子：身體朝向反過來，看肩膀會往反方向靠
      if(TD)cz+=(tendCross(hh,TD)-cz)*TD.c*(ai.length&&D(ai[0]).smart?SMARTR.tend:.45);
      const th=oT===1?(biteBlock(t,front,null,true),null):oT===2?biteBlock(t,front,hh):null,dz=th?th.z:hz,TDd=th?tendOf(th):TD; /* th：不是被舉球的人起跳、後排認定是他要打 → 防守改以他為中心 */
      front.forEach((b,i)=>{if(b.human)return;if(b.mark&&b.mark.s===WORLD.ball.serial){go(b,.5,clamp(b.mark.q.z,-M.wid+.4,M.wid-.4));return;} /* 被別人的起跳騙走／去盯會搶球的人（ai/react.js biteBlock） */const e=b0read.e[b.id]??(b0read.e[b.id]=(rnd()-.5)*aiBlockReadErr(b)*(hasT(b,'reader')?.25:fool?2.4:1)); /* 讀心：幾乎不會猜錯邊 */
        const bz=sh===null?cz:cz+(sh-cz)*clamp(.15+b.st.blk*.05,0,.65);
        go(b,free?1.9:.5,clamp(bz+e+(fOrd.indexOf(b)-(front.length-1)/2)*.84,-M.wid+.4,M.wid-.4));if(free)return;
        // 起跳時機：讓攔網手的最高點對上攻手的最高點（攔網跳得比較低，要晚一點跳），誤差看攔網能力
        if(hh&&hh.y>.05&&hh.vy>0&&b.blockTried!==WORLD.ball.serial&&b.y===0&&Math.abs(b.x)<1.4){b.blockTried=WORLD.ball.serial;
          if(rnd()<D(b).blk*aiBlockJumpMul(b)*(psOf(b).blk||1)*blkMul(b)*brkSkip(hh)){ /* 場上解鎖：對方攻手有「破牆」時少跳，留在地上防守 */const th=hh.vy/PG,tb=jumpProf(b,0,'blk').tApex;b.jumpAt=WORLD.time+Math.max(.02,th-tb+.09+(rnd()-.5)*aiBlockTimingSpread(b)/D(b).read);}}});
      // 沒攔網的人分區防守（ai/defense.js）：照攔網擋住哪裡、攻手習慣、玩家站哪裡，每一格重算
      const B=WORLD.ball;if(!B.defz||B.defz.s!==B.serial)B.defz={s:B.serial,m:[null,null]};
      const DP=defPlan(t,dz,front.filter(b=>!b.human||Math.abs(b.x)<1.6),mine.filter(p=>!front.includes(p)),{TD:TDd,free:free&&!th,guess:oT===2&&!free?habGuess(th||hh,t):null,memo:B.defz.m[t],tac:WORLD.tac&&WORLD.tac[t].def,tipM:tipMem(th||hh)});
      B.defz.m[t]=DP.map(x=>x.k);DP.forEach(x=>go(x.p,x.d,x.z));}
    else ai.forEach(p=>{if(tipBlind(p)){go(p,Math.abs(p.x),p.z);return;} /* 還沒看出是吊球：站在原地 */const s=spot(p,'r');go(p,s.d,s.z);});
    // 會出界的球：判斷要不要放掉（偶爾判斷錯）
    const L=predict(BUMPY),L0=predict(0);
    const mineTouched=WORLD.ball.blockTouch&&WORLD.ball.lastTeam===t; // 自己攔網碰到的球（打手出界）：出界算自己的，一定要追
    if(!mineTouched&&L0&&WORLD.ball.lastTeam!==null&&(Math.abs(L0.x)>M.half+.12||Math.abs(L0.z)>M.wid+.12)){WORLD.ball.letGo=WORLD.ball.letGo||{};if(WORLD.ball.letGo[t]===undefined)WORLD.ball.letGo[t]=rnd()<clamp(.55+.25*D(mine[0]).read,.3,.95);}
    const letGo=WORLD.ball.letGo&&WORLD.ball.letGo[t];
    const far=mineTouched?6:0;
    // 反應時間：球剛碰到攔網（方向突然改變，兩隊都要反應約 0.24 秒）、對方剛扣球出手（4 人制約 0.07～0.15 秒、6 人制約 0.18～0.3 秒）時，AI 還不會重新判斷、起步或飛撲
    const react=WORLD.time<(WORLD.ball.reactT||0)&&(WORLD.ball.blockTouch||WORLD.ball.lastTeam!==t);
    if(!react&&!letGo&&L&&Math.sign(L.x)===sdt&&WORLD.ball.lastTeam!==null&&Math.abs(L.x)<M.half+3.5+far&&Math.abs(L.z)<M.wid+3+far){
      const cand=mine.filter(p=>p.stun<=0&&p.rec<=0&&p.y<.3&&!tipBlind(p)&&!(netSave&&p===WORLD.ball.lastP&&!WORLD.ball.blockTouch));
      // 誰去接：先看誰來得及（跑到落點的時間＋還在空中的時間）。舉球員盡量留給第二球，但只有別人來得及時才讓；都來不及就派最快到的
      const arr=p=>Math.hypot(p.x-L.x,p.z-L.z)/spd(p)+(p.y>0?Math.max(0,(p.vy+Math.sqrt(p.vy*p.vy+2*PG*p.y))/PG):0)+(p.human?HUM_YIELD:0);
      const cost=p=>arr(p)+(p.role==='set'&&cand.some(q=>q!==p&&q.role!=='set'&&arr(q)<L.t-.05)?.9:0);
      if(cand.length){let ch=cand.reduce((a,b)=>cost(a)<cost(b)?a:b);
        if(ch.human){const B=WORLD.ball,dd=Math.hypot(ch.x-L.x,ch.z-L.z),o2=cand.filter(p=>!p.human),H=B.humC&&B.humC.s===B.serial?B.humC:(B.humC={s:B.serial,t0:WORLD.time,cv:[null,null]});
          // 玩家沒有要去（要跑一段、被指定之後 HUM_WAIT 秒還沒往落點動）→ 來得及的隊友補上，這一球就不再換回來。只看他的位置和速度，不看按鍵
          if(!H.cv[t]&&dd>HUM_NEAR&&WORLD.time-H.t0>HUM_WAIT&&((ch.vx||0)*(L.x-ch.x)+(ch.vz||0)*(L.z-ch.z))/dd<1.2){const ok=o2.filter(p=>arr(p)<L.t+.12);if(ok.length)H.cv[t]=ok.reduce((a,b)=>cost(a)<cost(b)?a:b);}
          if(H.cv[t]&&cand.includes(H.cv[t]))ch=H.cv[t];else if(dd/spd(ch)>L.t+.35&&o2.length)ch=o2.reduce((a,b)=>cost(a)<cost(b)?a:b);}
        WORLD.ball.call[t]=ch;
        if(!ch.human){go(ch,Math.abs(L.x)+.3,L.z);if(WORLD.ball.callN!==WORLD.ball.serial){
          {const g=WORLD.ball.atk&&WORLD.ball.habL&&WORLD.ball.habL[t];if(g&&(Math.hypot(Math.abs(L.x)-g.d,L.z-g.z)<1.7||g.g2&&Math.hypot(Math.abs(L.x)-g.g2.d,L.z-g.g2.z)<1.7)){RSTAT2.guessHit++;talk(ch,['讀到了！','就知道！','又打這裡！']);}} /* 猜中落點（ai/react.js habGuess）：喊出來讓對手知道被看穿了 */
          talk(ch,LINES.call);WORLD.ball.callN=WORLD.ball.serial;}
          const dd=Math.hypot(L.x-ch.x,L.z-ch.z);
          if(dd/spd(ch)>L.t+.04&&L.t<.7&&ch.dive<=0&&ch.y===0&&ch.rec<=0&&dd<(aiDiveRange(ch)-(is6()?DEF6.dive:0))*tipDrag(ch,TIPR.dive)&&dd>.7)startDive(ch,L,Math.min(diveSpeedCap(ch)*tipDrag(ch,TIPR.dive),(dd-.8)/Math.max(.15,L.t-.05)));}}}
    // 閃球：不是自己要接的來球（別人喊了、判斷會出界放掉）照球路會打到身體 → 往球路的側邊讓開。來不及反應的快球還是會被打到（算碰球）
    if(!react&&WORLD.ball.lastTeam!==null&&!onTheirSide){const B=WORLD.ball,b={x:B.x,y:B.y,z:B.z,vx:B.vx,vy:B.vy,vz:B.vz,spS:B.spS||0,spT:B.spT||0,spX:B.spX||0},who=WORLD.ball.call[t];
      const cand=ai.filter(p=>p!==who&&p.y===0&&p.dive<=0&&p.stun<=0&&p.rec<=0&&!p.dodged);
      for(let i=0;i<48&&b.y>0&&cand.length;i++){stepB(b,1/60);
        for(const p of cand){if(p.dodged)continue;const dx=p.x-b.x,dz=p.z-b.z;if(dx*dx+dz*dz<.36&&b.y>.1&&b.y<1.95){const L=Math.hypot(b.vx,b.vz)||1,nx=-b.vz/L,nz=b.vx/L,sgn=(dx*nx+dz*nz)>=0?1:-1;p.tx=p.x+nx*sgn*.9;p.tz=p.z+nz*sgn*.9;p.dodged=1;p.dgS=WORLD.ball.serial;}}}
      ai.forEach(p=>p.dodged=0);}
    // 怪招・網前打掉：對方送過來的球會掉在網前 → 前排直接跳起來扣回去（扣球、吊球、發球、攔網彈回來的不算）
    if(TK){const B=WORLD.ball;if(B.lastTeam===o&&!B.atk&&!B.serve&&!B.tip&&!B.blockTouch){if(!B.nk||B.nk.s!==B.serial)B.nk={s:B.serial,p:[null,null],r:[rnd(),rnd()]};
      if(!B.nk.p[t]&&B.nk.r[t]<TRICK.kill*TK){let c=null;for(const dy of [0]){c=ai.filter(canHit).map(p=>({p,dy,L:hitAt(p,1.1,3.6,dy)})).filter(x=>x.L).sort((a,b)=>Math.hypot(a.p.x-a.L.x,a.p.z-a.L.z)-Math.hypot(b.p.x-b.L.x,b.p.z-b.L.z))[0];if(c)break;}if(c){B.nk.p[t]=c.p;B.nk.dy=B.nk.dy||[0,0];B.nk.dy[t]=c.dy;TSTAT.kill++;}}
      const k=B.nk.p[t];if(k){k.jumpAt=0;k.mark=null;} /* 他本來排好的攔網起跳取消（不然先跳了攔網、落地才碰到球） */if(k)hitRun(k,!onTheirSide||oT>=3||Math.abs(B.x)<1.2||!!L0&&team(o).every(q=>q===B.lastP||Math.hypot(q.x-L0.x,q.z-L0.z)>3),B.nk.dy[t]);}} /* 球還在對方那邊、對方還能再碰：先跑到位，球快過網、或落點附近沒有對方的人才跳 */
  }else{
    const tc=WORLD.ball.touches;
    if(tc===1){const st=chooseSetter(t);WORLD.ball.setter=st;const Ls=predict(WORLD.ball.bumpSet&&st&&!st.human?BUMPY+.1:OVERY); // 低手舉球：站到球掉到腰高的位置
      // 跳舉：一傳夠好、球夠高、靠網時，舉球手有時會跳起來舉（節奏更快），也偶爾直接吊二次球
      if(st&&!st.human&&st.jsetS!==WORLD.ball.serial){st.jsetS=WORLD.ball.serial;st.jset=null;const hi=predict(OVERY+.55);
        const mg=magicSetter(t)||TK>.5; // 魔術舉球：常跳舉、常二次吊（修羅的怪招：每個舉球員都這樣）
        if(hi&&Ls&&!WORLD.ball.bumpSet&&WORLD.ball.passQ>(mg?.48:.55)&&Math.abs(Ls.x)<2.2&&hi.t>.45&&rnd()<(mg?.65:.45)){const near=team(1-t).filter(b=>Math.abs(b.x)<1.6&&Math.abs(b.z-Ls.z)<1.3).length;
          st.jset=!backRow(st)&&(dumpWant(st)||(near===0&&rnd()<(mg?.45:.4))||rnd()<(mg?.12:.1))?'dump':'set';}} // 後排舉球員不能吊二次球（後排攻擊犯規）
      if(st&&st.jset&&st.y===0&&!st.human){const hi=predict(OVERY+.55),J=jumpProf(st,0);if(hi&&hi.t<=J.tApex+.02&&Math.hypot(st.x-hi.x,st.z-hi.z)<.7){st.vx=st.vz=0;doJump(st,false,0);if(st.jset==='set')JSTAT.jset=(JSTAT.jset||0)+1;else JSTAT.dump=(JSTAT.dump||0)+1;}}
      const SY=syncOn(t)?syncers(t).filter(p=>p!==WORLD.ball.lastP):null;
      ai.forEach(p=>{if(p===st){if(Ls)go(p,Math.max(.4,Math.abs(Ls.x)+(WORLD.ball.bumpSet?.42:.12)),Ls.z);} /* 低手舉球：站在落點後面 0.42 公尺，球掉在身體前面的手臂上（以前站在正下方，球會穿過頭和身體掉到腰） */
        // 全員進攻（sim/skills/team.js）：前排攻手全部跑到自己的攻擊點、舉球前起跳（中間手打快攻、邊線打半快）
        else if(p===WORLD.ball.quickMB||SY&&SY.includes(p)){const P=WORLD.ball.setPlan,QL=P&&P.h===p&&(isQ(P.type)||!SY)?laneFor(p,P.type):SY?laneFor(p,p.role==='mb'?'quick':'half'):{d:.7,z:.25*zm(p.team)},qd=QL.d+.1;if(SY)p.approach=true; /* A快／B快／背快：跑到各自的攻擊點、舉球前起跳 */go(p,qd,QL.z);const wg=SY&&p.role!=='mb',J=jumpProf(p,wg?.6:.4); /* 全員進攻的邊線攻手：球要多飛 2 公尺才到，晚 0.2 秒跳（太早跳球到的時候人已經在往下掉，量到得分率只有 11%） */if(Ls&&p.y===0&&Ls.t<J.tApex-.04-(wg?SYNC_LATE:0)&&Math.hypot(p.x-sdt*qd,p.z-QL.z)<1){p.vx=p.vz=0;doJump(p,wg,wg?.6:.4);planAtk(p);}}
        // 玩家舉球選了平快：左右攻提早往前站（平快飛行時間短，從後場助跑會來不及）
        else{const s=spot(p,'a'),fastW=(p.role==='oh'||p.role==='op')&&(st===WORLD.human&&WORLD.human.human&&(isFastT(WORLD.human.setType)||WORLD.human.setType==='quick')||WORLD.ball.fastPlan);go(p,fastW?Math.min(s.d,2.5):s.d,s.z);}});}
    else if(tc===2){const h=WORLD.ball.setInfo&&WORLD.ball.setInfo.hitter;
      // 怪招・假跳：另一位前排也助跑起跳（離真的攻手至少 1.8 公尺，比他早一點跳），把攔網騙走
      let dc=null;if(TK&&h&&!h.human){const B=WORLD.ball;if(!B.dcy||B.dcy.s!==B.serial){B.dcy={s:B.serial,p:null};if(rnd()<TRICK.decoy*TK){const c=ai.filter(p=>p!==h&&p!==B.lastP&&canHit(p)&&Math.abs(p.x)<5);if(c.length){B.dcy.p=c[rnd()*c.length|0];TSTAT.decoy++;}}}dc=B.dcy.p;}
      ai.forEach(p=>{if(p!==h&&p!==dc){const s=spot(p,'c');go(p,s.d,s.z);}});
      if(dc&&dc.y===0&&dc.stun<=0){const Lh=predict(HANDUP+jumpProf(h,.7).hApex-.05);if(Lh){const lead=Lh.t-jumpProf(h,.7).tApex,zt=clamp(Math.abs(dc.z-Lh.z)<1.8?Lh.z+(dc.z>=Lh.z?1.8:-1.8):dc.z,-M.wid+.5,M.wid-.5);
        if(Math.abs(zt-Lh.z)>1.5){go(dc,.9,zt);dc.approach=true;if(lead<=.2&&lead>-.1&&Math.hypot(dc.x-sdt*.9,dc.z-zt)<1.3)doJump(dc,true,.6);}else{const s=spot(dc,'c');go(dc,s.d,s.z);}}}
      // 攻手助跑：先退到起跳點後面，時間到了往網前衝、在對的時機起跳
      // 舉壞了（修正球太遠、球太低跳起來打不到、不是舉球員舉的歪球）：常常不硬扣，改成穩穩推過網（free ball）
      if(h&&!h.human&&h.stun<=0&&h.y===0&&h.freeChk!==WORLD.ball.serial){h.freeChk=WORLD.ball.serial;const Lh0=predict(HANDUP+jumpProf(h,.7).hApex-.05),Lo=predict(OVERY),si=WORLD.ball.setInfo,setter=WORLD.ball.lastP;
        const bk=backRow(h)&&(!Lh0||Math.abs(Lh0.x)<3.4); // 後排攻手：球太靠網，三公尺線後起跳打不到 → 推過去
        const far=!Lh0||Math.abs(Lh0.x)>(backRow(h)?6:3.4),pf=bk?.97:far?.55:setter&&setter.role!=='set'?.3:si&&si.type==='safe'?.2:Lh0&&Math.abs(Lh0.x)>2.4?.1:0;
        h.freeB=Lo&&rnd()<pf?WORLD.ball.serial:-1;}
      if(h&&h.freeB===WORLD.ball.serial&&h.y===0&&!h.human){const Lo=predict(OVERY);if(Lo)go(h,Math.abs(Lo.x),Lo.z);}
      else if(h&&!h.human&&h.stun<=0&&h.y===0){
        const J=jumpProf(h,.7),Lh=predict(HANDUP+J.hApex-.05);
        if(Lh&&Math.sign(Lh.x)===sdt){const sx=Math.abs(Lh.x)+.3,lead=Lh.t-J.tApex;
          if(lead>.55)go(h,sx+1.8,Lh.z);else{go(h,sx,Lh.z);h.approach=true;h.run=Math.max(h.run,.7);}
          const dist=Math.hypot(h.x-sdt*sx,h.z-Lh.z);
          if(dist<(WORLD.ball.setInfo&&isFastT(WORLD.ball.setInfo.type)?1.1:.7)&&lead<=.04&&lead>-.2){doJump(h,true,.7);planAtk(h);}}}}
    else ai.forEach(p=>{const s=spot(p,'r');go(p,s.d,s.z);});
    // 該打的人沒動、來不及 → 旁邊的隊友去救（ai/cover.js）
    {const c=coverBy(t),B=WORLD.ball;if(!c)B.cov=null;else{const {p,L}=c;B.cov={s:B.serial,p};p.approach=false;go(p,Math.abs(L.x)+.3,L.z);const dd=Math.hypot(L.x-p.x,L.z-p.z);
      if(dd/spd(p)>L.t+.04&&L.t<.6&&dd<aiDiveRange(p)-(is6()?DEF6.dive:0)&&dd>.7)startDive(p,L,Math.min(diveSpeedCap(p),(dd-.8)/Math.max(.15,L.t-.05)));}}
  }}
// AI 攻手起跳時就決定要打哪裡（身體會轉向那邊，玩家可以預判）
// 第一球輪到誰：玩家那一位要多 HUM_YIELD 秒才算他的（以前是少 0.2 秒＝球在他跟隊友中間都算他的）
//   2026-12-02 使用者：「玩家接球頻率太高，不要什麼都要玩家自己來」。量測（tests/node/fuzz/share.mjs，4 人制主攻）：同一個位置電腦打第一球佔 25%，換成玩家變 55%；改完約兩成。
export const HUM_YIELD=.15,HUM_NEAR=.9,HUM_WAIT=.22;
export function planAtk(p){if(p.human)return;const pl=aiPlan(p);pl.aim=pl.aim||planAim(p,pl.k,pl.B);p.plan=pl;p.airT=0;}
