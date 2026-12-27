// 空（左攻手・高點型）的基本資料。欄位說明和「加新角色還要加哪些」見 index.js；49 招技能在 data/skills/oh2.js
export default {
  id:'sora', ch:'oh2', role:'oh', name:'空', en:'SORA', no:9, color:'#2f7dff',
  // 場上
  type:'高點型', st:{pow:7,jmp:9,spd:6,rcv:4,set:3,blk:6}, note:'跳得最高，能從攔網上面打', ps:'angle',
  feats:{1:['w_kill','w_blk','w_dig','w_long','w_spinL','w_dropB'],2:['m_tool','m_grudge','m_row','m_lock','m_back'],3:['s_kill','s_row','s_stuff','s_late']},
  // 模型載好之前、載不到模型時
  hair:'#26324e', style:'spiky', waitHair:'#2747a8', skin:'b-o-girl2',
  // 立繪
  art:{url:'skins/_temp/art/sora.webp',w:755,h:1216,face:[.64,.11,.25],
    expr:{url:'skins/_temp/art/expr/sora.webp',box:[.5684,.0806,.1722,.0809],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  mini:{hair:['flip','#4672c4','#ff9a4a'],eye:['wide','#4a8af0'],brow:'high',mouth:'grin',C:['#ffffff','#2f7dff']},
  // 台詞
  quote:'攔網再高，我也從上面打下去。',
  poke:['看我跳多高！','天空沒有天花板啦！'],
  voice:[
    '你在看海報。我在看你。……要進來嗎？',
    '再一個人，社團就能留下來。',
    '你喜歡球在天上的時候嗎？',
    '嗯。我在上面等你。',
    '我是空。跳起來的時候，很安靜喔。',
    '全國的體育館，天花板應該很高吧。',
    '{王牌}。{特質說明}。……從上面看，會比較清楚。',
    '慢慢來。{對策}',
    '我先上去了。',
    '贏了。剛剛那一下，好久好久。',
    '你剛剛在下面張嘴巴。',
    '……今天，跳得不夠高。',
    '再跳一次。你幫我數。',
    '歡迎。這裡的天空，分你一點。',
    '全國的天花板……原來這麼近。',
    '煙火比我跳得還高呢。',
    '錦旗掛三公尺零五。我量過了。'],
  // 劇情、生涯
  rar:2, career:{teach:'jmp', train:['jmp','今天要摸到更高。'], bond:'去屋頂吹風？',
    tale:['「屋頂的門今天沒鎖。要不要上去？」','「你有沒有想過，天空其實很吵？」']},
};
