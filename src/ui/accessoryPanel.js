// 配件編輯面板
import { cloudFile, cloudFileDel } from '../core/cloud.js';
import { $ } from '../core/dom.js';
import { ACC_BONES, ACC_ITEMS, ACC_ON } from '../data/accessories.js';
import { SKX, skMsg } from './skinEditor.js';
import { ACC, ACCG, accChanged, accIdb, accOf } from '../view/character/accessories.js';
import { SKINS } from '../view/character/skins.js';
import { TH } from '../view/renderer.js';

export function accPanel(){const box=$('skAcc');if(!box)return;const id=SKX.sel;if(!id||!SKINS[id]||!SKINS[id].gltf){box.innerHTML='<p class="sub">先在左邊選一個角色。</p>';return;}
  const A=accOf(id);box.innerHTML='';const name=document.createElement('p');name.className='sub';name.textContent=`正在設定「${SKINS[id].name}」（每個角色分開存）`;box.appendChild(name);
  const grid=document.createElement('div');grid.className='accGrid';box.appendChild(grid);
  for(const k in ACC_ITEMS){const it=A.items[k],row=document.createElement('label');row.className='accRow'+(it.on?' on':'');
    row.innerHTML=`<input type="checkbox" ${it.on?'checked':''}><span></span>${it.c==='team'?'<small class="sub">隊伍色</small>':'<input type="color">'}`;row.querySelector('span').textContent=ACC_ITEMS[k].n;
    row.querySelector('input[type=checkbox]').onchange=e=>{it.on=e.target.checked;row.classList.toggle('on',it.on);accChanged();};
    const ci=row.querySelector('input[type=color]');if(ci){ci.value=it.c;ci.oninput=()=>{it.c=ci.value;accChanged();};}grid.appendChild(row);}
  const imp=document.createElement('div');imp.className='big2';imp.innerHTML='<label class="pill" for="accFile" style="cursor:pointer">匯入配件 GLB…</label><button class="pill" id="accReset">恢復這個角色的預設</button>';box.appendChild(imp);
  imp.querySelector('#accReset').onclick=()=>{delete ACC[id];accOf(id);accChanged();accPanel();};
  for(const g of A.glb){const r=document.createElement('div');r.className='accImp';const ro=g.r||[0,0,0],po=g.p||[0,0,0];
    r.innerHTML=`<div class="accImpH"><b></b><select>${Object.keys(ACC_BONES).map(b=>`<option value="${b}">${ACC_BONES[b]}</option>`).join('')}</select><button class="tb">移除</button></div>`+
      [['左右',0,'p',-.4,.4],['上下',1,'p',-.4,.4],['前後',2,'p',-.4,.4],['轉向',1,'r',-3.14,3.14],['前傾',0,'r',-3.14,3.14],['大小','s','s',.2,4]].map(([n,i,f,a,b])=>`<label class="accSl"><span>${n}</span><input type="range" min="${a}" max="${b}" step="0.01" data-f="${f}" data-i="${i}"></label>`).join('');
    r.querySelector('b').textContent=g.name;const sel=r.querySelector('select');sel.value=g.bone;sel.onchange=()=>{g.bone=sel.value;accChanged();};
    r.querySelectorAll('input[type=range]').forEach(inp=>{const f=inp.dataset.f,i=+inp.dataset.i;inp.value=f==='s'?(g.s||1):f==='p'?po[i]:ro[i];
      inp.oninput=()=>{if(f==='s')g.s=+inp.value;else{(g[f]||(g[f]=[0,0,0]))[i]=+inp.value;}accChanged();};});
    r.querySelector('button').onclick=async()=>{A.glb=A.glb.filter(x=>x!==g);if(!Object.values(ACC).some(a=>(a.glb||[]).some(x=>x.id===g.id))){try{const db=await accIdb();db.transaction('acc','readwrite').objectStore('acc').delete(g.id);cloudFileDel('acc',g.id);}catch(e){}delete ACCG[g.id];}accChanged();accPanel();};
    box.appendChild(r);}}

export function init_ui_accessoryPanel(){
$('skAccSec').hidden=!ACC_ON;   // 功能關掉時這一段不顯示（data/accessories.js 的 ACC_ON）
$('accFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';const id=SKX.sel;if(!f||!id)return;if(!/\.glb$/i.test(f.name)){skMsg('配件只支援 .glb 檔',true);return;}
  if(f.size>8*1048576){skMsg('配件檔超過 8 MB，請先縮小',true);return;}const data=await f.arrayBuffer(),aid='ac'+Date.now().toString(36);
  try{await new Promise((ok,no)=>new TH.GLTFLoader().parse(data.slice(0),'',g=>{ACCG[aid]=g.scene;ok();},no));}catch(err){skMsg('讀不了這個配件檔',true);return;}
  try{const db=await accIdb();await new Promise((ok,no)=>{const t=db.transaction('acc','readwrite');t.objectStore('acc').put({id:aid,name:f.name,data});t.oncomplete=()=>{cloudFile('acc',{id:aid,name:f.name,data});ok();};t.onerror=()=>no(t.error);});}catch(err){skMsg('瀏覽器儲存空間不夠',true);return;}
  const A=accOf(id);A.glb.push({id:aid,name:f.name.replace(/\.glb$/i,'').slice(0,24),bone:'Head',p:[0,.26,0],r:[0,0,0],s:1});accChanged();accPanel();skMsg('配件加上去了，用下面的滑桿調位置與大小');};
}
