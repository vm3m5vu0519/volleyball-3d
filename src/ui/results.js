// 比賽結算畫面（勝負、比分、經驗值、下一關）
import { $ } from '../core/dom.js';
import { STAGES } from '../data/stages.js';
import { MATCH } from '../sim/modes/config.js';
import { WORLD } from '../sim/world.js';
import { show } from './screens.js';

// 比賽結束時放開鎖定的滑鼠
export function releasePointer(){if(document.pointerLockElement)document.exitPointerLock();}
// GR：settleGrowth 的結果（每位球員得到的經驗值、是否升級）
export function showResults(win,GR){$('resG').innerHTML=GR.map(o=>`<span>${o.p.ch.name} <b>+${o.xp} XP</b>${o.up?` <em>升級！Lv ${o.lv}</em>`:''}</span>`).join('');
  const nx=$('bNext');if(nx){nx.hidden=!(MATCH.mode==='stage'&&win&&MATCH.stage+1<STAGES.length);}
  $('resT').textContent=win?'勝利！':'落敗…';$('resS').textContent=`${WORLD.score[0]} - ${WORLD.score[1]}`;
  $('resN').textContent=MATCH.mode==='stage'?(win?(MATCH.stage+1>=STAGES.length?'全部關卡破關！你是冠軍！':`第 ${MATCH.stage+1} 關過關！下一關：${STAGES[MATCH.stage+1].name}`):`第 ${MATCH.stage+1} 關「${STAGES[MATCH.stage].name}」落敗，再挑戰一次！`):(win?'漂亮的比賽！':'再來一場！');show('vOver');}
