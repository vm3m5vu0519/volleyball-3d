// 特殊敵人的特質（docs/tournament-design.md §3）
//   st：能力加成（可以超過 10，最多 TRAIT_CAP）；其他效果寫在 sim 裡，用 hasT(p,'id') 查
//   counter：建議的對策技能（對手情報畫面顯示）
export const TRAIT_CAP=12;
export const TRAITS={
  lefty:{name:'左撇子',icon:'左',col:'#ff7ad9',st:{pow:1},desc:'用左手扣球：身體朝向跟一般人相反，攔網看肩膀會猜錯邊；扣球側旋方向相反，預判光帶也比較晚才看得出來',counter:['c_lefty','c_read']},
  power:{name:'怪力',icon:'力',col:'#ff6b3d',st:{pow:3},desc:'力量 +3：球速快、打手出界多，接到也常被打飛',counter:['c_absorb','wall']},
  spring:{name:'彈力',icon:'跳',col:'#7ad7ff',st:{jmp:3},desc:'彈跳 +3：打點很高，常從攔網上面打；快攻也更快',counter:['c_high','guard']},
  libero:{name:'接球鐵壁',icon:'守',col:'#3ee0a0',st:{rcv:3,spd:1},desc:'接球 +3：飛撲範圍大，防起來的球品質高，一傳幾乎都是 A',counter:['c_seam','a_tool']},
  magic:{name:'魔術舉球',icon:'舉',col:'#ffd23f',st:{set:3},desc:'舉球 +3：一傳普通也敢打快攻、B快、背快；專挑沒人攔的攻手，常跳舉、二次吊',counter:['c_setread','c_read']},
  multi:{name:'百變攻手',icon:'變',col:'#c89bff',st:{pow:1},desc:'吊球、輕打、打手出界、改線路都會，專打防守空檔；空中才決定打哪裡，預判光帶很晚才出現',counter:['c_read','c_tip']},
  server:{name:'發球怪物',icon:'發',col:'#ff9a3c',st:{pow:2},desc:'跳發、跳飄都很兇，專發給一傳最差的人',counter:['d_pass','d_float']},
  tower:{name:'巨塔',icon:'牆',col:'#9ab0ff',st:{blk:3,jmp:1},desc:'攔網 +3：攔網手寬又高，扣球很難過去',counter:['a_tool','c_read']}};
export const hasT=(p,id)=>!!(p&&p.traits&&p.traits.includes(id));
