// 一分結束時記下「為什麼得分」需要的事實（誰最後碰球、是扣是發、球舉給誰、他有沒有跳）。
// 只讀不改，不呼叫亂數；畫面把它寫成一句話（view/pointLine.js），連線時跟著訊息一起傳給成員。
import { WORLD } from '../world.js';

const NEAR=2.3;   // 球落在自己這邊、離玩家這麼近＝「落在你旁邊」
// w：得分的隊伍　why：判定的原因（空的＝球落在場內）
export function ptFacts(w,why){const B=WORLD.ball,lp=B&&B.lastP,L=1-w;if(!B)return{w,why:why||''};
  const ph=B.prevHit,I=B.setInfo,h=B.touches===2&&B.lastTeam===L&&I&&I.hitter,F={w,why:why||'',k:B.hitK||'',tip:!!B.tip,by:lp?lp.id:-1,bt:B.lastTeam,tch:B.touches|0};
  if(F.k==='blk'&&B.blkAtk)F.ba=B.blkAtk.id;   // 被攔到的那一球是誰扣的
  if(ph&&ph.p){F.pk=ph.k;F.pp=ph.p.id;F.pt=ph.p.team;}
  if(h){F.hit=h.id;F.hj=(h.jumpN||0)!==(I.jn||0);}
  if(!why&&WORLD.lastLand){let d=NEAR;for(const p of WORLD.players)if(p.human&&p.team===L){const q=Math.hypot(p.x-WORLD.lastLand.x,p.z-WORLD.lastLand.z);if(q<d){d=q;F.near=p.id;}}}
  return F;}
