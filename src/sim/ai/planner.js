// AI 進攻選擇、落點
import { TS } from '../../model/loadout.js';
import { clamp, rnd } from '../../core/math.js';
import { SMARTR } from '../../data/balance.js';
import { M } from '../../data/court.js';
import { D } from '../../data/difficulty.js';
import { aiToolShotWeight, attackIQ } from '../../model/mechanics.js';
import { aiMul } from '../../model/tune.js';
import { aiAim } from '../actions/aim.js';
import { blockRead } from '../actions/block.js';
import { RSTAT2, openAt, openSpot } from './react.js';
import { tipMem } from './tipRead.js';
import { team } from '../world.js';
import { hasT } from '../traits.js';
import { psOf } from '../../data/playstyles.js';
import { shotMul } from './mood.js';
import { learnAtkAim, learnOn } from './learned.js';
import { POLICY, polOn } from './policy.js';
import { LEARNED } from '../../data/learned.js';

// 球路：重扣（找空檔）、斜線短球、小斜線（貼邊線的銳角）、直線、長球、打兩人中間、打手出界、吊球（網前）、長吊（越過攔網落在中後場）
export const PLAN_N={short:'斜線短球',power:'重扣',deep:'長球',tool:'打手',tip:'吊球',line:'直線',cut:'小斜線',seam:'打中間',roll:'長吊'};
const KINDS=Object.keys(PLAN_N);
export const softShot=k=>k==='tip'||k==='roll';
// 每個 AI 攻手有自己這陣子愛打的球路（各球路 0.55～1.65 倍），打 4～8 球換一次，所以同一個人不會整場同一套
function styleOf(p){if(!p.style||--p.style.left<=0){const s={left:4+Math.floor(rnd()*5)};for(const k of KINDS)s[k]=.55+rnd()*1.1;p.style=s;}return p.style;}
// 兩個後場防守者中間的縫
function seamOf(t){const back=team(1-t).filter(q=>q.stun<=0&&Math.abs(q.x)>2.6).sort((a,b)=>a.z-b.z);if(back.length<2)return null;
  let best=null;for(let i=0;i<back.length-1;i++){const a=back[i],b=back[i+1],w=Math.hypot(a.x-b.x,a.z-b.z);if(!best||w>best.w)best={w,d:clamp((Math.abs(a.x)+Math.abs(b.x))/2,3.5,7.6),z:(a.z+b.z)/2};}return best;}
// 各球路大概會打到哪（用來看那裡現在有沒有人守）
function center(p,k,cross){const side=Math.sign(p.z||1);return k==='short'?{d:2.8,z:cross*2.75}:k==='cut'?{d:2.75,z:cross*3.7}:k==='line'?{d:6.4,z:side*3.8}:k==='deep'?{d:7.3,z:p.z}:k==='tip'?{d:2.4,z:p.z*.5}:null;}
// 發動中的主動技能要什麼球路（吊球、直線、後場⋯）就偏向打那種，不然能量白花
const LEAN={line:'line',cross:'cut',deep:'deep',short:'short',edge:'line'};
function kLean(p,w){if(!p.skS)return;for(const id of Object.keys(p.skS)){const s=TS[id],E=s&&s.ev||{};if(E.tip&&!E.spk)w.tip=((w.tip||0)+.15)*8;else if(E.spk&&!E.tip){w.tip*=.3;w.roll*=.3;}if(E.spk)for(const c of s.if||[]){const k=LEAN[c];if(k)w[k]=((w[k]||0)+.1)*5;}}}
export function aiPlan(p){const B=blockRead(p.team),t=p.team,cross=-Math.sign(p.z||1),wing=Math.abs(p.z)>1.4;
  if(polOn(p,'atk')){const a=POLICY.atk(p,B);if(a)return{k:a.k==='tip'?'tip':'power',B,aim:{d:a.d,z:a.z},pol:1};}   // 學出來的決策（ai/policy.js）
  const w=B.up&&B.air&&!B.late?{short:.12,power:.1,deep:.3,tool:aiToolShotWeight(p),tip:.2,line:.05,cut:.08,seam:.08,roll:.1}
    :B.up&&!B.late?{short:.2,power:.3,deep:.25,tool:.1,tip:.15,line:.07,cut:.1,seam:.1,roll:.05}
    :{short:.3,power:.45,deep:.2,tool:0,tip:.05,line:.09,cut:.12,seam:.12,roll:.02};
  if(hasT(p,'sniper')){w.line*=2.6;w.cut*=2.4;w.deep*=1.6;w.power*=.6;} // 狙擊手：專打邊邊角角
  const PS=psOf(p);if(PS.shot)for(const k in PS.shot)if(w[k])w[k]*=PS.shot[k];if(PS.add)for(const k in PS.add)w[k]=(w[k]||0)+PS.add[k];for(const k in w)w[k]*=shotMul(p,k); /* 個性、手感、比分（ai/mood.js） */ // 打法風格：各球路的固定偏好（data/playstyles.js）
  if(!wing)w.line=0; // 中間打沒有直線可言
  const sm=seamOf(t);if(!sm||sm.w<2.4)w.seam=0;
  // 看對方站位：那個落點離最近的防守者越遠越想打、有人站在那裡就少打（看得準不準看攻手能力）
  const mul=hasT(p,'multi'),iq=clamp(attackIQ(p)+(mul?.4:0),.3,1.4),st=styleOf(p);
  if(mul)for(const k of KINDS)if(w[k]||k==='tip'||k==='roll'||k==='tool'&&B.up)w[k]=(w[k]||0)*.55+.07; // 百變攻手：什麼球路都打
  for(const k of KINDS){if(!w[k])continue;const c=center(p,k,cross);if(c)w[k]*=1+(clamp(openAt(t,c.d,c.z)/2.6,.2,2.2)-1)*clamp(iq+.3,0,1);w[k]*=st[k];}
  kLean(p,w);   // 發動了扣球或吊球的技能：往用得到它的球路打
  if(sm&&w.seam)w.seam*=clamp(sm.w/4,.6,1.7);
  // 調整面板的進攻風格：積極＝多重扣、打手，消極＝多吊球、短球（預設倍率是 1，不改變原本的機率）
  const ag=aiMul(p,'atk',.4,1.8);if(ag!==1){w.power*=ag;w.tip/=ag;w.short/=ag;w.roll/=ag;}
  if(D(p).smart)smartW(p,w); // 困難以上的對手：照攔網人數選
  if(learnOn(p)){w.tip*=LEARNED.atk.tip;w.roll*=LEARNED.atk.tip;}   // 電腦學我的打法：使用者不吊球
  let r=rnd()*Object.values(w).reduce((a,b)=>a+b,0);for(const k in w){r-=w[k];if(r<=0)return{k,B};}return{k:'power',B};}
