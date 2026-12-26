// 舉球：選攻手、球種、舉球流程
import { INTENT } from '../intent.js';
import { clamp, rnd } from '../../core/math.js';
import { RAGE, SETR } from '../../data/balance.js';
import { G, HANDUP, M, OVERY } from '../../data/court.js';
import { pr, skM, skRk } from '../../model/loadout.js';
import { pfx } from '../modes/stats.js';
import { setErrMul } from '../../model/mechanics.js';
import { doOver, doTip } from './attack.js';
import { REQ_N } from './request.js';
import { ROLE_TYPES, SET_N, SET_Z, isFastT, isQ, tempoT, typeFor } from '../../data/sets.js';
import { RSTAT2 } from '../ai/react.js';
import { tipForget } from '../ai/tipRead.js';
import { lobTo, predict, sendTo } from '../ball/physics.js';
import { say, sayTo, sigFx, talk } from '../feedback.js';
import { HOOKS } from '../hooks.js';
import { MATCH } from '../modes/config.js';
import { heightAfter, jumpProf, spd, timeToApex } from '../player/motion.js';
import { QB_H, qbK } from '../player/jump.js';
import { IO } from '../ports.js';
import { spot } from '../rules/rally.js';
import { skTake } from '../skills/runtime.js';
import { ncSetErr } from '../skills/cards.js';
import { backRow } from '../rules/rotation.js';
import { WORLD, sd, team, zm } from '../world.js';
import { hasT } from '../traits.js';
import { psOf } from '../../data/playstyles.js';
import { wantMul } from '../ai/mood.js';
import { linkSet } from '../feats/effects.js';
import { syncSetOn } from '../skills/team.js';

// 6 人制後排攻擊（中間 pipe、右邊 D 球）：托在三公尺線後面一點，攻手在線後起跳
export const BACK_LANE=h=>{const m=zm(h.team);return{d:4.4,z:m*(h.role==='op'?2.6:clamp(h.z*m,-2,1))};};
// 各球路的最高點（公尺）。三種球路要一眼看得出來：快攻 約 0.4 秒到、平快 約 0.6 秒（低平、橫著飛）、高球 約 1.1 秒（高高拋起）
//   hitY＝攻手跳起來的擊球高度；平快只比擊球點高一點點，快攻托在舉球員身邊
//   me＝托給玩家：快攻只比擊球點高一點（球一出手馬上到，跟平快拉開）；AI 中間手照舊（太低會掛網）
// 一傳好壞決定這球舉得多快、多準（P＝一傳評分 A0 B1 C2 D3）：
//   一傳到位＝上手舉、照球路原本的高度、偏差最小；一傳越偏，舉球員邊跑邊舉，球路越高越慢、偏差越大
//   低手舉球（一傳太差，舉球員來不及到球下面，用手臂墊過去）：做不出快攻／平快，弧度更高、更慢、離網遠一點、偏差最大
export const passK=pq=>pq>.72?0:pq>.48?1:pq>.24?2:3;
export const SET_SHAPE={apex:[0,.12,.3,.45],err:[.4,.75,1.1,1.4],bumpApex:.6,bumpErr:1.7,bumpD:.45};
export const BUMP_P=[0,.05,.45,.85]; // AI 舉球員用低手的機率（依一傳評分）；不是正職舉球員再多 .25
export function setShape(type,pq,bump){const k=passK(pq);return{apex:bump?SET_SHAPE.bumpApex:isQ(type)?0:SET_SHAPE.apex[k],err:SET_SHAPE.err[k]*(bump?SET_SHAPE.bumpErr:1),d:bump?SET_SHAPE.bumpD:0};}
//   快攻家族托給玩家比 AI 稍高（玩家要看球、抓時機）；B 快離舉球員遠一點、球要飛比較久，背快往後托
const APX_ME={quick:.5,bq:.65,bkq:.6,fast:.4,half:.7,safe:.45,high:.45},APX_AI={quick:.6,bq:.7,bkq:.65,fast:.4,half:.7,safe:.45,high:.45},APX_MIN_AI={quick:3.3,bq:3.4,bkq:3.35,fast:0,half:0,safe:4.8,high:4.6},APX_MIN_ME={quick:0,bq:0,bkq:0,fast:0,half:0,safe:4.8,high:4.6};
export const apexOf=(type,hitY,back,me)=>back?4.6:Math.max(hitY+(me?APX_ME:APX_AI)[type],(me?APX_MIN_ME:APX_MIN_AI)[type]);
// 托球位置（d＝離網、z＝左右）：照攻手的定位（左攻／右攻／攔中）托到他前方固定的攻擊點，不管人現在站哪
//   一傳偏掉只影響準度（舉球誤差），不會改位置；玩家照暗號的圈跑過去就對了
//   快攻：中間手＝舉球員旁邊；左右攻選快攻＝往舉球員那側收一半的短快球
//   裡面先用「自己面向網子的左右」算（負＝左），最後乘 zm 換成場地座標（藍隊左右鏡射）
export function laneFor(h,type){if(backRow(h))return BACK_LANE(h);const m=zm(h.team),L=laneL(h,type,(h.human?spot(h,'a').z:h.z)*m);return{d:L.d,z:L.z*m};}
function laneL(h,type,hz){
  const side=h.role==='oh'?-3.4:h.role==='op'?3.4:clamp(hz,-2,2);
  if(type==='quick')return h.role==='mb'||h.role==='set'?{d:.7,z:clamp(hz,-1,1.2)}:{d:.8,z:side*.5};
  if(type==='bq')return{d:.8,z:SET_Z-2.2};   // B 快：舉球員前方約 2 公尺
  if(type==='bkq')return{d:.7,z:SET_Z+1.1};  // 背快：舉球員背後約 1 公尺
  if(type==='half')return h.role==='op'?{d:.9,z:SET_Z+1.8}:{d:.9,z:side*.65}; // 半快：左攻打網前偏中間、右攻打舉球員背後
  if(type==='safe')return{d:1.6,z:clamp(side*.85,-3,3)};
  return type==='fast'?{d:1.0,z:side*.92}:{d:1.05,z:side};}
