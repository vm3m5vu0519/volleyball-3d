// 學出來的決策：扣球和發球的落點交給訓練出來的網路，照機率抽、記得自己最近打過哪裡（才會換招）。三種球員會用：
//   影子（特質 shadow）：「針對你」的網路（data/shadowNet.js）——跟照你打法的腳本對打練出來的，專挑你防不到的地方。
//   倒影（特質 mirror）：「學你」的網路（data/shadowMe.js）——模仿你的落點習慣，跟你自己打。
//   徒弟隊友：我的球隊裡練過的隊友（mateLv>0），等級越高越常照「學你」的網路出手（滿級八成），其他時候照原本的。
// 每場開始時（rules/rally.js newGame）把決策裝進插座（ai/policy.js）；輪不到的球員 POLICY.who 回 false，行為和亂數完全照舊。
// 2026-12-04 使用者：「把這套放到全國大賽…給這個人一個特寫」；2026-12-05：「學你」和徒弟隊友。docs/tournament-design.md「學出來的王牌和隊友」。
import { rnd } from '../../core/math.js';
import { SHADOW_NET } from '../../data/shadowNet.js';
import { SHADOW_ME } from '../../data/shadowMe.js';
import { MATE_MAXL } from '../../data/proficiency.js';
import { POLICY } from './policy.js';
import { ATK_N, SRV_N, atkAct, atkFeat, netProb, pickP, srvAct, srvFeat } from './shadowNet.js';
import { WORLD, sd, team, zm } from '../world.js';
import { MATCH } from '../modes/config.js';
import { hasT } from '../traits.js';
const HN=8,G={get W(){return WORLD;},team,sd,zm},APP_MAX=.8;
let hist=null,myAtk=null,mySrv=null;
export const isShadow=p=>!!p&&!p.human&&hasT(p,'shadow');
export const isMirror=p=>!!p&&!p.human&&hasT(p,'mirror');
export const isApprentice=p=>!!p&&!p.human&&p.team===WORLD.ME&&(p.mateLv|0)>0&&MATCH.mode!=='net';
export const appChance=p=>Math.min(APP_MAX,(p.mateLv|0)/MATE_MAXL*APP_MAX);
// 哪一個網路、歷史記在哪：影子／倒影各一份（每隊），徒弟每個人一份
const slot=p=>isShadow(p)?['s'+p.team,SHADOW_NET]:isMirror(p)?['m'+p.team,SHADOW_ME]:['a'+p.team+p.role,SHADOW_ME];
const pick=(p,k,n,feat)=>{const [id,net]=slot(p),h=hist[id]||(hist[id]={atk:[],srv:[]}),f=new Array(n).fill(0);for(const a of h[k])f[a]+=1/HN;
  const a=pickP(netProb(net[k],feat(f)),rnd);h[k].push(a);if(h[k].length>HN)h[k].shift();return a;};
const skip=p=>!isShadow(p)&&!isMirror(p)&&rnd()>=appChance(p);   // 徒弟：這一球輪不到就照原本的
export function shadowSetup(){
  if(POLICY.atk&&POLICY.atk!==myAtk||POLICY.srv&&POLICY.srv!==mySrv)return;   // 訓練程式自己裝了決策（tests/node/rl/）：不要蓋掉
  hist={};POLICY.who=p=>isShadow(p)||isMirror(p)||isApprentice(p);
  POLICY.atk=myAtk=(p,B)=>skip(p)?null:atkAct(G,p,pick(p,'atk',ATK_N,f=>atkFeat(G,p,B,f)),rnd);
  POLICY.srv=mySrv=p=>skip(p)?null:srvAct(G,p,pick(p,'srv',SRV_N,f=>srvFeat(G,p,f)),rnd);
}
