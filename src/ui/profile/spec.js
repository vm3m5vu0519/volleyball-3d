// 「我的球隊」專精面板（自己和隊友共用）
import { STAT } from '../../data/characters.js';
import { PK, st100 } from '../../data/proficiency.js';
import { SPEC, SP_SIG, SP_TITLE, spEff, spNeed, spSum, spTitle } from '../../data/spec.js';
import { spOf } from '../../model/profile.js';

// 專精面板（自己和隊友共用）：上面是流派稱號和剩下的點數，下面照六項能力分組，每個細項一列
//   who＝'me' 或位置。一列只有：名字、等級、現在加多少、管什麼、加減鈕（按鈕上寫要幾點）
export function specHTML(pf,who){const o=spOf(pf,who);if(!o)return'';const t=spTitle(o.sp),tot=spSum(o.sp),pts=o.spp|0;
  const row=s=>{const L=o.sp[s.id]|0,c=spNeed(L),sig=L>=SP_SIG;return`<div class="spR${L?' has':''}" style="--sc:${s.col}"><div class="spN"><b>${s.name}</b>${sig?'<em>招牌</em>':''}<small>${s.fx}</small></div>
      <div class="spL"><b>Lv ${L}</b><small>${L?'等同能力 +'+st100(spEff(L)):'還沒練'}</small></div>
      <button class="spB" data-sp="${who}" data-k="${s.id}" data-d="-1" ${L?'':'disabled'} aria-label="${s.name} 退一級">−</button><button class="spB add" data-sp="${who}" data-k="${s.id}" data-d="1" ${pts>=c?'':'disabled'} aria-label="${s.name} 升一級，要 ${c} 點">＋<small>${c} 點</small></button></div>`;};
  return`<div class="spH" style="--sc:${t?t.col:'#5b6b85'}"><div class="spT"><small>流派</small><b>${t?t.name:'還沒有流派'}</b><span>${t?'場上會顯示這個稱號和這個顏色的光環':`細項加總練到 ${SP_TITLE} 級就有稱號（現在 ${tot} 級）`}</span></div>
      <div class="spP"><b>${pts}</b><small>專精點</small></div><button class="tb" data-spreset="${who}" ${tot?'':'disabled'}>全部重配</button></div>
    <div class="spG">${PK.map(k=>`<div class="spC"><h4>${STAT[k]}</h4>${SPEC.filter(s=>s.st===k&&(who!=='me'||!s.ai)).map(row).join('')}</div>`).join('')}</div>
    <p class="mtD">打完一場自己和上場的隊友各拿 2 點專精點，贏球多 1 點。越高級越貴、每級多的效果越少，但沒有上限。練到 ${SP_SIG} 級的細項有招牌特效：做那個動作時球的尾跡變成它的顏色、頭上喊招。</p>`;}
