// 大廳立繪清單（暫時版，2026-12-05；使用者看過說可以才算正式）。每位角色的圖檔、臉的位置、台詞、授權寫在 data/chars/<代號>.js，這裡組成一張表。圖載不到的角色不會出現。
//   id 立繪代號　ch 場上角色（data/characters.js 的 id）　no 背號　pos 位置名稱　color 強調色　quote 一句台詞　url／w／h 圖檔和寬高　face 臉的位置　expr 表情圖集　credit 來源和授權
import { CHAR_LIST, mapId } from './chars/index.js';
import { ROLE } from './roles.js';

export const LOBBY_ART=CHAR_LIST.map(c=>({id:c.id,ch:c.ch,name:c.name,en:c.en,no:c.no,pos:ROLE[c.role].name,color:c.color,quote:c.quote,url:c.art.url,w:c.art.w,h:c.art.h,face:c.art.face,expr:c.art.expr,credit:c.art.credit}));
export const artById=id=>LOBBY_ART.find(a=>a.id===id)||null;
export const artOfChar=ch=>LOBBY_ART.find(a=>a.ch===ch)||null;
// 頭像用：把立繪的臉部框當背景圖的樣式字串。r＝元素的高÷寬，k＝放大倍率（越大臉越大）
export const artFaceCss=(a,r=1,k=1)=>{const b=a.face[2]*a.h/k,l=a.face[0]*a.w-b/2,t=a.face[1]*a.h-b*r*.42;
  return `background-image:url(${a.url});background-size:${(a.w/b*100).toFixed(1)}% auto;background-position:${(l/(a.w-b)*100).toFixed(1)}% ${(t/(a.h-r*b)*100).toFixed(1)}%;background-repeat:no-repeat`;};
// Q 版小人的圖（暫時版）：跟立繪同一個資料夾底下的 chibi/<代號>.webp，透明底
export const chibiUrl=a=>a.url.replace('/art/','/art/chibi/');
// 主選單點角色時輪流說的話（暫時版，照各人的設定寫）
export const ART_LINES=mapId('poke');
