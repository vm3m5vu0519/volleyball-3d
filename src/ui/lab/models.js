// 「模型」抽屜：選角色、上傳 VRM／GLB、換給誰穿、刪除。選到或上傳完馬上站在場上
import { idbDel, idbPut } from '../../core/idb.js';
import { $ } from '../../core/dom.js';
import { artFaceCss } from '../../data/lobbyArt.js';
import { ROLE } from '../../data/roles.js';
import { CHAR_SKIN, SK_ROLES } from '../../data/skins.js';
import { charOf, mateId, prep, savePrep } from '../../model/lineup.js';
import { profCur, profSave } from '../../model/profile.js';
import { rebuildRigs } from '../../view/character/rig.js';
import { SKINS, loadRemote, onSkins } from '../../view/character/skins.js';
import { BONE_ZH, parseSkin, vrmMap } from '../../view/character/vrm.js';
import { PV, pvInit, pvThumb, skinArt } from '../preview.js';
import { lbAccPanel } from './acc.js';
import { lbStand } from './actor.js';
import { LB, lbMsg, lbOn } from './state.js';

let lbSeen='',lbThT=0;
const lbMe=r=>r===prep.role&&!!profCur();
// 這個位置現在指定穿哪一個（''＝原本樣貌，'__none'＝預設人偶）
const lbWorn=r=>{if(lbMe(r))return profCur().skin||'';if(!(prep.skinPin&&prep.skinPin[r]))return'';return prep.skins[r]&&SKINS[prep.skins[r]]&&SKINS[prep.skins[r]].gltf?prep.skins[r]:'__none';};
function lbWear(r,id){const n=ROLE[r].name;
  if(lbMe(r)){profCur().skin=id;profSave();}
  else{prep.skinPin=prep.skinPin||{};if(!id){delete prep.skinPin[r];const c=CHAR_SKIN[prep.chars[r]];if(c)prep.skins[r]=c;else delete prep.skins[r];}else{prep.skinPin[r]=1;if(id==='__none')delete prep.skins[r];else prep.skins[r]=id;}savePrep();}
  rebuildRigs();lbModels();lbMsg(id?`${n}換成「${id==='__none'?'預設人偶':SKINS[id].name}」`:`${n}恢復成原本的樣貌`);}
export function lbChoose(id){LB.sel=id;LB.auto=false;LB.hide={};LB.face=null;lbStand();lbModels();lbAccPanel();}
const lbInfo=s=>s.gltf?s.credit||`${(s.size/1048576).toFixed(1)} MB${s.vrm?'・VRM':''}`:s.remote?`伺服器角色・${(s.size/1048576).toFixed(0)} MB・${s.busy?'下載中…':s.fail?'下載失敗，再點一下試試':'點一下下載'}${s.credit?'・'+s.credit:''}`:`不能用：找不到 ${s.miss.map(n=>BONE_ZH[n]||n).slice(0,4).join('、')}${s.miss.length>4?'…':''}`;
let lbLook1='';   // 正在看說明的那一格（點了不能用的模型也看得到原因、可以刪）
export function lbModels(){const box=$('lbList'),ids=Object.keys(SKINS);if(!box)return;lbSeen=ids.map(k=>k+(SKINS[k].gltf?1:SKINS[k].busy?2:0)).join();box.replaceChildren();if(!SKINS[lbLook1])lbLook1='';
  for(const id of[...ids,'__none']){const s=SKINS[id]||{name:'預設人偶',gltf:1},b=document.createElement('button'),art=skinArt(id),th=!art&&PV.thumbs[id];b.type='button';b.className='md'+(s.gltf?'':' no');b.dataset.id=id;b.title=s.name;b.setAttribute('aria-pressed',String(id===(lbLook1||LB.sel)));
    b.innerHTML='<i></i><span></span>';b.lastChild.textContent=s.name.replace(/（.*?）/g,'');const i=b.firstChild;if(art)i.style.cssText=`background-color:${art.color};${artFaceCss(art,1,.8)}`;else if(th)i.style.backgroundImage=`url(${th})`;else i.textContent=s.gltf?s.name.slice(0,1):s.remote?s.busy?'…':'↓':'✕';
    b.onclick=()=>{lbMsg('');if(s.gltf){lbLook1='';lbChoose(id);return;}if(s.remote){s.fail=0;loadRemote(id);return;}lbLook1=id;lbModels();};box.append(b);}
  const cur=lbLook1||LB.sel,s=SKINS[cur],d=$('lbDel');$('lbName').textContent=s?s.name:'預設人偶';$('lbInfo').textContent=s?lbInfo(s):'';d.hidden=!s||!!s.builtin;d.dataset.arm='';d.textContent='刪除';
  const W=$('lbWear');W.replaceChildren();$('lbWearSec').hidden=!!lbLook1;
  for(const r of SK_ROLES){const on=lbWorn(r)===LB.sel||lbMe(r)&&!lbWorn(r)&&CHAR_SKIN[profCur().look]===LB.sel,b=document.createElement('button');b.type='button';b.dataset.r=r;b.innerHTML='<b></b><small></small>';b.firstChild.textContent=ROLE[r].name;b.lastChild.textContent=lbMe(r)||r===prep.role?'你':charOf(r,mateId(r)).name;
    b.setAttribute('aria-pressed',String(on));b.disabled=LB.sel==='__none'&&lbMe(r);b.title=on?'再按一次恢復原本的樣貌':'換成這個模型';b.onclick=()=>lbWear(r,on?'':LB.sel);W.append(b);}}
