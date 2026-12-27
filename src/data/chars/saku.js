// 朔（舉球員・快攻型）的基本資料。欄位說明和「加新角色還要加哪些」見 index.js；49 招技能在 data/skills/s3.js
export default {
  id:'saku', ch:'s3', role:'set', name:'朔', en:'SAKU', no:7, color:'#ffcf33',
  // 場上
  type:'快攻型', st:{pow:3,jmp:5,spd:8,rcv:5,set:8,blk:4}, note:'節奏快，愛打快攻', ps:'hunter',
  feats:{1:['w_ast','w_var','w_set','w_run','w_skyS'],2:['m_ast','m_set','m_var','m_hunt'],3:['s_ast','s_set','s_run','s_ace']},
  // 模型載好之前、載不到模型時
  hair:'#5a3a20', style:'bowl', waitHair:'#e8d3a0', skin:'b-m-saku',
  // 立繪
  art:{url:'skins/_temp/art/saku.webp',w:779,h:1600,face:[.5,.094,.23],
    expr:{url:'skins/_temp/art/expr/saku.webp',box:[.3987,.0727,.1611,.0683],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  mini:{hair:['fluff','#eef0b8'],eye:['half','#d8b000'],brow:'up',mouth:'smirk',brow2:'#8a8a50',C:['#ffffff','#e8c000']},
  // 台詞
  quote:'下一球給誰，猜猜看。',
  poke:['猜猜我要托給誰？','別急，好戲在後頭。'],
  voice:[
    '頭條：可疑人物盯著海報三秒。進來受訪吧。',
    '快訊：缺一人，月底廢社。',
    '請問會打排球嗎？這是獨家專訪。',
    '這個我可以寫三版。',
    '我是朔。下一球給誰，猜猜看。',
    '頭條先寫好了：「全國冠軍」。日期空著。',
    '{王牌}，{特質說明}。數字很難看，對我們來說。',
    '內幕消息。{對策}',
    '同一個姿勢，三種球。準備好了？',
    '號外！我們贏了！',
    '剛剛那張，我沒有慢。',
    '今天的標題，我不想寫。',
    '更正啟事：下一場，我們贏。',
    '獨家：又多一個人了。歡迎。',
    '頭條只要四個字。「我們贏了」。',
    '來，看這邊。嘴巴有醬也要拍。',
    '這次我預測，照片會拍得很好。'],
  // 劇情、生涯
  rar:2, career:{join:3, teach:'set', train:['set','猜猜我舉哪邊。'], bond:'有好東西給你看。',
    tale:['「有張照片，我想先給你看。」','「獨家。只講給一個人聽。」']},
};
