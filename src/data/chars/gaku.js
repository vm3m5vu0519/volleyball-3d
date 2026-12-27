// 岳（中間手・高牆型）的基本資料。欄位說明和「加新角色還要加哪些」見 index.js；49 招技能在 data/skills/mb1.js
export default {
  id:'gaku', ch:'mb1', role:'mb', name:'岳', en:'GAKU', no:12, color:'#8a5cff',
  // 場上
  type:'高牆型', st:{pow:6,jmp:7,spd:5,rcv:3,set:3,blk:9}, note:'攔網最強', ps:'wall',
  feats:{1:['w_blk','w_quick','w_long','w_kill','w_dropB'],2:['m_lock','m_seen','m_quick','m_tool'],3:['s_stuff','s_blk','s_row','s_late']},
  // 模型載好之前、載不到模型時
  hair:'#3a3a28', style:'short', waitHair:'#c9c9d4', skin:'b-m-gaku',
  // 立繪
  art:{url:'skins/_temp/art/gaku.webp',w:514,h:1600,face:[.5,.09,.2],
    expr:{url:'skins/_temp/art/expr/gaku.webp',box:[.3971,.058,.1977,.0675],list:['neutral']},credit:'原創角色立繪，以 Animagine XL 4.0 產生（CreativeML Open RAIL++-M）'},
  mini:{hair:['part','#b8bcb0'],eye:['calm','#8a4ad0'],brow:'flat',mouth:'flat',brow2:'#6a6e64',C:['#ffffff','#8a5cff']},
  // 台詞
  quote:'……過不去的。',
  poke:['……嗯。','……牆在這裡。'],
  voice:[
    '……看很久了。進來。',
    '……人，不夠。月底，廢社。',
    '……打球嗎。',
    '……好。',
    '……岳。我擋。',
    '……全國。',
    '……{王牌}。{特質說明}。',
    '……{對策}',
    '……過不去的。',
    '……贏了。',
    '……手，不痛。',
    '……是我，沒擋到。',
    '……再一次。',
    '……歡迎。站這邊。',
    '……大家，謝謝。',
    '……這串，給你。',
    '……門，我修好了。'],
  // 劇情、生涯
  rar:2, career:{teach:'blk', train:['blk','……攔網。'], bond:'……水。給你。',
    tale:['「……水。喝完再走。」','「……坐。」他拍了拍旁邊的地板。']},
};
