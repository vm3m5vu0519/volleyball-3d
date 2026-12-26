// 位置（左攻、中間快攻、右攻、舉球）與各情境的站位


export const ROLES=['oh','mb','op','set'];export const PLAYABLE=['oh','mb','op','set'];
export const ROLE={oh:{name:'左攻手',short:'左',desc:'左邊網前的主力攻手，舉球員最常托給你'},
  mb:{name:'中間手',short:'中',desc:'網中央的快攻和攔網。舉球前先起跳，舉球員就會托快攻給你'},
  op:{name:'右攻手',short:'右',desc:'右邊網前的攻手，也負責攔對方的左攻手'},
  set:{name:'舉球員',short:'舉',desc:'負責第二球：準星對準要托給的攻手，按擊球鍵舉球；吊球鍵二次吊球'}};
// 站位（d＝離網距離、z＝左右）：r 接發球、a 等托球（助跑起點）、c 掩護、g 防守
export const SPOT={oh:{r:{d:5.2,z:-3},a:{d:3.8,z:-3.3},c:{d:4.8,z:-2.2},g:{d:6.6,z:-2.8}},
  mb:{r:{d:6.0,z:-.4},a:{d:3.2,z:.2},c:{d:3.2,z:0},g:{d:6.8,z:0}},
  op:{r:{d:5.2,z:3},a:{d:3.8,z:3.3},c:{d:4.8,z:2.2},g:{d:6.6,z:2.8}},
  set:{r:{d:1.0,z:2.4},a:{d:.9,z:.9},c:{d:2.4,z:1},g:{d:4.6,z:1.2}}};
