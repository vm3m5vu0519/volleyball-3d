// 賽前準備：選的位置、每個位置的角色、角色外觀（存在 fb-prep）
import { load, store } from '../core/storage.js';
import { CHARS } from '../data/characters.js';
import { PLAYABLE, ROLES } from '../data/roles.js';
import { CHAR_SKIN, SKIN_DEFAULT } from '../data/skins.js';
import { profCur } from './profile.js';
export let prep;

export function savePrep(){store('fb-prep',prep);}
export const charOf=(r,id)=>CHARS[r].find(c=>c.id===id)||CHARS[r][0];

// 這個位置實際上場的隊友：自己的角色檔案就是這個人（或長得一樣）時，換成同位置的下一位，同隊才不會有兩個一樣的人。
//   只在這裡換，不改存檔；玩家自己點選過的隊友（prep.pick）、自己指定的外觀（prep.skinPin）照他的
export function mateId(r){const id=prep.chars[r],pf=profCur();if(!pf||r===prep.role||prep.pick&&prep.pick[r])return id;
  const pin=prep.skinPin&&prep.skinPin[r],my=pf.skin||CHAR_SKIN[pf.look],dup=c=>c===pf.look||!pin&&!!my&&CHAR_SKIN[c]===my,L=CHARS[r],i=L.findIndex(c=>c.id===id);
  for(let k=0;k<L.length;k++){const c=L[(i+k)%L.length].id;if(!dup(c))return c;}return id;}
export const teamChars=()=>Object.fromEntries(ROLES.map(r=>[r,mateId(r)]));
export const mateSkin=r=>{const id=mateId(r);return id===prep.chars[r]||prep.skinPin&&prep.skinPin[r]?prep.skins[r]:CHAR_SKIN[id];};

// 第一次進來（沒有存檔）的陣容：晴、嵐、澪已經有自己的 3D 模型，先讓他們上場
const NEW_CHAR={oh:'oh1',mb:'mb3',op:'op1',set:'s1'};
export function init_model_lineup(){
prep=Object.assign({side:0,role:'oh',chars:{}},load('fb-prep',{}));
ROLES.forEach(r=>{if(!prep.chars[r]||!CHARS[r].some(c=>c.id===prep.chars[r]))prep.chars[r]=NEW_CHAR[r]||CHARS[r][0].id;});if(!PLAYABLE.includes(prep.role))prep.role='oh';
}

export function init_model_lineup_2(){
if(!prep.skins)prep.skins={};
if((prep.skinInit|0)<3){prep.skins=Object.assign({},SKIN_DEFAULT);prep.skinInit=3;savePrep();}
}

export function init_model_lineup_3(){
if((prep.skinInit|0)<4){ROLES.forEach(r=>{const s=CHAR_SKIN[prep.chars[r]];if(s)prep.skins[r]=s;});prep.skinInit=4;savePrep();}
}
