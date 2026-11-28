// 調整面板（按 F2 開關）：比賽速度、AI 行為風格（消極 ↔ 積極）、每個角色的擊球點（只影響畫面）
// 數值存在 model/tune.js 的 TUNE，寫進瀏覽器（v3d-tune）；可以匯出／匯入成檔案。
import { AI_ITEMS, GAME_ITEMS, HIT_ACTS, TUNE, hitOff, setHitOff, tuneLoad, tuneReset, tuneSave } from '../model/tune.js';
import { WORLD } from '../sim/world.js';
import { TH, scene } from '../view/renderer.js';

let box=null,mark=null,act='spike',who='';
const el=(tag,css,txt)=>{const e=document.createElement(tag);if(css)e.style.cssText=css;if(txt!==undefined)e.textContent=txt;return e;};
const myTeam=()=>WORLD.human?WORLD.human.team:0;

// 一條滑桿：左右兩端的說明、目前數值、拖動時呼叫 on(v)
function slider(par,label,lo,hi,step,val,on,ends,fmt){
  const row=el('div','margin:6px 0'),top=el('div','display:flex;justify-content:space-between;font-size:12px'),v=el('span','color:#ffd75a',fmt(val));
  top.append(el('span','',label),v);const r=el('input','width:100%;margin:2px 0');r.type='range';r.min=lo;r.max=hi;r.step=step;r.value=val;
  r.oninput=()=>{const x=+r.value;v.textContent=fmt(x);on(x);};row.append(top,r);
  if(ends){const b=el('div','display:flex;justify-content:space-between;font-size:11px;opacity:.6');b.append(el('span','',ends[0]),el('span','',ends[1]));row.append(b);}
  par.append(row);return r;}
const pct=v=>Math.round(v*100)+'%',cm=v=>(v>0?'+':'')+Math.round(v*100)+' 公分';

function names(){const s=new Set((WORLD.players||[]).map(p=>p.name));for(const k in TUNE.hit)s.add(k);return [...s];}

