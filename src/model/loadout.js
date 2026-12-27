// 技能：查表、電腦自動挑技能、場上的技能等級與威力倍率
//   玩家的技能組合（主動 2＋被動 4，只能帶自己角色的招）在 model/profile.js；這裡是電腦用的自動挑選和 sim 查詢用的函式
import { cardK } from '../data/proficiency.js';
import { ROLE_BR, SKC, TB, TSK } from '../data/skilltree.js';
import { skWorth } from '../data/skills/vocab.js';

export const TS={};
export const skOwn=ch=>SKC[ch]||SKC.oh1;
// 電腦挑技能：照強度決定帶幾張、幾級；從這位角色自己的 49 招裡抽（位置的主力分支、常用得到的機會高），所以每場不一樣
//   強度 1～10（自由比賽 簡單 1、一般 3、困難 6、地獄 9、神 10；大賽照學校）
const AI_LV=l=>({pas:l<3?0:l<4?1:l<6?2:l<8?3:4,act2:l>=7,k:cardK(l<2?1:l<3?2:l<8?3:l<10?4:5)});
export function aiKit(ch,role,lv,rnd,first){const L=AI_LV(lv),B=ROLE_BR[role]||ROLE_BR.oh,tree={},o={tree,eq:'',eq2:''};
  const w=s=>{if(s.noAI||role==='set'&&s.act&&s.ev&&s.ev.spk&&!s.ev.tip)return 0;   /* 電腦舉球員不會去扣球，帶了也用不到 */const W=skWorth(s),i=B.indexOf(s.br);return Math.max(.05,Math.min(4,W.v))*Math.pow(W.f,.5)*(i===0?3:i===1?1.6:i<0?.8:.5);};
  const draw=pool=>{let s=0;const c=pool.map(x=>{const v=w(x);s+=v;return v;});let r=rnd()*s;for(let i=0;i<pool.length;i++){r-=c[i];if(r<=0)return pool[i];}return pool[0];};
  const A=skOwn(ch).filter(s=>s.act&&w(s)>0),P=skOwn(ch).filter(s=>!s.act&&w(s)>0),a=A.find(s=>s.id===first)||draw(A);tree[a.id]=L.k;o.eq=a.id;
  if(L.act2){const b=draw(A.filter(s=>s!==a));if(b){tree[b.id]=L.k;o.eq2=b.id;}}
  for(let i=0;i<L.pas;i++){const s=draw(P.filter(x=>!tree[x.id]));if(s)tree[s.id]=L.k;}
  return o;}
// 技能威力倍率（畫面上的說明用；場上照時機分別算，sim/skills/kit.js）：0.7＋對應能力×0.06（能力 5＝×1.0、10＝×1.3）
export const skMul=(st,sid)=>{const s=TS[sid],b=s&&TB.find(x=>x.id===s.br);return .7+((st&&st[b?b.stat:'pow'])||5)*.06;};

export function init_model_loadout(){TSK.forEach(s=>TS[s.id]=s);
}
