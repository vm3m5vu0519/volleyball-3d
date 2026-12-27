// 茜（右攻手・速度型）的基本資料。欄位說明和「加新角色還要加哪些」見 index.js；49 招技能在 data/skills/op1.js
export default {
  id:'akane', ch:'op1', role:'op', name:'茜', en:'AKANE', no:4, color:'#22c7b8',
  // 場上
  type:'速度型', st:{pow:6,jmp:6,spd:9,rcv:7,set:4,blk:4}, note:'跑得最快，防守範圍大', ps:'tempo',
  feats:{1:['w_dig','w_save','w_srvp','w_recv','w_spinR'],2:['m_hunt','m_seen','m_dig','m_grudge','m_back'],3:['s_dig','s_rival','s_ace','s_long']},
  // 模型載好之前、載不到模型時
  hair:'#e09a3a', style:'pony', waitHair:'#f0692c', skin:'b-o-twist2',
  // 立繪
  art:{url:'skins/_temp/art/akane.webp',w:632,h:1216,face:[.57,.13,.25],
    expr:{url:'skins/_temp/art/expr/akane.webp',box:[.4938,.1084,.1881,.0802],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  mini:{f:1,hair:['tail','#ff9a3c','#22c7b8'],eye:['wide','#22b8a8'],brow:'up',mouth:'grin',C:['#ffffff','#22c7b8']},
  // 台詞
  quote:'追得到的球，就不算好球。',
  poke:['想跟我比腿力？','追得上再說吧。'],
  voice:[
    '抓到了！想跑？你跑不贏我啦！',
    '月底前少一個人就廢社，快簽！',
    '欸！你會打排球嗎？',
    '懂！那我先跑，你跟上！',
    '我是茜。掉下來的球，我都追得到。',
    '全國冠軍！輸的請客！',
    '{王牌}？{特質說明}。好煩的打法！',
    '講快一點的版本：{對策}',
    '追得到的都算我的！',
    '贏啦——！對面那張臉你看到沒！',
    '我今天跑了幾公里啊……',
    '嘖！有三顆我沒追到！',
    '再一場！這次換我笑！',
    '錄取！先跟我比到車站！',
    '贏了————！！我可以用跑的繞日本一圈！',
    '今天吃到飽！輸的付錢！',
    '社辦保住了！比到門口，走！'],
  // 劇情、生涯
  rar:2, career:{teach:'spd', train:['spd','折返跑，輸的請客！'], bond:'陪我去買鞋！',
    tale:['「喂！今天走回去，不要跑。」','「先別走！我東西找不到。……騙你的。」']},
};