// 舉球暗號：一傳出手時 AI 舉球員就先決定這球托給誰、什麼球路（真實比賽舉球員會先比手勢）
//   托給玩家時，只有那位玩家的畫面會顯示暗號和打點，照著助跑；舉的時候照暗號舉（一傳後才開叫球、一傳變差才會改）
// 叫球是切換的（V 開／關，p.callOn）：開著的玩家舉球手優先托給他；好幾個人都開著＝舉球手照平常的判斷在他們之中挑（大家都開就等於隨機舉）
export const calling=p=>!!(p&&p.human&&p.callOn);
// 照平常的判斷挑攻手（邊攻權重高、避開攔網多的一邊、避免連續托同一人）
// 魔術舉球：專挑沒人攔的攻手（避開攔網的權重高很多）
export const magicSetter=t=>team(t).some(x=>x.role==='set'&&hasT(x,'magic'));
export function pickHitter(t,cands,pq){const opp=team(1-t),front=z=>opp.filter(o=>Math.abs(o.x)<2.2&&Math.abs(o.z-z)<1.6).length,mg=magicSetter(t),fk=mg?.9:.35;
  const w=cands.map(c=>({c,w:(backRow(c)?(pq>.5?.3:.1):c.role==='oh'?1.3:c.role==='op'?1.2:pq>.6?1.1:.3)/(1+front(spot(c,'a').z)*fk)})); // 不要太刻意避開攔網，三個攻擊點都會用到
  // 球隊戰術（進攻分配）：王牌主義＝球多給王牌（沒有王牌就給力量最高的），20 分以後更明顯；快攻優先＝一傳好先打中間；兩翼拉開＝少打中間
  const TO=WORLD.tac&&WORLD.tac[t].off;if(TO&&TO!=='bal'){const top=cands.some(c=>c.ace)?null:cands.reduce((m,c)=>c.st.pow>m.st.pow?c:m,cands[0]),late=Math.max(WORLD.score[0],WORLD.score[1])>=20;
    w.forEach(x=>{const c=x.c;if(TO==='ace'&&(c.ace||c===top))x.w*=late?3:2;else if(TO==='quick'&&c.role==='mb'&&!backRow(c)&&pq>.5)x.w*=2.2;else if(TO==='wide')x.w*=c.role==='mb'?.45:1.3;});}
  w.forEach(x=>{x.w*=wantMul(x.c);if((hasT(x.c,'shadow')||hasT(x.c,'mirror'))&&!backRow(x.c))x.w*=1.8;}); // 影子王牌：舉球員多把球給他（整隊配合他） // 手感發燙的多給、縮手的少給；愛現的關鍵分要球（ai/mood.js）
  w.forEach(x=>{if(setMemo[t].includes(x.c.id))x.w*=(TO==='ace'&&x.c.ace?.7:.35)*(WORLD.rage&&WORLD.rage[t]>0?RAGE.swap:1);}); // 避免一直托給同一個人（v7：記住前兩次）
  let r=rnd()*w.reduce((a,b)=>a+b.w,0);for(const x of w){r-=x.w;if(r<=0)return x.c;}return cands[0];}
