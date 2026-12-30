// 出賽頁的超能力選擇（暫時版）：四張卡片排一排（圖示＋名字），按一下就換；下面寫選到的那一種做什麼、怎麼破，記在 prep.pw
import { $ } from '../core/dom.js';
import { PWR, PWR_IDS } from '../data/powers.js';
import { prep, savePrep } from '../model/lineup.js';

export function renderPwPick(on){const box=$('pPow');if(!box)return;box.hidden=!on;if(!on)return;if(!PWR[prep.pw])prep.pw='fire';
  $('pPowL').innerHTML=PWR_IDS.map(k=>{const P=PWR[k];return`<button class="pwC" data-v="${k}" aria-pressed="${k===prep.pw}" style="--pc:${P.col}"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P.ic}"/></svg></i><b>${P.name}</b></button>`;}).join('');
  {const P=PWR[prep.pw];$('pPowB').innerHTML=`${P.t}<small>對手怎麼破：${P.b}</small>`;}}
export function init_ui_power(){const box=$('pPow');if(!box)return;box.onclick=e=>{const b=e.target.closest('.pwC');if(!b)return;prep.pw=b.dataset.v;savePrep();renderPwPick(true);const n=box.querySelector('[aria-pressed="true"]');if(n)n.focus();};}
