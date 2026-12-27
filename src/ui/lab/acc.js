// 「模型」抽屜裡的配件：勾選、換顏色、匯入 GLB。功能開關是 data/accessories.js 的 ACC_ON，關著時整段不顯示
import { cloudFile, cloudFileDel } from '../../core/cloud.js';
import { $ } from '../../core/dom.js';
import { ACC_BONES, ACC_ITEMS, ACC_ON } from '../../data/accessories.js';
import { ACC, ACCG, accChanged, accIdb, accOf } from '../../view/character/accessories.js';
import { SKINS } from '../../view/character/skins.js';
import { TH } from '../../view/renderer.js';
import { LB, lbBtn, lbMsg } from './state.js';

const LB_SLIDES=[['左右',0,'p',-.4,.4],['上下',1,'p',-.4,.4],['前後',2,'p',-.4,.4],['轉向',1,'r',-3.14,3.14],['前傾',0,'r',-3.14,3.14],['大小','s','s',.2,4]];
export function lbAccPanel(){const box=$('lbAcc'),id=LB.sel;$('lbAccSec').hidden=!ACC_ON||!SKINS[id]||!SKINS[id].gltf;if($('lbAccSec').hidden)return;const A=accOf(id);box.replaceChildren();
  for(const k in ACC_ITEMS){const it=A.items[k],row=document.createElement('label');row.className='ac';row.innerHTML='<input type="checkbox"><span></span>'+(it.c==='team'?'<small>隊伍色</small>':'<input type="color">');row.querySelector('span').textContent=ACC_ITEMS[k].n;
    const ck=row.querySelector('input[type=checkbox]'),ci=row.querySelector('input[type=color]');ck.checked=it.on;ck.onchange=()=>{it.on=ck.checked;accChanged();};if(ci){ci.value=it.c;ci.oninput=()=>{it.c=ci.value;accChanged();};}box.append(row);}
  for(const g of A.glb){const r=document.createElement('div');r.className='ai';const ro=g.r||[0,0,0],po=g.p||[0,0,0];
    r.innerHTML=`<div><b></b><select aria-label="掛在哪裡">${Object.keys(ACC_BONES).map(b=>`<option value="${b}">${ACC_BONES[b]}</option>`).join('')}</select><button type="button">移除</button></div>`+LB_SLIDES.map(([n,i,f,a,b])=>`<label><span>${n}</span><input type="range" min="${a}" max="${b}" step="0.01" data-f="${f}" data-i="${i}"></label>`).join('');
    r.querySelector('b').textContent=g.name;const sel=r.querySelector('select');sel.value=g.bone;sel.onchange=()=>{g.bone=sel.value;accChanged();};
    r.querySelectorAll('input[type=range]').forEach(inp=>{const f=inp.dataset.f,i=+inp.dataset.i;inp.value=f==='s'?(g.s||1):f==='p'?po[i]:ro[i];inp.oninput=()=>{if(f==='s')g.s=+inp.value;else(g[f]||(g[f]=[0,0,0]))[i]=+inp.value;accChanged();};});
    r.querySelector('button').onclick=async()=>{A.glb=A.glb.filter(x=>x!==g);if(!Object.values(ACC).some(a=>(a.glb||[]).some(x=>x.id===g.id))){try{const db=await accIdb();db.transaction('acc','readwrite').objectStore('acc').delete(g.id);cloudFileDel('acc',g.id);}catch(e){}delete ACCG[g.id];}accChanged();lbAccPanel();};
    box.append(r);}
  box.append(lbBtn('匯入配件 GLB',()=>$('lbAccFile').click()),lbBtn('恢復預設',()=>{delete ACC[id];accOf(id);accChanged();lbAccPanel();}));}
export function lbAccInit(){$('lbAccFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';const id=LB.sel;if(!f||!SKINS[id])return;if(!/\.glb$/i.test(f.name)){lbMsg('配件只支援 .glb 檔',true);return;}
  if(f.size>8*1048576){lbMsg('配件檔超過 8 MB，請先縮小',true);return;}const data=await f.arrayBuffer(),aid='ac'+Date.now().toString(36);
  try{await new Promise((ok,no)=>new TH.GLTFLoader().parse(data.slice(0),'',g=>{ACCG[aid]=g.scene;ok();},no));}catch(err){lbMsg('讀不了這個配件檔',true);return;}
  try{const db=await accIdb();await new Promise((ok,no)=>{const t=db.transaction('acc','readwrite');t.objectStore('acc').put({id:aid,name:f.name,data});t.oncomplete=()=>{cloudFile('acc',{id:aid,name:f.name,data});ok();};t.onerror=()=>no(t.error);});}catch(err){lbMsg('瀏覽器儲存空間不夠',true);return;}
  const A=accOf(id);A.glb.push({id:aid,name:f.name.replace(/\.glb$/i,'').slice(0,24),bone:'Head',p:[0,.26,0],r:[0,0,0],s:1});accChanged();lbAccPanel();lbMsg('配件加上去了，用滑桿調位置和大小');};}
