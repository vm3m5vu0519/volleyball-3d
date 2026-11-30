// 比賽模式：自由比賽、全國大賽、王牌、勝利條件、結束
import { clamp, rnd } from '../../core/math.js';
import { COL } from '../../data/court.js';
import { DIFF } from '../../data/difficulty.js';
import { SCHOOLS } from '../../data/tournament.js';
import { profCur } from '../../model/profile.js';
import { tourRecord, tourRoll } from '../../model/tournament.js';
import { prep } from '../../model/lineup.js';
import { S } from '../../model/settings.js';
import { say } from '../feedback.js';
import { PSTYLE, tacText } from '../../data/playstyles.js';
import { MATCH } from './config.js';
import { settleProf } from './stats.js';
import { trainEnd } from './training.js';
import { addTraits, lastSet } from './tour.js';
import { ROLE_TRAITS, TRAITS } from '../../data/traits.js';
import { IO } from '../ports.js';
import { WORLD, team } from '../world.js';

export function endMatch(){WORLD.state='over';if(IO.NET.on){IO.netOver();return;}IO.releasePointer();const win=WORLD.score[WORLD.ME]>WORLD.score[1-WORLD.ME];
  if(MATCH.mode==='tour')tourRecord(profCur(),MATCH.school,win,(WORLD.setLog||[]).concat([WORLD.score.slice()]).map(s=>s.join('-')).join('、'));
  if(MATCH.mode==='train'){trainEnd();return;}
  const GR=settleProf(win);IO.showResults(win,GR);}

// 大賽：照學校；三局兩勝的第三局 15 分
export const winPts=()=>MATCH.mode==='tour'?(lastSet()?15:(SCHOOLS[MATCH.school]||{win:21}).win):MATCH.mode==='net'?MATCH.win:MATCH.mode==='train'?999:+S.win;
export function matchSetup(){const opp=1-prep.side;MATCH.diff=['normal','normal'];MATCH.teamSize=+S.team===6?6:4;
  const DB={easy:-1,normal:0,hard:1,hell:2};MATCH.bonus=[0,0];MATCH.sets=1;
  if(MATCH.mode==='tour'){tourRoll(profCur(),MATCH.school);const sc=SCHOOLS[MATCH.school];MATCH.bonus[opp]=sc?sc.bonus:0;MATCH.sets=sc&&sc.sets>1?sc.sets:1;}
  else{MATCH.diff[opp]=S.diff in DIFF?S.diff:'normal';MATCH.bonus[opp]=DB[MATCH.diff[opp]];}}
// 每場每隊隨機一位王牌：屬性 +2（可以超過 10，最多 12）
// 王牌人數：自由比賽照對手強度（困難 2、地獄 3）；大賽的對手用學校的特殊敵人（不另外抽）
//   2026-11-28 使用者：我方電腦跟對手電腦強度差太多 → 所有模式我方的王牌跟對手一樣多（大賽＝那所學校有幾位特殊敵人）
export function aceCount(t){if(MATCH.mode==='net')return 1;const me=t===WORLD.ME;
  if(MATCH.mode==='tour')return me?Math.min(team(t).length,((SCHOOLS[MATCH.school]||{}).stars||[]).length||1):0;
  if(MATCH.mode==='free'){const d=MATCH.diff[1-WORLD.ME];return d==='hell'?3:d==='hard'?2:1;}return 1;}
export function pickAces(){for(const t of [0,1]){const n=aceCount(t);let pool=team(t).slice();
  for(let i=0;i<n&&pool.length;i++){const c=pool.filter(p=>p.role!=='set'||rnd()<.25||pool.every(q=>q.role==='set')),a=(c.length?c:pool)[Math.floor(rnd()*(c.length||pool.length))];pool=pool.filter(p=>p!==a);a.ace=true;
    const st={};for(const k in a.st)st[k]=Math.min(12,a.st[k]+2);a.st=st;a.jumpH=.62+Math.min(10,st.jmp)*.045+Math.max(0,st.jmp-10)*.03;}}
  for(const a of team(WORLD.ME).filter(p=>p.ace&&p.mateTr&&TRAITS[p.mateTr])){const j0=a.jumpH,k=a.mateTr;addTraits(a,[k]);if(!TRAITS[k].st.jmp)a.jumpH=j0;} /* 我方王牌：帶隊友編成指定的特質 */
  // 自由比賽的對手王牌隨機帶一個特質（困難：其中一位；地獄：每一位，不重複）。2026-11-28 使用者：地獄要再強一檔，但要的是多樣性，不是接球扣球攔網數值再往上加
  if(MATCH.mode==='free'){const o=1-WORLD.ME,d=MATCH.diff[o],n=d==='hell'?9:d==='hard'?1:0,used=new Set();
    for(const a of team(o).filter(p=>p.ace).slice(0,n)){const c=(ROLE_TRAITS[a.role]||[]).filter(k=>!used.has(k));if(!c.length)continue;const k=c[Math.floor(rnd()*c.length)];used.add(k);const j0=a.jumpH;addTraits(a,[k]);if(!TRAITS[k].st.jmp)a.jumpH=j0;}}
}
export function tacSay(){const o=1-WORLD.ME;if(!WORLD.tac)return;say('對手戰術：'+tacText(WORLD.tac[o]),'#9fd0ff');
  const L=team(o).filter(p=>p.ps&&p.ps!=='bal').map(p=>p.ch.name+'＝'+PSTYLE[p.ps].name);if(L.length)say('對手打法：'+L.join('、'),'#9fd0ff');}
export function aceSay(){tacSay();const A2=WORLD.players.filter(p=>p.ace);if(A2.length)say('本場王牌：'+A2.map(p=>`${COL[p.team].name} ${p.ch.name}${(p.traits||[]).length&&MATCH.mode==='free'?'（'+p.traits.map(k=>TRAITS[k].name).join('、')+'）':''}`).join('、'),'#ffd23f');}
// 對手能力加成（關卡）：每項 +n，最多 10
export function applyBonus(){for(const p of WORLD.players){const b=MATCH.bonus[p.team]||0;if(!b)continue;const st={};for(const k in p.st)st[k]=clamp(p.st[k]+b,1,10);p.st=st;p.jumpH=.62+st.jmp*.045;}}
export function init_sim_modes_match(){}
