// 舉球：選攻手、球種、舉球流程
import { clamp, rnd } from '../../core/math.js';
import { G, HANDUP, M, OVERY } from '../../data/court.js';
import { pr, skM, skRk } from '../../model/loadout.js';
import { setErrMul } from '../../model/mechanics.js';
import { doOver, doTip } from './attack.js';
import { REQ_N } from './request.js';
import { lobTo, predict, sendTo } from '../ball/physics.js';
import { say, talk } from '../feedback.js';
import { HOOKS } from '../hooks.js';
import { MATCH } from '../modes/config.js';
import { heightAfter, jumpProf, spd, timeToApex } from '../player/motion.js';
import { IO } from '../ports.js';
import { spot } from '../rules/rally.js';
import { skTake } from '../skills/runtime.js';
import { backRow } from '../rules/rotation.js';
import { WORLD, sd, team } from '../world.js';

// 6 人制後排攻擊（中間 pipe、右邊 D 球）：托在三公尺線後面一點，攻手在線後起跳
export const BACK_LANE=h=>({d:4.4,z:h.role==='op'?2.6:clamp(h.z,-2,1)});
export function chooseSetter(t){const tm=team(t).filter(p=>p!==WORLD.ball.lastP&&p.stun<=0);const Ls=predict(OVERY)||{x:WORLD.ball.x,z:WORLD.ball.z,t:1},dist=p=>Math.hypot(p.x-Ls.x,p.z-Ls.z);
  const s=tm.find(p=>p.role==='set');if(s&&dist(s)/spd(s)<(Ls.t||1)+.6)return s;
  const ai=tm.filter(p=>!p.human);return ai.length?ai.reduce((a,b)=>dist(a)<dist(b)?a:b):tm[0];}
// 舉球手決定托給誰：玩家叫球或正在助跑就給玩家；不然看對方攔網站哪邊，往空的那邊托
export const setMemo=[[],[]];
// 玩家當舉球手：這一球是不是該你舉（隊友一傳後、你被指定為舉球的人）
// 舉球的攻擊方式：玩家選（自動＝照一傳和對方攔網判斷）
export const SET_TYPES=['auto','high','fast','quick'];export const SET_TN={auto:'自動',high:'高球',fast:'平快',quick:'快攻',safe:'修正球'};
export function setTypeStep(p,k){const i=SET_TYPES.indexOf(p.setType||'auto');p.setType=SET_TYPES[(i+k+SET_TYPES.length)%SET_TYPES.length];IO.SFX.call&&IO.SFX.call();}
// 實際會托出的方式（一傳太差時快攻、平快做不出來，改托修正高球）
export function setTypeFor(p,h){let t=p.setType||'auto';const pq=WORLD.ball.passQ??.7;
  if(t==='auto')t=pq<.35?'safe':h.role==='mb'&&pq>.45?'quick':'high';
  else if(t==='quick'&&h.role!=='mb')t='fast'; // 快攻只有中間手打得到；左右攻選快攻自動改托平快（邊線低快球）
  if((t==='quick'&&pq<.45)||(t==='fast'&&pq<.3))t='safe';
  return t;}
export function setPhase(p){return WORLD.state==='play'&&WORLD.ball&&WORLD.ball.setter===p&&WORLD.ball.touches===1&&WORLD.ball.lastTeam===p.team;}
// 玩家舉球的目標：鏡頭（準星）方向最接近的攻手；中間快攻在空中時直接托快攻
export function setTarget(p){const cands=team(p.team).filter(x=>x!==p&&x.stun<=0);if(!cands.length)return null;
  if(p.setPick&&p.setPick.s===WORLD.ball.passSer){const c=cands.find(x=>x.role===p.setPick.r);if(c)return c;}
  const d=IO.cam.getWorldDirection(new IO.TH.Vector3());d.y=0;if(d.lengthSq()<1e-6)return cands[0];d.normalize();
  let best=null,bs=-9;for(const c of cands){const a=spot(c,'a'),tx=c.y>.25?c.x:sd(c.team)*a.d,tz=c.y>.25?c.z:a.z,dx=tx-p.x,dz=tz-p.z,l=Math.hypot(dx,dz)||1,s=(dx*d.x+dz*d.z)/l;if(s>bs){bs=s;best=c;}}
  return best;}
