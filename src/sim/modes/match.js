// 比賽模式：自由比賽、關卡、王牌、勝利條件、結束
import { MATCH, S } from '../../app/settings.js';
import { $ } from '../../core/dom.js';
import { clamp, rnd } from '../../core/math.js';
import { load, store } from '../../core/storage.js';
import { COL } from '../../data/court.js';
import { DIFF } from '../../data/difficulty.js';
import { STAGES } from '../../data/stages.js';
import { prep } from '../../model/lineup.js';
import { NET } from '../../net/session.js';
import { say } from '../feedback.js';
import { settleGrowth } from './stats.js';
import { trainEnd } from './training.js';
import { WORLD, team } from '../world.js';
import { netOver } from '../../ui/lobby.js';
import { show } from '../../ui/screens.js';
export let stageProg;

export function endMatch(){WORLD.state='over';if(NET.on){netOver();return;}if(document.pointerLockElement)document.exitPointerLock();const win=WORLD.score[WORLD.ME]>WORLD.score[1-WORLD.ME];if(win)stageWin();
  if(MATCH.mode==='train'){trainEnd();return;}
  const GR=settleGrowth(win);$('resG').innerHTML=GR.map(o=>`<span>${o.p.ch.name} <b>+${o.xp} XP</b>${o.up?` <em>升級！Lv ${o.lv}</em>`:''}</span>`).join('');
  const nx=$('bNext');if(nx){nx.hidden=!(MATCH.mode==='stage'&&win&&MATCH.stage+1<STAGES.length);}
  $('resT').textContent=win?'勝利！':'落敗…';$('resS').textContent=`${WORLD.score[0]} - ${WORLD.score[1]}`;
  $('resN').textContent=MATCH.mode==='stage'?(win?(MATCH.stage+1>=STAGES.length?'全部關卡破關！你是冠軍！':`第 ${MATCH.stage+1} 關過關！下一關：${STAGES[MATCH.stage+1].name}`):`第 ${MATCH.stage+1} 關「${STAGES[MATCH.stage].name}」落敗，再挑戰一次！`):(win?'漂亮的比賽！':'再來一場！');show('vOver');}

export const winPts=()=>MATCH.mode==='stage'?STAGES[MATCH.stage].win:MATCH.mode==='net'?MATCH.win:MATCH.mode==='train'?999:+S.win;
export function matchSetup(){const opp=1-prep.side;MATCH.diff=['normal','normal'];
  const DB={easy:-1,normal:0,hard:1,hell:2};MATCH.bonus=[0,0];
  if(MATCH.mode==='stage'){const st=STAGES[MATCH.stage];MATCH.diff[opp]=st.diff;MATCH.bonus[opp]=DB[st.diff]+st.bonus;}
  else{MATCH.diff[opp]=S.diff in DIFF?S.diff:'normal';MATCH.bonus[opp]=DB[MATCH.diff[opp]];}}
// 每場每隊隨機一位王牌：屬性 +2（可以超過 10，最多 12）
// 王牌人數：我方 1 人；對手照關卡（後面的關卡 2～4 人），自由比賽照對手強度（困難 2、地獄 3）
export function aceCount(t){if(t===WORLD.ME&&MATCH.mode!=='net')return 1;if(MATCH.mode==='stage')return STAGES[MATCH.stage].aces||1;if(MATCH.mode==='free'){const d=MATCH.diff[t];return d==='hell'?3:d==='hard'?2:1;}return 1;}
export function pickAces(){for(const t of [0,1]){const n=aceCount(t);let pool=team(t).slice();
  for(let i=0;i<n&&pool.length;i++){const c=pool.filter(p=>p.role!=='set'||rnd()<.25||pool.every(q=>q.role==='set')),a=(c.length?c:pool)[Math.floor(rnd()*(c.length||pool.length))];pool=pool.filter(p=>p!==a);a.ace=true;
    const st={};for(const k in a.st)st[k]=Math.min(12,a.st[k]+2);a.st=st;a.jumpH=.62+Math.min(10,st.jmp)*.045+Math.max(0,st.jmp-10)*.03;}}
}
export function aceSay(){const A2=WORLD.players.filter(p=>p.ace);if(A2.length)say('本場王牌：'+A2.map(p=>`${COL[p.team].name} ${p.ch.name}`).join('、'),'#ffd23f');}
// 對手能力加成（關卡）：每項 +n，最多 10
export function applyBonus(){for(const p of WORLD.players){const b=MATCH.bonus[p.team]||0;if(!b)continue;const st={};for(const k in p.st)st[k]=clamp(p.st[k]+b,1,10);p.st=st;p.jumpH=.62+st.jmp*.045;}}
export function stageWin(){if(MATCH.mode!=='stage')return;if(MATCH.stage+1>stageProg){stageProg=Math.min(STAGES.length,MATCH.stage+1);store('vb-stage',stageProg);}}

export function init_sim_modes_match(){
stageProg=+(load('vb-stage',0))||0;
}
