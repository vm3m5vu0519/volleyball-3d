// 舉球球路（純資料）：名稱、哪個位置打哪些、球路家族
//   快攻家族（攻手在舉球前就起跳）：A 快＝舉球員正前方、B 快＝舉球員前方約 2 公尺、背快＝舉球員背後約 1 公尺（中間手）
//   平快家族（球一出手就起跳）：平快＝邊線低平球、半快＝左攻打網前偏中間、右攻打舉球員背後，節奏介於快攻和平快之間
export const SET_N={auto:'自動',high:'高球',fast:'平快',half:'半快',quick:'A快',bq:'B快',bkq:'背快',safe:'修正球'};
export const QUICKS=['quick','bq','bkq'];
export const isQ=t=>QUICKS.includes(t);                 // 快攻家族
export const isFastT=t=>t==='fast'||t==='half';         // 平快家族
export const tempoT=t=>isQ(t)||isFastT(t);              // 低手舉、一傳太差、時間不夠時會改成高球的球路
// 每個位置可以打的球路（玩家要球 R／滾輪 依這個順序切換；舉球員指定別的會照 ROLE_MAP 換成這個位置打得到的）
export const ROLE_TYPES={mb:['quick','bq','bkq','high'],oh:['high','fast','half'],op:['high','fast','half'],set:['high','fast']};
export const ROLE_MAP={mb:{fast:'bq',half:'bq'},oh:{quick:'fast',bq:'half',bkq:'half'},op:{quick:'fast',bq:'half',bkq:'half'},set:{quick:'fast',bq:'fast',bkq:'fast',half:'fast'}};
export const typeFor=(role,t)=>!t||t==='auto'||t==='safe'||(ROLE_TYPES[role]||[]).includes(t)?t:(ROLE_MAP[role]&&ROLE_MAP[role][t])||'high';
export const SET_Z=.9; // 舉球員的舉球位置（左右，roles.js SPOT.set.a.z）：快攻家族照這個算
