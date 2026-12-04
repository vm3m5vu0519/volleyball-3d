// 影子王牌（特質 shadow）：扣球和發球的落點交給訓練出來的網路（data/shadowNet.js），照機率抽、記得自己最近打過哪裡（才會換招）。
// 每場開始時（rules/rally.js newGame）看場上有沒有帶 shadow 的電腦球員，有就把網路裝進插座（ai/policy.js），沒有就拔掉。
// 2026-12-04 使用者：「把這套放到全國大賽…給這個人一個特寫」；docs/tournament-design.md「學出來的王牌和隊友」。
import { rnd } from '../../core/math.js';
import { SHADOW_NET } from '../../data/shadowNet.js';
import { POLICY } from './policy.js';
import { ATK_N, SRV_N, atkAct, atkFeat, netProb, pickP, srvAct, srvFeat } from './shadowNet.js';
import { WORLD, sd, team, zm } from '../world.js';
import { hasT } from '../traits.js';
const HN=8,G={get W(){return WORLD;},team,sd,zm};
let hist=null,mine=false;
export const isShadow=p=>!!p&&!p.human&&hasT(p,'shadow');
const freq=(k,n)=>{const f=new Array(n).fill(0);for(const a of hist[k])f[a]+=1/HN;return f;};
const pick=(k,x)=>{const a=pickP(netProb(SHADOW_NET[k],x),rnd);hist[k].push(a);if(hist[k].length>HN)hist[k].shift();return a;};
export function shadowSetup(){
  const on=WORLD.players.some(isShadow);
  if(!on){if(mine){POLICY.atk=POLICY.srv=POLICY.who=null;mine=false;}return;}
  hist={atk:[],srv:[]};mine=true;POLICY.who=isShadow;
  POLICY.atk=(p,B)=>atkAct(G,p,pick('atk',atkFeat(G,p,B,freq('atk',ATK_N))),rnd);
  POLICY.srv=p=>srvAct(G,p,pick('srv',srvFeat(G,p,freq('srv',SRV_N))),rnd);
}
