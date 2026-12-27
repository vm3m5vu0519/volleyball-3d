// 小桃（右攻手・防守型）的基本資料。欄位說明和「加新角色還要加哪些」見 index.js；49 招技能在 data/skills/op3.js
export default {
  id:'momo', ch:'op3', role:'op', name:'小桃', en:'MOMO', no:8, color:'#ff5fb0',
  // 場上
  type:'防守型', st:{pow:5,jmp:5,spd:7,rcv:9,set:5,blk:4}, note:'一傳最穩', ps:'safe',
  feats:{1:['w_recv','w_dig','w_save','w_long','w_spinR','w_drop'],2:['m_seen','m_dig','m_hunt','m_grudge'],3:['s_dig','s_rival','s_long','s_late']},
  // 模型載好之前、載不到模型時
  hair:'#7a4a22', style:'bowl', waitHair:'#f7a8cc', skin:'b-o-girl1',
  // 立繪
  art:{url:'skins/_temp/art/momo.webp',w:784,h:1600,face:[.52,.13,.28],
    expr:{url:'skins/_temp/art/expr/momo.webp',box:[.454,.088,.2592,.1013],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  mini:{f:1,hair:['twin','#ffb8cc','#ff5fb0'],eye:['wide','#ff4f9a'],brow:'up',mouth:'fang',x:['tape'],C:['#2b2c38','#ff5fb0']},
  // 台詞
  quote:'還沒落地！都還沒落地！',
  poke:['嘿嘿，抓不到我！','地板是我的朋友！'],
  voice:[
    '接到你了！你是要加入的吧！',
    '還差一個人！不然社團就要落地了！',
    '你會打排球嗎！不會我教你撲！',
    '交給我們！一顆都不會掉！',
    '我是小桃！還沒落地的都是我的！',
    '全國冠軍！我連錦旗都會接住！',
    '對面有{王牌}！{特質說明}耶！嗚哇！',
    '我記起來了喔！{對策}',
    '不要怕！後面有我！',
    '贏了贏了贏了——！！',
    '你看，新的瘀青！像不像獎牌！',
    '嗚……那顆我碰到了的……',
    '再來！我膝蓋還可以！',
    '歡迎！便當分你一半！',
    '贏了————！！眼淚落地了，這個不算！',
    '我做了三層便當！還有章魚燒！',
    '社辦沒有掉下去！我們接住了！'],
  // 劇情、生涯
  rar:2, career:{teach:'rcv', train:['rcv','來丟球給我接！'], bond:'便當做太多了！',
    tale:['「多的便當，還有一個……你要不要？」','「我今天沒有吃完飯。你猜為什麼。」']},
};
