// 難度（AI 強度）表


export const DIFF={easy:{miss:1.7,blk:.4,spd:.88,q:-.15,read:.5,err:1.6},normal:{miss:1,blk:.75,spd:1,q:0,read:1,err:1,react:1,dive:1},hard:{miss:.55,blk:1,spd:1.08,q:.1,read:1.6,err:.6},hell:{miss:.3,blk:1.2,spd:1.15,q:.2,read:2.2,err:.35},
  // 修羅（2026-12-03 使用者：「比地獄級還難，真的要很誇張的那種強度」）：對手的電腦參數也拉高（其他難度只加屬性）；rage＝背水一戰拉到最滿時的參數
  god:{miss:.04,blk:1.6,spd:1.4,q:.42,read:3.5,err:.06,react:0,dive:1.4,trick:1},rage:{miss:.04,blk:1.6,spd:1.4,q:.42,read:3.5,err:.06,react:0,dive:1.4}};   // react：看到扣球出手後的反應時間倍率；dive：飛撲的距離和速度倍率；trick：怪招（sim/ai/brain.js TRICK）出現的機率倍率，只有修羅有
export const DIFF_PICK=['easy','normal','hard','hell','god'];   // 可以選的難度（rage 不是）

export const DIFF_N={easy:'簡單',normal:'普通',hard:'困難',hell:'地獄',god:'修羅'};
// 隊友和對手用同一套底層邏輯（同一組 AI 參數）；強弱只看屬性（難度加成、王牌、成長）
//   例外：修羅難度的對手、背水一戰中的隊伍 → 球員身上的 p.dk（sim/modes/match.js diffApply 每一分算一次）
export const D=p=>p&&p.dk||DIFF.normal;
// 往 b 拉 k 成；只會變強不會變弱（miss、err、react 越小越強，其他越大越強）
const LOW={miss:1,err:1,react:1};
export const diffMix=(a,b,k)=>{const o={};for(const i in {...a,...b}){const x=a[i]??DIFF.normal[i],bi=b[i]??x,y=LOW[i]?Math.min(x,bi):Math.max(x,bi);o[i]=x+(y-x)*k;}return o;};
