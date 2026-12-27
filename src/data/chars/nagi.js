// 凪（左攻手・全能型）的基本資料。欄位說明和「加新角色還要加哪些」見 index.js；49 招技能在 data/skills/oh3.js
export default {
  id:'nagi', ch:'oh3', role:'oh', name:'凪', en:'NAGI', no:6, color:'#a6e22e',
  // 場上
  type:'全能型', st:{pow:7,jmp:7,spd:7,rcv:6,set:4,blk:5}, note:'接球也穩', ps:'safe',
  feats:{1:['w_recv','w_dig','w_kill','w_save','w_spinR','w_drop'],2:['m_grudge','m_seen','m_hunt','m_dig','m_row'],3:['s_kill','s_dig','s_long','s_late']},
  // 模型載好之前、載不到模型時
  hair:'#4a3214', style:'short', waitHair:'#7a5642', skin:'b-o-girl1',
  // 立繪
  art:{url:'skins/_temp/art/nagi.webp',w:495,h:1216,face:[.52,.1,.25],
    expr:{url:'skins/_temp/art/expr/nagi.webp',box:[.4293,.0694,.242,.0746],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  mini:{hair:['bob','#b88a68'],eye:['calm','#8ac020'],brow:'sad',mouth:'smile',C:['#ffffff','#a6e22e']},
  // 台詞
  quote:'爛球給我，我來處理。',
  poke:['嗯？需要幫忙嗎。','慢慢來，球不會跑掉。……會跑掉。'],
  voice:[
    '站著腳會痠喔。進來喝杯茶吧。',
    '還差一個人呢。不然月底就要說再見了。',
    '你會打排球嗎？不會也沒關係喔。',
    '好呀。失手的話，我幫你收。',
    '我是凪。爛球給我就好。',
    '要不要一起去全國看看？',
    '{王牌}呢，{特質說明}。聽起來有點辛苦。',
    '不用急喔。{對策}',
    '深呼吸。後面有我。',
    '贏了呢。……呼，其實我手一直在抖。',
    '大家都很努力喔。茶泡好了。',
    '輸了呢。先把汗擦一擦吧。',
    '休息一下，再贏回來。',
    '歡迎。不燙了，喝吧。',
    '全國冠軍呢。……先讓我坐一下。',
    '慢慢吃，還有很多喔。',
    '考試的事，明天再想吧。'],
  // 劇情、生涯
  rar:2, career:{join:2, teach:'rcv', train:['rcv','爛球，丟給我看看。'], bond:'要不要喝茶？',
    tale:['「茶泡好了。不急著走吧？」','「有些話，熱的時候說比較好。」']},
};
