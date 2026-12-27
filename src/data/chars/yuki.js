// 雪（舉球員・攻擊型）的基本資料。欄位說明和「加新角色還要加哪些」見 index.js；49 招技能在 data/skills/s2.js
export default {
  id:'yuki', ch:'s2', role:'set', name:'雪', en:'YUKI', no:3, color:'#9b6bff',
  // 場上
  type:'攻擊型', st:{pow:5,jmp:6,spd:6,rcv:5,set:7,blk:6}, note:'偶爾自己二次吊球', ps:'tech',
  feats:{1:['w_ast','w_blk','w_var','w_dig','w_dropB','w_run'],2:['m_var','m_ast','m_lock','m_hunt'],3:['s_ast','s_stuff','s_ace','s_run']},
  // 模型載好之前、載不到模型時
  hair:'#c9c2ff', style:'pony', waitHair:'#b9a2ee', skin:'b-o-girl3',
  // 立繪
  art:{url:'skins/_temp/art/yuki.webp',w:515,h:1216,face:[.48,.09,.25],
    expr:{url:'skins/_temp/art/expr/yuki.webp',box:[.3323,.0507,.2414,.0875],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  mini:{f:1,hair:['wind','#d8c8f4'],eye:['half','#8a5cf0'],brow:'flat',mouth:'smirk',brow2:'#8a76b0',C:['#ffffff','#9b6bff']},
  // 台詞
  quote:'你們以為我會舉給誰？',
  poke:['呵，你在看哪裡？','下一球，猜不到的。'],
  voice:[
    '呵，你看了那麼久，是在等人騙你進來嗎？',
    '少一個人就廢社喔。這句沒有騙你。',
    '會打排球嗎？……說不會，我也看得出來喔。',
    '你很壞耶。我喜歡。',
    '我是雪。猜猜我會舉給誰？',
    '全國冠軍。一半開玩笑，一半認真。',
    '{王牌}。{特質說明}。騙起來應該很有趣。',
    '偷偷跟你說。{對策}',
    '眼睛看左邊，球走右邊。懂了嗎？',
    '呵呵，他們到現在還在找球呢。',
    '對面的表情，我想裱起來。',
    '哎呀，被騙的是我。',
    '利息很高的喔。下次連本帶利。',
    '歡迎。名字我早就填好了。……騙你的。',
    '全國冠軍。……這次，沒有騙人喔。',
    '發票給我。這餐我幫你們報帳。',
    '膠帶的錢，我報「裝飾費」了。'],
  // 劇情、生涯
  rar:2, career:{join:3, teach:'set', train:['set','想學怎麼騙人嗎？'], bond:'陪我對帳，好嘛。',
    tale:['「幫我保密一件事。答應了才說。」','「今天不騙你。難得吧？」']},
};
