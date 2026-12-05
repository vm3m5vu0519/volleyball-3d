// 技能樹：欄位、層級門檻、主動／被動技能定義


// 參考 MECH-CORDON 駕駛員技能樹：分好幾欄（分支），每欄由上往下 T1 → T2 → T3，同一欄前面投夠點才開下一層。
// 技能不綁位置：任何球員都能學任何技能；主動技能挑 1 個帶上場（Q 發動），被動技能全部生效。
// 威力看能力值：每個分支綁一項能力（扣球＝力量、防守＝接球、攔網＝攔網、舉球發球＝舉球），倍率 0.7＋能力×0.06（能力 5＝×1.0、10＝×1.3；內部數值，畫面上顯示 50、100）。
// 點數：每升 1 級各得 1 屬性點（加六項能力，雷達圖）和 1 技能點（點技能樹）。每個球員各自一套，存在 vb-growth。
// 攻擊力、攔網力量的加成換成玩家看得懂的「等同能力 +N」（能力顯示 0～100）：攻擊力＝力量×.5、攔網力量＝攔網×.8（model/mechanics.js 的 attackPowerBase／blockStrengthBase，改那邊這裡要跟著改）
const apEq=x=>'等同力量 +'+Math.round(x/.5*10),bpEq=x=>'等同攔網 +'+Math.round(x/.8*10);
export const TIER_REQ={1:0,2:3,3:6};
export const TB=[
  {id:'atk',name:'扣球',stat:'pow',col:'#ff9a3c'},
  {id:'def',name:'防守',stat:'rcv',col:'#3ee0a0'},
  {id:'blk',name:'攔網',stat:'blk',col:'#7af0c0'},
  {id:'set',name:'舉球・發球',stat:'set',col:'#ffd23f'},
  {id:'cnt',name:'對策',stat:'rcv',col:'#c89bff'}];   // 對策技能：針對特殊敵人（docs/tournament-design.md §2），AI 不會自動配
