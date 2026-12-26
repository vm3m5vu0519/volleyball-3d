// 角色模型（皮膚）登錄與載入
import { b64buf } from '../../core/base64.js';
import { $ } from '../../core/dom.js';
import { idbAll } from '../../core/idb.js';
import { CHARS } from '../../data/characters.js';
import { BUILTIN, CHAR_SKIN, OFF_COURT, OPP_SKIN, SK_ROLES, TEMP_SKINS } from '../../data/skins.js';
import { PV } from '../../ui/preview.js';
import { NET } from '../../net/session.js';
import { prep, savePrep, mateId, mateSkin } from '../../model/lineup.js';
import { S } from '../../model/settings.js';
import { PRES } from '../../sim/pres.js';
import { WORLD } from '../../sim/world.js';
import { skRender, skRig } from '../../ui/skinEditor.js';
import { rebuildRigs } from './rig.js';
import { parseSkin } from './vrm.js';
import { kitDress } from './dress.js';
import { jerseyDress, mouthOf } from './jersey.js';
import { TH } from '../renderer.js';
import { hairCut, tailDress } from './tails.js';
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
  if(LOOK.seed!==seed||!LOOK.map){const pf=profCur(),mine=new Set([...SK_ROLES.map(mateSkin),pf&&pf.skin]);let pool=Object.keys(SKINS).filter(id=>SKINS[id].gltf&&(!SKINS[id].temp||SKINS[id].opp)&&!OFF_COURT.includes(id)&&!mine.has(id));
    if(pool.length<SK_ROLES.length){LOOK.seed=seed;LOOK.map={...OPP_SKIN};return LOOK.map[p.role];}   // 模型還沒載夠：這一場就用固定的，不要打到一半換人
    let s=seed;const rn=()=>(s=(s*1103515245+12345)&0x7fffffff)/0x7fffffff;for(let i=pool.length-1;i>0;i--){const j=Math.floor(rn()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
    LOOK.seed=seed;LOOK.map={};SK_ROLES.forEach((r,i)=>LOOK.map[r]=pool[i]);}
  return LOOK.map[p.role]||OPP_SKIN[p.role];}
const baseSkin=p=>p.team===WORLD.ME?(!NET.on&&p.ch&&p.ch.id!==prep.chars[p.role]&&p.ch.id===mateId(p.role)?mateSkin(p.role):prep.skins[p.role]):oppLook(p);
function altSkin(p){const used=new Set(SK_ROLES.flatMap(r=>[prep.skins[r],mateSkin(r),!NET.on&&LOOK.map?LOOK.map[r]:OPP_SKIN[r]]));
  const pool=[...BUILTIN,...TEMP_SKINS.filter(b=>b.opp)].map(b=>b.id).filter(id=>!OFF_COURT.includes(id)&&!used.has(id)&&SKINS[id]&&SKINS[id].gltf);
  return pool.length?pool[(p.team*2+p.slot-4)%pool.length]:baseSkin(p);}
// 多人連線：每個位置的外觀照座位表（大家看到的都一樣）。座位有指定就用指定的，沒有就用那位球員的樣貌；還沒下載的伺服器角色先去下載
function netSkinId(p){if(!NET.on||WORLD.players.length!==NET.slots.length)return null;const s=NET.slots[WORLD.players.indexOf(p)];if(!s)return null;
  const id=s.skin||CHAR_SKIN[p.ch&&p.ch.id],k=id&&SKINS[id];if(+S.roster===0&&/^b-x-/.test(id||''))return null;/* 這台選了「內建」：不載別人指定的重模型 */if(k&&!k.gltf&&k.remote&&!k.busy&&!k.fail)loadRemote(id);return k&&k.gltf?id:null;}
export function skinOf(p){if(!p||p.noSkin)return null;const i0=p.skinId||netSkinId(p)||(p.slot>=4?altSkin(p):baseSkin(p)),id=FELL[i0]||i0;return id&&SKINS[id]&&SKINS[id].gltf?SKINS[id]:null;}
// 讀內建角色：用網址開時直接抓檔；直接雙擊 index.html（file://）時瀏覽器不准抓檔，改讀同名的 .vrm.js（模型存成 base64 的腳本）
export function skinScript(b){return new Promise((ok,no)=>{window.__SKB=window.__SKB||{};if(window.__SKB[b.id])return ok();const s=document.createElement('script');s.src=b.url.replace(/\.vrm\.wasm$/,'.vrm.js');s.onload=()=>ok();s.onerror=()=>no(new Error('skin'));document.head.appendChild(s);});}
export async function skinBuf(b){if(location.protocol!=='file:'){try{const r=await fetch(b.url);if(r.ok)return await r.arrayBuffer();}catch(e){}}
  await skinScript(b);const d=window.__SKB[b.id];if(!d)throw 0;delete window.__SKB[b.id];return b64buf(d);}
// 省面版的面（tools/chara/three/lod.mjs 產生，放在模型旁邊）：清單裡標了 lod 的角色才抓；沒有這個檔就照舊全程畫完整版
async function lodBuf(b){if(!b.lod||location.protocol==='file:')return null;try{const r=await fetch(b.url.replace(/\.vrm\.wasm$/,'.lod.wasm'));return r.ok?await r.arrayBuffer():null;}catch(e){return null;}}
// 有套件的角色（見 dress.js）：of＝用哪一個角色的模型檔（同一個檔只讀一次），wear＝{部件: 0 脫掉, 或另一個角色的代號}
const KITS={};
async function loadOne(b){const get=id=>{const e=TEMP_SKINS.find(x=>x.id===id)||BUILTIN.find(x=>x.id===id)||b;return KITS[e.id]||(KITS[e.id]=Promise.all([skinBuf(e),lodBuf(e)]).then(([data,lod])=>parseSkin({id:e.id,name:e.name,data,lod})));};
  if(!b.of&&!b.wear&&!TEMP_SKINS.includes(b))return parseSkin({id:b.id,name:b.name,data:await skinBuf(b)});
  const s={...await get(b.of||b.id),id:b.id,name:b.name};if(!s.gltf)return s;const w={};for(const k in b.wear||{})w[k]=b.wear[k]?(await get(b.wear[k])).gltf:0;s.gltf=kitDress(s.gltf,w);return s;}
// 有指定球員（ch）的模型：一開始就先登記，載好之前場上是素色人偶（髮色對），不會先閃出另一個人再換。
// 載不到才退回原本的對應（自己指定過外觀的位置不動）
const BASE_CH={...CHAR_SKIN};
const FELL={};   // 載不到的 → 退回誰
function dropChar(b,use){const f=BASE_CH[b.ch];FELL[b.id]=f;ORIG_CH[b.ch]=f;use.delete(b.id);use.add(f);if(CHAR_SKIN[b.ch]===b.id)CHAR_SKIN[b.ch]=f;for(const r of SK_ROLES)if(prep.skins[r]===b.id)prep.skins[r]=f;}
function wearChar(b){ORIG_CH[b.ch]=b.id;if(+S.roster!==0&&XIDS.length)return;CHAR_SKIN[b.ch]=b.id;for(const r of SK_ROLES)if(prep.chars[r]===b.ch&&!(prep.skinPin&&prep.skinPin[r]))prep.skins[r]=b.id;delete PV.thumbs[b.id];}
// 內建的範例角色：這個遊戲的畫面不做亮度轉換，貼圖照原色讀，才不會偏深偏橘。玩家自己上傳的不動（他看慣的樣子）
function plainTex(sc){sc.traverse(o=>{if(o.isMesh)for(const m of[].concat(o.material))for(const t of[m.map,m.emissiveMap])if(t&&t.encoding!==TH.LinearEncoding){t.encoding=TH.LinearEncoding;t.needsUpdate=true;}});}
export async function loadBuiltins(){for(const r of SK_ROLES)if(OFF_COURT.includes(prep.skins[r])&&!(prep.skinPin&&prep.skinPin[r])&&CHAR_SKIN[prep.chars[r]])prep.skins[r]=CHAR_SKIN[prep.chars[r]];   /* 以前存的預設是洋裝、便服的那幾位：換成現在的對應（自己指定過的不動） */
  for(const b of TEMP_SKINS)if(b.ch)wearChar(b);
  const pf=profCur(),use=new Set([pf&&(pf.skin||CHAR_SKIN[pf.look]),prep.skins[prep.role],...Object.values(prep.skins||{}),...SK_ROLES.map(mateSkin),...Object.values(OPP_SKIN)].filter(id=>[...BUILTIN,...TEMP_SKINS].some(b=>b.id===id))),Q=[...use],rank=b=>{const i=Q.indexOf(b.id);return i<0?99:i;},L=[...BUILTIN,...TEMP_SKINS].sort((a,b)=>rank(a)-rank(b));   // 自己先載，再來是隊友、對手，其他的最後
  let up=0;for(const b of L){if(window.__skinOnlyUsed&&!use.has(b.id))continue;try{const s=await loadOne(b);s.builtin=1;s.credit=b.credit;if(b.flatHair)s.flatHair=1;if(b.tall)s.tall=b.tall;if(b.temp)s.temp=1;if(b.opp)s.opp=1;for(const k of['hair','eye','acc','iris','ahoge','cap','smile','jersey','mouth'])if(b[k]!=null)s[k]=b[k];if(!b.of&&!TEMP_SKINS.includes(b)&&s.gltf){plainTex(s.gltf.scene);s.plain=1;if(!s.mouth){const L=[];s.gltf.scene.traverse(o=>{if(o.isMesh&&o.geometry.index)L.push(o);});s.mouth=mouthOf(L);}}if(b.cut&&s.gltf)s.gltf=hairCut(s.gltf,...b.cut);if(b.jersey&&s.gltf)s.gltf=jerseyDress(s.gltf,b);if(b.tails&&s.gltf)s.gltf=tailDress(s.gltf,b.tails);/* 清單裡標了 flatHair 的角色：頭髮用自己的顏色、不算光不描邊（見 rig.js） */if(!s.gltf)throw 0;SKINS[b.id]=s;}catch(e){if(b.ch)dropChar(b,use);else use.delete(b.id);}
    // 場上用到的角色都載好就先換上，其他角色在背景慢慢載
    if(!up&&[...use].every(id=>SKINS[id])&&PRES.GLBSRC){up=1;rebuildRigs();}}
  if(PRES.GLBSRC)rebuildRigs();if(!$('vSkin').hidden){skRender();skRig();}}
export async function loadSkins(){loadBuiltins();try{const all=await idbAll();for(const r of all){try{SKINS[r.id]=await parseSkin(r);}catch(e){SKINS[r.id]={id:r.id,name:r.name,gltf:null,miss:['讀不到檔案'],size:r.data.byteLength};}}}catch(e){}
  let ch=false;for(const r of SK_ROLES)if(prep.skins[r]&&!/^b-/.test(prep.skins[r])&&!SKINS[prep.skins[r]]){delete prep.skins[r];if(prep.skinPin)delete prep.skinPin[r];ch=true;}if(ch)savePrep();
  if(Object.keys(SKINS).length&&PRES.GLBSRC)rebuildRigs();}

// 額外角色染髮（list.json 的 dye＝[暗部, 亮部]）：頭髮貼圖換成照明暗重畫的一份，原檔不動；跟別的部位共用同一張貼圖時只有頭髮換
function hairDye(sc,[a,b,gold]){const A=new TH.Color(a),B=new TH.Color(b),done=new Map();
  const dye=t=>{if(!t||!t.image)return t;if(done.has(t))return done.get(t);const im=t.image,w=im.width,h=im.height,c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);const d=x.getImageData(0,0,w,h),p=d.data,H=new Uint32Array(256);let n=0;
    const L=i=>(p[i]*.3+p[i+1]*.59+p[i+2]*.11)|0;for(let i=0;i<p.length;i+=16)if(p[i+3]>40){H[L(i)]++;n++;}let lo=0,hi=255,s=0;for(let i=0;i<256;i++){s+=H[i];if(s<n*.04)lo=i;if(s<n*.96)hi=i;}hi=Math.max(hi,lo+24);
    for(let i=0;i<p.length;i+=4){const r=p[i],g=p[i+1],u=p[i+2];if(gold&&g>u*1.25&&g>r*.56&&r>g*.95&&r-u>r*.32)continue;   // 頭髮貼圖裡的金色髮飾留著
      const k=Math.pow(Math.max(0,Math.min(1,(L(i)-lo)/(hi-lo))),.55);p[i]=255*(A.r+(B.r-A.r)*k);p[i+1]=255*(A.g+(B.g-A.g)*k);p[i+2]=255*(A.b+(B.b-A.b)*k);}
    x.putImageData(d,0,0);const q=t.clone();q.image=c;q.needsUpdate=true;done.set(t,q);return q;};
  sc.traverse(o=>{if(!o.isMesh)return;const f=m=>{if(!/hair_(back|bangs)|_HAIR/i.test(m.name))return m;const q=m.clone();q.name=m.name;q.map=dye(m.map);if(q.emissiveMap)q.emissiveMap=dye(m.emissiveMap);if(q.uniforms)for(const k of['map','shadeTexture','_MainTex','_ShadeTexture'])if(q.uniforms[k]&&q.uniforms[k].value&&q.uniforms[k].value.image)q.uniforms[k].value=dye(q.uniforms[k].value);return q;};o.material=Array.isArray(o.material)?o.material.map(f):f(o.material);});}
