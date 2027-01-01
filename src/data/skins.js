// 內建 VRM 角色模型清單、預設對應
import { mapCh } from './chars/index.js';
import { ROLES } from './roles.js';


export const SK_ROLES=ROLES;
// 內建角色：授權允許在遊戲中使用和轉載的 VRM（隨遊戲一起發佈，不存進瀏覽器）
export const BUILTIN=[{id:'b-girl',name:'三葉（pixiv 範例）',url:'skins/girl.vrm.wasm',credit:'three-vrm-girl © pixiv Inc.'},
  {id:'b-twist',name:'藍葉（pixiv 範例）',url:'skins/twist.vrm.wasm',credit:'VRM1_Constraint_Twist_Sample © pixiv Inc.'},
  {id:'b-seed',name:'Seed-san',mouth:[0,1.344,.034],url:'skins/seed.vrm.wasm',credit:'Seed-san model by VirtualCast, Inc.（VRM Public License 1.0）'},
  {id:'b-fumi',name:'櫻田文莉也',url:'skins/Sakurada_Fumiriya.vrm.wasm',credit:'Sakurada Fumiriya © pixiv（VRoid 範例，CC0）'},
  {id:'b-shino',name:'千駄谷篠',url:'skins/Sendagaya_Shino.vrm.wasm',credit:'Sendagaya Shino © pixiv（VRoid 範例，CC0）'},
  {id:'b-shibu',name:'千駄谷澀',url:'skins/Sendagaya_Shibu.vrm.wasm',credit:'Sendagaya Shibu © pixiv（VRoid 範例，CC0）'},
  {id:'b-vita',name:'Vita',url:'skins/Vita.vrm.wasm',credit:'Vita © pixiv（VRoid 範例，CC0）'},
  {id:'b-vivi',name:'Vivi',url:'skins/Vivi.vrm.wasm',credit:'Vivi © pixiv（VRoid 範例，CC0）'},
  {id:'b-vic',name:'Victoria',url:'skins/Victoria_Rubin.vrm.wasm',credit:'Victoria Rubin © pixiv（VRoid 範例，CC0）'},
  {id:'b-hair',name:'髮型範例',url:'skins/HairSample_Female.vrm.wasm',credit:'HairSample_Female © pixiv（VRoid 範例，CC0）'},
  {id:'b-dshibu',name:'暗黑澀',url:'skins/Darkness_Shibu.vrm.wasm',credit:'Darkness Shibu © pixiv（VRoid 範例，CC0）'}];
