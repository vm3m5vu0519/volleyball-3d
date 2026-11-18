// 難度（AI 強度）表


export const DIFF={easy:{miss:1.7,blk:.4,spd:.88,q:-.15,read:.5,err:1.6},normal:{miss:1,blk:.75,spd:1,q:0,read:1,err:1},hard:{miss:.55,blk:1,spd:1.08,q:.1,read:1.6,err:.6},hell:{miss:.3,blk:1.2,spd:1.15,q:.2,read:2.2,err:.35}};

export const DIFF_N={easy:'簡單',normal:'普通',hard:'困難',hell:'地獄'};
// 隊友和對手用同一套底層邏輯（同一組 AI 參數）；強弱只看屬性（難度加成、王牌、成長）
export const D=p=>DIFF.normal;
