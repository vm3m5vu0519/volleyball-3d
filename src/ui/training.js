// 訓練選單
import { $ } from '../core/dom.js';
import { DRILLS } from '../data/drills.js';
import { ROLE } from '../data/roles.js';
import { PK_N } from '../data/proficiency.js';
import { pfLv, profCur } from '../model/profile.js';
import { charOf, prep } from '../model/lineup.js';
import { artById, chibiUrl } from '../data/lobbyArt.js';
import { icon, STAT_COL } from './icons.js';
import { trainStart } from '../sim/modes/training.js';

const COACH={pow:'haru',jmp:'sora',rcv:'momo',blk:'gaku',set:'mio',spd:'akane'};   // 每種練習的陪練小人
const TIPS={spike:['跳起來，把球打進對面！'],recv:['站到球下面，接得又高又穩！'],block:['看準時機跳，把球擋回去！'],serve:['拋球，等它掉下來再打！']};
export function renderTrain(){const L=$('tList');if(!L)return;L.innerHTML='';let n=0;
  for(const k in DRILLS){const D2=DRILLS[k],r=D2.role(prep.role),pf=profCur(),b=document.createElement('button');b.className='stg';
    {const a=artById(COACH[D2.stat]||'nagi');n++;b.dataset.n=String(n).padStart(2,'0');if(a)b.style.setProperty('--tc',`url(${chibiUrl(a)})`);}
    const lv=pfLv(pf,D2.stat),G=TIPS[k]||[];b.style.setProperty('--sc',STAT_COL[D2.stat]||'var(--mc)');
    b.innerHTML=`<span class="scn tdS" data-bg="${k==='serve'?'arena':'gym'}"><i class="stBg"></i><i class="tdN"></i><i class="tdBall b-${k}"></i><i class="tdC" aria-hidden="true"></i></span><span class="tdB"><span class="sn">${icon(D2.stat)}${D2.name}</span><span class="sd">${G[0]||D2.desc}</span><span class="tdGo"><span class="so">${icon(D2.stat)}${PK_N[D2.stat]} Lv ${lv}</span><b>60 秒 ▶</b></span></span>`;b.title=D2.desc;
    b.onclick=()=>trainStart(k);L.appendChild(b);}}

