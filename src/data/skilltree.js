// 技能樹：欄位、層級門檻、主動／被動技能定義


// 參考 MECH-CORDON 駕駛員技能樹：分好幾欄（分支），每欄由上往下 T1 → T2 → T3，同一欄前面投夠點才開下一層。
// 技能不綁位置：任何球員都能學任何技能；主動技能挑 1 個帶上場（Q 發動），被動技能全部生效。
// 威力看能力值：每個分支綁一項能力（扣球＝力量、防守＝接球、攔網＝攔網、舉球發球＝舉球），倍率 0.7＋能力×0.06（能力 5＝×1.0、10＝×1.3）。
// 點數：每升 1 級各得 1 屬性點（加六項能力，雷達圖）和 1 技能點（點技能樹）。每個球員各自一套，存在 vb-growth。
export const TIER_REQ={1:0,2:3,3:6};
export const TB=[
  {id:'atk',name:'扣球',stat:'pow',col:'#ff9a3c'},
  {id:'def',name:'防守',stat:'rcv',col:'#3ee0a0'},
  {id:'blk',name:'攔網',stat:'blk',col:'#7af0c0'},
  {id:'set',name:'舉球・發球',stat:'set',col:'#ffd23f'},
  {id:'cnt',name:'對策',stat:'rcv',col:'#c89bff'}];   // 對策技能：針對特殊敵人（docs/tournament-design.md §2），AI 不會自動配
