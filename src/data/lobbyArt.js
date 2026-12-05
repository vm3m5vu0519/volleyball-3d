// 大廳立繪清單（暫時版，2026-12-05；使用者看過說可以才算正式）。純資料。
// 加一位角色＝在這裡加一筆、放一張去背好的圖（tools/chara/cutout.py 產生）。圖載不到的角色不會出現。
//   id：跟 tools/chara/looks.mjs 的設定卡同一個代號　no：背號　pos：位置　color：強調色（名牌和背後色塊用）
//   quote：一句台詞（照設定卡的人設寫）　url：圖檔（外部檔，暫時分類 skins/_temp/art/）　w、h：圖的寬高（排版用）
//   credit：怎麼來的、什麼授權（同一段也寫在 src/shell.html 主選單下方的授權說明）
export const LOBBY_ART=[
  {id:'haru',name:'晴',en:'HARU',no:5,pos:'主攻手',color:'#ff7a1a',quote:'最後一分？交給我，越關鍵我越想打。',
    url:'skins/_temp/art/haru.webp',w:651,h:1600,credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
];
