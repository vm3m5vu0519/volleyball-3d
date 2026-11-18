// 賽前準備：選的位置、每個位置的角色、角色外觀（存在 fb-prep）
import { load, store } from '../core/storage.js';
import { CHARS } from '../data/characters.js';
import { PLAYABLE, ROLES } from '../data/roles.js';
import { CHAR_SKIN, SKIN_DEFAULT } from '../data/skins.js';
export let prep;

export function savePrep(){store('fb-prep',prep);}
export const charOf=(r,id)=>CHARS[r].find(c=>c.id===id)||CHARS[r][0];

export function init_model_lineup(){
prep=Object.assign({side:0,role:'oh',chars:{}},load('fb-prep',{}));
ROLES.forEach(r=>{if(!prep.chars[r]||!CHARS[r].some(c=>c.id===prep.chars[r]))prep.chars[r]=CHARS[r][0].id;});if(!PLAYABLE.includes(prep.role))prep.role='oh';
}

export function init_model_lineup_2(){
if(!prep.skins)prep.skins={};
if((prep.skinInit|0)<3){prep.skins=Object.assign({},SKIN_DEFAULT);prep.skinInit=3;savePrep();}
}

export function init_model_lineup_3(){
if((prep.skinInit|0)<4){ROLES.forEach(r=>{const s=CHAR_SKIN[prep.chars[r]];if(s)prep.skins[r]=s;});prep.skinInit=4;savePrep();}
}
