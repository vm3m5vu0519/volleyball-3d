// 場上解鎖（2026-11-30，暫時版）：這一場比賽裡累積做到某件事，就解鎖一個平常沒有的東西；用一次就沒了，要再達成條件才能再拿
//   使用者：「我這場接了 5 個完美一傳，可能會觸發什麼條件讓我特別強，或者跟隊友連動出新招，或者下次發球多一個天花板發球的選項，然後一樣有互相克制」
//   使用者（第二輪）：「條件要看每個位子給予不同的效果」→ 同一個條件，不同位置拿到不同的東西（roles：哪個位置、要幾次）
//   這裡只有定義（條件、名字、說明文字）。計數和解鎖在 sim/feats/state.js，對球場計算的影響全部在 sim/feats/effects.js
//   欄位：ev 算哪一種事件（pass 完美一傳、set 完美舉球、blk 攔到球、kill 扣球得分）、roles 哪些位置拿得到：要幾次、name 解鎖的東西、get 效果、counter 怎麼剋它
//         mark＝解鎖當下直接掛在剛被攔到的攻手身上（不用自己再用一次），warn＝被掛的人看到的提示
export const FEAT_EV={pass:'完美一傳',set:'完美舉球',blk:'攔到球',kill:'扣球得分'};
export const FEAT_ROLE={oh:'主攻',op:'對角',mb:'中間',set:'舉球'};
export const FEATS=[
  {id:'sky',ev:'pass',roles:{oh:4,op:4,mb:4},name:'天花板發球',col:'#7ad7ff',get:'下次發球多一個「天花板」：打到快碰天花板再垂直掉下來，很難接到位',counter:'讓接球能力高、練了「一傳」專精的人去接'},
  {id:'dump',ev:'pass',roles:{set:2},name:'二次進攻',col:'#ff9ad5',get:'下一次吊球（第二球直接吊過去）對方防守來不及反應',counter:'對方前排有攔網判讀高的人就騙不到'},
  {id:'link',ev:'set',roles:{set:8},name:'超快攻連動',col:'#ffd23f',get:'下一次舉球變成超快攻：攻手扣得更快，對方攔網手來不及壓',counter:'攔網判讀高的人（「攔網判讀」專精、特質「讀心」）照樣攔得住'},
  {id:'lock',ev:'blk',roles:{mb:2},mark:1,name:'鎖死',col:'#c89bff',get:'鎖住剛被你攔到的那位攻手：他下一次扣球變慢、變輕',counter:'被鎖的人改吊球就解開；或者換別人打，過幾分自己會解開',warn:'你被鎖死：吊球可以解開'},
  {id:'seen',ev:'blk',roles:{oh:1,op:1,set:1},mark:1,name:'看穿',col:'#8fe3c0',get:'看穿剛被你攔到的那位攻手：他下一次扣球，你們全隊馬上起步、比較好接',counter:'被看穿的人改吊球就解開；或者換別人打，過幾分自己會解開',warn:'你被看穿：吊球可以解開'},
  {id:'brk',ev:'kill',roles:{oh:4},name:'破牆',col:'#ff4f6a',get:'下一次扣球撞開攔網：攔網的手擋不住',counter:'不要攔，退後防守：沒被攔網碰到的破牆球比較好接'},
  {id:'edge',ev:'kill',roles:{op:4},name:'死角',col:'#ffb020',get:'下一次扣球更快，對方防守晚一拍才起步',counter:'對方有接球能力高、練了「防重扣」專精的人，就幾乎不會晚'},
  {id:'press',ev:'kill',roles:{mb:3},name:'壓迫',col:'#b0c8ff',get:'對方下一次舉球會舉歪',counter:'舉球能力高、練了「舉球精準」專精的舉球員不太受影響'}];
export const FEAT={};for(const f of FEATS)FEAT[f.id]=f;
// 這個位置拿得到哪幾項（沒有位置的球員當主攻）
export const featsOf=role=>FEATS.filter(f=>f.roles[role]||(!FEAT_ROLE[role]&&f.roles.oh));
export const featNeed=(f,role)=>f.roles[role]||(!FEAT_ROLE[role]&&f.roles.oh)||0;
