// 扣球／發球的落點（真人準星、AI）
import { clamp, rnd } from '../../core/math.js';
import { M } from '../../data/court.js';
import { INTENT } from '../intent.js';
import { sd, team } from '../world.js';

// 落點：玩家用畫面中央的準星（鏡頭看哪裡就打哪裡），AI 找對方空檔
// 瞄準規則：準星指到哪就打哪，但一定限制在對方場內（離邊線 0.4 公尺）；會出界只會因為擊球時機差（落點散開）
export function humanAim(t){const so=sd(1-t);let x=INTENT.cur.aim.ok?INTENT.cur.aim.x:so*5,z=INTENT.cur.aim.ok?INTENT.cur.aim.z:0;
  if(Math.sign(x)!==so||Math.abs(x)<1)x=so*Math.max(1.2,Math.abs(x));
  return{d:clamp(Math.abs(x),1.2,M.half-.4),z:clamp(z,-M.wid+.4,M.wid-.4)};}
export function aiAim(t){const o=1-t,opp=team(o);let best=null,bs=-1;
  for(let i=0;i<3;i++){const d=2.2+rnd()*(M.half-3.2),z=(rnd()-.5)*2*(M.wid-.9),x=sd(o)*d;const s=Math.min(...opp.map(q=>Math.hypot(q.x-x,q.z-z)))+rnd()*.8;if(s>bs){bs=s;best={d,z};}}return best;}