// 模型清單有變（背景載好、下載完）：重畫；換過的模型由 page.js 重站
export function lbSkins(){if(lbOn())lbModels();}
// 頭像一次做一張
export function lbModelStep(dt){if($('lbModels').hidden)return;const k=Object.keys(SKINS).map(k=>k+(SKINS[k].gltf?1:SKINS[k].busy?2:0)).join();if(k!==lbSeen)lbModels();lbThT-=dt;if(lbThT>0)return;lbThT=.2;
  const id=Object.keys(SKINS).find(k=>SKINS[k].gltf&&!PV.thumbs[k]&&!skinArt(k));if(!id)return;pvInit();let ok=false;try{ok=pvThumb(prep.role,prep.chars[prep.role],id);}catch(e){}if(!ok)PV.thumbs[id]=' ';const i=document.querySelector(`#lbList [data-id="${id}"] i`);if(ok&&i){i.textContent='';i.style.backgroundImage=`url(${PV.thumbs[id]})`;}}
async function lbUpload(f){
  if(!/\.(vrm|glb)$/i.test(f.name)){lbMsg(/\.(fbx|pmx|pmd|obj)$/i.test(f.name)?'這個格式不能直接用：請先用 Blender 或 VRoid Studio 轉成 VRM／GLB（說明在下面）':'只支援 .vrm 和 .glb 檔',true);return;}
  if(f.size>60*1048576){lbMsg('檔案超過 60 MB，太大了。請先減面或縮小貼圖再上傳',true);return;}
  lbMsg('讀取中…');const data=await f.arrayBuffer(),id='sk'+Date.now().toString(36),rec={id,name:f.name.replace(/\.(vrm|glb)$/i,'').slice(0,24),data,created:Date.now()};
  let s;try{s=await parseSkin(rec);}catch(err){lbMsg('讀不了這個檔案：'+String(err&&err.message||err).slice(0,80),true);return;}
  try{const g=s.gltf;if(g){const v=vrmMap(g);if(v.title)rec.name=s.name=String(v.title).slice(0,24);}await idbPut(rec);}catch(err){lbMsg('瀏覽器儲存空間不夠，存不下這個模型',true);return;}
  SKINS[id]=s;if(s.gltf)lbChoose(id);else{lbLook1=id;lbModels();}
  lbMsg(s.gltf?`「${s.name}」站上場了。下面選要換給誰穿。`:`「${s.name}」找不到完整的人形骨架（缺 ${s.miss.map(n=>BONE_ZH[n]||n).join('、')}），沒辦法做動作`,!s.gltf);
  document.querySelector(`#lbList [data-id="${id}"]`)?.scrollIntoView({block:'nearest'});}
async function lbDelete(){const d=$('lbDel'),id=lbLook1||LB.sel;if(!SKINS[id]||SKINS[id].builtin)return;
  if(d.dataset.arm!=='1'){d.dataset.arm='1';d.textContent='再按一次確認';setTimeout(()=>{d.dataset.arm='';d.textContent='刪除';},3000);return;}
  const n=SKINS[id].name;await idbDel(id).catch(()=>{});delete SKINS[id];for(const r of SK_ROLES)if(prep.skins[r]===id){delete prep.skins[r];if(prep.skinPin)delete prep.skinPin[r];const c=CHAR_SKIN[prep.chars[r]];if(c)prep.skins[r]=c;}savePrep();
  const pf=profCur();if(pf&&pf.skin===id){pf.skin='';profSave();}lbLook1='';if(LB.sel===id){LB.auto=true;LB.hide={};lbStand();}lbModels();lbAccPanel();rebuildRigs();lbMsg(`刪掉「${n}」了`);}
export function lbModelsInit(){onSkins(lbSkins);$('lbFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)await lbUpload(f);};$('lbDel').onclick=lbDelete;}
