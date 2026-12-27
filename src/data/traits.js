// 特殊敵人的特質（docs/tournament-design.md §3）
//   st：能力加成（內部數值，可以超過 10，最多 TRAIT_CAP）；desc 裡寫給玩家看的數字是 ×10 之後的（+3 → +30，見 data/proficiency.js st100）；其他效果寫在 sim 裡，用 hasT(p,'id') 查
//   sp：帶著這個特質的對手王牌專精哪兩項（data/spec.js，第一個是主項）；ps：愛用的打法（data/playstyles.js）；fx：個人特效風格（data/fxstyles.js）。沒寫＝沒有（影子、倒影三項都沒有；左撇子、神速、狙擊手、飄球魔術師、讀心沒有打法）
//   counter：建議的對策技能（對手情報畫面顯示）；由 data/skilltree.js 照每一招標的 vs 填上
export const TRAIT_CAP=12;
export const TRAITS={
  lefty:{name:'左撇子',icon:'左',col:'#ff7ad9',st:{pow:1},sp:['pen','spk'],fx:'slash',desc:'用左手扣球：身體朝向跟一般人相反，攔網看肩膀會猜錯邊；扣球側旋方向相反，預判光帶也比較晚才看得出來'},
  power:{name:'怪力',icon:'力',col:'#ff6b3d',st:{pow:3},sp:['spk','pen'],ps:'power',fx:'flame',desc:'力量 +30：球速快、打手出界多，接到也常被打飛'},
  spring:{name:'彈力',icon:'跳',col:'#7ad7ff',st:{jmp:3},sp:['vert','air'],ps:'tempo',fx:'wind',desc:'彈跳 +30：打點很高，常從攔網上面打；快攻也更快'},
  libero:{name:'接球鐵壁',icon:'守',col:'#3ee0a0',st:{rcv:3,spd:1},sp:['dig','reach'],ps:'safe',fx:'frost',desc:'接球 +30：飛撲範圍大，防起來的球品質高，一傳幾乎都是 A'},
  magic:{name:'魔術舉球',icon:'舉',col:'#ffd23f',st:{set:3},sp:['acc','pass'],ps:'tech',fx:'star',desc:'舉球 +30：一傳普通也敢打快攻、B快、背快；專挑沒人攔的攻手，常跳舉、二次吊'},
  multi:{name:'百變攻手',icon:'變',col:'#c89bff',st:{pow:1},sp:['pen','air'],ps:'tech',fx:'void',desc:'吊球、輕打、打手出界、改線路都會，專打防守空檔；空中才決定打哪裡，預判光帶很晚才出現'},
  server:{name:'發球怪物',icon:'發',col:'#ff9a3c',st:{pow:2},sp:['srv','spk'],ps:'hunter',fx:'bolt',desc:'跳發、跳飄都很兇，專發給一傳最差的人'},
  // 2026-11-28 新增四個（暫時：目前只會出現在自由比賽困難／地獄的對手王牌身上，使用者確認後再放進全國大賽的學校）
  quick:{name:'神速',icon:'速',col:'#5affc8',st:{spd:2,jmp:1},sp:['run','vert'],fx:'wind',desc:'什麼球都打快的：中間手一傳普通也打快攻，邊線攻手大多打平快、半快，攔網還沒站好球就過來了'},
  sniper:{name:'狙擊手',icon:'狙',col:'#ff5a7a',st:{pow:1},sp:['spk','pen'],fx:'slash',desc:'專打邊邊角角：直線、小斜線、底線長球特別多，落點貼著線'},
  floater:{name:'飄球魔術師',icon:'飄',col:'#b0e0ff',st:{},sp:['srv','pass'],fx:'void',desc:'只發飄球（跳飄、平飄），球晃得比較厲害，一傳很難接到位'},
  reader:{name:'讀心',icon:'讀',col:'#d0b0ff',st:{blk:1},sp:['read','wall'],fx:'star',desc:'攔網幾乎不會猜錯邊，也不會被快攻的假動作騙起來；左撇子也騙不到他'},
  // 2026-12-04 新增（暫時）：學出來的王牌。扣球、發球落點是訓練出來的網路（sim/ai/shadow.js），隊友也會多舉球給他
  shadow:{name:'影子',icon:'影',col:'#b388ff',st:{},desc:'看過你打球：扣球和發球的落點是照你的打法訓練出來的，專挑你防不到的地方，而且不會一直打同一招；舉球員會多把球給他'},
  // 2026-12-05 新增（暫時）：「學你」的王牌。落點照使用者的習慣（data/shadowMe.js），跟影子（針對你）是一對
  mirror:{name:'倒影',icon:'鏡',col:'#8fd3ff',st:{},desc:'打得像你：扣球和發球的落點是模仿你的習慣練出來的，你愛打哪裡她就打哪裡；舉球員會多把球給她'},
  tower:{name:'巨塔',icon:'牆',col:'#9ab0ff',st:{blk:3,jmp:1},sp:['wall','stuff'],ps:'wall',fx:'frost',desc:'攔網 +30：攔網手寬又高，扣球很難過去'}};
// 自由比賽的對手王牌隨機抽特質：每個位置抽得到的
export const ROLE_TRAITS={oh:['power','multi','sniper','quick','server','floater'],op:['lefty','power','multi','sniper','floater'],mb:['spring','tower','quick','reader'],set:['magic','server','floater']};
export const hasT=(p,id)=>!!(p&&p.traits&&p.traits.includes(id));
