// 隊伍 AI：接發分配、跑位、進攻、防守
import { clamp, rnd } from '../../core/math.js';
import { BUMPY, HANDUP, LINES, M, OVERY, PG } from '../../data/court.js';
import { D } from '../../data/difficulty.js';
import { aiBlockJumpMul, aiBlockReadErr, aiBlockTimingSpread, aiDiveRange, diveSpeedCap } from '../../model/mechanics.js';
import { chooseSetter, laneFor, magicSetter } from '../actions/set.js';
import { isFastT } from '../../data/sets.js';
import { aiPlan, planAim, softShot } from './planner.js';
import { commitBlock, freeRead, shoulderZ, tendCross, tendOf } from './react.js';
import { predict, stepB } from '../ball/physics.js';
import { talk } from '../feedback.js';
import { startDive } from '../player/dive.js';
import { JSTAT, b0read, doJump } from '../player/jump.js';
import { jumpProf, spd } from '../player/motion.js';
import { spot } from '../rules/rally.js';
import { DEF6, backRow, is6 } from '../rules/rotation.js';
import { WORLD, sd, team } from '../world.js';
import { leftyFools } from '../traits.js';

// 隊伍大腦：接發球誰接、舉球手跑位、攻手退到助跑點再衝、對方進攻時兩人攔網其他人分區防守
export function brain(t){
  const mine=team(t),sdt=sd(t),ai=mine.filter(p=>!p.human);
  const go=(p,d,z)=>{p.tx=sdt*d;p.tz=z;};
  ai.forEach(p=>p.approach=false);
  if(WORLD.state==='serve'){ai.forEach(p=>{if(p!==WORLD.server){const s=spot(p,'r');go(p,s.d,s.z);}});return;}
  if(WORLD.state!=='play')return;
  // 攔網碰到球之後（自己隊 touches=0）跟對方打過來的球一樣：要去救，不能當成自己的球而呆站
  const ours=WORLD.ball.lastTeam===t&&WORLD.ball.touches>0;WORLD.ball.call[t]=null;
  if(!ours){
    const o=1-t,oT=WORLD.ball.lastTeam===o?WORLD.ball.touches:0,onTheirSide=Math.sign(WORLD.ball.x)!==sdt;
    // 對方在組織進攻：兩個網前的人攔網，其他人照攻手的位置分區防守
    if(WORLD.ball.lastTeam===o&&oT>=1&&oT<=2&&onTheirSide){
      const hh=WORLD.ball.setInfo&&WORLD.ball.setInfo.hitter,hz=hh?hh.z:(oT===1?0:WORLD.ball.z);
      const byZ=(a,b)=>Math.abs(a.z-hz)-Math.abs(b.z-hz),si0=WORLD.ball.setInfo;
      // 6 人制：只有前排能攔；高球打邊線、第三個前排離得不遠時三人攔網
      const front=is6()?(fr=>fr.slice(0,si0&&si0.type==='high'&&fr[2]&&Math.abs(fr[2].z-hz)<2.6?3:2))(mine.filter(p=>!backRow(p)).sort(byZ)):mine.filter(p=>p.role!=='set'||Math.abs(p.x)<2).sort(byZ).slice(0,2);
      const fOrd=front.slice().sort((a,b)=>a.z-b.z);
      // 攔網站位：對準「球會過網的地方」，邊線攻手大多打斜線，所以往場中間收 25%；判斷誤差看攔網能力
      let cz=Math.abs(hz)>1.2?hz*.62:hz;if(b0read.s!==WORLD.ball.serial){b0read.s=WORLD.ball.serial;b0read.e={};}
      // 讀人（ai/react.js）：這位攻手老是打同一條球路 → 攔網往那條球路收；攻手起跳後看他身體朝哪邊再靠過去（攔網能力越好跟得越多）
      //   球快到了攻手還沒跳 → 不是重扣，攔網不跳、退一步，後面的人往前收；一傳時就有人提早起跳 → 有時跟著跳
      const TD=oT===2?tendOf(hh):null,fool=hh&&leftyFools(hh,t),sh0=oT===2&&hh&&hh.y>.25?shoulderZ(hh):null,sh=sh0!==null&&fool?2*hh.z-sh0:sh0,free=oT===2&&freeRead(t,hh); // 左撇子：身體朝向反過來，看肩膀會往反方向靠
      if(TD)cz+=(tendCross(hh,TD)-cz)*TD.c*.45;
      if(oT===1)commitBlock(t,front);
      front.forEach((b,i)=>{if(b.human)return;const e=b0read.e[b.id]??(b0read.e[b.id]=(rnd()-.5)*aiBlockReadErr(b)*(fool?2.4:1));
        const bz=sh===null?cz:cz+(sh-cz)*clamp(.15+b.st.blk*.05,0,.65);
        go(b,free?1.9:.5,clamp(bz+e+(fOrd.indexOf(b)-(front.length-1)/2)*.84,-M.wid+.4,M.wid-.4));if(free)return;
        // 起跳時機：讓攔網手的最高點對上攻手的最高點（攔網跳得比較低，要晚一點跳），誤差看攔網能力
        if(hh&&hh.y>.05&&hh.vy>0&&b.blockTried!==WORLD.ball.serial&&b.y===0&&Math.abs(b.x)<1.4){b.blockTried=WORLD.ball.serial;
          if(rnd()<D(b).blk*aiBlockJumpMul(b)){const th=hh.vy/PG,tb=jumpProf(b,0,'blk').tApex;b.jumpAt=WORLD.time+Math.max(.02,th-tb+.09+(rnd()-.5)*aiBlockTimingSpread(b)/D(b).read);}}});
      // 後排防守站深一點、靠邊線（扣球大多落在後場兩角）；先補滿兩個深區，人多才站短區
      // 4 人制只有兩人防守：邊線攻手時，斜線那一側的人站到中場（大量模擬：沒人守時短斜線 59% 直接得分，比其他落點高一倍）
      const xd=Math.abs(hz)>1.2?6.2:7,zones=[{d:hz>1.2?xd:7,z:clamp(-hz*.35-2.6,-3.8,-1.4)},{d:hz<-1.2?xd:7,z:clamp(-hz*.35+2.6,1.4,3.8)},{d:3.6,z:clamp(-hz*.6,-3,3)}];
      // 防守也照攻手的習慣和「跳不跳」調整：習慣打哪就往哪收一點；看出是推過來的球就往前站
      const shift=(zn,k)=>{if(TD){zn.d+=(TD.d-zn.d)*TD.c*k;zn.z+=(TD.z-zn.z)*TD.c*k;}if(free)zn.d=Math.min(zn.d,5.6);};
      zones.forEach((zn,i)=>shift(zn,i<2?.2:.12));
      if(is6()){const rest=ai.filter(p=>!front.includes(p)),Z6=[{d:7.4,z:clamp(-hz*.3-3,-3.9,-2)},{d:8.1,z:clamp(-hz*.3,-1.4,1.4)},{d:7.4,z:clamp(-hz*.3+3,2,3.9)}];
        // 後排三人分守三個深區；沒攔網的前排守短球（吊球）
        Z6.forEach(zn=>shift(zn,.12));
        rest.filter(p=>backRow(p)).forEach(p=>{let bi=-1,bd=99;Z6.forEach((zn,i)=>{if(zn.used)return;const dd=Math.hypot(p.x-sdt*zn.d,p.z-zn.z);if(dd<bd){bd=dd;bi=i;}});if(bi<0)return;Z6[bi].used=1;go(p,Z6[bi].d,Z6[bi].z);});
        rest.filter(p=>!backRow(p)).forEach(p=>go(p,3.3,clamp(p.z*.5-hz*.2,-3,3)));}
      else ai.filter(p=>!front.includes(p)).forEach(p=>{let bi=0,bd=99;zones.forEach((zn,i)=>{if(zn.used||i===2&&!(zones[0].used&&zones[1].used))return;const dd=Math.hypot(p.x-sdt*zn.d,p.z-zn.z);if(dd<bd){bd=dd;bi=i;}});zones[bi].used=1;go(p,zones[bi].d,zones[bi].z);});}
    else ai.forEach(p=>{const s=spot(p,'r');go(p,s.d,s.z);});
    // 會出界的球：判斷要不要放掉（偶爾判斷錯）
    const L=predict(BUMPY),L0=predict(0);
    const mineTouched=WORLD.ball.blockTouch&&WORLD.ball.lastTeam===t; // 自己攔網碰到的球（打手出界）：出界算自己的，一定要追
    if(!mineTouched&&L0&&WORLD.ball.lastTeam!==null&&(Math.abs(L0.x)>M.half+.12||Math.abs(L0.z)>M.wid+.12)){WORLD.ball.letGo=WORLD.ball.letGo||{};if(WORLD.ball.letGo[t]===undefined)WORLD.ball.letGo[t]=rnd()<clamp(.55+.25*D(mine[0]).read,.3,.95);}
    const letGo=WORLD.ball.letGo&&WORLD.ball.letGo[t];
    const far=mineTouched?6:0;
    // 反應時間：球剛碰到攔網（方向突然改變，兩隊都要反應約 0.24 秒）、對方剛扣球出手（4 人制約 0.07～0.15 秒、6 人制約 0.18～0.3 秒）時，AI 還不會重新判斷、起步或飛撲
    const react=WORLD.time<(WORLD.ball.reactT||0)&&(WORLD.ball.blockTouch||WORLD.ball.lastTeam!==t);
    if(!react&&!letGo&&L&&Math.sign(L.x)===sdt&&WORLD.ball.lastTeam!==null&&Math.abs(L.x)<M.half+3.5+far&&Math.abs(L.z)<M.wid+3+far){
      const cand=mine.filter(p=>p.stun<=0&&p.rec<=0&&p.y<.3);
      // 誰去接：先看誰來得及（跑到落點的時間＋還在空中的時間）。舉球員盡量留給第二球，但只有別人來得及時才讓；都來不及就派最快到的
      const arr=p=>Math.hypot(p.x-L.x,p.z-L.z)/spd(p)+(p.y>0?Math.max(0,(p.vy+Math.sqrt(p.vy*p.vy+2*PG*p.y))/PG):0)-(p.human?.2:0);
      const cost=p=>arr(p)+(p.role==='set'&&cand.some(q=>q!==p&&q.role!=='set'&&arr(q)<L.t-.05)?.9:0);
      if(cand.length){let ch=cand.reduce((a,b)=>cost(a)<cost(b)?a:b);
        if(ch.human&&Math.hypot(ch.x-L.x,ch.z-L.z)/spd(ch)>L.t+.35){const o2=cand.filter(p=>!p.human);if(o2.length)ch=o2.reduce((a,b)=>cost(a)<cost(b)?a:b);}
        WORLD.ball.call[t]=ch;
        if(!ch.human){go(ch,Math.abs(L.x)+.3,L.z);if(WORLD.ball.callN!==WORLD.ball.serial){talk(ch,LINES.call);WORLD.ball.callN=WORLD.ball.serial;}
          const dd=Math.hypot(L.x-ch.x,L.z-ch.z);
          if(dd/spd(ch)>L.t+.04&&L.t<.7&&ch.dive<=0&&ch.y===0&&ch.rec<=0&&dd<aiDiveRange(ch)-(is6()?DEF6.dive:0)&&dd>.7)startDive(ch,L,Math.min(diveSpeedCap(ch),(dd-.8)/Math.max(.15,L.t-.05)));}}}
    // 閃球：不是自己要接的來球（別人喊了、判斷會出界放掉）照球路會打到身體 → 往球路的側邊讓開。來不及反應的快球還是會被打到（算碰球）
    if(!react&&WORLD.ball.lastTeam!==null&&!onTheirSide){const B=WORLD.ball,b={x:B.x,y:B.y,z:B.z,vx:B.vx,vy:B.vy,vz:B.vz,spS:B.spS||0,spT:B.spT||0,spX:B.spX||0},who=WORLD.ball.call[t];
      const cand=ai.filter(p=>p!==who&&p.y===0&&p.dive<=0&&p.stun<=0&&p.rec<=0&&!p.dodged);
      for(let i=0;i<48&&b.y>0&&cand.length;i++){stepB(b,1/60);
        for(const p of cand){if(p.dodged)continue;const dx=p.x-b.x,dz=p.z-b.z;if(dx*dx+dz*dz<.36&&b.y>.1&&b.y<1.95){const L=Math.hypot(b.vx,b.vz)||1,nx=-b.vz/L,nz=b.vx/L,sgn=(dx*nx+dz*nz)>=0?1:-1;p.tx=p.x+nx*sgn*.9;p.tz=p.z+nz*sgn*.9;p.dodged=1;}}}
      ai.forEach(p=>p.dodged=0);}
  }else{
    const tc=WORLD.ball.touches;
    if(tc===1){const st=chooseSetter(t);WORLD.ball.setter=st;const Ls=predict(WORLD.ball.bumpSet&&st&&!st.human?BUMPY+.1:OVERY); // 低手舉球：站到球掉到腰高的位置
      // 跳舉：一傳夠好、球夠高、靠網時，舉球手有時會跳起來舉（節奏更快），也偶爾直接吊二次球
      if(st&&!st.human&&st.jsetS!==WORLD.ball.serial){st.jsetS=WORLD.ball.serial;st.jset=null;const hi=predict(OVERY+.55);
        const mg=magicSetter(t); // 魔術舉球：常跳舉、常二次吊
        if(hi&&Ls&&!WORLD.ball.bumpSet&&WORLD.ball.passQ>(mg?.48:.55)&&Math.abs(Ls.x)<2.2&&hi.t>.45&&rnd()<(mg?.65:.45)){const near=team(1-t).filter(b=>Math.abs(b.x)<1.6&&Math.abs(b.z-Ls.z)<1.3).length;
          st.jset=!backRow(st)&&((near===0&&rnd()<(mg?.45:.4))||rnd()<(mg?.12:.1))?'dump':'set';}} // 後排舉球員不能吊二次球（後排攻擊犯規）
      if(st&&st.jset&&st.y===0&&!st.human){const hi=predict(OVERY+.55),J=jumpProf(st,0);if(hi&&hi.t<=J.tApex+.02&&Math.hypot(st.x-hi.x,st.z-hi.z)<.7){st.vx=st.vz=0;doJump(st,false,0);if(st.jset==='set')JSTAT.jset=(JSTAT.jset||0)+1;else JSTAT.dump=(JSTAT.dump||0)+1;}}
      ai.forEach(p=>{if(p===st){if(Ls)go(p,Math.max(.4,Math.abs(Ls.x)+(WORLD.ball.bumpSet?.42:.12)),Ls.z);} /* 低手舉球：站在落點後面 0.42 公尺，球掉在身體前面的手臂上（以前站在正下方，球會穿過頭和身體掉到腰） */
        else if(p===WORLD.ball.quickMB){const P=WORLD.ball.setPlan,QL=P&&P.h===p?laneFor(p,P.type):{d:.7,z:.25},qd=QL.d+.1; /* A快／B快／背快：跑到各自的攻擊點、舉球前起跳 */go(p,qd,QL.z);const J=jumpProf(p,.4);if(Ls&&p.y===0&&Ls.t<J.tApex-.04&&Math.hypot(p.x-sdt*qd,p.z-QL.z)<1){p.vx=p.vz=0;doJump(p,false,.4);planAtk(p);}}
        // 玩家舉球選了平快：左右攻提早往前站（平快飛行時間短，從後場助跑會來不及）
        else{const s=spot(p,'a'),fastW=(p.role==='oh'||p.role==='op')&&(st===WORLD.human&&WORLD.human.human&&(isFastT(WORLD.human.setType)||WORLD.human.setType==='quick')||WORLD.ball.fastPlan);go(p,fastW?Math.min(s.d,2.5):s.d,s.z);}});}
    else if(tc===2){const h=WORLD.ball.setInfo&&WORLD.ball.setInfo.hitter;
      ai.forEach(p=>{if(p!==h){const s=spot(p,'c');go(p,s.d,s.z);}});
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
  }}
// AI 攻手起跳時就決定要打哪裡（身體會轉向那邊，玩家可以預判）
export function planAtk(p){if(p.human)return;const pl=aiPlan(p);pl.aim=planAim(p,pl.k,pl.B);p.plan=pl;p.airT=0;}
