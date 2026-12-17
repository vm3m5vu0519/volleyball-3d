// 內建 VRM 角色模型清單、預設對應


export const SK_ROLES=['oh','mb','op','set'];
// 內建角色：授權允許在遊戲中使用和轉載的 VRM（隨遊戲一起發佈，不存進瀏覽器）
export const BUILTIN=[{id:'b-girl',name:'三葉（pixiv 範例）',url:'skins/girl.vrm.wasm',credit:'three-vrm-girl © pixiv Inc.'},
  {id:'b-twist',name:'藍葉（pixiv 範例）',url:'skins/twist.vrm.wasm',credit:'VRM1_Constraint_Twist_Sample © pixiv Inc.'},
  {id:'b-seed',name:'Seed-san',url:'skins/seed.vrm.wasm',credit:'Seed-san model by VirtualCast, Inc.（VRM Public License 1.0）'},
  {id:'b-fumi',name:'櫻田文莉也',url:'skins/Sakurada_Fumiriya.vrm.wasm',credit:'Sakurada Fumiriya © pixiv（VRoid 範例，CC0）'},
  {id:'b-shino',name:'千駄谷篠',url:'skins/Sendagaya_Shino.vrm.wasm',credit:'Sendagaya Shino © pixiv（VRoid 範例，CC0）'},
  {id:'b-shibu',name:'千駄谷澀',url:'skins/Sendagaya_Shibu.vrm.wasm',credit:'Sendagaya Shibu © pixiv（VRoid 範例，CC0）'},
  {id:'b-vita',name:'Vita',url:'skins/Vita.vrm.wasm',credit:'Vita © pixiv（VRoid 範例，CC0）'},
  {id:'b-vivi',name:'Vivi',url:'skins/Vivi.vrm.wasm',credit:'Vivi © pixiv（VRoid 範例，CC0）'},
  {id:'b-vic',name:'Victoria',url:'skins/Victoria_Rubin.vrm.wasm',credit:'Victoria Rubin © pixiv（VRoid 範例，CC0）'},
  {id:'b-hair',name:'髮型範例',url:'skins/HairSample_Female.vrm.wasm',credit:'HairSample_Female © pixiv（VRoid 範例，CC0）'},
  {id:'b-dshibu',name:'暗黑澀',url:'skins/Darkness_Shibu.vrm.wasm',credit:'Darkness Shibu © pixiv（VRoid 範例，CC0）'}];
// 暫時版角色（等使用者檢查，還不是正式角色）：只會出現在「角色外觀」清單讓人自己選，不會被排進預設陣容、對手的隨機外觀、6 人制的替補外觀。
//   模型檔放 skins/_temp/（沒進版本庫；檔案不在就自動略過）。flatHair＝髮片頭髮（見 view/character/rig.js）
export const TEMP_SKINS=[{id:'b-t-haru',name:'晴（暫時版）',url:'skins/_temp/haru_m6.vrm.wasm',credit:'原創角色「晴」（暫時版，尚未定案）',flatHair:1,temp:1}];
// 預設：雙方 8 個人都套角色。上衣會染成隊伍顏色，同一個模型也會換不同髮色，分得出誰是誰
export const SKIN_DEFAULT={oh:'b-shino',mb:'b-girl',op:'b-hair',set:'b-vivi'};export const OPP_SKIN={oh:'b-shibu',mb:'b-twist',op:'b-fumi',set:'b-vic'};

// 每位球員的樣貌（選角畫面選了誰，場上就換成誰的樣子）。每個位置的第一位＝SKIN_DEFAULT，預設陣容的樣子不變
export const CHAR_SKIN={oh1:'b-shino',oh2:'b-dshibu',oh3:'b-shibu',mb1:'b-girl',mb2:'b-vita',mb3:'b-twist',op1:'b-hair',op2:'b-seed',op3:'b-fumi',s1:'b-vivi',s2:'b-vic',s3:'b-girl'};
