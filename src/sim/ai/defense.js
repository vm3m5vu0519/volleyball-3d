// 防守站位：對方攻手要打的時候，沒攔網的人各守一塊（直線、斜線、三公尺的小球、小斜線、後場中間）
//   2026-11-28 使用者：左攻要扣球時，後排一個守直線、一個守斜線、一個守三公尺防小球；要照玩家和電腦實際的跑位動態調整
// 做法：每一格重算
//   1. 列出這位攻手打得到的幾塊區域，各有基本的重要程度（斜線最常打、直線其次…）
//   2. 攔網的影子：從擊球點往那塊區域畫一條線，過網的地方有攔網手擋著 → 重扣打不到那裡，重要程度降低；
//      有人攔網時攔網後面的小球（吊球）變重要；直線被攔網封住時守直線的人往前收，改防吊球
//   3. 攻手的習慣（ai/react.js 的 tendOf）、看出是推過來的球（free）：往那邊加重／全部往前站
//   4. 玩家站在哪一塊附近，那一塊就算有人守，電腦去補其他塊；玩家沒去攔網，電腦補上攔網（brain.js）
//   5. 剩下的電腦一塊一塊挑「最重要、又離已經有人守的地方最遠」的區域（人會散開），誰去哪塊用總跑動距離最短的排法（人數最多 4 人，全部排法試一遍）
import { clamp } from '../../core/math.js';
import { TIPR } from '../../data/balance.js';
import { M } from '../../data/court.js';
import { backRow, is6 } from '../rules/rotation.js';
import { sd } from '../world.js';

const HITX=.9,BLKW=.5,CLAIM=2.4;   // 擊球點離網、一位攔網手擋住的半寬、玩家離一塊多近算他在守
// 這位攻手（左右位置 hz）打得到的區域：k 名字、d 離網、z 左右、w 重要程度、soft＝吊球／輕打（攔網擋不住）
export function defZones(hz){const wing=Math.abs(hz)>1.2,s=Math.sign(hz)||1,W=M.wid;
  return wing?[{k:'cross',d:6.3,z:-s*2.7,w:1},{k:'line',d:6.4,z:s*(W-1.1),w:.78},{k:'tip',d:3.2,z:hz*.45,w:.6,soft:1},{k:'cut',d:3.4,z:-s*(W-1.2),w:.66},{k:'mid',d:7.6,z:-s*.3,w:.5}]
    :[{k:'L',d:6.5,z:-2.7,w:.95},{k:'R',d:6.5,z:2.7,w:.95},{k:'tip',d:3.2,z:hz,w:.6,soft:1},{k:'mid',d:7.8,z:hz*.3,w:.5}];}
// 所有排法（n 選 m 的排列）裡總代價最小的；n、m 最多 5，最多 120 種
function assign(ps,zs,cost){let best=null,bc=1e9;const used=zs.map(()=>0),cur=[];
  (function rec(i,c){if(c>=bc)return;if(i===ps.length){bc=c;best=cur.slice();return;}
    for(let j=0;j<zs.length;j++){if(used[j])continue;used[j]=1;cur[i]=j;rec(i+1,c+cost(ps[i],zs[j]));used[j]=0;}})(0,0);
  return best;}
