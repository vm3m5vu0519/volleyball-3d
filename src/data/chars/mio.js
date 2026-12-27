// 澪（舉球員・精準型）的基本資料。欄位說明和「加新角色還要加哪些」見 index.js；49 招技能在 data/skills/s1.js
export default {
  id:'mio', ch:'s1', role:'set', name:'澪', en:'MIO', no:2, color:'#3aa0ff',
  // 場上
  type:'精準型', st:{pow:3,jmp:5,spd:7,rcv:5,set:9,blk:4}, note:'托球最準', ps:'safe',
  feats:{1:['w_set','w_var','w_ast','w_dig','w_skyS','w_drop'],2:['m_set','m_ast','m_var','m_hunt'],3:['s_set','s_ast','s_long','s_late']},
  // 模型載好之前、載不到模型時
  hair:'#f07aa0', style:'buns', waitHair:'#26335f', skin:'b-o-girl2',
  // 立繪
  art:{url:'skins/_temp/art/mio.webp',w:577,h:1600,face:[.56,.11,.25],
    expr:{url:'skins/_temp/art/expr/mio.webp',box:[.3928,.0798,.286,.0727],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  mini:{f:1,hair:['sleek','#33508f','#35bdf2'],eye:['calm','#3a80f0'],brow:'flat',mouth:'smile',C:['#ffffff','#3aa0ff']},
  // 台詞
  quote:'先看完對面怎麼站，再決定球給誰。',
  poke:['……有事嗎。戰術板在那邊。','你的習慣，我都記下來了。'],
  voice:[
    '……你站在那裡三秒了。進來吧，外面冷。',
    '月底前湊不到四個人，就廢社。現在三個。',
    '你會打排球嗎。會不會都可以，我記一下。',
    '可以。我寫進戰術裡。',
    '我是澪。球給誰，我決定。',
    '目標是全國。機率很低，所以要算仔細。',
    '{王牌}，{特質說明}。我查了三天。',
    '{對策}',
    '照計畫來。計畫壞了，就看我。',
    '贏了。……嗯，比我算的好。',
    '最後那球，我看到了。',
    '輸了。原因我寫了兩頁。',
    '明天再約一場。今天先睡。',
    '背號我已經排好了。歡迎。',
    '……記分板我看了三次。是真的。',
    '社費剩三百四十元。吃到半飽。',
    '冷氣有人來修了。球網的帳，也清了。'],
  // 劇情、生涯
  rar:3, career:{teach:'set', train:['set','托球，我幫你看。'], bond:'……有空嗎。',
    tale:['「……今天，可以晚五分鐘走嗎。」','「有一件事，我算了三年還沒算出來。」']},
};
