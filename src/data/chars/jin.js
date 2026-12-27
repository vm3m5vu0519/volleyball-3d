// 迅（右攻手・力量型）的基本資料。欄位說明和「加新角色還要加哪些」見 index.js；49 招技能在 data/skills/op2.js
export default {
  id:'jin', ch:'op2', role:'op', name:'迅', en:'JIN', no:1, color:'#ff3b3b',
  // 場上
  type:'力量型', st:{pow:8,jmp:6,spd:5,rcv:6,set:3,blk:7}, note:'右邊重砲，也很會攔', ps:'power',
  feats:{1:['w_kill','w_blk','w_long','w_srvp','w_spinL','w_drop'],2:['m_heavy','m_tool','m_lock','m_grudge','m_row'],3:['s_kill','s_heavy','s_stuff','s_revenge']},
  // 模型載好之前、載不到模型時
  hair:'#2a2a33', style:'short', waitHair:'#2b2730', skin:'b-m-jin',
  // 立繪
  art:{url:'skins/_temp/art/jin.webp',w:615,h:1600,face:[.5,.105,.25],
    expr:{url:'skins/_temp/art/expr/jin.webp',box:[.4203,.0663,.2226,.0722],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  mini:{hair:['spike','#2c2836','#e8303a','#c0283a'],eye:['fierce','#ff3030'],brow:'fierce',mouth:'grin',C:['#ffffff','#ff3b3b']},
  // 台詞
  quote:'後排也是我的起跳點。',
  poke:['哼，想偷學我的扣球？','速度，才是正義。'],
  voice:[
    '喂！看海報的！你敢不敢打！',
    '少一個人就廢社。可惡，我才不要！',
    '會不會打？講大聲一點！',
    '爽快！就這樣打！',
    '我是迅。後排也是我的起跳點！',
    '全國冠軍，沒別的！',
    '{王牌}是吧，{特質說明}？我來會會他！',
    '我也想硬撞啦，可是……{對策}',
    '球全部給我！',
    '打得好————！！',
    '我扣的那球，你有聽到聲音吧！',
    '可惡——！！撞不過去！',
    '再打一場！現在！',
    '哼，跟得上再說！……歡迎啦！',
    '全國冠軍————！！喉嚨壞了也值得！',
    '肉都給我！……好啦，分你。',
    '這裡，我差點就回不來了。……沒事，眼睛癢！'],
  // 劇情、生涯
  rar:3, career:{teach:'pow', train:['pow','來比誰扣得大聲！'], bond:'喂，走了！',
    tale:['「欸，陪我去買個東西。一下就好。」','「我這件事只講一次。聽好。」']},
};
