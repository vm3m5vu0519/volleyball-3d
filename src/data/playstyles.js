// 打法風格（每位電腦球員一種，整場固定）和球隊戰術（每隊三個方向各選一種）
//   2026-11-29 使用者：行為模式太少。原本電腦的球路、發球、攔網只有隨機的短期偏好，看不出誰是誰；
//   現在每個人有固定的打法（看得出習慣、可以針對），每隊有戰術（進攻分配、發球策略、防守站位）。
//   參考真實排球的球員類型和戰術（強力主攻／技巧型、讀球／賭跳攔網、周邊／上提防守、追人／壓深／短發）。
//   欄位：shot＝各球路的倍率、add＝各球路額外加的權重（sim/ai/planner.js）；jsrv＝選跳發的倍率；hunt＝發球專找弱點；tempo＝愛打快的；blk＝起跳攔網的倍率
export const PSTYLE={
  bal:{name:'均衡',icon:'均',col:'#b8c4d8',desc:'什麼球都打，沒有明顯的習慣'},
  power:{name:'重砲',icon:'砲',col:'#ff6b3d',desc:'幾乎都用力扣、打長球，很少吊球；發球愛用跳發',shot:{power:1.9,deep:1.4,tip:.3,roll:.3,short:.7,cut:.7},jsrv:1.8},
  tech:{name:'技巧',icon:'巧',col:'#c89bff',desc:'吊球、長吊、打手出界、小斜線特別多，專打沒人的地方；發球多飄球',shot:{tip:2,roll:2,tool:1.8,cut:1.6,power:.45},add:{tip:.16,roll:.1,tool:.05},jsrv:.5},
  angle:{name:'角度',icon:'角',col:'#ff5a7a',desc:'專打直線和小斜線，落點貼著邊線',shot:{line:2.4,cut:2.2,short:1.3,power:.6,seam:.6},add:{line:.22,cut:.06}},
  tempo:{name:'快節奏',icon:'快',col:'#5affc8',desc:'愛打快攻、平快，一傳普通也搶快，攔網還沒站好球就過來了',tempo:1,shot:{power:1.2,short:1.3}},
  safe:{name:'穩健',icon:'穩',col:'#3ee0a0',desc:'不冒險：多打長球和兩人中間，發球求穩不失誤',shot:{deep:1.6,seam:1.5,line:.6,cut:.6,tool:.7},jsrv:.3},
  wall:{name:'攔網狂',icon:'牆',col:'#9ab0ff',desc:'什麼球都跳起來攔，攔網起跳比別人積極',blk:1.3,shot:{power:1.2,tool:1.2}},
  hunter:{name:'發球獵人',icon:'獵',col:'#ffb020',desc:'發球專找一傳最差的人和兩人中間的縫',hunt:1,jsrv:1.2}};
export const PSTYLE_IDS=Object.keys(PSTYLE);
// 每個位置選得到的打法
export const ROLE_PSTYLE={oh:['bal','power','tech','angle','tempo','safe','hunter'],op:['bal','power','tech','angle','safe','wall','hunter'],mb:['bal','tempo','wall','power','safe'],set:['bal','tech','safe','hunter','wall']};
// 12 名角色模板原本的打法（照他的類型）
export const CHAR_PSTYLE={oh1:'power',oh2:'angle',oh3:'safe',mb1:'wall',mb2:'tempo',mb3:'bal',op1:'tempo',op2:'power',op3:'safe',s1:'safe',s2:'tech',s3:'hunter'};
export const psOf=p=>PSTYLE[p&&p.ps]||PSTYLE.bal;
// 球隊戰術：三個方向各選一種
export const TACTICS={
  off:{name:'進攻分配',opts:{bal:['均衡','三個攻擊點都用'],ace:['王牌主義','球多給最強的攻手，關鍵分更明顯'],quick:['快攻優先','一傳好就先打中間快攻'],wide:['兩翼拉開','多給左右兩邊，少打中間']}},
  srv:{name:'發球策略',opts:{bal:['均衡','深角、短球、追人都會'],hunt:['追著弱點','專找一傳最差的人'],deep:['壓深','多發底線兩角，讓一傳離網遠'],short:['短球搶攻','對方站得深就發網前'],bomb:['強攻發球','多用跳發，失誤也多']}},
  def:{name:'防守站位',opts:{bal:['均衡','照攔網和攻手的位置分配'],deep:['守重扣','後排站深，專接重扣和長球；怕吊球'],up:['防吊球','多一個人上提補攔網後面；怕重扣打深']}}};
export const TAC_KEYS=Object.keys(TACTICS);
export const normTac=t=>{const o={};for(const k of TAC_KEYS)o[k]=t&&TACTICS[k].opts[t[k]]?t[k]:'bal';return o;};
export const tacText=t=>TAC_KEYS.map(k=>TACTICS[k].opts[(t&&t[k])||'bal'][0]).join('・');
// 個性（每位電腦球員每場抽一種，sim/ai/mood.js）：risk 愛不愛冒險、blk 攔網起跳的倍率、want 多想要球、clutch 關鍵分要球、grit 落後時更拚
export const PERS={rash:{name:'衝動',risk:.25,blk:1.15,want:1.1},calm:{name:'冷靜',risk:-.2,blk:.92,want:.95},star:{name:'愛現',risk:.05,clutch:1,want:1.25},grit:{name:'不服輸',grit:1}};
export const PERS_IDS=Object.keys(PERS);