// 困難以上的對手怎麼選球路：兩人以上攔＝網前沒人守就吊、不然找打手；沒人攔＝全力扣，不吊。被對手記住在吊（tipRead.js 戒心）就少吊
// 決定球路是在攻手起跳的時候，攔網的人通常還沒跳：站到網前、對著這個攻手就算
const inBlk=(b,z)=>b.stun<=0&&Math.abs(b.x)<1.5&&Math.abs(b.z-z)<1.7;
const blkN=(t,z)=>team(1-t).filter(b=>inBlk(b,z)).length;
// 攔網手後面有沒有人守（正在攔網的人不算：他們要落地轉身才追得到）
const backOpen=(t,z0,z)=>!team(1-t).some(b=>!inBlk(b,z0)&&Math.hypot(Math.abs(b.x)-2.6,b.z-z)<SMARTR.near);
function smartW(p,w){const t=p.team,n=blkN(t,p.z),m=tipMem(p);
  if(n>=2){if(backOpen(t,p.z,p.z*.6)){w.tip*=1+(SMARTR.tip-1)*(1-m);w.roll*=1+(SMARTR.tip-1)*.5*(1-m);}else w.tip*=.4;w.tool*=SMARTR.tool;}
  else if(n===0){w.tip*=.2;w.roll*=.3;for(const k of ['power','line','cut'])w[k]*=SMARTR.open;}
  if(m>.5){w.tip*=.3;w.roll*=.5;}}
export function planAim(p,k,B){const t=p.team,cross=-Math.sign(p.z||1),side=Math.sign(p.z||1);
  if(learnOn(p)&&!softShot(k)&&k!=='tool'){const a=learnAtkAim(p);if(a)return a;}   // 電腦學我的打法：落點照使用者的遠近、直線斜線比例，挑空檔
  if(k==='short')return{d:2+rnd()*1.6,z:cross*(1.5+rnd()*2.5)};
  const sn=hasT(p,'sniper')?.45:0; // 狙擊手：落點更貼線
  if(k==='cut')return{d:2.6+rnd()*.9,z:cross*(M.wid-1.3+sn-rnd()*.7*(sn?.5:1))};
  if(k==='line')return{d:4.4+rnd()*2.6+sn*2,z:side*(M.wid-1.2+sn-rnd()*.6*(sn?.5:1))};
  if(k==='seam'){const s=seamOf(t);if(s)return{d:clamp(s.d+(rnd()-.5),3.2,7.8),z:clamp(s.z+(rnd()-.5)*.7,-M.wid+.6,M.wid-.6)};}
  if(k==='deep')return{d:6.6+rnd()*1.4,z:clamp(p.z+(rnd()-.5)*2,-M.wid+.6,M.wid-.6)};
  if(k==='tool'&&B.b)return{d:5+rnd()*2,z:clamp(B.b.z+(rnd()<.5?-1:1)*.45,-M.wid,M.wid)};
  if(k==='tip')return openSpot(t,1.2,3.6,2);
  if(k==='roll')return openSpot(t,4.2,6.4,3);
  return aiAim(t);}
// 空中臨時變招（擊球那一刻再看一次攔網，跟起跳時決定的不一樣就可能改）：
//   本來要吊，結果對方沒人跳起來攔 → 改成扣；本來要扣，結果面前攔網到位 → 改成吊、長吊或打手
// 會不會改看攻手能力；起跳時地上的預告線指的是原本的打算，所以這是玩家看不到的變化
export function replan(p,plan){if(!plan||plan.re||plan.pol)return plan;plan.re=1;const B=blockRead(p.team),wall=B.up&&B.air&&!B.late,was=plan.B&&plan.B.up&&plan.B.air&&!plan.B.late,iq=clamp(attackIQ(p)+(hasT(p,'multi')?.5:0),.3,1.5); /* 百變攻手：空中更常改招 */
  let k=null;
  if(learnOn(p)&&!softShot(plan.k))return plan;   // 電腦學我的打法：使用者起跳後不改吊球
  if(softShot(plan.k)&&!(B.up&&B.air)&&rnd()<.5*iq)k=rnd()<.6?'power':'short';
  else if(!softShot(plan.k)&&plan.k!=='tool'&&plan.k!=='deep'&&wall&&!was&&rnd()<.45*iq)k=rnd()<.4?'tip':rnd()<.5?'roll':'tool';
  if(!k)return plan;RSTAT2.replan++;return{k,B,re:1,aim:planAim(p,k,B)};}