// t 隊防守；hz 攻手左右位置；blk 攔網手（電腦用要去的位置、已經跳起來或玩家用實際位置）；def 沒攔網的人（含玩家）
// o：{up 攻手已經起跳、TD 攻手習慣、free 看出是推球、memo 上一格選的區域（避免在兩塊之間來回換）}
// 回傳 [{p,d,z,k}]：每位電腦防守者要去的位置
export function defPlan(t,hz,blk,def,o={}){if(is6())return defPlan6(t,hz,def,o);const sdt=sd(t),Z=defZones(hz),bz=blk.map(b=>b.human||b.y>0?b.z:(b.tz??b.z));
  const cover=(d,z)=>{const zn=hz+(z-hz)*HITX/(HITX+d);return bz.some(b=>Math.abs(b-zn)<BLKW);};
  for(const zn of Z){zn.sh=!zn.soft&&cover(zn.d,zn.z);
    if(zn.soft)zn.w*=(bz.length?1.25:.6)*(1+TIPR.fwd*Math.max(0,(o.tipM||0)-TIPR.fwd0)/(1-TIPR.fwd0));else if(zn.sh)zn.w*=.55;
    if(o.tac==='up'){if(zn.soft)zn.w*=1.7;}else if(o.tac==='deep'){if(zn.soft)zn.w*=.45;else zn.d+=.45;} // 球隊戰術（防守站位）：防吊球＝吊球區加重；守重扣＝後排再站深一點   // 攔網不是什麼都擋得住（大量模擬：降太多，被擋住的斜線沒人守，短斜線得分率 44%）
    if(!bz.length&&!zn.soft)zn.d-=.7;   // 沒人攔網：重扣角度更陡，全部往前收
    if(o.TD){const dd=Math.hypot(zn.d-o.TD.d,zn.z-o.TD.z);zn.w*=1+o.TD.c*clamp(1-dd/3,0,1);zn.d+=(o.TD.d-zn.d)*o.TD.c*.15;zn.z+=(o.TD.z-zn.z)*o.TD.c*.15;}
    if(o.free){zn.d=Math.min(zn.d,5.6);if(zn.soft)zn.w*=1.5;}
    if(o.memo&&o.memo.includes(zn.k))zn.w*=1.2;}
  // 猜落點（ai/react.js habGuess）：這位攻手常打的那一格，派一個人先站過去（最優先）
  for(const g of o.guess?[o.guess,o.guess.g2]:[])if(g)Z.push({k:g===o.guess?'guess':'guess2',d:clamp(g.d,1.5,M.half-.6),z:clamp(g.z,-M.wid+.5,M.wid-.5),w:g===o.guess?3:2.2});
  // 直線被攔網封住：守直線的人不用站那麼深，往前、往場內收，順便防攔網後面的吊球
  const ln=Z.find(z=>z.k==='line');if(ln&&ln.sh){ln.d=4.6;ln.z*=.8;ln.w=Math.max(ln.w,.45);}
  // 玩家在哪一塊附近，那一塊算有人守
  const hum=def.filter(p=>p.human),ai=def.filter(p=>!p.human&&p.stun<=0);let free=Z.slice();
  for(const h of hum){let bi=-1,bd=CLAIM;free.forEach((zn,i)=>{const dd=Math.hypot(h.x-sdt*zn.d,h.z-zn.z);if(dd<bd){bd=dd;bi=i;}});if(bi>=0)free.splice(bi,1);}
  if(!ai.length||!free.length)return[];
  // 一塊一塊挑（跟人數一樣多）：每次挑「重要程度 × 離已經有人守的地方多遠」最高的，人才會散開，不會擠在同一邊
  //   已經有人守的地方＝前面挑好的區域＋玩家站的位置；距離 3 公尺以上才算完全沒人顧到
  const held=hum.map(h=>({d:Math.abs(h.x),z:h.z}));
  const choose=(n,ok)=>{const out=[];while(out.length<n){let bi=-1,bs=-1;free.forEach((zn,i)=>{if(!ok(zn))return;let k=1;for(const q of held)k=Math.min(k,Math.hypot(zn.d-q.d,zn.z-q.z)/3);const sc=zn.w*k;if(sc>bs){bs=sc;bi=i;}});
    if(bi<0)break;const zn=free.splice(bi,1)[0];out.push(zn);held.push(zn);}return out;};
  const dist=(p,zn)=>Math.hypot(p.x-sdt*zn.d,p.z-zn.z),out=[];
  const put=(ps,zs)=>{ps=ps.slice(0,zs.length);const a=assign(ps,zs,dist);if(a)ps.forEach((p,i)=>{const zn=zs[a[i]];out.push({p,d:zn.d,z:clamp(zn.z,-M.wid+.3,M.wid-.3),k:zn.k});});};
  put(ai,choose(ai.length,()=>true));
  return out;}
// 6 人制：後排三人守後場三塊（整體往斜線那邊偏），沒攔網的前排守網前。位置沿用原本量過的站法——
//   試過跟 4 人制一樣照攔網的影子動態挑區域，大量模擬扣球直接得分率從 26% 變成 28～32%（短斜線 19%→42%），所以先不用；
//   只加上「玩家站在哪一塊，電腦就去補別塊」和「總跑動距離最短的排法」
function defPlan6(t,hz,def,o){const sdt=sd(t),Z=[{k:'L',d:7.4,z:clamp(-hz*.3-3,-3.9,-2)},{k:'mid',d:8.1,z:clamp(-hz*.3,-1.4,1.4)},{k:'R',d:7.4,z:clamp(-hz*.3+3,2,3.9)}];
  for(const zn of Z){if(o.TD){zn.d+=(o.TD.d-zn.d)*o.TD.c*.12;zn.z+=(o.TD.z-zn.z)*o.TD.c*.12;}if(o.free)zn.d=Math.min(zn.d,5.6);if(zn.k==='mid'&&(o.tipM||0)>TIPR.crowd){zn.d=4.6;zn.z=hz*.4;} /* 一直吊球：中間那位站到攔網後面 */}
  for(const g of o.guess?[o.guess,o.guess.g2]:[])if(g){const gd=clamp(g.d,1.5,M.half-.6),gz=clamp(g.z,-M.wid+.5,M.wid-.5);let bi=0,bd=1e9;Z.forEach((zn,i)=>{if(zn.k==='guess')return;const dd=Math.hypot(zn.d-gd,zn.z-gz);if(dd<bd){bd=dd;bi=i;}});Z[bi]={k:'guess',d:gd,z:gz};} /* 猜落點：離那一格最近的後排改站過去 */
  for(const h of def.filter(p=>p.human&&backRow(p))){let bi=-1,bd=CLAIM;Z.forEach((zn,i)=>{const dd=Math.hypot(h.x-sdt*zn.d,h.z-zn.z);if(dd<bd){bd=dd;bi=i;}});if(bi>=0)Z.splice(bi,1);}
  const ai=def.filter(p=>!p.human),bk=ai.filter(backRow).slice(0,Z.length),out=[],a=bk.length?assign(bk,Z,(p,zn)=>Math.hypot(p.x-sdt*zn.d,p.z-zn.z)):null;
  if(a)bk.forEach((p,i)=>{const zn=Z[a[i]];out.push({p,d:zn.d,z:zn.z,k:zn.k});});
  for(const p of ai)if(!backRow(p))out.push({p,d:3.3+(TIPR.off6-3.3)*(1-Math.min(1,(o.tipM||0)*1.5)),z:clamp(p.z*.5-hz*.2,-3,3),k:'tip'});
  return out;}
