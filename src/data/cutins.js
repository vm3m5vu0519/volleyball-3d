// 大招演出（cut-in）的資料：主動技能發動時，一條斜色帶帶著角色特寫和技能名稱閃過畫面
// 遊戲和角色工作室的「繪圖工坊」共用。工坊改的內容存在瀏覽器 v3d-cutin（同一個網址下遊戲會讀到），也可以匯出成檔案。
//   style：slash＝斜切色帶、burst＝放射線；dur＝秒數；tag＝技能名稱上面的小字；col2＝第二個顏色（不填就用技能的顏色）
//   art＝特寫用誰的立繪：'auto'（預設）＝發動的那位角色自己的立繪（data/lobbyArt.js 的 ch 對應）；填立繪代號＝固定用那一張；空字串＝不用立繪。
//   沒有立繪或圖載不到時，用比賽當下拍的 3D 特寫。暫時版（2026-12-06）。
import { TSK } from './skilltree.js';
export const CUTIN_STYLES=[['slash','斜切色帶'],['burst','放射集中線']];
export const CUTIN_DEF={art:'auto',style:'slash',dur:1.25,col2:'#ffffff',tag:'SKILL'};
//   CUTINS：個別招式要特別的樣子才寫（代號→設定）；沒寫的照招式分支（CUTIN_BR）
export const CUTINS={};
const CUTIN_BR={atk:{tag:'ATTACK',style:'burst'},def:{tag:'RECEIVE'},blk:{tag:'BLOCK',style:'burst'},set:{tag:'TOSS'},cnt:{tag:'COUNTER'}};
// 合併：預設 ← 內建的技能設定 ← 工坊改的設定
export function cutinOf(id,custom){return Object.assign({},CUTIN_DEF,CUTIN_BR[(TSK.find(s=>s.id===id)||{}).br]||{},CUTINS[id]||{},(custom&&custom[id])||{});}
