// 大招演出（cut-in）的資料：主動技能發動時，一條斜色帶帶著角色特寫和技能名稱閃過畫面
// 遊戲和角色工作室的「繪圖工坊」共用。工坊改的內容存在瀏覽器 v3d-cutin（同一個網址下遊戲會讀到），也可以匯出成檔案。
//   style：slash＝斜切色帶、burst＝放射線；dur＝秒數；tag＝技能名稱上面的小字；col2＝第二個顏色（不填就用技能的顏色）
export const CUTIN_STYLES=[['slash','斜切色帶'],['burst','放射集中線']];
export const CUTIN_DEF={style:'slash',dur:1.25,col2:'#ffffff',tag:'SKILL'};
export const CUTINS={
  power:{tag:'FULL POWER',style:'burst'},
  precise:{tag:'PIN POINT'},
};
// 合併：預設 ← 內建的技能設定 ← 工坊改的設定
export function cutinOf(id,custom){return Object.assign({},CUTIN_DEF,CUTINS[id]||{},(custom&&custom[id])||{});}
