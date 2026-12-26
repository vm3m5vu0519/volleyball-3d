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
  {id:'curve',sh:'下次扣球帶強烈側旋，繞過攔網手',br:'atk',tier:3,max:1,act:1,name:'迴旋扣球',col:'#c9bde0',when:'下一次扣球',d:()=>'下一次扣球自動帶強烈側旋，過網的位置往沒有攔網手的那一邊偏半公尺（繞過攔網），對上攔網也比較有力，品質至少 GOOD'},
  {id:'feint',sh:'下次吊球對方慢半拍才反應',br:'atk',tier:2,max:2,act:1,name:'假扣真吊',col:'#ffb3e6',when:'下一次吊球',d:(r,m)=>`下一次吊球（輕打鍵）做出扣球的樣子再輕輕一點：落點完全照準星，對方防守晚 ${((.28+.1*r)*m).toFixed(2)} 秒才起步`},
  {id:'p_clutch',sh:'20 分以後每一下都更穩',br:'atk',tier:2,max:2,name:'關鍵分',d:r=>`任何一隊到 20 分以後，你扣球、接球、舉球的品質 +${3*r}%`},
  {id:'eye',sh:'下次接球一定接得好，抵銷對方的發球大招',br:'def',tier:1,max:3,act:1,name:'鷹眼接球',col:'#3ee0a0',when:'下一次接球',d:(r,m)=>`下一次接發球、接扣球品質 +${pc((.16+.04*r)*m)}、最差也有 B；接到對方的發球大招會把它抵銷`},
  {id:'d_pass',sh:'一傳、接扣球更穩',br:'def',tier:1,max:3,name:'穩定一傳',d:r=>`接發球、接扣球品質 +${2.5*r}%`},
  {id:'d_dive',sh:'飛撲範圍更大',br:'def',tier:2,max:2,name:'飛撲',d:r=>`飛撲救球的範圍 +${6*r}%`},
  {id:'d_float',sh:'不怕飄球',br:'def',tier:2,max:2,name:'飄球剋星',d:r=>`飄球、跳飄球對接球的影響 −${30*r}%`},
  {id:'guard',sh:'下次飛撲更遠、救起來更穩',br:'def',tier:2,max:1,act:1,name:'魚躍救球',col:'#7ad7ff',when:'下一次飛撲',d:(r,m)=>`下一次飛撲範圍 +${pc(.35*m)}，救起的球品質至少 55%（留到真的撲到球才用掉）`},
  {id:'step',sh:'這一球跑得更快、撲得更遠',br:'def',tier:3,max:1,act:1,rally:1,name:'瞬步',col:'#9ef0ff',when:'到這一球結束',d:(r,m)=>`到這一球結束為止：移動速度 +${pc(.28*m)}、飛撲範圍 +25%`},
  {id:'kipup',sh:'這一球撲倒後馬上起身',br:'def',tier:2,max:1,act:1,rally:1,name:'鯉魚打挺',col:'#8affc1',when:'到這一球結束',d:()=>'到這一球結束為止：飛撲範圍 +15%、起身快三倍，撲完球馬上能再跑、再跳（撲倒接球後還想自己扣的時候用）'},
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
  {id:'c_lead',sh:'全隊技能能量變快、隊友更穩',br:'cnt',tier:1,max:1,name:'指揮',d:()=>'全隊技能能量累積快 15%，AI 隊友碰球品質 +3%（多人合作時每個人都算）'},
  // ── 2026-12-05 新增 10 張（暫時版，等使用者試玩）──
  //   nw＝卡片上標「新」；全部 noAI：電腦對手、電腦隊友都不會帶（不影響現有平衡）。效果集中在 sim/skills/cards.js，數字在下面的 NC
  //   放在最後面：前面的卡編號（羅馬數字）不變。fit＝適合的位置（選卡畫面的「推薦給這個位置」）
  {id:'pipe',nw:1,noAI:1,fit:['op','oh'],sh:'從三公尺線後起跳的扣球更快、對方慢半拍',br:'atk',tier:2,max:1,act:1,name:'後排強襲',col:'#ff7b54',when:'下一次從三公尺線後起跳扣球',d:(r,m)=>`下一次「在三公尺線後面起跳」的扣球：球速 +${pc(NC.pipeSpd*r*m)}、對上攔網的攻擊力提高（${apEq(NC.pipePow*r*m)}）、對方防守晚 ${NC.pipeReact} 秒才起步，品質至少 GOOD。在三公尺線前起跳的扣球沒有加成，卡也不會用掉（留著）`},
  {id:'gamble',nw:1,noAI:1,fit:['oh','op','mb'],sh:'下次扣球又快又重，但落點會偏',br:'atk',tier:3,max:1,act:1,name:'搏命重扣',col:'#e04bff',when:'下一次扣球',d:(r,m)=>`下一次扣球球速 +${pc(NC.gamSpd*r*m)}、對上攔網的攻擊力提高（${apEq(NC.gamPow*r*m)}）。代價：落點會偏（前後大約半公尺、左右更多，時機不好偏更多），瞄邊線和底線容易出界；品質不保底。被動卡「落點控制」可以把偏差拉回來一些`},
  {id:'softblk',nw:1,noAI:1,fit:['mb','op'],sh:'下次攔網不硬擋，把球撐高給隊友',br:'blk',tier:2,max:1,act:1,name:'軟手攔網',col:'#9ad8ff',when:'下一次攔網碰到球',d:()=>'下一次攔網碰到球：不硬擋，把球往上撐高、落在自己場內讓隊友接起來反擊。不會被打手出界、不會被打穿、不會被完美擊球或破牆扣球撞開；代價是這一下一定攔不死。對方吊球、迴旋扣球繞過手就白等'},
  {id:'cheer',nw:1,noAI:1,fit:['set'],sh:'把自己的能量分給隊友',br:'set',tier:2,max:1,act:1,name:'精神喊話',col:'#ffb86b',when:'馬上生效',d:(r,m)=>`隊長技能，按了馬上生效：隊友每人技能能量 +${Math.round(NC.cheer*r*m)}（一格是 100；自己不加）。隊友會自己找時機放技能。對方的「喊暫停」可以把這些能量打掉`},
  {id:'a_trans',nw:1,noAI:1,fit:['oh','op'],sh:'自己接完第一球，跑去扣球更快',br:'atk',tier:1,max:2,name:'攻守轉換',d:r=>`你自己接起第一球（接發球、接扣球）之後，到這一球結束：移動和助跑速度 +${Math.round(NC.trans*r*1000)/10}%。第一球不是你接的就沒有效果`},
  {id:'p_streak',nw:1,noAI:1,fit:['oh','op','mb'],sh:'連續得分越打越重，丟分歸零',br:'atk',tier:2,max:2,name:'連莊',d:r=>`你這一隊每連續得 1 分疊 1 層（最多 ${NC.stkMax} 層）：每層你的扣球球速 +${Math.round(NC.stkSpd*r*1000)/10}%、對上攔網的攻擊力提高（${apEq(NC.stkPow*r)}）。丟 1 分就歸零；被對方「喊暫停」也歸零`},
  {id:'d_charge',nw:1,noAI:1,fit:['oh','op','set'],sh:'把扣球接起來就多集氣',br:'def',tier:2,max:2,name:'越救越勇',d:r=>`把對方的扣球接起來（品質 C 以上）時，技能能量多 +${Math.round(NC.charge*r)}（一格是 100）。接發球、接吊球不算`},
  {id:'b_venge',nw:1,noAI:1,fit:['mb','op'],sh:'被扣球得分後，下一球攔網更有力',br:'blk',tier:2,max:2,name:'還以顏色',d:r=>`對方扣球得分之後的下一球：你的攔網力量提高（${bpEq(NC.venge*r)}）。那一球打完就消失，不會累積`},
  {id:'s_fix',nw:1,noAI:1,fit:['set'],sh:'一傳不好時舉球比較不會歪',br:'set',tier:2,max:2,name:'修正舉球',d:r=>`一傳不到位（C、D）時，你舉球的偏差 −${Math.round(NC.fix*r*100)}%。一傳到位（A、B）時沒有效果`},
  {id:'s_scout',nw:1,noAI:1,fit:['oh','op','mb','set'],sh:'發球前告訴你對方誰接發最弱',br:'set',tier:1,max:1,name:'弱點偵察',d:r=>`輪到你發球時，畫面上會告訴你對方誰的接發球最弱、站在哪一邊；這顆發球由他接的時候，他的一傳品質再 −${Math.round(NC.scout*r*100)}%。發給別人接就沒有效果`}];
