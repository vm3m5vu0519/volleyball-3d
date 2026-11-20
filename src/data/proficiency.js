// 熟練度：做什麼動作就漲什麼（取代升級加點），見 docs/tournament-design.md §1.2
//   六條熟練度對應六項能力；每條 0～PF_MAXL 級，能力＝PF_BASE＋級數×PF_STEP（起始 5、最高 10）
//   一場比賽每條最多漲 PF_CAP 級（防刷）；需要的經驗值隨級數增加（前面快、後面慢）
export const PK=['pow','jmp','spd','rcv','set','blk'];
export const PK_N={pow:'扣球',jmp:'彈跳',spd:'移動',rcv:'接球',set:'舉球',blk:'攔網'};
export const PK_HOW={pow:'扣球、吊球、發球（得分加倍）',jmp:'起跳扣球、攔網、跳發',spd:'跑動、飛撲',rcv:'一傳、防守（品質越好越多）',set:'舉球（好球、助攻加倍）',blk:'攔網起跳、攔網得分'};
export const PF_BASE=5,PF_MAXL=50,PF_STEP=.1,PF_CAP=3;
export const pfNeed=L=>40+L*6;
// 賽後把比賽中累積的動作分數（p.pfx）和比賽數據（p.ms）換算成經驗值
//   PF_EV：比賽中直接累積（sim 的 pfx()）；PF_MS：用賽後數據加成（得分類）
export const PF_MS={pow:{kill:6,ace:4},set:{ast:4},blk:{blk:12,bj:3},jmp:{bj:1}};
export const PF_WIN=1.15;   // 贏球每條 ×1.15
export const PF_SCALE=1;    // 全部經驗值的倍率（調成長速度用）
