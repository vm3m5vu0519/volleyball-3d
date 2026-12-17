// 角色模型（皮膚）登錄與載入
import { b64buf } from '../../core/base64.js';
import { $ } from '../../core/dom.js';
import { idbAll } from '../../core/idb.js';
import { CHARS } from '../../data/characters.js';
import { BUILTIN, CHAR_SKIN, OPP_SKIN, SK_ROLES, TEMP_SKINS } from '../../data/skins.js';
import { PV } from '../../ui/preview.js';
import { NET } from '../../net/session.js';
import { prep, savePrep } from '../../model/lineup.js';
import { S } from '../../model/settings.js';
import { PRES } from '../../sim/pres.js';
import { WORLD } from '../../sim/world.js';
import { skRender, skRig } from '../../ui/skinEditor.js';
import { rebuildRigs } from './rig.js';
import { parseSkin } from './vrm.js';
import { profCur } from '../../model/profile.js';

// 模型存在瀏覽器的 IndexedDB（檔案太大放不進 localStorage），不會上傳到任何地方。
// 骨架對應：VRM 自帶的人形對照表 → Mixamo／Unreal／VRoid 常見命名 → 關鍵字猜測。
export const SKINS={};
// 6 人制每隊有兩位主攻、兩位中柱（輪轉順序第 5、6 位，p.slot 4、5）：第二位換一個場上沒人用的模型，不要兩個一模一樣的人
//   每台電腦自己算（只看內建清單和兩隊的角色設定）；模型在背景載好後 rebuildRigs 會再套一次
// 對手的外觀每場隨機（WORLD.look 是開賽時抽的亂數；連線對戰照舊用固定的）：從已經載好的模型裡挑我方沒在用的，四個位置盡量不重複
//   開賽那一刻挑好就記住，比賽中有新模型載完也不會換人
const LOOK={seed:0,map:null};
function oppLook(p){const seed=WORLD.look|0;if(!seed||NET.on)return OPP_SKIN[p.role];
  if(LOOK.seed!==seed||!LOOK.map){const pf=profCur(),mine=new Set([...SK_ROLES.map(r=>prep.skins[r]),pf&&pf.skin]);let pool=Object.keys(SKINS).filter(id=>SKINS[id].gltf&&!SKINS[id].temp&&!mine.has(id));
    if(pool.length<SK_ROLES.length)return OPP_SKIN[p.role];   // 模型還沒載夠：先用固定的，下一次重建時再挑
    let s=seed;const rn=()=>(s=(s*1103515245+12345)&0x7fffffff)/0x7fffffff;for(let i=pool.length-1;i>0;i--){const j=Math.floor(rn()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
    LOOK.seed=seed;LOOK.map={};SK_ROLES.forEach((r,i)=>LOOK.map[r]=pool[i]);}
  return LOOK.map[p.role]||OPP_SKIN[p.role];}
const baseSkin=p=>p.team===WORLD.ME?prep.skins[p.role]:oppLook(p);
function altSkin(p){const used=new Set(SK_ROLES.flatMap(r=>[prep.skins[r],OPP_SKIN[r]]));
  const pool=BUILTIN.map(b=>b.id).filter(id=>!used.has(id)&&SKINS[id]&&SKINS[id].gltf);
  return pool.length?pool[(p.team*2+p.slot-4)%pool.length]:baseSkin(p);}
// 多人連線：每個位置的外觀照座位表（大家看到的都一樣）。座位有指定就用指定的，沒有就用那位球員的樣貌；還沒下載的伺服器角色先去下載
function netSkinId(p){if(!NET.on||WORLD.players.length!==NET.slots.length)return null;const s=NET.slots[WORLD.players.indexOf(p)];if(!s)return null;
  const id=s.skin||CHAR_SKIN[p.ch&&p.ch.id],k=id&&SKINS[id];if(+S.roster===0&&/^b-x-/.test(id||''))return null;/* 這台選了「內建」：不載別人指定的重模型 */if(k&&!k.gltf&&k.remote&&!k.busy&&!k.fail)loadRemote(id);return k&&k.gltf?id:null;}
export function skinOf(p){if(!p||p.noSkin)return null;const id=p.skinId||netSkinId(p)||(p.slot>=4?altSkin(p):baseSkin(p));return id&&SKINS[id]&&SKINS[id].gltf?SKINS[id]:null;}
// 讀內建角色：用網址開時直接抓檔；直接雙擊 index.html（file://）時瀏覽器不准抓檔，改讀同名的 .vrm.js（模型存成 base64 的腳本）
export function skinScript(b){return new Promise((ok,no)=>{window.__SKB=window.__SKB||{};if(window.__SKB[b.id])return ok();const s=document.createElement('script');s.src=b.url.replace(/\.vrm\.wasm$/,'.vrm.js');s.onload=()=>ok();s.onerror=()=>no(new Error('skin'));document.head.appendChild(s);});}
export async function skinBuf(b){if(location.protocol!=='file:'){try{const r=await fetch(b.url);if(r.ok)return await r.arrayBuffer();}catch(e){}}
  await skinScript(b);const d=window.__SKB[b.id];if(!d)throw 0;delete window.__SKB[b.id];return b64buf(d);}
export async function loadBuiltins(){const use=new Set([...Object.values(prep.skins||{}),...Object.values(OPP_SKIN)]),L=[...BUILTIN,...TEMP_SKINS].sort((a,b)=>use.has(b.id)-use.has(a.id));for(const b of L){if(window.__skinOnlyUsed&&!use.has(b.id))continue;try{const data=await skinBuf(b);const s=await parseSkin({id:b.id,name:b.name,data});s.builtin=1;s.credit=b.credit;if(b.flatHair)s.flatHair=1;if(b.temp)s.temp=1;/* 清單裡標了 flatHair 的角色：頭髮用自己的顏色、不算光不描邊（見 rig.js） */SKINS[b.id]=s;}catch(e){}
    // 場上用到的角色都載好就先換上，其他角色在背景慢慢載
    if(use.has(b.id)&&[...use].every(id=>SKINS[id])&&PRES.GLBSRC)rebuildRigs();}
  if(PRES.GLBSRC)rebuildRigs();if(!$('vSkin').hidden){skRender();skRig();}}
export async function loadSkins(){loadBuiltins();try{const all=await idbAll();for(const r of all){try{SKINS[r.id]=await parseSkin(r);}catch(e){SKINS[r.id]={id:r.id,name:r.name,gltf:null,miss:['讀不到檔案'],size:r.data.byteLength};}}}catch(e){}
  let ch=false;for(const r of SK_ROLES)if(prep.skins[r]&&!/^b-/.test(prep.skins[r])&&!SKINS[prep.skins[r]]){delete prep.skins[r];if(prep.skinPin)delete prep.skinPin[r];ch=true;}if(ch)savePrep();
  if(Object.keys(SKINS).length&&PRES.GLBSRC)rebuildRigs();}

// 伺服器上額外的角色（skins/extra/list.json，由 tools/stage-server.mjs 從 server-skins/ 產生）：檔案大，先只列名字，選用時才下載
export async function loadRemote(id){const s=SKINS[id];if(!s||!s.remote||s.gltf||s.busy)return;s.busy=1;if(!$('vSkin').hidden)skRender();
  try{const r=await fetch(s.remote);if(!r.ok)throw 0;const data=await r.arrayBuffer(),n=await parseSkin({id,name:s.name,data});n.builtin=1;n.credit=s.credit;SKINS[id]=n;}catch(e){s.busy=0;s.fail=1;}
  if(PRES.GLBSRC)rebuildRigs();if(!$('vSkin').hidden){skRender();skRig();}}
// 角色陣容切換（設定「角色陣容」，S.roster）：
//   新角色＝伺服器上有額外角色時，12 位球員和對手的樣貌整個換成它們（不夠就從頭再排），對手用我方預設陣容沒用到的那幾個；
//   內建＝用遊戲原本的角色（輕很多，電腦比較慢的人用這個）。多人連線時也是各自的電腦自己決定，不影響別人。
// 自己指定過外觀的位置不動。切換後馬上生效；新角色要下載，載完之前先顯示內建的。
let XIDS=[];const ORIG_CH={...CHAR_SKIN},ORIG_OPP={...OPP_SKIN};
export function applyRoster(quiet){const on=+S.roster!==0&&XIDS.length>0;Object.assign(CHAR_SKIN,ORIG_CH);Object.assign(OPP_SKIN,ORIG_OPP);
  if(on){let n=0;for(const r of SK_ROLES)for(const c of CHARS[r])CHAR_SKIN[c.id]=XIDS[n++%XIDS.length];[1,4,5,0].forEach((k,q)=>{OPP_SKIN[SK_ROLES[q]]=XIDS[k%XIDS.length];});}
  for(const r of SK_ROLES)if(!(prep.skinPin&&prep.skinPin[r])&&CHAR_SKIN[prep.chars[r]])prep.skins[r]=CHAR_SKIN[prep.chars[r]];
  for(const k in PV.thumbs)delete PV.thumbs[k];if(quiet)return;
  if(PRES.GLBSRC)rebuildRigs();if(on)(async()=>{for(const id of XIDS)await loadRemote(id);})();}
export async function loadExtras(){if(location.protocol==='file:')return;try{const r=await fetch('skins/extra/list.json');if(!r.ok)return;const L=await r.json();
    for(const x of L)if(!SKINS[x.id])SKINS[x.id]={id:x.id,name:x.name,credit:x.credit,gltf:null,remote:x.url,size:x.size,miss:[],builtin:1};
    XIDS=L.map(x=>x.id);applyRoster(true);
    const first=[...new Set([...Object.values(prep.skins||{}),...Object.values(OPP_SKIN)])].filter(id=>SKINS[id]&&SKINS[id].remote&&!(+S.roster===0&&/^b-x-/.test(id)));   // 選了「內建」就不預先下載額外的重模型
    for(const id of first)await loadRemote(id);
    if(+S.roster!==0)for(const id of XIDS)await loadRemote(id);
    if(!$('vSkin').hidden)skRender();}catch(e){}}

export function init_view_character_skins(){
loadSkins();loadExtras();
}
