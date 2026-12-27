// 晴（左攻手・重砲型）的基本資料。欄位說明和「加新角色還要加哪些」見 index.js；49 招技能在 data/skills/oh1.js
export default {
  id:'haru', ch:'oh1', role:'oh', name:'晴', en:'HARU', no:5, color:'#ff7a1a',
  // 場上
  type:'重砲型', st:{pow:9,jmp:7,spd:6,rcv:4,set:3,blk:5}, note:'扣球最重', ps:'power',
  feats:{1:['w_kill','w_recv','w_long','w_srvp','w_spinL'],2:['m_grudge','m_tool','m_heavy','m_back','m_row'],3:['s_kill','s_heavy','s_row','s_revenge']},
  // 模型載好之前、載不到模型時
  hair:'#3a2418', style:'spiky', waitHair:'#f2f2f6', skin:'b-o-girl3',
  // 立繪
  art:{url:'skins/_temp/art/haru.webp',w:617,h:1600,face:[.56,.105,.25],
    expr:{url:'skins/_temp/art/expr/haru.webp',box:[.4485,.0772,.2431,.0891],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  mini:{f:1,hair:['ahoge','#fbfaf4','#ff8a2a','#ff8a2a'],eye:['wide','#ff7a1a'],brow:'up',mouth:'grin',brow2:'#8a6a5a',C:['#2b2c38','#ff7a1a']},
  // 台詞
  quote:'最後一分？交給我，越關鍵我越想打。',
  poke:['欸，戳我幹嘛！要打球嗎？','今天手感超好，托給我！'],
  voice:[
    '抓到了！你看海報超過三秒！',
    '月底前湊不到四個人，就要廢社了啦！',
    '欸！你會打排球嗎！',
    '好！就這樣衝！',
    '我是晴！最後一分都給我打！',
    '目標，全國冠軍！現在就出發！',
    '對面的{王牌}，{特質說明}！聽起來超強！',
    '欸欸，記得喔！{對策}',
    '最關鍵的那球，給我！',
    '贏啦——！！再打一場！',
    '我手還在發燙耶！你摸摸看！',
    '……可惡！差一點點！',
    '再一次！現在！不行嗎？那明天！',
    '歡迎！鞋子借你，走，打球！',
    '贏了————！！全國冠軍耶！！！',
    '雪糕也算飽！再來一支！',
    '社辦保住了！我可以每天最後一個走了！'],
  // 劇情、生涯
  rar:3, career:{teach:'pow', train:['pow','再三十球！陪我！'], bond:'肚子餓了，走！',
    tale:['「欸，陪我收球。……有話想說。」','「等我一下！我鞋帶、鞋帶鬆了！」']},
};
