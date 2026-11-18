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
// 預設：雙方 8 個人都套角色。上衣會染成隊伍顏色，同一個模型也會換不同髮色，分得出誰是誰
export const SKIN_DEFAULT={oh:'b-shino',mb:'b-girl',op:'b-hair',set:'b-vivi'};export const OPP_SKIN={oh:'b-shibu',mb:'b-twist',op:'b-fumi',set:'b-vic'};

export const CHAR_SKIN={go:'b-shino',ryu:'b-dshibu',kenta:'b-shibu',taiki:'b-girl',sho:'b-vita',ren:'b-twist',misaki:'b-hair',shan:'b-seed',fu:'b-fumi',momo:'b-vivi',yukina:'b-vic',ming:'b-girl'};
