// 展示台：一次看一個人（自己或隊友），大舞台上換外觀；培養、技能卡、戰術從這裡進去
//   2026-11-30 使用者：「我如果要專心培養一個角色我就要有個角色的展示台，我可以換角色外觀，隊友也一樣」
//   外觀存的地方跟以前一樣：自己＝角色檔案的 skin；隊友＝prep.skins[位置]（prep.skinPin 表示自己指定過）
import { $ } from '../core/dom.js';
import { CHARS } from '../data/characters.js';
import { ROLE } from '../data/roles.js';
import { CHAR_SKIN } from '../data/skins.js';
import { prep, savePrep } from '../model/lineup.js';
import { profCur, profSave } from '../model/profile.js';
import { MATCH } from '../sim/modes/config.js';
import { rebuildRigs } from '../view/character/rig.js';
import { SKINS, loadRemote } from '../view/character/skins.js';
import { slotsHTML } from './prep.js';
import { PV, pvShow } from './preview.js';
import { mateChar, openProfile } from './profile.js';
import { show } from './screens.js';

export const SG={role:null,busy:false};
const isMe=r=>r===prep.role&&!!profCur();
// 可以選的外觀：第一個是「預設」（跟著角色類型），後面是所有模型（伺服器上的選了才下載）
const skinList=()=>['',...Object.keys(SKINS).filter(id=>SKINS[id].gltf||SKINS[id].remote)];
const curSkin=r=>{const pf=profCur();if(isMe(r))return pf.skin&&SKINS[pf.skin]?pf.skin:'';return prep.skinPin&&prep.skinPin[r]&&SKINS[prep.skins[r]]?prep.skins[r]:'';};
async function setSkin(r,id){const pf=profCur();
  if(isMe(r)){pf.skin=id;profSave();}
  else{prep.skinPin=prep.skinPin||{};if(id){prep.skinPin[r]=1;prep.skins[r]=id;}else{delete prep.skinPin[r];const c=CHAR_SKIN[prep.chars[r]];if(c)prep.skins[r]=c;}savePrep();}
  if(id&&SKINS[id]&&!SKINS[id].gltf){SG.busy=true;renderStage();try{await loadRemote(id);}catch(e){}SG.busy=false;}
  rebuildRigs();renderStage();}
export function renderStage(){const r=SG.role=SG.role||prep.role,pf=profCur(),me=isMe(r);
  $('sHold').prepend($('pvBox'));
  const who=$('sWho');who.innerHTML=slotsHTML(r,false);who.querySelectorAll('.slot').forEach(b=>b.onclick=()=>{SG.role=b.dataset.v;renderStage();});
  const L=skinList(),cur=curSkin(r),i=Math.max(0,L.indexOf(cur));
  $('sSkin').textContent=SG.busy?'下載中…':cur?SKINS[cur].name:'預設';$('sSkinN').textContent=`${i+1}/${L.length}`;
  const step=d=>{if(SG.busy)return;const n=skinList();setSkin(SG.role,n[(Math.max(0,n.indexOf(curSkin(SG.role)))+d+n.length)%n.length]);};
  $('sPrev').onclick=()=>step(-1);$('sNext').onclick=()=>step(1);
  // 隊友：三種類型選一種；自己：沒有這一列
  $('sType').innerHTML=me?'':CHARS[r].map(c=>`<button class="stTy" data-v="${c.id}" aria-pressed="${c.id===prep.chars[r]}"><b>${c.type}</b><small>${c.note}</small></button>`).join('');
  $('sType').querySelectorAll('.stTy').forEach(b=>b.onclick=()=>{mateChar(r,b.dataset.v);rebuildRigs();renderStage();});
  const A=me?[['能力・專精','me'],['技能卡','cards'],['特效','fx'],['戰術','tac']]:[['培養','st'],['打法','ps'],['技能','sk'],['特效','fx']];
  $('sActs').innerHTML=A.map(([t,k])=>`<button class="tb" data-k="${k}">${t} ▶</button>`).join('')+(me||!pf?'':`<button class="tb wide" data-k="take">改成我來打${ROLE[r].name}</button>`);
  $('sActs').querySelectorAll('.tb').forEach(b=>b.onclick=()=>{const k=b.dataset.k;
    if(k==='take'){prep.role=r;savePrep();PV.role=null;renderStage();return;}
    if(me)openProfile({tab:k==='fx'?'me':k});else openProfile({tab:'team',mate:r,mtab:k});});
  pvShow(r,me?'__me':prep.chars[r]);}

export function init_ui_stage(){
$('sPlay').onclick=()=>{if(MATCH.mode!=='tour')MATCH.mode='free';show('vPrep');};
document.addEventListener('keydown',e=>{if($('vStage').hidden||e.target.closest('input,select,textarea'))return;if(e.key==='ArrowLeft')$('sPrev').click();else if(e.key==='ArrowRight')$('sNext').click();});
}