export function doSet(p,q){
  const SKs=skTake(p,['toss']);if(SKs)p._skToss=(.06+.04*skRk(p,'toss'))*skM(p,'toss');
  const t=p.team,sdt=sd(t),cands=team(t).filter(x=>x!==p&&x.stun<=0&&(x.role!=='set'||p.human));
  if(p.human&&cands.length){const h=setTarget(p);if(h){
    if(h.y>.25&&h.vy>-1&&Math.abs(h.x)<2.6){const tA=timeToApex(h),tt=clamp(tA+.12,.42,.75),hy=heightAfter(h,tt)+HANDUP,fx=Math.sin(h.yaw),fz=Math.cos(h.yaw);
      const e=(1-q)*.5;sendTo(h.x+h.vx*tt+fx*.3+(rnd()-.5)*e,hy,h.z+h.vz*tt+fz*.3+(rnd()-.5)*e,tt);finishSet(p,h,'quick');return;}
    let type=setTypeFor(p,h);const wantT=p.setType||'auto';if(SKs){if(wantT!=='auto')type=wantT==='quick'&&h.role!=='mb'?'fast':wantT;else if(type==='safe')type='high';}
    if(!SKs&&wantT!=='auto'&&type==='safe'&&wantT!=='safe')say('一傳不好，改托修正高球','#a9b0cc');
    // 各攻擊方式：高球＝高、攻手助跑完整；平快＝低平快、攔網來不及，準度要求高；快攻＝托在舉球手身邊、攻手第一時間打
    const side=h.role==='oh'?-3.4:h.role==='op'?3.4:clamp(spot(h,'a').z,-2,2);
    let lane=type==='quick'?{d:.7,z:h.role==='mb'?clamp(spot(h,'a').z,-1,1.2):clamp(p.z+Math.sign(side-p.z||1)*1.3,-M.wid+.6,M.wid-.6)}:
      type==='safe'?{d:1.6,z:clamp(h.z,-3,3)}:type==='fast'?{d:1.0,z:side*.92}:{d:1.05,z:side};
    if(backRow(h)){type='high';lane=BACK_LANE(h);} // 6 人制後排攻手：托到三公尺線後面
    const hitY=HANDUP+jumpProf(h,.6).hApex-.1,ek={high:1,safe:.9,fast:1.35,quick:1.5}[type]*(type==='fast'||type==='quick'?1-.12*pr(p,'s_quick'):1),err=((1-q)*1.5*setErrMul(p)+(1-WORLD.ball.passQ)*.25)*ek*(SKs?0:1)*(1-.12*pr(p,'s_toss'));
    lobTo(sdt*Math.max(.45,lane.d+(rnd()-.5)*err),hitY,lane.z+(rnd()-.5)*err*1.6,Math.max(hitY+.45,backRow(h)?4.6:{quick:3.2,fast:3.45,safe:4.5,high:4.0}[type]));
    setMemo[t].push(h.id);if(setMemo[t].length>2)setMemo[t].shift();finishSet(p,h,type);return;}}
  cands.splice(0,cands.length,...cands.filter(x=>x.role!=='set'&&!(backRow(x)&&x.role==='mb'))); // 6 人制後排中柱不攻擊
  if(!cands.length){doOver(p,q);return;}
  const air=cands.filter(x=>x.y>.25&&x.vy>-1&&Math.abs(x.x)<2.6);
  if(air.length){const h=air.find(x=>x.human)||air[0],tA=timeToApex(h),tt=clamp(tA+.12,.42,.75),hy=heightAfter(h,tt)+HANDUP,fx=Math.sin(h.yaw),fz=Math.cos(h.yaw);
    sendTo(h.x+h.vx*tt+fx*.3,hy,h.z+h.vz*tt+fz*.3,tt);finishSet(p,h,'quick');return;}
  let h=null,type='high';
  if(!p.human)for(const hu of cands){if(!hu.human)continue;const called=WORLD.time-hu.calledAt<1.6,running=hu.run>.35&&hu.y===0;
    if(called||running||rnd()<.3||MATCH.drill==='spike'&&MATCH.mode==='train'){h=hu;break;}}
  if(!h){const opp=team(1-t),front=z=>opp.filter(o=>Math.abs(o.x)<2.2&&Math.abs(o.z-z)<1.6).length;
    const w=cands.map(c=>({c,w:(backRow(c)?(WORLD.ball.passQ>.5?.3:.1):c.role==='oh'?1.3:c.role==='op'?1.2:WORLD.ball.passQ>.6?1.1:.3)/(1+front(spot(c,'a').z)*.35)})); // 不要太刻意避開攔網，三個攻擊點都會用到
    // 避免一直托給同一個人（v7：記住前兩次）
    w.forEach(x=>{if(setMemo[t].includes(x.c.id))x.w*=.35;});
    let r=rnd()*w.reduce((a,b)=>a+b.w,0);for(const x of w){r-=x.w;if(r<=0){h=x.c;break;}}h=h||cands[0];}
  setMemo[t].push(h.id);if(setMemo[t].length>2)setMemo[t].shift();
  if(backRow(h))type='high';
  else if(h.role==='mb'&&WORLD.ball.passQ>.55&&!h.human)type='quick';
  else if(h.role!=='mb'&&(WORLD.ball.fastPlan||WORLD.ball.passQ>.7&&rnd()<.3))type='fast'; // 一傳好時邊攻也會打平快
  if(WORLD.ball.passQ<.4&&!SKs)type='safe';
  // 玩家攻擊手叫球（V）＋指定球種（R／滾輪）：照他要的舉，一傳不夠好才降級
  if(h.human&&h.reqType&&h.reqType!=='auto'&&WORLD.time-h.calledAt<2){const w=h.reqType,pq=WORLD.ball.passQ;
    type=w==='quick'?(pq>=.45||SKs?'quick':pq>=.3?'fast':'safe'):w==='fast'?(pq>=.3||SKs?'fast':'safe'):'high';
    if(type!==w)say(`一傳不夠好，${REQ_N[w]}改成${{high:'高球',fast:'平快',quick:'快攻',safe:'修正球'}[type]}`,'#a9b0cc');}
  if(p.role==='set'&&p.ch.id==='s2'&&rnd()<.12&&WORLD.ball.passQ>.6&&!h.human){doTip(p,.8);return;}
  const laneOf=type=>type==='quick'?{d:.7,z:h.human?clamp(h.z,-M.wid+.6,M.wid-.6):clamp(h.z,-1,1.2)}:type==='safe'?{d:1.6,z:clamp(h.z,-3,3)}:
    type==='fast'?{d:1.0,z:(h.role==='oh'?-3.4:h.role==='op'?3.4:clamp(h.z,-2,2))*.92}:
    h.human?{d:1.05,z:clamp(h.z,-M.wid+.5,M.wid-.5)}:{d:1.05,z:h.role==='oh'?-3.4:h.role==='op'?3.4:clamp(h.z,-2,2)};
  let lane=backRow(h)?BACK_LANE(h):laneOf(type);
  const hitY=HANDUP+jumpProf(h,.6).hApex-.1;
  let apex=Math.max(hitY+(type==='fast'?.6:.45),backRow(h)?4.6:type==='quick'?3.25:type==='safe'?4.5:type==='fast'?3.45:4.0);
  // 托給玩家攻手：球在空中的時間不夠玩家反應＋助跑＋起跳（例如網前爭球後馬上就舉）時
  //   快攻／平快改成高球 → 落點往玩家現在的位置靠（橫向最多 1.5 公尺、離網最多多 1 公尺）→ 還不夠才托高，但最多只比原本高 1 公尺
  //   （托太高玩家煞腳時鏡頭看不到球，抓不到擊球點）
  if(h.human){const J=jumpProf(h,.6),need=()=>Math.max(0,Math.hypot(h.x-sdt*lane.d,h.z-lane.z)-1.2)/spd(h)+J.tApex+.35,fly=a=>Math.sqrt(2*Math.max(0,a-WORLD.ball.y)/G)+Math.sqrt(2*Math.max(0,a-hitY)/G);
    if(fly(apex)<need()){if(type==='quick'||type==='fast'){type='high';lane=laneOf(type);apex=Math.max(apex,hitY+.45,4.0);}
      lane={d:backRow(h)?lane.d:clamp(lane.d+clamp(Math.abs(h.x)-lane.d-1.5,0,1),.45,2.2),z:clamp(lane.z+clamp(h.z-lane.z,-1.5,1.5),-M.wid+.5,M.wid-.5)};
      const cap=apex+1;while(fly(apex)<need()&&apex<cap)apex+=.1;say('來不及助跑：托近一點','#a9b0cc');}}
  let err=(1-q)*1.3*setErrMul(p)+(1-WORLD.ball.passQ)*.3;if(p.role!=='set')err=err*1.5+.25;if(SKs)err=0;
  if(type==='fast')err*=1.35;
  lobTo(sdt*Math.max(.45,lane.d+(rnd()-.5)*err),hitY,lane.z+(rnd()-.5)*err*1.6,apex);
  finishSet(p,h,type);}
export function finishSet(p,h,type){WORLD.ball.setInfo={hitter:h,type};if(p._skToss){WORLD.ball.setInfo.boost=p._skToss;p._skToss=0;WORLD.ball.trailC='#ffd23f';HOOKS.burst(WORLD.ball.x,WORLD.ball.y,WORLD.ball.z,'#ffd23f',22,4);say('神準舉球！','#ffd23f',true);}const CALL={high:'高球',quick:'快攻',safe:'修正球',fast:'平快'};talk(p,(h.human?'給你・':'')+CALL[type]+'！');IO.SFX.set();}