// 玩家沒被盯＝他那一邊網前最多一個人
const humOpen=c=>team(1-c.team).filter(o=>o.stun<=0&&Math.abs(o.x)<2.2&&Math.abs(o.z-spot(c,'a').z)<1.6).length<=1;
// 暗號先選玩家的機率：沒被盯多給一點；連續好幾球沒給他就給（data/balance.js SETR）
const humWant=c=>(c.setDry||0)>=SETR.dry?1:SETR.base+(humOpen(c)?SETR.open:0);
// AI 舉球員選球路：中間手一傳好打快攻家族（A快 55%、B快 27%、背快 18%）；左右攻一傳好時 25% 平快、15% 半快
export function aiType(h,pq){if(backRow(h))return'high';const r=rnd();
  if(hasT(h,'quick')){if(h.role==='mb'){if(pq>.4)return r<.5?'quick':r<.8?'bq':'bkq';}else if(pq>.45)return r<.55?'fast':r<.85?'half':'high';} // 神速：一傳普通也打快的
  if(psOf(h).tempo){if(h.role==='mb'){if(pq>.46)return r<.5?'quick':r<.8?'bq':'bkq';}else if(pq>.52)return r<.45?'fast':r<.7?'half':'high';} // 打法「快節奏」：比神速溫和一點
  if(h.role==='mb')return pq>.55?(r<.55?'quick':r<.82?'bq':'bkq'):'high';
  return pq>.62?(r<.25?'fast':r<.4?'half':'high'):'high';}
// 攻手趕不趕得上（2026-11-28 使用者：我在左邊撲倒接完球，舉球馬上舉到右邊要我扣）：
//   倒地（飛撲、起身、被打飛）剩下的時間＋跑到助跑點＋起跳，比球到的時間還久的人不當攻手；大家都趕不上才照舊
export const hitNeed=h=>{const L=laneFor(h,'high'),J=jumpProf(h,.6);return(h.dive>0?h.dive+.5:0)+(h.rec||0)+Math.max(0,h.stun||0)+Math.max(0,Math.hypot(h.x-sd(h.team)*L.d,h.z-L.z)-1.2)/spd(h)+J.tApex+.35;};
export const canHit=(h,T)=>hitNeed(h)<=T;
export function planSet(t){const pq0=WORLD.ball.passQ??.7,pq=magicSetter(t)?Math.min(1,pq0+.12):pq0,all=team(t).filter(x=>x.role!=='set'&&x.stun<=0&&!(backRow(x)&&x.role==='mb'));
  if(!all.length)return null;let h=null;const Lp=predict(OVERY),T=(Lp?Lp.t:1)+1.2,ok=all.filter(x=>canHit(x,T)),cands=ok.length?ok:all;
  for(const x of all)if(x.human&&!cands.includes(x)&&(calling(x)||x===WORLD.ball.lastP))sayTo(x,'你來不及就位，這球給別人','#a9b0cc');
  const callers=cands.filter(calling);
  if(callers.length)h=callers.length===1?callers[0]:pickHitter(t,callers,pq);
  else{const hs=cands.filter(x=>x.human); // 沒人叫球：有玩家攻手時 先托給玩家的機率 humWant（好幾位就照平常判斷挑，不偏名單第一位）
    if(hs.length&&(rnd()<Math.max(...hs.map(humWant))||MATCH.drill==='spike'&&MATCH.mode==='train'))h=hs.length===1?hs[0]:pickHitter(t,hs,pq);}
  if(!h)h=pickHitter(t,cands,pq);
  let type=aiType(h,pq);
  const req=h.human&&h.reqType&&h.reqType!=='auto'&&!backRow(h);
  if(req)type=pq<.3?'safe':typeFor(h.role,h.reqType);else if(pq<.4)type='safe';
  if(WORLD.ball.bumpSet&&tempoT(type))type='high'; // 低手舉不出快攻、平快
  return{h,type};}