// 伺服器上額外的角色（skins/extra/list.json，由 tools/stage-server.mjs 從 server-skins/ 產生）：檔案大，先只列名字，選用時才下載
export async function loadRemote(id){const s=SKINS[id];if(!s||!s.remote||s.gltf||s.busy)return;s.busy=1;if(!$('vSkin').hidden)skRender();
  try{const r=await fetch(s.remote);if(!r.ok)throw 0;const data=await r.arrayBuffer(),n=await parseSkin({id,name:s.name,data});if(s.plain&&n.gltf)plainTex(n.gltf.scene);if(s.dye&&n.gltf){hairDye(n.gltf.scene,s.dye);n.hair=['#ffffff','#ffffff'];}n.builtin=1;n.credit=s.credit;SKINS[id]=n;}catch(e){s.busy=0;s.fail=1;}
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
    for(const x of L)if(!SKINS[x.id])SKINS[x.id]={id:x.id,name:x.name,credit:x.credit,gltf:null,remote:x.url,size:x.size,miss:[],builtin:1,dye:x.dye,plain:x.plain};
    XIDS=L.filter(x=>!x.pick).map(x=>x.id);   // pick＝只在外觀清單裡可以選，不拿去換掉整隊
    applyRoster(true);
    const first=[...new Set([...Object.values(prep.skins||{}),...Object.values(OPP_SKIN)])].filter(id=>SKINS[id]&&SKINS[id].remote&&!(+S.roster===0&&/^b-x-/.test(id)));   // 選了「內建」就不預先下載額外的重模型
    for(const id of first)await loadRemote(id);
    if(+S.roster!==0)for(const id of XIDS)await loadRemote(id);
    if(!$('vSkin').hidden)skRender();}catch(e){}}

export function init_view_character_skins(){
loadSkins();loadExtras();
}
