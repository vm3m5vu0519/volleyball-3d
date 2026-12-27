// 「我的球隊」外觀分頁：名字、慣用手、長相、3D 模型、備份、扣球特效
import { $ } from '../../core/dom.js';
import { CHARS } from '../../data/characters.js';
import { artFaceCss, artOfChar } from '../../data/lobbyArt.js';
import { ROLES } from '../../data/roles.js';
import { PROF, findChar } from '../../model/profile.js';
import { fxEdHTML, fxEdStart } from './fxEdit.js';
import { acc, esc } from './state.js';
import { SKINS } from '../../view/character/skins.js';

// 外觀分頁：名字、慣用手、長相、3D 模型、備份
export function renderLook(pf){const ed=$('pfEdit');
  const lk=findChar(pf.look),lkA=artOfChar(lk.id),faces=ROLES.flatMap(r=>CHARS[r]).map(c=>{const a=artOfChar(c.id);return`<button class="lkF" data-look="${c.id}" aria-pressed="${c.id===lk.id}" title="${esc(c.name)}（${c.type}）" style="--rc:${a?a.color:c.hair}"><i style="${a?artFaceCss(a,1,.85):''}"></i><b>${esc(c.name)}</b></button>`;}).join('');
  const sk=Object.keys(SKINS).filter(id=>SKINS[id].gltf||SKINS[id].remote).map(id=>`<option value="${id}" ${id===pf.skin?'selected':''}>${esc(SKINS[id].name)}</option>`).join('');
  ed.innerHTML=`<div class="lkTop" style="--rc:${lkA?lkA.color:'var(--mc)'}">${lkA?`<i class="lkArt" style="background-image:url(${lkA.url})"></i>`:''}<div class="lkId"><label>名字<input id="pfName" maxlength="12" value="${esc(pf.name)}"></label>
    <div class="idR" title="左手：扣球側旋方向相反、對方攔網容易看錯邊、打右攻比較順手">慣用手<span class="pfHand"><button class="pill" data-hand="R" aria-pressed="${pf.hand!=='L'}">右手</button><button class="pill" data-hand="L" aria-pressed="${pf.hand==='L'}">左手</button></span></div></div></div>
    <div class="lkFs" role="group" aria-label="選長相">${faces}</div>
    ${acc('file','3D 模型和存檔',PROF.saveErr?'⚠ 沒有存成功':`打過 ${pf.games|0} 場`,`<label class="lkM">3D 模型<select id="pfSkin"><option value="">跟著長相</option>${sk}</select></label>
    <div class="idB"><button class="tb" id="pfExp" title="把三個角色欄位存成一個檔案">備份成檔案</button><button class="tb" id="pfImp" title="從備份檔還原（會蓋掉現在的三個欄位）">從備份還原</button><button class="tb" id="pfDel">刪除這個角色</button></div><input type="file" id="pfImpF" accept=".json,application/json" hidden>`)}
    <p class="pfSave${PROF.saveErr?' err':''}">${PROF.saveErr?'⚠ 沒有存成功：瀏覽器不讓網頁存資料（無痕視窗或空間滿了）。請按「備份成檔案」自己留一份。':'✔ 自動存檔'+(PROF.savedAt?'（'+new Date(PROF.savedAt).toLocaleTimeString()+'）':'')}</p>`;
  if($('pfFx')){$('pfFx').innerHTML=fxEdHTML(pf,'me');fxEdStart();}}