export function chooseSetter(t){const tm=team(t).filter(p=>p!==WORLD.ball.lastP&&p.stun<=0);const Ls=predict(OVERY)||{x:WORLD.ball.x,z:WORLD.ball.z,t:1},dist=p=>Math.hypot(p.x-Ls.x,p.z-Ls.z);
  const s=tm.find(p=>p.role==='set');if(s&&dist(s)/spd(s)<(Ls.t||1)+.6)return s;
  const ai=tm.filter(p=>!p.human);return ai.length?ai.reduce((a,b)=>dist(a)<dist(b)?a:b):tm[0];}
// 舉球手決定托給誰：玩家叫球或正在助跑就給玩家；不然看對方攔網站哪邊，往空的那邊托
export const setMemo=[[],[]];
// 玩家當舉球手：這一球是不是該你舉（隊友一傳後、你被指定為舉球的人）
// 舉球的攻擊方式：玩家選（自動＝照一傳和對方攔網判斷）
export const SET_TYPES=['auto','high','fast','half','quick','bq','bkq'];export const SET_TN=SET_N;
export function setTypeStep(p,k){const i=SET_TYPES.indexOf(p.setType||'auto');p.setType=SET_TYPES[(i+k+SET_TYPES.length)%SET_TYPES.length];IO.SFX.call&&IO.SFX.call();}
// 實際會托出的方式（一傳太差時快攻、平快做不出來，改托修正高球）
export function setTypeFor(p,h){let t=p.setType||'auto';const pq=WORLD.ball.passQ??.7;
  if(t==='auto')t=pq<.35?'safe':h.role==='mb'&&pq>.45?'quick':'high';
  else t=typeFor(h.role,t); // 這個位置打不到的球路換成打得到的（快攻家族只有中間手；左右攻選 B快／背快 改半快、A快 改平快）
  if((isQ(t)&&pq<.45)||(isFastT(t)&&pq<.3))t='safe';
  return t;}
export function setPhase(p){return WORLD.state==='play'&&WORLD.ball&&WORLD.ball.setter===p&&WORLD.ball.touches===1&&WORLD.ball.lastTeam===p.team;}
// 玩家舉球的目標：鏡頭（準星）方向最接近的攻手；中間快攻在空中時直接托快攻
export function setTarget(p){const cands=team(p.team).filter(x=>x!==p&&x.stun<=0);if(!cands.length)return null;
  if(p.setPick&&p.setPick.s===WORLD.ball.passSer){const c=cands.find(x=>x.role===p.setPick.r);if(c)return c;}
  const it=INTENT.cur,rm=it&&it!==INTENT.local&&it.fwd,d=rm?new IO.TH.Vector3(it.fwd.x,0,it.fwd.z):IO.cam.getWorldDirection(new IO.TH.Vector3());d.y=0;   /* 連線的其他玩家：用他自己的鏡頭方向，不是房主的 */if(d.lengthSq()<1e-6)return cands[0];d.normalize();
  let best=null,bs=-9;for(const c of cands){const a=spot(c,'a'),tx=c.y>.25?c.x:sd(c.team)*a.d,tz=c.y>.25?c.z:a.z,dx=tx-p.x,dz=tz-p.z,l=Math.hypot(dx,dz)||1,s=(dx*d.x+dz*d.z)/l;if(s>bs){bs=s;best=c;}}
  return best;}