// sh：一句話效果（技能卡片上顯示）；d：完整說明
// act：主動技能。2026-11-28 重新設計（使用者：持續 8 秒那種很難用）：全部改成「留到用掉」或「到這一球結束」（rally:1），沒有倒數秒數；when＝HUD 上顯示什麼時候用掉；noAI＝電腦不會帶
export const TSK=[
  {id:'power',sh:'下次扣球必定好球，更快更重',br:'atk',tier:1,max:3,act:1,name:'強力扣球',col:'#ff9a3c',when:'下一次扣球',d:(r,m)=>`下一次扣球品質至少 GOOD、球速 +${pc((.05+.02*r)*m)}、對上攔網的攻擊力提高（${apEq(2+r*.6*m)}）`},
  {id:'a_pow',sh:'扣球更快更重',br:'atk',tier:1,max:3,name:'重砲',d:r=>`扣球球速 +${3*r}%、對上攔網的攻擊力提高（${apEq(.3*r)}）`},
  {id:'a_aim',sh:'扣球落點更準',br:'atk',tier:2,max:2,name:'落點控制',d:r=>`扣球落點偏差 −${10*r}%`},
  {id:'a_tool',sh:'打到攔網手更常出界',br:'atk',tier:2,max:2,name:'打手出界',d:r=>`打到攔網手外緣時，打手出界機率 +${6*r}%`},
  {id:'precise',sh:'下次扣球照準星打，完全不偏',br:'atk',tier:2,max:1,act:1,name:'精準扣球',col:'#5ad1ff',when:'下一次扣球',d:(r,m)=>`下一次扣球照準星落點、完全不偏，品質至少 GOOD、對上攔網的攻擊力提高（${apEq(1+m)}）`},
  {id:'pierce',sh:'下次扣球把攔網的手撞開',br:'atk',tier:3,max:1,act:1,name:'破牆扣球',col:'#ff4f6a',when:'下一次扣球',d:(r,m)=>`下一次扣球碰到攔網時攻擊力提高（${apEq(4*m)}）（很容易把手撞開或打手出界），品質至少 GOOD`},
  {id:'curve',sh:'下次扣球帶強烈側旋，繞過攔網手',br:'atk',tier:3,max:1,act:1,name:'迴旋扣球',col:'#c9bde0',when:'下一次扣球',d:()=>'下一次扣球自動帶強烈側旋，過網的位置往沒有攔網手的那一邊偏半公尺（繞過攔網），品質至少 GOOD'},
  {id:'feint',sh:'下次吊球對方慢半拍才反應',br:'atk',tier:2,max:2,act:1,name:'假扣真吊',col:'#ffb3e6',when:'下一次吊球',d:(r,m)=>`下一次吊球（輕打鍵）做出扣球的樣子再輕輕一點：落點完全照準星，對方防守晚 ${((.28+.1*r)*m).toFixed(2)} 秒才起步`},
  {id:'p_clutch',sh:'20 分以後每一下都更穩',br:'atk',tier:2,max:2,name:'關鍵分',d:r=>`任何一隊到 20 分以後，你扣球、接球、舉球的品質 +${3*r}%`},
  {id:'eye',sh:'下次接球一定接得好，抵銷對方的發球大招',br:'def',tier:1,max:3,act:1,name:'鷹眼接球',col:'#3ee0a0',when:'下一次接球',d:(r,m)=>`下一次接發球、接扣球品質 +${pc((.16+.04*r)*m)}、最差也有 B；接到對方的發球大招會把它抵銷`},
  {id:'d_pass',sh:'一傳、接扣球更穩',br:'def',tier:1,max:3,name:'穩定一傳',d:r=>`接發球、接扣球品質 +${2.5*r}%`},
  {id:'d_dive',sh:'飛撲範圍更大',br:'def',tier:2,max:2,name:'飛撲',d:r=>`飛撲救球的範圍 +${6*r}%`},
  {id:'d_float',sh:'不怕飄球',br:'def',tier:2,max:2,name:'飄球剋星',d:r=>`飄球、跳飄球對接球的影響 −${30*r}%`},
  {id:'guard',sh:'下次飛撲更遠、救起來更穩',br:'def',tier:2,max:1,act:1,name:'魚躍救球',col:'#7ad7ff',when:'下一次飛撲',d:(r,m)=>`下一次飛撲範圍 +${pc(.35*m)}，救起的球品質至少 55%（留到真的撲到球才用掉）`},
  {id:'step',sh:'這一球跑得更快、撲得更遠',br:'def',tier:3,max:1,act:1,rally:1,name:'瞬步',col:'#9ef0ff',when:'到這一球結束',d:(r,m)=>`到這一球結束為止：移動速度 +${pc(.18*m)}、飛撲範圍 +15%`},
  {id:'kipup',sh:'這一球撲倒後馬上起身',br:'def',tier:2,max:1,act:1,rally:1,name:'鯉魚打挺',col:'#8affc1',when:'到這一球結束',d:()=>'到這一球結束為止：飛撲後起身快一倍，撲完球馬上能再跑、再跳（撲倒接球後還想自己扣的時候用）'},
  {id:'focus',sh:'這一球每一下都更穩',br:'def',tier:1,max:3,act:1,rally:1,name:'專注',col:'#e8f1ff',when:'到這一球結束',d:(r,m)=>`到這一球結束為止：你每次碰球（接球、舉球、扣球）品質 +${Math.round((6+2*r)*m)}%`},
  {id:'p_comeback',sh:'落後時接得更穩、集氣更快',br:'def',tier:2,max:2,name:'逆境',d:r=>`落後 3 分以上時：接球品質 +${3*r}%、技能能量多 ${20*r}%`},
  {id:'wall',sh:'這一球攔網手更寬更強',br:'blk',tier:1,max:3,act:1,rally:1,name:'鐵壁攔網',col:'#7af0c0',when:'到這一球結束',d:(r,m)=>`到這一球結束為止：攔網手寬 +${Math.round((8+3*r)*m)} 公分、攔網力量提高（${bpEq((2+r)*m)}）`},
  {id:'b_reach',sh:'攔網手更寬',br:'blk',tier:1,max:3,name:'手長',d:r=>`攔網手的寬度 +${4*r}%`},
  {id:'b_str',sh:'攔網更有力',br:'blk',tier:2,max:2,name:'壓網',d:r=>`攔網力量提高（${bpEq(.5*r)}）`},
  {id:'b_soft',sh:'攔網比較不會被打手出界',br:'blk',tier:2,max:2,name:'收手',d:r=>`被打手出界的機率 −${6*r}%`},
  {id:'kill',sh:'下次攔網很容易直接得分',br:'blk',tier:3,max:1,act:1,name:'攔死',col:'#b6ff7a',when:'下一次攔網碰到球',d:(r,m)=>`下一次攔網碰到球時攔網力量提高（${bpEq(3*m)}）（很容易直接攔網得分）`},
  {id:'toss',sh:'下次舉球完全精準，攻手更好打',br:'set',tier:1,max:3,act:1,name:'神準舉球',col:'#ffd23f',when:'下一次舉球',d:(r,m)=>`下一次舉球完全不偏、不會被降級，攻手扣球品質 +${pc((.06+.04*r)*m)}`},
  {id:'s_toss',sh:'舉球更準',br:'set',tier:1,max:3,name:'手感',d:r=>`舉球偏差 −${12*r}%`},
  {id:'s_serve',sh:'發球更準更快',br:'set',tier:2,max:2,name:'發球手',d:r=>`發球落點偏差 −${12*r}%、球速 +${2*r}%`},
  {id:'s_quick',sh:'快攻的舉球更準',br:'set',tier:2,max:2,name:'快攻節奏',d:r=>`平快、快攻的舉球偏差 −${12*r}%`},
  {id:'ace',sh:'下次發球變成大招，破壞對方一傳',br:'set',tier:2,max:1,act:1,name:'發球大招',col:'#ff6b6b',when:'下一次發球',d:(r,m)=>`下一次發球品質 PERFECT、球速 +${pc(.1*m)}，而且照發球類型變成不同的大招：${Object.values(SRV_ULT).map(u=>'【'+u.name+'】'+u.tip).join('；')}。對方接球的人發動中的「鷹眼接球」可以抵銷`},
  {id:'timeout',sh:'打斷對方氣勢：扣對方能量，下一球接發更穩',br:'set',tier:2,max:1,act:1,noAI:1,name:'喊暫停',col:'#ffe08a',when:'馬上生效',d:()=>'隊長技能，按了馬上生效：對方每個人的技能能量 −40；你這一隊下一次接發球品質 +15%。對方連續得分、技能快集滿的時候用'},
  {id:'p_hot',sh:'開局集氣特別快',br:'set',tier:1,max:2,name:'開局氣勢',d:r=>`每一局前 8 分，技能能量多 ${25*r}%`},
  {id:'allout',sh:'全隊攻手一起起跳，球給沒人攔的那個',br:'set',tier:3,max:1,act:1,noAI:1,name:'全員進攻',col:'#ff5a7a',when:'下一次一傳到位',d:()=>'隊長技能：發動後，下一次一傳到位（B 以上）時，隊上的電腦攻手全部一起助跑起跳；電腦舉球員會把球送給面前攔網最少的人（你自己舉球時，托給誰由你決定）。只對電腦隊友有效'},
  // 對策技能（被動）：只拉平特殊敵人的優勢
  {id:'c_read',sh:'對方一起跳就看出要打哪裡',br:'cnt',tier:1,max:1,name:'看穿',d:()=>'對方攻手起跳就看得出要打哪裡：預判光帶一起跳就完整出現、比較亮（百變攻手、左撇子也一樣）'},
  {id:'c_setread',sh:'看得出對方舉球給誰',br:'cnt',tier:1,max:1,name:'讀舉球',d:()=>'對方舉球一出手，畫面上就告訴你托給誰、什麼球路；魔術舉球騙不了你隊上的攔網'},
  {id:'c_absorb',sh:'接重球不會被打飛',br:'cnt',tier:1,max:1,name:'卸力',d:()=>'接重球不會被打飛，接扣球的品質最低 40%'},
  {id:'c_high',sh:'攔網手再高 15 公分',br:'cnt',tier:1,max:1,name:'高牆',d:()=>'攔網手往上多伸 15 公分（對付彈力、高點攻手）'},
  {id:'c_seam',sh:'發球讓對方更難接',br:'cnt',tier:1,max:1,name:'刁鑽發球',d:()=>'發球讓對方一傳更難接（扣得比一般發球多 35%），接球鐵壁也一樣'},
  {id:'c_tip',sh:'吊球、輕打接得到',br:'cnt',tier:1,max:1,name:'吊球剋星',d:()=>'對方吊球、輕打時，你接球的範圍大 35%'},
  {id:'c_lefty',sh:'面對左撇子不會看錯邊',br:'cnt',tier:1,max:1,name:'左手習慣',d:()=>'面對左撇子不會看錯邊：你隊上的攔網判斷、你看到的預判光帶跟面對一般攻手一樣'},
  {id:'c_lead',sh:'全隊量表變快、隊友更穩',br:'cnt',tier:1,max:1,name:'指揮',d:()=>'全隊技能量表累積快 15%，AI 隊友碰球品質 +3%（多人合作時每個人都算）'}];
