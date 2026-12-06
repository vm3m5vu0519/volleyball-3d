// 劇情的進度和自訂劇本（存在瀏覽器）：v3d-story＝看過哪些場景、選過的旗標；v3d-story-custom＝劇情編輯器改過的場景（同一個網址下遊戲會讀到）
import { load, store } from '../core/storage.js';
import { STORY, storyParse } from '../data/story.js';
export const STP=load('v3d-story',{seen:{},flags:{},off:false})||{seen:{},flags:{},off:false};
if(!STP.joined)STP.joined={};if(!STP.seen)STP.seen={};if(!STP.flags)STP.flags={};
export const saveSP=()=>store('v3d-story',STP);
export const storyCustom=()=>load('v3d-story-custom',{})||{};
export function storyText(id){const c=storyCustom();return typeof c[id]==='string'&&c[id].trim()?c[id]:STORY[id]||'';}
export function storySteps(id){return storyParse(storyText(id));}
export const storyHas=id=>!!storyText(id).trim();
// 一行的條件成不成立：'flag'＝有這個旗標；'!flag'＝沒有
export const storyCond=(c,extra)=>{if(!c)return true;const neg=c[0]==='!',k=neg?c.slice(1):c,v=!!((extra&&extra[k])||STP.flags[k]);return neg?!v:v;};