// 托給已經起跳的快攻手：球多久到手上。AI 照舊（最高點後 0.12 秒、至少 0.42 秒；AI 空中擊球不算晚打）
//   玩家：最高點剛好到（至少 0.3 秒）。玩家過了最高點往下掉才打會算晚打、球速品質被扣，照 AI 的時間送，提早跳的真快攻幾乎打不出來
const qbOf=qbK;
// 送到空中攻手手上的位置（離網方向）：人往前飄＋手往前伸 0.3 公尺，但一定留在自己這邊、離網至少 0.45 公尺
//   2026-11-28 使用者：已經跳到網前，舉球員把球舉過網 → 人貼網還帶著往前的速度時，算出來的位置會越過網子（人會被網子擋住，球不會）
export const airX=(h,tt,fx,e)=>sd(h.team)*Math.max(.45,sd(h.team)*(h.x+h.vx*tt+fx*.3+e));
export const airQuickT=(h,tA)=>h.human?clamp(tA+.02,.3,.75):clamp(tA+.12,.42,.75);
export function doSet(p,q,z){
  pfx(p,'set',.6+2*q);if(q>.75)sigFx(p,'acc');
  const bump=!!z&&(z.k==='bump'||z.k==='dig'); // 低手舉球（手臂墊）
  const SKs=skTake(p,['toss']);if(SKs)p._skToss=(.06+.04*skRk(p,'toss'))*skM(p,'toss');
  const t=p.team,sdt=sd(t),cands=team(t).filter(x=>x!==p&&x.stun<=0&&(x.role!=='set'||p.human));
  if(p.human&&cands.length){const h=setTarget(p);if(h){
    if(!bump&&h.y>.25&&h.vy>-1&&Math.abs(h.x)<2.6){const tA=timeToApex(h),tt=airQuickT(h,tA),hy=heightAfter(h,tt)+HANDUP,fx=Math.sin(h.yaw),fz=Math.cos(h.yaw);
      const e=(1-q)*.5;sendTo(airX(h,tt,fx,(rnd()-.5)*e),hy,h.z+h.vz*tt+fz*.3+(rnd()-.5)*e,tt);{const tq=typeFor(h.role,p.setType);finishSet(p,h,isQ(tq)?tq:'quick');}return;}
    let type=setTypeFor(p,h);const wantT=p.setType||'auto';if(SKs){if(wantT!=='auto')type=typeFor(h.role,wantT);else if(type==='safe')type='high';}
    if(bump&&!SKs&&tempoT(type)){type='high';if(wantT!=='auto')sayTo(p,'低手舉球，改托高球','#a9b0cc');}
    if(!SKs&&wantT!=='auto'&&type==='safe'&&wantT!=='safe')sayTo(p,'一傳沒接好，改舉又高又慢的球','#a9b0cc');
    // 各攻擊方式：高球＝高、攻手助跑完整；平快＝低平快、攔網來不及，準度要求高；快攻＝托在舉球手身邊、攻手第一時間打
    const mz=zm(t),side=mz*(h.role==='oh'?-3.4:h.role==='op'?3.4:clamp(spot(h,'a').z*mz,-2,2)); /* side 是場地座標（藍隊鏡射） */
    let lane=type==='quick'?{d:.7,z:h.role==='mb'?mz*clamp(spot(h,'a').z*mz,-1,1.2):clamp(p.z+Math.sign(side-p.z||1)*1.3,-M.wid+.6,M.wid-.6)}:
      type==='bq'?{d:.8,z:clamp(p.z-2.2*mz,-M.wid+.6,M.wid-.6)}:type==='bkq'?{d:.7,z:clamp(p.z+1.1*mz,-M.wid+.6,M.wid-.6)}: /* B快／背快：照玩家舉球員實際的位置往前 2.2、往後 1.1 公尺 */
      type==='half'?laneFor(h,'half'):type==='safe'?{d:1.6,z:clamp(h.z,-3,3)}:type==='fast'?{d:1.0,z:side*.92}:{d:1.05,z:side};
    if(backRow(h)){type='high';lane=BACK_LANE(h);} // 6 人制後排攻手：托到三公尺線後面
    const shp=setShape(type,WORLD.ball.passQ??.7,bump);if(SKs)shp.apex=shp.d=0;
    const hitY=HANDUP+jumpProf(h,.6).hApex-.1+(isQ(type)?QB_H*qbOf(WORLD.ball.passQ):0),ek={high:1,safe:.9,fast:1.35,half:1.2,quick:1.5,bq:1.5,bkq:1.6}[type]*(tempoT(type)?1-.12*pr(p,'s_quick'):1),err=((1-q)*1.5*setErrMul(p)+.15)*shp.err*ek*(SKs?0:1)*(1-.12*pr(p,'s_toss'))*ncSetErr(p); /* 新卡：修正舉球（沒帶＝×1） */
    lobTo(sdt*Math.max(.45,lane.d+shp.d+(rnd()-.5)*err),hitY,lane.z+(rnd()-.5)*err*1.6,apexOf(type,hitY,backRow(h),h.human)+shp.apex);
    setMemo[t].push(h.id);if(setMemo[t].length>2)setMemo[t].shift();finishSet(p,h,type,bump);return;}}
  cands.splice(0,cands.length,...cands.filter(x=>x.role!=='set'&&!(backRow(x)&&x.role==='mb'))); // 6 人制後排中柱不攻擊
  if(!cands.length){doOver(p,q);return;}
  const P=WORLD.ball.setPlan,planOK=P&&P.h&&cands.includes(P.h);
  // 有玩家開著叫球、暗號卻不是給叫球的人（一傳後才開）：改托給叫球的人（好幾個就照平常判斷挑）；沒人叫球時玩家已經在助跑：改托給他
  let h=null,type='high';
  if(!p.human){const callers=cands.filter(calling);
    if(callers.length){if(!(planOK&&calling(P.h)))h=callers.length===1?callers[0]:pickHitter(t,callers,WORLD.ball.passQ??.7);}
    else for(const hu of cands){if(!hu.human||planOK&&P.h===hu)continue;if(hu.run>.35&&hu.y===0&&!(planOK&&P.h.human)&&rnd()<((hu.setDry||0)>=SETR.dry?1:humOpen(hu)?SETR.runOpen:SETR.run)){h=hu;break;}}}
  // 看攔網改舉（AI 舉球員）：暗號要托的攻手面前，對方攔網已經跳起來等（跟著快攻提早跳）或提早站到邊線攻手前面，
  //   而別的攻手面前沒人 → 有時臨時改托高球給別人（舉球能力越好越常看到）。原本要托給玩家的球不改，也不會突然改托給玩家
  if(!p.human&&!h&&planOK&&!P.h.human&&!SKs&&!bump){const opp=team(1-t).filter(o=>o.stun<=0&&Math.abs(o.x)<2.2),lz=c=>laneFor(c,'high').z,
      wait=c=>opp.filter(o=>Math.abs(o.z-lz(c))<1.5&&(c.role==='mb'?o.y>.05||o.jumpAt>0:true)).length;
    if(wait(P.h)>=1){const alt=cands.filter(c=>c!==P.h&&!c.human&&!backRow(c)&&c.y===0&&c.role!=='mb'&&opp.every(o=>Math.abs(o.z-lz(c))>=1.5));
      if(alt.length&&rnd()<.2+p.st.set*.04){h=alt[Math.floor(rnd()*alt.length)];RSTAT2.setRead++;}}}
  // 已經起跳的攻手（快攻）：直接送到他手上
  const air=cands.filter(x=>x.y>.25&&x.vy>-1&&Math.abs(x.x)<2.6);
  // 全員進攻：好幾個人同時在空中 → 挑面前攔網最少的（對方離網 2 公尺內、左右 1.3 公尺內的人數；已經跳起來的算半個，因為會先掉下去）
  const SYN=!p.human&&syncSetOn(t)&&air.length>1,oppN=c=>team(1-t).filter(o=>o.stun<=0&&Math.abs(o.x)<2&&Math.abs(o.z-c.z)<1.3).reduce((n,o)=>n+(o.y>.3&&o.vy<0?.5:1),0)+rnd()*.6;
  if(!bump&&!h&&air.length&&(SYN||!planOK||air.includes(P.h))){const a=SYN?air.map(c=>[oppN(c),c]).sort((x,y)=>x[0]-y[0])[0][1]:planOK?P.h:air.find(x=>x.human)||air[0],tA=timeToApex(a),tt=airQuickT(a,tA),hy=heightAfter(a,tt)+HANDUP,fx=Math.sin(a.yaw),fz=Math.cos(a.yaw);
    sendTo(airX(a,tt,fx,0),hy,a.z+a.vz*tt+fz*.3,tt);setMemo[t].push(a.id);if(setMemo[t].length>2)setMemo[t].shift();if(SYN)WORLD.ball.syncSet=WORLD.time;finishSet(p,a,planOK&&P.h===a&&isQ(P.type)?P.type:a.role==='mb'||!SYN?'quick':'half');return;}
  if(!h&&planOK){h=P.h;type=P.type;}
  else{if(!h){const pl=planSet(t);h=pl&&cands.includes(pl.h)?pl.h:cands[0];}
    type=aiType(h,WORLD.ball.passQ??.7);}
  // 舉的當下再看一次：攻手倒在地上或離太遠（高球也趕不上）→ 改托給趕得上的人
  if(!p.human&&!canHit(h,1.75)){const alt=cands.filter(c=>c!==h&&canHit(c,1.75));if(alt.length){if(h.human)sayTo(h,'你來不及就位，這球給別人','#a9b0cc');h=alt.length===1?alt[0]:pickHitter(t,alt,WORLD.ball.passQ??.7);type='high';}}
  setMemo[t].push(h.id);if(setMemo[t].length>2)setMemo[t].shift();
  if(backRow(h))type='high';
  if(WORLD.ball.passQ<.4&&!SKs)type='safe';
  // 玩家攻擊手叫球（V）＋指定球種（R／滾輪）：照他要的舉，一傳不夠好才降級
  const req=h.human&&h.reqType&&h.reqType!=='auto'&&!backRow(h);
  if(req){const w=typeFor(h.role,h.reqType),pq=WORLD.ball.passQ;type=pq>=.3||SKs?w:'safe';
    if(bump&&tempoT(type))type='high';
    if(type!==w)sayTo(h,`一傳沒接好，舉不出${REQ_N[w]}，改成${SET_N[type]}`,'#a9b0cc');} // 只有要球的人看得到
  if(bump&&tempoT(type))type='high'; // 低手舉不出快攻、平快
  if(!bump&&p.role==='set'&&p.ch.id==='s2'&&rnd()<.12&&WORLD.ball.passQ>.6&&!h.human){doTip(p,.8);return;}
  const laneOf=type=>laneFor(h,type);
  let lane=laneOf(type);
  const hitY=HANDUP+jumpProf(h,.6).hApex-.1+(isQ(type)?QB_H*qbOf(WORLD.ball.passQ):0); // 一傳好的快攻跳比較高（jump.js quickBoost）
  const shp=setShape(type,WORLD.ball.passQ??.7,bump);if(SKs)shp.apex=shp.d=0;
  let apex=apexOf(type,hitY,backRow(h),h.human)+shp.apex;
  // 托給玩家攻手：球在空中的時間不夠玩家反應＋助跑＋起跳（例如網前爭球後馬上就舉）時
  //   快攻／平快改成高球 → 落點往玩家現在的位置靠（橫向最多 1.5 公尺、離網最多多 1 公尺）→ 還不夠才托高，但最多只比原本高 1 公尺
  //   （托太高玩家煞腳時鏡頭看不到球，抓不到擊球點）
  if(h.human){const J=jumpProf(h,.6),need=()=>Math.max(0,Math.hypot(h.x-sdt*lane.d,h.z-lane.z)-1.2)/spd(h)+J.tApex+.35,fly=a=>Math.sqrt(2*Math.max(0,a-WORLD.ball.y)/G)+Math.sqrt(2*Math.max(0,a-hitY)/G);
    if(!req&&fly(apex)<need()){if(tempoT(type)){type='high';lane=laneOf(type);apex=apexOf(type,hitY,backRow(h),h.human)+shp.apex;}
      const cap=apex+.6;while(fly(apex)<need()&&apex<cap)apex+=.1;}}
  let err=((1-q)*1.3*setErrMul(p)+.15)*shp.err;if(p.role!=='set')err=err*1.5+.25;if(SKs)err=0;
  if(type==='fast')err*=1.35;else if(type==='half')err*=1.2;else if(type==='bq'||type==='bkq')err*=1.15;err*=ncSetErr(p); /* 新卡：修正舉球（沒帶＝×1） */
  lobTo(sdt*Math.max(.45,lane.d+shp.d+(rnd()-.5)*err),hitY,lane.z+(rnd()-.5)*err*1.6,apex);
  finishSet(p,h,type,bump);}
