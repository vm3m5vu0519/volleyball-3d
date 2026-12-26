// 角色套皮編輯器
import { $ } from '../core/dom.js';
import { idbDel, idbPut } from '../core/idb.js';
import { ROLE } from '../data/roles.js';
import { CHAR_SKIN, SK_ROLES } from '../data/skins.js';
import { charOf, mateId, prep, savePrep } from '../model/lineup.js';
import { mkP } from '../sim/player/factory.js';
import { PRES } from '../sim/pres.js';
import { WORLD } from '../sim/world.js';
import { accPanel } from './accessoryPanel.js';
import { show } from './screens.js';
import { poseRig } from '../view/character/animator.js';
import { buildRig, dropRig, rebuildRigs } from '../view/character/rig.js';
import { SKINS, loadRemote } from '../view/character/skins.js';
import { BONE_ZH, parseSkin, vrmMap } from '../view/character/vrm.js';
import { TH, renderer } from '../view/renderer.js';

export const SKX={rend:null,sc:null,cam:null,rig:null,p:null,sel:null,mode:'auto',t:0,orbit:0,drag:null};
export function openSkin(){show('vSkin');skInit3D();skRender();if(!SKX.sel){const k=Object.keys(SKINS).find(k=>SKINS[k].gltf);SKX.sel=k||null;}skRig();accPanel();}
export function skMsg(t,bad){const m=$('skMsg');m.textContent=t;m.style.color=bad?'#ff8a7a':'';}
export function skRender(){
  const L=$('skList');L.innerHTML='';const ids=Object.keys(SKINS);
  if(!ids.length)L.innerHTML='<p class="sub">還沒有角色。先上傳一個 VRM 或 GLB 檔。</p>';
  ids.forEach(id=>{const s=SKINS[id],row=document.createElement('div');row.className='skRow'+(SKX.sel===id?' on':'');
    const rem=!s.gltf&&!!s.remote,ok=!!s.gltf||rem,info=rem?`伺服器角色・${(s.size/1048576).toFixed(0)} MB・${s.busy?'下載中…':s.fail?'下載失敗，點一下再試':'點一下下載'}${s.credit?'・'+s.credit:''}`:ok?(s.credit||`${(s.size/1048576).toFixed(1)} MB${s.vrm?'・VRM':''}`):`不能用：找不到 ${s.miss.map(n=>BONE_ZH[n]||n).slice(0,4).join('、')}${s.miss.length>4?'…':''}`;
    row.innerHTML=`<button class="skName" ${ok?'':'disabled'}><b></b><small></small></button>${s.builtin?`<span class="sub" style="align-self:center;font-size:12px">${/^b-x-/.test(id)?'伺服器':'內建'}</span>`:'<button class="tb skDel">刪除</button>'}`;
    row.querySelector('b').textContent=s.name;row.querySelector('small').textContent=info;if(!ok)row.querySelector('small').style.color='#ff8a7a';
    row.querySelector('.skName').onclick=()=>{if(rem){s.fail=0;loadRemote(id);return;}SKX.sel=id;skRender();skRig();accPanel();};
    const del=row.querySelector('.skDel');if(del)del.onclick=async()=>{if(del.dataset.arm!=='1'){del.dataset.arm='1';del.textContent='再按一次確認';setTimeout(()=>{del.dataset.arm='';del.textContent='刪除';},3000);return;}await idbDel(id).catch(()=>{});delete SKINS[id];
      for(const r of SK_ROLES)if(prep.skins[r]===id){delete prep.skins[r];if(prep.skinPin)delete prep.skinPin[r];}savePrep();if(SKX.sel===id)SKX.sel=null;skRender();skRig();rebuildRigs();};
    L.appendChild(row);});
  const A=$('skAssign');A.innerHTML='';
  SK_ROLES.forEach(r=>{const row=document.createElement('label');row.className='skAs';const nm=charOf(r,mateId(r)).name;
    row.innerHTML=`<span>${ROLE[r].name}<small>${nm}${r===prep.role?'・你':''}</small></span><select></select>`;const sel=row.querySelector('select');
    sel.innerHTML='<option value="__char">跟著球員（原本樣貌）</option><option value="">預設人偶</option>'+ids.filter(id=>SKINS[id].gltf).map(id=>`<option value="${id}"></option>`).join('');
    ids.filter(id=>SKINS[id].gltf).forEach((id,i)=>{sel.options[i+1].textContent=SKINS[id].name;});
    prep.skinPin=prep.skinPin||{};sel.value=!prep.skinPin[r]&&prep.skins[r]===CHAR_SKIN[prep.chars[r]]?'__char':(prep.skins[r]&&SKINS[prep.skins[r]]&&SKINS[prep.skins[r]].gltf?prep.skins[r]:'');
    sel.onchange=()=>{const v=sel.value;if(v==='__char'){delete prep.skinPin[r];const c=CHAR_SKIN[prep.chars[r]];if(c)prep.skins[r]=c;else delete prep.skins[r];}else{prep.skinPin[r]=1;if(v)prep.skins[r]=v;else delete prep.skins[r];}
      savePrep();rebuildRigs();skMsg(v==='__char'?`${ROLE[r].name}恢復成球員原本的樣貌`:`${ROLE[r].name}換成「${v?SKINS[v].name:'預設人偶'}」（換球員也會保留，選「跟著球員」才會解除）`);};
    A.appendChild(row);});
  document.querySelectorAll('#skPose [data-m]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.m===SKX.mode)));}
// 3D 預覽：滑鼠拖曳轉角度
export function skInit3D(){if(SKX.rend||!renderer)return;const c=$('skView');try{SKX.rend=new TH.WebGLRenderer({canvas:c,antialias:true});}catch(e){return;}
  SKX.rend.setPixelRatio(Math.min(devicePixelRatio||1,1.5));SKX.sc=new TH.Scene();SKX.sc.background=new TH.Color('#12303a');
  SKX.sc.add(new TH.HemisphereLight('#f2f8ff','#3a5a5c',.8));const dl=new TH.DirectionalLight('#fff',.6);dl.position.set(2,5,3);SKX.sc.add(dl);
  const fl=new TH.Mesh(new TH.CircleGeometry(1.6,40),new TH.MeshLambertMaterial({color:'#bf5c2c'}));fl.rotation.x=-Math.PI/2;SKX.sc.add(fl);
  SKX.cam=new TH.PerspectiveCamera(40,1,.05,50);
  c.addEventListener('pointerdown',e=>{SKX.drag=e.clientX;c.setPointerCapture(e.pointerId);});c.addEventListener('pointermove',e=>{if(SKX.drag!==null){SKX.orbit-=(e.clientX-SKX.drag)*.01;SKX.drag=e.clientX;}});
  c.addEventListener('pointerup',()=>SKX.drag=null);}
export function skRig(){if(!SKX.sc)return;dropRig(SKX.rig,SKX.sc);SKX.rig=null;
  const p=mkP(WORLD.ME||0,prep.role,charOf(prep.role,prep.chars[prep.role]),false);p.x=p.z=p.y=p.ox=p.oz=p.oy=0;p.yaw=p.oyaw=0;p.skinId=SKX.sel||'__none';
  SKX.p=p;SKX.rig=buildRig(p,SKX.sc);SKX.rig.aura.visible=false;}
export function skFrame(dt){if(!SKX.rend||$('vSkin').hidden)return;const c=$('skView'),w=c.clientWidth,h=c.clientHeight;if(!w)return;
  if(SKX.rend._w!==w||SKX.rend._h!==h){SKX.rend._w=w;SKX.rend._h=h;SKX.rend.setSize(w,h,false);SKX.cam.aspect=w/h;SKX.cam.updateProjectionMatrix();}
  if(!SKX.rig||(PRES.GLBSRC&&!SKX.rig.glb))skRig();if(!SKX.rig)return;
  if(SKX.drag===null)SKX.orbit+=dt*.3;SKX.cam.position.set(Math.sin(SKX.orbit)*4.6,1.5,Math.cos(SKX.orbit)*4.6);SKX.cam.lookAt(0,1.15,0);
  const p=SKX.p;SKX.t+=dt;const m=SKX.mode==='auto'?['stand','run','ready','spike','bump'][Math.floor(SKX.t/2.4)%5]:SKX.mode,k=SKX.t%2.4;
  p.ready=m==='ready';p.charging=false;p.y=0;p.vy=0;p.swing=0;p.pose='';p.vx=0;p.vz=m==='run'?5.5:0;
  if(m==='spike'){const tt=k-.4;if(tt>0&&tt<1.1){p.y=Math.max(0,4.6*tt-7*tt*tt);p.vy=4.6-14*tt;if(tt<.5)p.charging=true,p.power=tt*2;else{p.pose='spike';p.swing=.3;}}else if(tt<=0&&tt>-.2)p.loadT=.1;}
  if(m==='bump'&&k>.8&&k<1.3){p.pose='bump';p.swing=.3;}
  p.oy=p.y;const st=WORLD.state;WORLD.state='menu';try{poseRig(p,SKX.rig,dt);}catch(e){}WORLD.state=st;p.vz=0;if(p.loadT>0)p.loadT=0;
  SKX.rend.render(SKX.sc,SKX.cam);}

export function init_ui_skinEditor(){
$('skFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  if(!/\.(vrm|glb)$/i.test(f.name)){skMsg(/\.(fbx|pmx|pmd|obj)$/i.test(f.name)?'這個格式不能直接用：請先用 Blender 或 VRoid Studio 轉成 VRM／GLB（說明在下面）':'只支援 .vrm 和 .glb 檔',true);return;}
  if(f.size>60*1048576){skMsg('檔案超過 60 MB，太大了。請先減面或縮小貼圖再上傳',true);return;}
  skMsg('讀取中…');const data=await f.arrayBuffer(),id='sk'+Date.now().toString(36),rec={id,name:f.name.replace(/\.(vrm|glb)$/i,'').slice(0,24),data,created:Date.now()};
  let s;try{s=await parseSkin(rec);}catch(err){skMsg('讀不了這個檔案：'+String(err&&err.message||err).slice(0,80),true);return;}
  try{const g=s.gltf;if(g){const v=vrmMap(g);if(v.title)rec.name=s.name=String(v.title).slice(0,24);}await idbPut(rec);}catch(err){skMsg('瀏覽器儲存空間不夠，存不下這個模型',true);return;}
  SKINS[id]=s;SKX.sel=s.gltf?id:SKX.sel;skRender();skRig();
  skMsg(s.gltf?`「${s.name}」可以用了。在右邊的「套用到球員」選它。`:`「${s.name}」找不到完整的人形骨架（缺 ${s.miss.map(n=>BONE_ZH[n]||n).join('、')}），沒辦法做動作`,!s.gltf);};
document.querySelectorAll('#skPose [data-m]').forEach(b=>b.onclick=()=>{SKX.mode=b.dataset.m;SKX.t=0;skRender();});
$('mSkin').onclick=openSkin;
}
