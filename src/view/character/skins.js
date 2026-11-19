// 角色模型（皮膚）登錄與載入
import { b64buf } from '../../core/base64.js';
import { $ } from '../../core/dom.js';
import { idbAll } from '../../core/idb.js';
import { BUILTIN, OPP_SKIN, SK_ROLES } from '../../data/skins.js';
import { prep, savePrep } from '../../model/lineup.js';
import { PRES } from '../../sim/pres.js';
import { WORLD } from '../../sim/world.js';
import { skRender, skRig } from '../../ui/skinEditor.js';
import { rebuildRigs } from './rig.js';
import { parseSkin } from './vrm.js';

// 模型存在瀏覽器的 IndexedDB（檔案太大放不進 localStorage），不會上傳到任何地方。
// 骨架對應：VRM 自帶的人形對照表 → Mixamo／Unreal／VRoid 常見命名 → 關鍵字猜測。
export const SKINS={};
// 6 人制每隊有兩位主攻、兩位中柱（輪轉順序第 5、6 位，p.slot 4、5）：第二位換一個場上沒人用的模型，不要兩個一模一樣的人
//   每台電腦自己算（只看內建清單和兩隊的角色設定）；模型在背景載好後 rebuildRigs 會再套一次
const baseSkin=p=>p.team===WORLD.ME?prep.skins[p.role]:OPP_SKIN[p.role];
function altSkin(p){const used=new Set(SK_ROLES.flatMap(r=>[prep.skins[r],OPP_SKIN[r]]));
  const pool=BUILTIN.map(b=>b.id).filter(id=>!used.has(id)&&SKINS[id]&&SKINS[id].gltf);
  return pool.length?pool[(p.team*2+p.slot-4)%pool.length]:baseSkin(p);}
export function skinOf(p){if(!p||p.noSkin)return null;const id=p.skinId||(p.slot>=4?altSkin(p):baseSkin(p));return id&&SKINS[id]&&SKINS[id].gltf?SKINS[id]:null;}
// 讀內建角色：用網址開時直接抓檔；直接雙擊 index.html（file://）時瀏覽器不准抓檔，改讀同名的 .vrm.js（模型存成 base64 的腳本）
export function skinScript(b){return new Promise((ok,no)=>{window.__SKB=window.__SKB||{};if(window.__SKB[b.id])return ok();const s=document.createElement('script');s.src=b.url.replace(/\.vrm\.wasm$/,'.vrm.js');s.onload=()=>ok();s.onerror=()=>no(new Error('skin'));document.head.appendChild(s);});}
export async function skinBuf(b){if(location.protocol!=='file:'){try{const r=await fetch(b.url);if(r.ok)return await r.arrayBuffer();}catch(e){}}
  await skinScript(b);const d=window.__SKB[b.id];if(!d)throw 0;delete window.__SKB[b.id];return b64buf(d);}
export async function loadBuiltins(){const use=new Set([...Object.values(prep.skins||{}),...Object.values(OPP_SKIN)]),L=[...BUILTIN].sort((a,b)=>use.has(b.id)-use.has(a.id));for(const b of L){if(window.__skinOnlyUsed&&!use.has(b.id))continue;try{const data=await skinBuf(b);const s=await parseSkin({id:b.id,name:b.name,data});s.builtin=1;s.credit=b.credit;SKINS[b.id]=s;}catch(e){}
    // 場上用到的角色都載好就先換上，其他角色在背景慢慢載
    if(use.has(b.id)&&[...use].every(id=>SKINS[id])&&PRES.GLBSRC)rebuildRigs();}
  if(PRES.GLBSRC)rebuildRigs();if(!$('vSkin').hidden){skRender();skRig();}}
export async function loadSkins(){loadBuiltins();try{const all=await idbAll();for(const r of all){try{SKINS[r.id]=await parseSkin(r);}catch(e){SKINS[r.id]={id:r.id,name:r.name,gltf:null,miss:['讀不到檔案'],size:r.data.byteLength};}}}catch(e){}
  let ch=false;for(const r of SK_ROLES)if(prep.skins[r]&&!/^b-/.test(prep.skins[r])&&!SKINS[prep.skins[r]]){delete prep.skins[r];if(prep.skinPin)delete prep.skinPin[r];ch=true;}if(ch)savePrep();
  if(Object.keys(SKINS).length&&PRES.GLBSRC)rebuildRigs();}

export function init_view_character_skins(){
loadSkins();
}
