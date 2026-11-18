// 培養畫面
import { SFX } from '../audio/synth.js';
import { GROW, GROW_CAP, GROW_MAX_LV, STAT_KEYS, STAT_N, gBase, gSpend, xpNeed } from '../model/growth.js';
import { TS, treeOf } from '../model/loadout.js';
import { renderPrep } from './prep.js';
import { PV, pvShow } from './preview.js';
import { openTree } from './tree.js';

export function growthHTML(cid){const g=GROW[cid]||{lv:1,xp:0,pts:0,add:{},sx:{}},need=xpNeed(g.lv);
  return `<div class="gr"><div class="grH"><b>Lv ${g.lv}</b><i><em style="width:${g.lv>=GROW_MAX_LV?100:Math.round(g.xp*100/need)}%"></em></i><span>${g.lv>=GROW_MAX_LV?'MAX':g.xp+' / '+need}</span></div>`+
    (g.pts>0?`<div class="grP">可分配能力點：<b>${g.pts}</b>　點下面的 ＋ 加點</div><div class="grB">${STAT_KEYS.map(k=>`<button class="tb" data-gs="${k}" ${gBase(cid,k)+(g.add[k]||0)>=GROW_CAP?'disabled':''}>＋${STAT_N[k]}</button>`).join('')}</div>`:'')+
    `<button class="tb" data-opentree="${cid}">技能樹・屬性 ▶ <small>技能點 ${treeOf(cid).sp}・上場技能 ${treeOf(cid).eq?TS[treeOf(cid).eq].name:'沒有'}</small></button><div class="grS">訓練經驗：${STAT_KEYS.filter(k=>g.sx[k]).map(k=>`${STAT_N[k]} ${g.sx[k]}/100`).join('、')||'還沒有（主選單 → 訓練）'}</div></div>`;}
export function growthAdd(cid){const g=GROW[cid];return g?g.add:{};}

export function init_ui_growth(){
document.addEventListener('click',e=>{const o=e.target.closest('[data-opentree]');if(o){openTree(o.dataset.opentree);return;}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-gs]');if(!b||!PV.cid)return;if(gSpend(PV.cid,b.dataset.gs)){SFX.call&&SFX.call();pvShow(PV.role,PV.cid);if(typeof renderPrep==='function')renderPrep();}});
}