export function finishSet(p,h,type,bump){for(const q of team(p.team))if(q.human&&q!==p)q.setDry=q===h?0:(q.setDry||0)+1; /* 連續幾球沒舉給這位玩家 */tipForget(p); /* 正常舉球：對手對他二次吊球的戒心降下來（ai/tipRead.js） */WORLD.ball.setInfo={hitter:h,type,bump:!!bump,jn:h&&h.jumpN||0};linkSet(p,h); /* 場上解鎖：舉球員有「超快攻連動」就用在這一球（sim/feats/effects.js） */
  // 讀舉球（對策技能）：對方舉球一出手就告訴帶這個技能的玩家托給誰
  if(h)for(const o of team(1-p.team))if(o.human&&pr(o,'c_setread'))sayTo(o,`對方舉給 ${h.ch.name}・${SET_N[type]||type}`,'#c89bff');if(p._skToss){WORLD.ball.setInfo.boost=p._skToss;p._skToss=0;WORLD.ball.trailC='#ffd23f';HOOKS.burst(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z,'#ffd23f',22,4);say('神準舉球！','#ffd23f',true);}const CALL=SET_N;talk(p,(h.human?'給你・':'')+(bump?'低手・':'')+CALL[type]+'！');IO.SFX.set();}
// 玩家畫面的舉球暗號（一傳在飛、還沒舉）：照暗號這球給你 → 球路和打點位置；給別人 → 給誰
//   每台電腦只看自己操控的球員，連線時別人看不到給你的暗號
export const CUE_TIP={quick:'A快：馬上衝到舉球員正前方，舉球前就起跳',bq:'B快：衝到地上的圈（舉球員前方約 2 公尺），舉球前就起跳',bkq:'背快：繞到地上的圈（舉球員背後），舉球前就起跳',half:'半快：往地上的圈助跑，比平快早一點起跳（舉球出手前後）',fast:'平快：現在就往地上的圈助跑，球一出手就起跳',high:'高球：先往後退幾步，球飛到最高時再跑向地上的圈',safe:'慢高球：球又高又慢，看清楚再跳',back:'後排攻擊：在三公尺線後面起跳'};
export const CUE_COL={quick:'#ff6464',bq:'#ff4f9a',bkq:'#ff7a3c',half:'#ffd84a',fast:'#ffb020',high:'#46c8ff',safe:'#b8bfd6',back:'#c08cff'};
export function setCue(me){const b=WORLD.ball,P=b&&b.setPlan;if(!me||!me.human||WORLD.state!=='play'||!P||!P.h||b.touches!==1||b.lastTeam!==me.team||b.lastP===me&&P.h!==me||b.setter&&b.setter.human)return null;
  if(P.h!==me)return{other:P.h,type:P.type};const L=laneFor(me,P.type),k=backRow(me)?'back':P.type;return{type:P.type,k,x:sd(me.team)*L.d,z:L.z};}
// 舉出去之後：球托給你 → 擊球點（球掉到你跳起來手的高度時的位置）
export function hitCue(me){const b=WORLD.ball,I=b&&b.setInfo;if(!me||!me.human||WORLD.state!=='play'||!I||I.hitter!==me||b.touches!==2||b.lastTeam!==me.team||b.lastP===me||me.hitDone&&me.y>0)return null;
  const hy=HANDUP+jumpProf(me,.6).hApex-.1+(isQ(I.type)?QB_H*qbOf(b.passQ):0),L=predict(hy);if(!L)return null;return{type:I.type,k:backRow(me)?'back':I.type,x:L.x,y:hy,z:L.z,t:L.t};}
