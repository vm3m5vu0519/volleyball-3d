// 光（中間手・速攻型）的基本資料。欄位說明和「加新角色還要加哪些」見 index.js；49 招技能在 data/skills/mb2.js
export default {
  id:'hikari', ch:'mb2', role:'mb', name:'光', en:'HIKARI', no:10, color:'#ffd23f',
  // 場上
  type:'速攻型', st:{pow:6,jmp:8,spd:9,rcv:3,set:2,blk:5}, note:'起跳最快，快攻幾乎接不到', ps:'tempo',
  feats:{1:['w_quick','w_kill','w_blk','w_run','w_spinL'],2:['m_quick','m_row','m_tool','m_lock','m_grudge'],3:['s_row','s_kill','s_ace','s_stuff']},
  // 模型載好之前、載不到模型時
  hair:'#e8c040', style:'spiky', waitHair:'#f0cf86', skin:'b-o-girl3',
  // 立繪
  art:{url:'skins/_temp/art/hikari.webp',w:515,h:1216,face:[.5,.105,.25],
    expr:{url:'skins/_temp/art/expr/hikari.webp',box:[.424,.0867,.2281,.0762],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  mini:{hair:['wing','#ffe06a','#ffb02a','#f0a020'],eye:['sharp','#e8b800'],brow:'fierce',mouth:'fang',brow2:'#8a6a20',C:['#ffffff','#ffd23f']},
  // 台詞
  quote:'球還沒到，我已經在上面了！',
  poke:['快攻快攻快攻！','眨眼就結束囉！'],
  voice:[
    '第一個！你是今天第一個看海報的！',
    '再一個就滿了！快快快！',
    '會打嗎會打嗎？不會也可以先跑！',
    '收到！我已經在上面了！',
    '我是光！什麼都要第一個！',
    '第一名！全國第一名！',
    '{王牌}！{特質說明}！那我要比他更快！',
    '聽好喔很快喔！{對策}',
    '快攻！現在！走！',
    '贏了！是我先喊的！',
    '你有看到嗎！沒有？太快了對不對！',
    '嗚……我第一個跳，可是第一個落地。',
    '再來再來！我第一個報名！',
    '歡迎！我是第一個跟你說歡迎的！',
    '第一名！！真的是第一名！！',
    '章魚燒！第一顆是我的！……第二顆給你。',
    '明年的第一個優勝，我預約！'],
  // 劇情、生涯
  rar:2, career:{join:2, teach:'spd', train:['spd','快攻快攻！現在！'], bond:'福利社！跑！',
    tale:['「最後走的人關燈！……今天，我們一起最後。」','「等等我！今天換我等你。」']},
};