// act：主動技能（dur＝持續秒數，0＝留到下一次用掉）；when＝HUD 上顯示什麼時候用掉
export const TSK=[
  {id:'power',br:'atk',tier:1,max:3,act:1,name:'強力扣球',col:'#ff9a3c',dur:0,when:'下一次扣球',d:(r,m)=>`下一次扣球品質至少 GOOD、球速 +${pc((.05+.02*r)*m)}、攻擊力 +${(2+r*.6*m).toFixed(1)}`},
  {id:'a_pow',br:'atk',tier:1,max:3,name:'重砲',d:r=>`扣球球速 +${3*r}%、攻擊力 +${(.3*r).toFixed(1)}`},
  {id:'a_aim',br:'atk',tier:2,max:2,name:'落點控制',d:r=>`扣球落點偏差 −${10*r}%`},
  {id:'a_tool',br:'atk',tier:2,max:2,name:'打手出界',d:r=>`打到攔網手外緣時，打手出界機率 +${6*r}%`},
  {id:'precise',br:'atk',tier:3,max:1,act:1,name:'精準扣球',col:'#5ad1ff',dur:0,when:'下一次扣球',d:(r,m)=>`下一次扣球照準星落點、完全不偏，品質至少 GOOD、攻擊力 +${(1+m).toFixed(1)}`},
  {id:'eye',br:'def',tier:1,max:3,act:1,name:'鷹眼接球',col:'#3ee0a0',dur:8,when:'',d:(r,m)=>`8 秒內接球、救球品質 +${pc((.06+.04*r)*m)}`},
  {id:'d_pass',br:'def',tier:1,max:3,name:'穩定一傳',d:r=>`接發球、接扣球品質 +${2.5*r}%`},
  {id:'d_dive',br:'def',tier:2,max:2,name:'飛撲',d:r=>`飛撲救球的範圍 +${6*r}%`},
  {id:'d_float',br:'def',tier:2,max:2,name:'飄球剋星',d:r=>`飄球、跳飄球對接球的影響 −${30*r}%`},
  {id:'guard',br:'def',tier:3,max:1,act:1,name:'銅牆防守',col:'#7ad7ff',dur:10,when:'',d:(r,m)=>`10 秒內飛撲範圍 +${pc(.3*m)}，救起的球品質至少 50%`},
  {id:'wall',br:'blk',tier:1,max:3,act:1,name:'鐵壁攔網',col:'#7af0c0',dur:8,when:'',d:(r,m)=>`8 秒內攔網手寬 +${Math.round((8+3*r)*m)} 公分、攔網力量 +${((2+r)*m).toFixed(1)}`},
  {id:'b_reach',br:'blk',tier:1,max:3,name:'手長',d:r=>`攔網手的寬度 +${4*r}%`},
  {id:'b_str',br:'blk',tier:2,max:2,name:'壓網',d:r=>`攔網力量 +${(.5*r).toFixed(1)}`},
  {id:'b_soft',br:'blk',tier:2,max:2,name:'收手',d:r=>`被打手出界的機率 −${6*r}%`},
  {id:'kill',br:'blk',tier:3,max:1,act:1,name:'攔死',col:'#b6ff7a',dur:0,when:'下一次攔網',d:(r,m)=>`下一次攔網碰到球時攔網力量 +${(3*m).toFixed(1)}（很容易直接攔網得分）`},
  {id:'toss',br:'set',tier:1,max:3,act:1,name:'神準舉球',col:'#ffd23f',dur:0,when:'下一次舉球',d:(r,m)=>`下一次舉球完全不偏、不會被降級，攻手扣球品質 +${pc((.06+.04*r)*m)}`},
  {id:'s_toss',br:'set',tier:1,max:3,name:'手感',d:r=>`舉球偏差 −${12*r}%`},
  {id:'s_serve',br:'set',tier:2,max:2,name:'發球手',d:r=>`發球落點偏差 −${12*r}%、球速 +${2*r}%`},
  {id:'s_quick',br:'set',tier:2,max:2,name:'快攻節奏',d:r=>`平快、快攻的舉球偏差 −${12*r}%`},
  {id:'ace',br:'set',tier:3,max:1,act:1,name:'重砲發球',col:'#ff6b6b',dur:0,when:'下一次發球',d:(r,m)=>`下一次發球品質 PERFECT、球速 +${pc(.1*m)}，飄球飄得更兇`},
  // 對策技能（被動）：只拉平特殊敵人的優勢
  {id:'c_read',br:'cnt',tier:1,max:1,name:'看穿',d:()=>'對方攻手起跳就看得出要打哪裡：預判光帶一起跳就完整出現、比較亮（百變攻手、左撇子也一樣）'},
  {id:'c_setread',br:'cnt',tier:1,max:1,name:'讀舉球',d:()=>'對方舉球一出手，畫面上就告訴你托給誰、什麼球路；魔術舉球騙不了你隊上的攔網'},
  {id:'c_absorb',br:'cnt',tier:1,max:1,name:'卸力',d:()=>'接重球不會被打飛，接扣球的品質最低 40%'},
  {id:'c_high',br:'cnt',tier:1,max:1,name:'高牆',d:()=>'攔網手往上多伸 15 公分（對付彈力、高點攻手）'},
  {id:'c_seam',br:'cnt',tier:1,max:1,name:'刁鑽發球',d:()=>'發球讓對方一傳更難接（扣得比一般發球多 35%），接球鐵壁也一樣'},
  {id:'c_tip',br:'cnt',tier:1,max:1,name:'吊球剋星',d:()=>'對方吊球、輕打時，你接球的範圍大 35%'},
  {id:'c_lefty',br:'cnt',tier:1,max:1,name:'左手習慣',d:()=>'面對左撇子不會看錯邊：你隊上的攔網判斷、你看到的預判光帶跟面對一般攻手一樣'},
  {id:'c_lead',br:'cnt',tier:1,max:1,name:'指揮',d:()=>'全隊技能量表累積快 15%，AI 隊友碰球品質 +3%（多人合作時每個人都算）'}];
export const ROLE_ACT={oh:'power',op:'power',mb:'wall',set:'toss'};
// 自動配點：照位置的主分支 → 防守 → 其他；先主動、再被動、再下一層
export const ROLE_BR={oh:['atk','def','blk','set'],op:['atk','blk','def','set'],mb:['blk','atk','def','set'],set:['set','def','blk','atk']};
export const pc=v=>Math.round(v*100)+'%';
