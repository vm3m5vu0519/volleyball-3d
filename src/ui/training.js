// 訓練選單
import { $ } from '../core/dom.js';
import { DRILLS } from '../data/drills.js';
import { ROLE } from '../data/roles.js';
import { PK_N } from '../data/proficiency.js';
import { pfLv, profCur } from '../model/profile.js';
import { charOf, prep } from '../model/lineup.js';
import { trainStart } from '../sim/modes/training.js';

export function renderTrain(){const L=$('tList');if(!L)return;L.innerHTML='';
  for(const k in DRILLS){const D2=DRILLS[k],r=D2.role(prep.role),pf=profCur(),b=document.createElement('button');b.className='stg';
    b.innerHTML=`<span class="sn">${D2.name}</span><span class="so">練 ${PK_N[D2.stat]}${D2.stat2?'・'+PK_N[D2.stat2]:''}・${ROLE[r].name}・${pf?pf.name:''}</span><span class="sd">${D2.desc}</span><span class="so">目前${PK_N[D2.stat]}熟練度 Lv ${pfLv(pf,D2.stat)}・每次 60 秒</span>`;
    b.onclick=()=>trainStart(k);L.appendChild(b);}}