// 暫時版角色：出現在「角色外觀」清單，不會被排進對手的隨機外觀。
//   ch＝做好的是哪一位場上角色（2026-12-25 使用者：「幾個有做出來的角色直接套用」）：模型載得到就換成那位的樣子，載不到維持原本的
//   模型檔放 skins/_temp/（沒進版本庫；檔案不在就自動略過）。flatHair＝髮片頭髮（見 view/character/rig.js）
//   of＝跟哪一個角色共用模型檔；wear＝穿脫的部件（0＝脫掉，或別的角色的代號），部件名稱見 view/character/dress.js
// 對手全隊同一款球衣（顏色跟著隊伍），人靠髮型、髮色和背號分辨
const OPP_JERSEY={base:'T',side:'D',sleeve:'D',trim:'#ffffff',num:'#ffffff',no:'D',shorts:'D',stripe:'T',pad:'#22212a',sock:'#f2f2f6',shoe:'#f6f6fa'};
export const TEMP_SKINS=[{id:'b-t-haru',name:'晴（暫時版）',url:'skins/_temp/haru_up.vrm.wasm',lod:1,wear:{coat:0},credit:'原創角色「晴」（同事最新版原樣，暫時版，尚未定案；與同事合作）',temp:1},
  {id:'b-t-haru-coat',name:'晴・外套（暫時版）',of:'b-t-haru',credit:'原創角色「晴」（同事最新版原樣，暫時版，尚未定案；與同事合作）',temp:1},
  {id:'b-t-haru2',name:'晴・照新圖（暫時版）',url:'skins/_temp/haru_m1.vrm.wasm',lod:1,wear:{coat:0},ch:'oh1',credit:'原創角色「晴」（臉和身體：同事 2026-12-29 版用編輯器調整，頭髮：同事 three.js 版修改，暫時版，尚未定案；與同事合作）',temp:1,tall:1.65},
  {id:'b-t-haru3',name:'晴・短髮球衣（暫時版）',url:'skins/_temp/haru_k1.vrm.wasm',ch:'oh1',credit:'原創角色「晴」（同事最新版的臉、身體、鞋子，換短髮和球衣；頭髮形狀用 Pixal3D（MIT）從參考圖生成後整理，暫時版，尚未定案；與同事合作）',temp:1},
  {id:'b-t-ran',name:'嵐（暫時版）',url:'skins/_temp/ran_n1.vrm.wasm',lod:1,wear:{coat:0},ch:'mb3',credit:'原創角色「嵐」（暫時版，尚未定案）；臉以 VRM1_Constraint_Twist_Sample © pixiv Inc.（VRM Public License 1.0）為底修改',temp:1,cap:'#2f2d36',tall:1.86},
  {id:'b-t-ran-coat',name:'嵐・綁外套（暫時版）',of:'b-t-ran',credit:'原創角色「嵐」（暫時版，尚未定案）；臉以 VRM1_Constraint_Twist_Sample © pixiv Inc.（VRM Public License 1.0）為底修改',temp:1,tall:1.86},
  {id:'b-t-mio',name:'澪（暫時版）',url:'skins/_temp/mio_t5.vrm.wasm',lod:1,credit:'原創角色「澪」（暫時版，尚未定案）；臉以 VRM1_Constraint_Twist_Sample © pixiv Inc.（VRM Public License 1.0）為底修改',temp:1,tall:1.83},
  {id:'b-t-mio-lite',name:'澪・不穿外套（暫時版）',of:'b-t-mio',wear:{coat:0},credit:'原創角色「澪」（暫時版，尚未定案）；臉以 VRM1_Constraint_Twist_Sample © pixiv Inc.（VRM Public License 1.0）為底修改',temp:1,tall:1.83},
  // 還沒有自己模型的隊友：先用現有的模型當替身，換成立繪的髮色（2026-12-26 試玩：場上的人跟選人頁的立繪不是同一個人）。做好本人的模型就把那一行換掉
  //   hair＝[主色, 挑染]；eye 眼睛；acc 衣服配件的代表色；ahoge:0 拿掉呆毛（只有晴有）；cap 綁馬尾的人露出的頭皮塗成什麼顏色；smile:1 嘴角上揚；cut＝[高度, 剩幾成] 長髮剪短；tails 加髮束（tails.js）：'twin' 雙馬尾、'flip' 髮尾外翹、'front' 耳前垂兩把、'braid' 側邊麻花辮；iris 虹膜在臉部貼圖的位置；jersey＝便服改成球衣短褲（view/character/jersey.js，顏色 'T' 隊伍色、'D' 隊伍深色）
  {id:'b-m-sora',name:'空（暫時版）',url:'skins/_temp/sora_n1.vrm.wasm',lod:1,wear:{coat:0},ch:'oh2',credit:'原創角色「空」（暫時版，尚未定案）；臉以 VRM1_Constraint_Twist_Sample © pixiv Inc.（VRM Public License 1.0）為底修改',temp:1,tall:1.75},
  {id:'b-t-nagi',name:'凪（暫時版）',url:'skins/_temp/nagi_n1.vrm.wasm',lod:1,wear:{coat:0},ch:'oh3',credit:'原創角色「凪」（暫時版，尚未定案）；臉以 VRM1_Constraint_Twist_Sample © pixiv Inc.（VRM Public License 1.0）為底修改',temp:1},
  {id:'b-t-hikari',name:'光（暫時版）',url:'skins/_temp/hikari_n1.vrm.wasm',lod:1,wear:{coat:0},ch:'mb2',credit:'原創角色「光」（暫時版，尚未定案）；臉以 VRM1_Constraint_Twist_Sample © pixiv Inc.（VRM Public License 1.0）為底修改',temp:1,tall:1.8},
  {id:'b-t-akane',name:'茜（暫時版）',url:'skins/_temp/akane_n1.vrm.wasm',lod:1,wear:{coat:0},credit:'原創角色「茜」（暫時版，尚未定案）；臉以 VRM1_Constraint_Twist_Sample © pixiv Inc.（VRM Public License 1.0）為底修改',temp:1,cap:'#e8622a',tall:1.8},
  // 同事 2026-12-29 那包的模型，外觀數值在 art/three/pack-1229/，用 tools/chara/three/import_glb.mjs 轉的
  {id:'b-c-akane',name:'茜・同事版（暫時版）',url:'skins/_temp/akane_c1.vrm.wasm',lod:1,ch:'op1',wear:{coat:0},credit:'原創角色「茜」（模型：同事 2026-12-29 版，暫時版，尚未定案；與同事合作）',temp:1,tall:1.8},
  {id:'b-c-akane-coat',name:'茜・同事版・外套（暫時版）',of:'b-c-akane',credit:'原創角色「茜」（模型：同事 2026-12-29 版，暫時版，尚未定案；與同事合作）',temp:1,tall:1.8},
  {id:'b-c-akane2',name:'茜・同事版短髮（暫時版）',url:'skins/_temp/akane2_c1.vrm.wasm',lod:1,credit:'原創角色「茜」（模型：同事 2026-12-29 版，暫時版，尚未定案；與同事合作）',temp:1,tall:1.8},
  {id:'b-c-mio',name:'澪・同事版（暫時版）',url:'skins/_temp/mio_c1.vrm.wasm',lod:1,credit:'原創角色「澪」（模型：同事 2026-12-29 版，暫時版，尚未定案；與同事合作）',temp:1,tall:1.83},
  {id:'b-c-mio-lite',name:'澪・同事版・不穿外套（暫時版）',of:'b-c-mio',ch:'s1',wear:{coat:0},credit:'原創角色「澪」（模型：同事 2026-12-29 版，暫時版，尚未定案；與同事合作）',temp:1,tall:1.83},
  {id:'b-c-mio2',name:'澪・同事版包頭（暫時版）',url:'skins/_temp/mio2_c1.vrm.wasm',lod:1,credit:'原創角色「澪」（模型：同事 2026-12-29 版，暫時版，尚未定案；與同事合作）',temp:1,tall:1.83},
  {id:'b-c-haru',name:'晴・同事版雙辮（暫時版）',url:'skins/_temp/haru_c1.vrm.wasm',lod:1,credit:'原創角色「晴」（模型：同事 2026-12-29 版，暫時版，尚未定案；與同事合作）',temp:1,tall:1.65},
  {id:'b-c-haru-lite',name:'晴・同事版雙辮・不穿外套（暫時版）',of:'b-c-haru',ch:'oh1',wear:{coat:0},credit:'原創角色「晴」（模型：同事 2026-12-29 版，暫時版，尚未定案；與同事合作）',temp:1,tall:1.65},
  {id:'b-t-momo',name:'小桃（暫時版）',url:'skins/_temp/momo_n1.vrm.wasm',lod:1,ch:'op3',credit:'原創角色「小桃」（暫時版，尚未定案）；臉以 VRM1_Constraint_Twist_Sample © pixiv Inc.（VRM Public License 1.0）為底修改',temp:1,tall:1.66},
  {id:'b-t-yuki',name:'雪（暫時版）',url:'skins/_temp/yuki_n1.vrm.wasm',lod:1,wear:{coat:0},ch:'s2',credit:'原創角色「雪」（暫時版，尚未定案）；臉以 VRM1_Constraint_Twist_Sample © pixiv Inc.（VRM Public License 1.0）為底修改',temp:1,tall:1.83},
  {id:'b-m-gaku',tall:1.9,name:'岳（替身）',of:'b-fumi',hair:['#cfcfda','#b4b4c2'],eye:'#8a5ad8',jersey:{base:'#f6f6fa',side:'#6a2fc0',sleeve:'#2a2834',trim:'#6a2fc0',num:'#6a2fc0',shorts:'#35333f',stripe:'#6a2fc0',pad:'#22212a',sock:'#2a2834',shoe:'#e9e4f8',mid:1,broad:.5,head:.93,bang:.22,mature:.72},ch:'mb1',credit:'Sakurada Fumiriya © pixiv（VRoid 範例，CC0），換髮色、球衣',temp:1},
  {id:'b-m-jin',tall:1.86,name:'迅（替身）',of:'b-fumi',hair:['#34303a','#c02a35'],eye:'#d23a44',jersey:{base:'#f4f4f6',side:'#2a2830',sleeve:'#2a2830',trim:'#c9252f',num:'#c9252f',shorts:'#2a2830',stripe:'#c9252f',pad:'#22212a',sock:'#2a2830',shoe:'#f4e4e4',broad:.08,collar:'#cf1f2c',arm:['#2a2830','#c9252f'],leg:'#2f2d36'},ch:'op2',credit:'Sakurada Fumiriya © pixiv（VRoid 範例，CC0），換髮色、球衣',temp:1},
  {id:'b-m-saku',tall:1.86,name:'朔（替身）',of:'b-fumi',hair:['#f0e0b8','#e0cc98'],eye:'#d8a62c',jersey:{base:'#fbfbf8',side:'#f0b818',sleeve:'#fbfbf8',trim:'#f0b818',num:'#26262f',shorts:'#2a2a33',stripe:'#f0b818',pad:'#22212a',sock:'#26262f',shoe:'#fbf6e2'},ch:'s3',credit:'Sakurada Fumiriya © pixiv（VRoid 範例，CC0），換髮色、球衣',temp:1},
  // 對手用的：同樣幾個像球員的模型，換髮色、髮型，全隊同一款球衣（opp＝可以被抽到當對手）
  {id:'b-o-fumi1',tall:1.86,name:'對手一',of:'b-fumi',hair:['#8a5a3c','#6e452c'],eye:'#8a5a30',jersey:OPP_JERSEY,credit:'Sakurada Fumiriya © pixiv（VRoid 範例，CC0），換髮色、球衣',temp:1,opp:1},
  {id:'b-o-fumi2',tall:1.86,name:'對手二',of:'b-fumi',hair:['#8f9cb8','#76839f'],eye:'#4a78c0',jersey:{...OPP_JERSEY,bang:.45,mature:.86},credit:'Sakurada Fumiriya © pixiv（VRoid 範例，CC0），換髮色、球衣',temp:1,opp:1},
  {id:'b-o-fumi3',tall:1.86,name:'對手三',of:'b-fumi',hair:['#d0643a','#a84c28'],eye:'#4a9a60',jersey:{...OPP_JERSEY,mature:.92,broad:.16},credit:'Sakurada Fumiriya © pixiv（VRoid 範例，CC0），換髮色、球衣',temp:1,opp:1},
  {id:'b-o-girl1',name:'對手四',of:'b-girl',hair:['#9a6a4a','#9a6a4a'],cut:[1.36,.12],jersey:OPP_JERSEY,credit:'three-vrm-girl © pixiv Inc.（換髮色、球衣）',temp:1,opp:1},
  {id:'b-o-girl2',name:'對手五',of:'b-girl',hair:['#7fae6a','#7fae6a'],jersey:OPP_JERSEY,credit:'three-vrm-girl © pixiv Inc.（換髮色、球衣）',temp:1,opp:1},
  {id:'b-o-girl3',name:'對手六',of:'b-girl',hair:['#ecd6a2','#ecd6a2'],cut:[1.30,.26],jersey:OPP_JERSEY,credit:'three-vrm-girl © pixiv Inc.（換髮色、球衣）',temp:1,opp:1},
  {id:'b-o-twist1',name:'對手七',of:'b-twist',hair:['#3a343c','#3a343c'],cut:[1.38,.14],jersey:OPP_JERSEY,credit:'VRM1_Constraint_Twist_Sample © pixiv Inc.（換髮色、球衣）',temp:1,opp:1},
  {id:'b-o-twist2',name:'對手八',of:'b-twist',hair:['#b0404f','#b0404f'],cut:[1.30,.26],jersey:OPP_JERSEY,credit:'VRM1_Constraint_Twist_Sample © pixiv Inc.（換髮色、球衣）',temp:1,opp:1}];
// 模型載好之前，素色人偶頭髮的顏色（照立繪）
export const WAIT_HAIR=mapCh('waitHair');
// 洋裝、便服、盔甲、沒換球衣的範例角色：不像球員，不排進比賽（自己在角色外觀指定的不擋）
export const OFF_COURT=['b-girl','b-twist','b-seed','b-fumi','b-shino','b-shibu','b-vita','b-vivi','b-vic','b-hair','b-dshibu'];
// 預設：雙方 8 個人都套角色。上衣會染成隊伍顏色，同一個模型也會換不同髮色，分得出誰是誰
export const SKIN_DEFAULT={oh:'b-o-girl3',mb:'b-m-gaku',op:'b-o-twist1',set:'b-o-girl2'};export const OPP_SKIN={oh:'b-o-fumi1',mb:'b-o-fumi3',op:'b-o-twist2',set:'b-o-girl3'};

// 每位球員的樣貌（選角畫面選了誰，場上就換成誰的樣子）。這張是「載不到暫時版模型時」用的，平常會被上面有 ch 的那幾筆蓋過去。只放像球員的
export const CHAR_SKIN=mapCh('skin');