// 發球大招（2026-11-28 使用者：發球時開大絕，每種發球有不同特效和功能，干擾對面一傳；對面要帶穩穩接一傳的技能來抵銷）——暫時版
//   帶「重砲發球」發動後發球，照發球類型變成：q＝一傳品質倍率；其他效果在 sim/actions/pass.js
export const SRV_ULT={
  jump:{name:'隕石跳發',col:'#ff6b3d',q:.82,tip:'跳發：接球的人被震開，一傳大幅變差'},
  stand:{name:'幻影飄球',col:'#b0e0ff',q:.85,tip:'飄球：晃得非常厲害，一傳大幅變差'},
  jfloat:{name:'急墜平飄',col:'#c89bff',q:.9,tip:'平飄：一傳被壓低，對方舉球員只能低手舉，打不出快攻'},
  jf:{name:'蛇行跳飄',col:'#5affc8',q:.93,tip:'跳飄：一傳被帶歪到旁邊，舉球員要跑很遠'}};
export const ROLE_ACT={oh:'power',op:'power',mb:'wall',set:'toss'};
// 自動配點：照位置的主分支 → 防守 → 其他；先主動、再被動、再下一層
export const ROLE_BR={oh:['atk','def','blk','set'],op:['atk','blk','def','set'],mb:['blk','atk','def','set'],set:['set','def','blk','atk']};
export const pc=v=>Math.round(v*100)+'%';