function render(){
  box.innerHTML='';
  const h=el('div','display:flex;justify-content:space-between;align-items:center;margin-bottom:4px');h.append(el('b','font-size:15px','調整面板'),el('span','font-size:11px;opacity:.6','F2 關閉'));box.append(h);
  const sec=t=>{const s=el('div','border-top:1px solid #ffffff22;margin-top:10px;padding-top:8px');s.append(el('div','font-weight:700;color:#8fd0ff;margin-bottom:2px',t));box.append(s);return s;};

  // 比賽速度（不存檔）
  const s0=sec('比賽速度');slider(s0,'慢動作檢查用',.1,1,.05,TUNE.speed,v=>{TUNE.speed=v;},null,pct);
  if(WORLD.human){const lb=el('label','display:flex;gap:6px;align-items:center;font-size:12px'),cb=el('input');cb.type='checkbox';cb.checked=!WORLD.human.human;
    cb.onchange=()=>{if(WORLD.human)WORLD.human.human=!cb.checked;};lb.append(cb,el('span','','我的角色交給 AI 代打（方便觀察）'));s0.append(lb);}

  // 玩法數值
  const sg=sec('玩法數值');sg.append(el('div','font-size:11px;opacity:.6','馬上生效，會存起來。連線時用房主的數值。'));
  GAME_ITEMS.forEach(([k,label,lo,hi,step,def,tip])=>{slider(sg,label,lo,hi,step,TUNE.g[k],v=>{TUNE.g[k]=v;tuneSave();},[tip,'預設 '+pct(def)],pct);});
  // AI 行為
  const s1=sec('AI 行為');s1.append(el('div','font-size:11px;opacity:.6','中間（50%）是原本的行為'));
  [[myTeam(),'我方隊友'],[1-myTeam(),'對手']].forEach(([t,name])=>{const A=TUNE.ai[t],g=el('div','background:#ffffff0d;border-radius:6px;padding:6px 8px;margin-top:6px');s1.append(g);
    g.append(el('div','font-weight:700',name));const subs=[];
    slider(g,'整體',0,1,.05,A.all,v=>{A.all=v;AI_ITEMS.forEach(([k],i)=>{A[k]=v;subs[i].value=v;subs[i].oninput();});tuneSave();},['消極','積極'],pct);
    AI_ITEMS.forEach(([k,label,lo,hi])=>subs.push(slider(g,label,0,1,.05,A[k],v=>{A[k]=v;tuneSave();},[lo,hi],pct)));});

  // 擊球點
  const s2=sec('角色擊球點');s2.append(el('div','font-size:11px;opacity:.6','只調整手伸到哪裡，不影響比賽判定。把速度調慢比較好看。'));
  const N=names();if(!N.includes(who))who=N[0]||'';
  const pick=(opts,cur,on)=>{const s=el('select','width:100%;margin:4px 0;background:#1a1426;color:#fff;border:1px solid #ffffff33;border-radius:4px;padding:4px');
    opts.forEach(([v,t])=>{const o=el('option','',t);o.value=v;if(v===cur)o.selected=true;s.append(o);});s.onchange=()=>on(s.value);return s;};
  if(!N.length)s2.append(el('div','margin:6px 0;opacity:.7','開始比賽後才會列出角色。'));
  else{s2.append(pick(N.map(n=>[n,n]),who,v=>{who=v;if(TUNE.mark)TUNE.mark=who;render();}),pick(HIT_ACTS,act,v=>{act=v;render();}));
    const o=hitOff(who,act);['往上','往前','往側邊'].forEach((t,i)=>slider(s2,t,-.4,.4,.01,o[i],v=>{setHitOff(who,act,i,v);tuneSave();},null,cm));
    const lb=el('label','display:flex;gap:6px;align-items:center;font-size:12px;margin-top:4px'),cb=el('input');cb.type='checkbox';cb.checked=!!TUNE.mark;
    cb.onchange=()=>{TUNE.mark=cb.checked?who:null;};lb.append(cb,el('span','','顯示這個角色的擊球點（粉紅色圓點）'));s2.append(lb);}

  // 存檔
  const s3=sec('設定檔'),bt=(t,on)=>{const b=el('button','margin:4px 4px 0 0;padding:4px 10px;background:#2a2140;color:#fff;border:1px solid #ffffff33;border-radius:4px;cursor:pointer;font:inherit',t);b.onclick=on;return b;};
  const fi=el('input');fi.type='file';fi.accept='.json';fi.hidden=true;
  fi.onchange=()=>{const f=fi.files[0];if(!f)return;f.text().then(t=>{try{const d=JSON.parse(t);localStorage.setItem('v3d-tune',JSON.stringify({ai:d.ai,g:d.g,hit:d.hit}));tuneLoad();render();}catch(e){}});};
  s3.append(bt('匯出',()=>{const a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({ai:TUNE.ai,g:TUNE.g,hit:TUNE.hit},null,1)],{type:'application/json'}));a.download='volleyball-tune.json';a.click();}),
    bt('匯入',()=>fi.click()),bt('全部還原',()=>{tuneReset();render();}),fi);
}

function frame(){if(!box||box.hidden){if(mark)mark.visible=false;return;}requestAnimationFrame(frame);
  if(!mark&&scene){mark=new TH.Mesh(new TH.SphereGeometry(.035,12,8),new TH.MeshBasicMaterial({color:0xff4fd8,depthTest:false,transparent:true}));mark.renderOrder=999;scene.add(mark);}
  if(mark){const on=!!TUNE.mark&&TUNE.mp&&Math.abs(WORLD.time-TUNE.mt)<.2;mark.visible=on;if(on)mark.position.set(TUNE.mp[0],TUNE.mp[1],TUNE.mp[2]);}}

export function toggleTune(){
  if(!box){box=el('div','position:fixed;top:8px;right:8px;width:270px;max-height:calc(100vh - 16px);overflow:auto;z-index:99;background:#120d1cee;color:#fff;border:1px solid #ffffff33;border-radius:10px;padding:10px 12px;font:13px/1.4 system-ui,"Microsoft JhengHei",sans-serif');
    box.hidden=true;for(const ev of ['mousedown','mouseup','click','wheel','contextmenu'])box.addEventListener(ev,e=>e.stopPropagation());document.body.append(box);}
  box.hidden=!box.hidden;TUNE.open=!box.hidden;
  if(!box.hidden){if(document.pointerLockElement)document.exitPointerLock();render();frame();}else{TUNE.mark=null;}
}

export function init_ui_tunePanel(){
tuneLoad();
addEventListener('keydown',e=>{if(e.code==='F2'){e.preventDefault();toggleTune();}});
}
