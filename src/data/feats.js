// 場上解鎖（2026-11-30，暫時版）：這一場比賽裡累積做到某件事，就解鎖一個平常沒有的東西；用一次就沒了，要再達成條件才能再拿
//   使用者：「我這場接了 5 個完美一傳，可能會觸發什麼條件讓我特別強，或者跟隊友連動出新招，或者下次發球多一個天花板發球的選項，然後一樣有互相克制」
//   這裡只有定義（條件、名字、說明文字）。計數和解鎖在 sim/feats/state.js，對球場計算的影響全部在 sim/feats/effects.js
//   欄位：ev 算哪一種事件（pass 完美一傳、set 完美舉球、blk 攔到球）、need 要幾次、name 解鎖的東西、cond 條件的名字、get 效果、counter 怎麼剋它
export const FEATS=[
  {id:'sky',ev:'pass',need:4,name:'天花板發球',cond:'完美一傳',col:'#7ad7ff',get:'下次發球多一個「天花板」：打到快碰天花板再垂直掉下來，很難接到位',counter:'讓接球能力高、練了「一傳」專精的人去接'},
  {id:'link',ev:'set',need:8,name:'超快攻連動',cond:'完美舉球',col:'#ffd23f',get:'下一次舉球變成超快攻：攻手扣得更快，對方攔網手來不及壓',counter:'攔網判讀高的人（「攔網判讀」專精、特質「讀心」）照樣攔得住'},
  {id:'lock',ev:'blk',need:2,name:'鎖死',cond:'攔到球',col:'#c89bff',get:'鎖住剛被你攔到的那位攻手：他下一次扣球變慢、變輕',counter:'被鎖的人改吊球就解開；或者換別人打，過幾分自己會解開'}];
export const FEAT={};for(const f of FEATS)FEAT[f.id]=f;