// 2026-12-05 新卡的數字（sim/skills/cards.js 和上面的說明共用；效果＝這裡的數字 × 卡片等級倍率，主動卡再 × 能力倍率）
//   pipe：球速、攻擊力、對方反應延後（秒）、三公尺線（公尺）；gam：球速、攻擊力、落點偏差倍率、固定多偏（公尺）；soft：撐起來的球往自己場內、往上的速度
//   cheer：隊友每人能量；trans：跑速（每級）；stk：最多幾層、每層每級的球速／攻擊力；charge：能量（每級）、接球品質門檻；venge：攔網力量（每級）；fix：舉球偏差（每級）、一傳品質門檻；scout：一傳品質
export const NC={pipeSpd:.1,pipePow:1.5,pipeReact:.12,pipeLine:3,gamSpd:.12,gamPow:3,gamErrK:1.6,gamErr:.9,softVx:2.2,softVy:6.5,cheer:25,trans:.04,stkMax:3,stkSpd:.01,stkPow:.1,charge:4,chargeQ:.24,venge:.6,fix:.15,fixQ:.48,scout:.05};
// 位置適合度（model/cardReco.js）：沒寫的卡＝四個位置都可以帶（對策卡另外看對手）；新卡寫在自己那一行的 fit
export const CARD_FIT={power:['oh','op'],a_pow:['oh','op','mb'],a_aim:['oh','op'],a_tool:['oh','op'],precise:['oh','op'],pierce:['oh','op','mb'],curve:['oh','op'],feint:['oh','op','set'],
  eye:['oh','op'],d_pass:['oh','op','mb'],d_dive:['oh','op','set'],d_float:['oh','op','mb'],guard:['oh','op','set'],kipup:['oh','op'],
  wall:['mb','op'],b_reach:['mb','op'],b_str:['mb','op'],b_soft:['mb','op'],kill:['mb'],toss:['set'],s_toss:['set'],s_quick:['set']};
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
