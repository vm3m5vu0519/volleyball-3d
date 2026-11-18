// 訓練選單
import { $ } from '../core/dom.js';
import { DRILLS } from '../data/drills.js';
import { ROLE } from '../data/roles.js';
import { GROW, STAT_N } from '../model/growth.js';
import { charOf, prep } from '../model/lineup.js';
import { trainStart } from '../sim/modes/training.js';

export function renderTrain(){const L=$('tList');if(!L)return;L.innerHTML='';
  for(const k in DRILLS){const D2=DRILLS[k],r=D2.role(prep.role),c=charOf(r,prep.chars[r]),g=GROW[c.id]||{sx:{}},b=document.createElement('button');b.className='stg';
    b.innerHTML=`<span class="sn">${D2.name}</span><span class="so">練 ${STAT_N[D2.stat]}${D2.stat2?'・'+STAT_N[D2.stat2]:''}・${ROLE[r].name} ${c.name}</span><span class="sd">${D2.desc}</span><span class="so">目前 ${STAT_N[D2.stat]} 經驗 ${(g.sx||{})[D2.stat]||0}/100・每次 60 秒</span>`;
    b.onclick=()=>trainStart(k);L.appendChild(b);}}

