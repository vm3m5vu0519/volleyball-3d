// 嵐（中間手・平衡型）的基本資料。欄位說明和「加新角色還要加哪些」見 index.js；49 招技能在 data/skills/mb3.js
export default {
  id:'ran', ch:'mb3', role:'mb', name:'嵐', en:'RAN', no:11, color:'#3fe0a8',
  // 場上
  type:'平衡型', st:{pow:6,jmp:7,spd:7,rcv:5,set:4,blk:7}, note:'快攻和攔網都穩', ps:'bal',
  feats:{1:['w_blk','w_dig','w_quick','w_recv','w_drop'],2:['m_lock','m_seen','m_quick','m_dig'],3:['s_stuff','s_kill','s_late','s_long']},
  // 模型載好之前、載不到模型時
  hair:'#7a3a7a', style:'pony', waitHair:'#23262c', skin:'b-o-twist1',
  // 立繪
  art:{url:'skins/_temp/art/ran.webp',w:583,h:1600,face:[.47,.13,.25],
    expr:{url:'skins/_temp/art/expr/ran.webp',box:[.3278,.1101,.2669,.071],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  mini:{f:1,hair:['tail','#22344a','#3fe0a8','#2fae88'],eye:['wide','#2fc890'],brow:'fierce',mouth:'shout',C:['#23283a','#3fe0a8']},
  // 台詞
  quote:'網前這一步，我不會讓。',
  poke:['別鬧。……要對練的話可以。','風向不錯，適合跳發。'],
  voice:[
    '喂。看那麼久，是要不要進來啦。',
    '少一個人就廢社。……我、我沒有在擔心。',
    '你會打嗎？不會也沒差，我勉強教你。',
    '瘋子。……好啦，我配合你。',
    '我是嵐。網前這一步，我不會讓。',
    '要打就打到全國。不然多沒意思。',
    '{王牌}，{特質說明}。別被嚇到啦。',
    '只講一次。{對策}',
    '跟緊我。……不是怕你走丟。',
    '還、還可以啦。',
    '笑什麼！我沒有笑！',
    '……嘖。手被打開了。',
    '下次。下次一定擋下來。',
    '來了就來了。……毛巾在那邊。',
    '……今天不是順路。我是專程來贏的。',
    '我吃飽了。這串給你，不是特地留的。',
    '我、我只是順路進來看看。'],
  // 劇情、生涯
  rar:3, career:{teach:'blk', train:['blk','缺一個人扣球。你。'], bond:'剛好順路而已。',
    tale:['「你。留下來。……不是要罵你。」','「門我來鎖。你先不要走。」']},
};
