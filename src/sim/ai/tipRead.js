// 看出吊球：電腦防守者不是一出手就知道落點，要先看出來才起步（參數在 data/balance.js TIPR）。
//   面前雙人攔網、自己退在後面 → 慢；單人攔、沒人攔、同一個人一直吊 → 快。攔網的人要落地、轉身才能追。
//   戒心：攻手身上的 p.tipM（0～1）和整隊的 WORLD.tipTm，吊一次就漲、改扣就降；防守站位（ai/defense.js）也照它往前收。玩家自己不受影響。
import { clamp, rnd } from '../../core/math.js';
import { TIPR } from '../../data/balance.js';
import { D } from '../../data/difficulty.js';
import { predict } from '../ball/physics.js';
import { is6 } from '../rules/rotation.js';
import { WORLD, team } from '../world.js';

export const tipMem=p=>p?clamp((p.tipM||0)+(WORLD.tipTm&&WORLD.tipTm[p.team]||0)*.5,0,1):0;
// 改扣球：戒心降下來（吊跟扣混著用才騙得到人）
export function tipForget(p){p.tipM=(p.tipM||0)*TIPR.memDn;const T=WORLD.tipTm;if(T)T[p.team]*=.92;}
// 吊球出手：替對面每位電腦算「幾秒後才看出來」
export function tipSeen(p){const B=WORLD.ball,t=1-p.team,L=predict(.4),dump=B.touches===2,m=tipMem(p),D0=team(t);
  const up=D0.filter(b=>b.y>.05&&Math.abs(b.x)<1.4&&Math.abs(b.z-B.z)<1.7).length;
  const k=dump?TIPR.dump:up>=2?1:up===1?TIPR.one:TIPR.none;
  for(const q of D0){if(q.human)continue;
    let w=(TIPR.base+rnd()*TIPR.rnd+(Math.abs(q.x)>TIPR.deepAt?TIPR.deep:0)+(is6()?TIPR.six:0))*k*(1-TIPR.habit*m)*clamp(D(q).react??1,.35,1);
    if(dump&&q.y<=.05&&Math.abs(q.x)<2.2)w+=TIPR.turn*.5*(1-TIPR.habit*m);
    if(L&&Math.hypot(q.x-L.x,q.z-L.z)<TIPR.nearR)w*=TIPR.nearK;
    w=Math.min(w,dump?TIPR.maxDump:TIPR.max);
    if(q.y>.05)w=Math.max(w,(q.vy+Math.sqrt(q.vy*q.vy+28*q.y))/14+TIPR.turn*(1-m*.5));   /* 14＝球員的重力（PG），28＝兩倍 */
    q.tipS=B.serial;q.tipT=WORLD.time+w;q.tipK=Math.min(1,k)*(1-TIPR.habit*m);}
  p.tipM=(p.tipM||0)+(1-(p.tipM||0))*TIPR.memUp;const T=WORLD.tipTm||(WORLD.tipTm=[0,0]);T[p.team]+=(1-T[p.team])*TIPR.memTeam;}
// 看出來之後往前追的打折：lo＝TIPR.run 或 TIPR.dive；不是在追吊球＝1
export const tipDrag=(p,lo)=>!p.human&&WORLD.ball&&p.tipS===WORLD.ball.serial?1-(1-lo)*p.tipK:1;
// 這位電腦還沒看出這球是吊球
export const tipBlind=p=>!p.human&&!!WORLD.ball&&p.tipS===WORLD.ball.serial&&WORLD.time<p.tipT;
