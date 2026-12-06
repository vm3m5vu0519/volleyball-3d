// 登場動畫（2026-12-07，暫時版）：類似抽卡的揭曉演出，用 Q 版小人。
// 小人跑到體育館大門前 → 門縫發光（★3 彩虹、★2 金、★1 藍白）→ 門打開白閃 → 立繪大圖、星數、名字、台詞、NEW。
// 點一下：還在前半段就直接跳到揭曉，已經揭曉就關掉。只是演出，不牽涉任何抽獎或付費。
import { chibiUrl } from '../data/lobbyArt.js';
export const RV={on:false,el:null,q:[],done:null,t:0};
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const motion=()=>typeof matchMedia==='function'&&!matchMedia('(prefers-reduced-motion:reduce)').matches;
function one(o){const a=o.art,r=o.rar||3,el=document.createElement('div');el.id='rvl';el.className='r'+r+(motion()?'':' fast');el.style.setProperty('--lb',a.color);
  el.innerHTML='<div class="rvA"><i class="rvWall"></i><div class="rvDoor"><b class="rvGlow"></b><i class="l"></i><i class="r"></i></div><i class="rvFloor"></i><u class="rvRun" style="background-image:url('+chibiUrl(a)+')"></u><em class="rvTag">'+esc(o.tag||'新夥伴登場')+'</em></div>'
    +'<i class="rvFlash"></i><div class="rvB"><i class="rvRays"></i><b class="rvNo">'+String(a.no).padStart(2,'0')+'</b><img class="rvArt" src="'+a.url+'" alt="">'
    +'<div class="rvCard"><span class="rvStars">'+'★'.repeat(r)+'</span><h3>'+esc(a.name)+'<small>'+esc(a.en||'')+'</small></h3><span class="rvPos">'+esc(a.pos)+'</span><p>「'+esc(a.quote)+'」</p></div>'
    +'<u class="rvChibi" style="background-image:url('+chibiUrl(a)+')"></u><i class="rvNew">'+esc(o.stamp||'NEW')+'</i><button class="rvOk">確定</button></div>';
  let shown=!motion();RV.t=setTimeout(()=>{shown=true;},3000);
  el.addEventListener('click',()=>{if(!shown){shown=true;el.classList.add('fast');return;}close();});
  document.body.appendChild(el);RV.el=el;}
function close(){clearTimeout(RV.t);const el=RV.el;RV.el=null;if(el){el.classList.add('bye');setTimeout(()=>el.remove(),300);}
  if(RV.q.length){one(RV.q.shift());return;}RV.on=false;removeEventListener('keydown',onKey,true);const d=RV.done;RV.done=null;if(d)d();}
function onKey(e){if(!RV.on)return;e.stopPropagation();if(e.key===' '||e.key==='Enter'||e.key==='Escape'){e.preventDefault();if(RV.el)RV.el.click();}}
// 依序播一批：list＝[{art, rar, tag, stamp}]，播完呼叫 done
export function playReveal(list,done){list=(list||[]).filter(o=>o&&o.art);if(!list.length||!document.body){if(done)done();return false;}
  if(RV.on){RV.q.push(...list);const d0=RV.done;RV.done=()=>{if(d0)d0();if(done)done();};return true;}
  RV.on=true;RV.done=done||null;RV.q=list.slice(1);addEventListener('keydown',onKey,true);one(list[0]);return true;}
