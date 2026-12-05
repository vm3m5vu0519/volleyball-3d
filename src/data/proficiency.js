// 熟練度：做什麼動作就漲什麼（取代升級加點），見 docs/tournament-design.md §1.2
//   六條熟練度對應六項能力；每條 0～PF_MAXL 級，能力＝PF_BASE＋級數×PF_STEP（內部起始 5、最高 10；畫面上顯示 50、100，見 st100）
//   一場比賽每條最多漲 PF_CAP 級（防刷）；需要的經驗值隨級數增加（前面快、後面慢）
export const PK=['pow','jmp','spd','rcv','set','blk'];
export const PK_N={pow:'扣球',jmp:'彈跳',spd:'移動',rcv:'接球',set:'舉球',blk:'攔網'};
export const PK_HOW={pow:'扣球、吊球、發球（得分加倍）',jmp:'起跳扣球、攔網、跳發',spd:'跑動、飛撲',rcv:'一傳、防守（品質越好越多）',set:'舉球（好球、助攻加倍）',blk:'攔網起跳、攔網得分'};
// 能力顯示（2026-12-05，暫時版）：內部數值還是 3～10 這把尺（公式、存檔、連線都沒動），畫面上一律 ×10 顯示成 0～100
//   5.3 → 53、10 → 100；超過 10 的（王牌、特質）照算超過 100。加成也用它：+0.1 → +1、配 1 點 → +10
export const st100=v=>Math.round(v*10);
export const PF_BASE=5,PF_MAXL=50,PF_STEP=.1,PF_CAP=3;
export const pfNeed=L=>40+L*6;
// 賽後把比賽中累積的動作分數（p.pfx）和比賽數據（p.ms）換算成經驗值
//   PF_EV：比賽中直接累積（sim 的 pfx()）；PF_MS：用賽後數據加成（得分類）
export const PF_MS={pow:{kill:6,ace:4},set:{ast:4},blk:{blk:12,bj:3},jmp:{bj:1}};
export const PF_WIN=1.15;   // 贏球每條 ×1.15
export const PF_SCALE=1;    // 全部經驗值的倍率（調成長速度用）

// 自訂角色（2026-11-28 使用者：要能做出自己的角色，一開始有點數可以自己點屬性、選左右撇子）
//   能力＝PF_BASE0＋自己配的點數（每項最多 PF_AMAX，一共 PF_PTS 點，隨時可以重配）＋熟練度（級數×PF_STEP），最高 PF_STMAX
export const PF_BASE0=3,PF_PTS=18,PF_AMAX=6,PF_STMAX=10;
// 卡片熟練度：常用的卡會升級（1～5 級）。帶上場一場 +CARD_EQ，主動卡每發動一次 +CARD_USE（一場最多 +CARD_CAP）
//   效果倍率：1 級 85%、3 級 100%、5 級 115%（連線、電腦一律當 3 級）
export const CARD_NEED=[0,4,12,28,56],CARD_EQ=1,CARD_USE=2,CARD_CAP=9;
export const cardLv=n=>{let l=1;for(let i=1;i<CARD_NEED.length;i++)if((n|0)>=CARD_NEED[i])l=i+1;return l;};
export const cardK=l=>.85+.075*(Math.max(1,Math.min(5,l|0||3))-1);
// 隊友編成：每位電腦隊友在角色模板的能力上再加 MATE_PTS 點（每項最多 +MATE_MAX），可以指定主動技能和王牌特質
export const MATE_PTS=4,MATE_MAX=3;
// 隊友培養（2026-11-29 使用者：要能培養自己的隊友）：隊友跟著你打比賽會累積經驗升級（0～MATE_MAXL 級）
//   每升 1 級多 1 點可以配；每 2 級技能等級 +1（原本固定 3 級）。一場的經驗＝MATE_XP.base＋他這場的表現，最多 MATE_XPCAP，贏球 ×PF_WIN
export const MATE_MAXL=10,mateNeed=L=>30+L*15,MATE_XP={base:10,kill:3,blk:4,ace:3,ast:2,dig:1},MATE_XPCAP=60;
export const mateSkLv=L=>3+Math.floor((L|0)/2);
