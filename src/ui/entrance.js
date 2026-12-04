// 王牌登場演出（docs/tournament-design.md §4b，2026-12-04 先做影子王牌）：開賽前模擬停住，鏡頭從低角度推近到他臉上（view/camera.js introCam），
// 上下黑邊、放射線、稱號砸下來、他舉拳（view/character/animator.js p.introT），字卡滑入名字、特質、台詞、「他看過你打球」和學到的習慣。
// 約 7 秒，任何鍵或點一下跳過。結束後才開始比賽。
// 2026-12-04 使用者：「把這套放到全國大賽，然後介面做的生動一點，打比賽前有個過場動畫，然後給這個人一個特寫」
import { $ } from '../core/dom.js';
import { TRAITS } from '../data/traits.js';
import { LEARNED_SAY } from '../data/learned.js';
import { SFX } from '../audio/synth.js';
import { PRES } from '../sim/pres.js';
export const ENT_DUR=7.2;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let cur=null;
export const entranceOn=()=>!!cur;
export function startEntrance(p,done){
  if(cur)endEntrance(true);
  const st=p.star||{},tr=(p.traits||[]).map(k=>TRAITS[k]).filter(Boolean),T=tr[0]||{col:'#ffd23f',name:'王牌',icon:'★'},col=T.col||'#b388ff';
  const shadow=(p.traits||[]).includes('shadow');
  const el=document.createElement('div');el.id='entr';el.style.setProperty('--ec',col);
  el.innerHTML=`<div class="enBarT"></div><div class="enBarB"></div><div class="enRays"></div><div class="enFlash"></div>
    <div class="enCard"><div class="enSch">${esc(st.school||'')}<span>・王牌登場</span></div>
      <div class="enTitle">${esc(st.title||T.name)}</div>
      <div class="enName">${esc(p.name||(p.ch&&p.ch.name)||'')}</div>
      <div class="enTr">${tr.map(t=>`<b style="--tc:${t.col}"><i>${esc(t.icon)}</i>${esc(t.name)}</b>`).join('')}</div>
      ${st.quote?`<div class="enQuote">「${esc(st.quote)}」</div>`:''}
      ${shadow?`<div class="enSaw"><em>他看過你打球</em>${LEARNED_SAY.map((s,i)=>`<div style="animation-delay:${3.3+i*.35}s">・${esc(s)}</div>`).join('')}</div>`:''}</div>
    <div class="enSkip">任何鍵跳過</div>`;
  document.body.appendChild(el);
  const t0=performance.now(),I={p,t:0};PRES.intro=I;PRES.paused=true;p.introT=.001;let slam=false;
  const skip=e=>{if(I.t<.35)return;if(e){e.preventDefault();e.stopPropagation();}endEntrance(false);};
  cur={el,p,done,skip,raf:0};
  try{SFX.call&&SFX.call();}catch(e){}
  const tick=()=>{if(!cur||cur.p!==p)return;I.t=(performance.now()-t0)/1000;p.introT=Math.max(.001,I.t);
    if(!slam&&I.t>=1.6){slam=true;PRES.shake=Math.max(PRES.shake||0,.9);try{SFX.spike&&SFX.spike();}catch(e){}}
    if(I.t>=ENT_DUR){endEntrance(false);return;}cur.raf=requestAnimationFrame(tick);};
  cur.raf=requestAnimationFrame(tick);
  window.addEventListener('keydown',skip,true);window.addEventListener('mousedown',skip,true);window.addEventListener('touchstart',skip,true);
}
export function endEntrance(silent){if(!cur)return;const {el,p,done,skip,raf}=cur;cur=null;cancelAnimationFrame(raf);
  window.removeEventListener('keydown',skip,true);window.removeEventListener('mousedown',skip,true);window.removeEventListener('touchstart',skip,true);
  p.introT=0;PRES.intro=null;PRES.paused=false;PRES.shake=0;el.classList.add('out');setTimeout(()=>el.remove(),450);
  if(!silent&&done)done();}
