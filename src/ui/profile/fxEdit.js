// 「我的球隊」扣球特效的編輯區（自己和隊友共用）
import { FXS, FX_AMT, FX_PARTS, normFx } from '../../data/fxstyles.js';
import { LOBBY_ART, artOfChar, chibiUrl } from '../../data/lobbyArt.js';
import { mateId } from '../../model/lineup.js';
import { profCur, spOf } from '../../model/profile.js';
import { acc } from './state.js';
import { fxPreview } from '../../view/fx/custom.js';

// 特效編輯器（自己和隊友共用）：左邊預覽（重複播扣球 → 球飛 → 落地），右邊選整套風格、三段各自的風格、兩個顏色、強度
export function fxEdHTML(pf,who){const o=spOf(pf,who);if(!o)return'';const f=normFx(o.fx);
  const chip=(attr,part,v,on,name,col)=>`<button class="fxC" ${attr}="${who}" data-part="${part}" data-v="${v}" aria-pressed="${on}" style="--fc:${col}">${name}</button>`;
  return`<div class="fxE"><div class="fxL"><span class="fxPw"><i style="background-image:url(${chibiUrl(artOfChar(who===undefined||who==='me'||who==='__me'?profCur().look:mateId(who))||LOBBY_ART[0])})"></i><canvas class="fxPv" width="560" height="300" data-fxpv="${who}" aria-label="特效預覽"></canvas></span><small>預覽：扣球 → 球飛過去 → 落地，一直重播</small></div>
    <div class="fxO"><div class="fxR"><h5>整套風格<small>三段一起換，顏色也換成這個風格的</small></h5><div class="fxCs">${FXS.map(s=>chip('data-fxall','',s.id,f.spk===s.id&&f.trail===s.id&&f.land===s.id,s.name,s.c1)).join('')}</div></div>
      ${acc('part','三段分開選','',FX_PARTS.map(([k,n])=>`<div class="fxR"><h5>${n}</h5><div class="fxCs">${chip('data-fx',k,'',!f[k],'原本的','#8b9bb5')}${FXS.map(s=>chip('data-fx',k,s.id,f[k]===s.id,s.name,s.c1)).join('')}</div></div>`).join(''))}
      <div class="fxR fxK"><label>主色<input type="color" data-fxc="${who}" data-k="c1" value="${f.c1}"></label><label>副色<input type="color" data-fxc="${who}" data-k="c2" value="${f.c2}"></label>
        <label class="fxA">強度<input type="range" min="${FX_AMT[0]*100}" max="${FX_AMT[1]*100}" step="10" data-fxc="${who}" data-k="amt" value="${Math.round(f.amt*100)}"></label>
        <button class="tb" data-fxall="${who}" data-v="">全部用原本的</button></div></div></div>`;}
// 畫完之後把預覽接上（畫布每次重畫都是新的）
export function fxEdStart(){const pf=profCur();if(!pf)return;document.querySelectorAll('canvas[data-fxpv]:not([data-fxlive])').forEach(cv=>{const who=cv.dataset.fxpv;fxPreview(cv,()=>{const o=spOf(profCur(),who);return o?normFx(o.fx):null;});});}
