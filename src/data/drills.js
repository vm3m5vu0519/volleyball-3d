// 訓練項目


// 扣球：對面送球過來 → 隊友一傳 → 舉球一定給你 → 扣進對方場內（對方有攔網）
// 接發：對方一直發球給你們 → 你接到好球（品質 0.6 以上）算成功
// 攔網：對方一直進攻 → 你碰到攔網算成功、攔網得分算兩次
export const DRILLS={
  spike:{name:'扣球練習',stat:'pow',stat2:'jmp',role:r=>r==='set'?'oh':r,desc:'舉球一定托給你，扣進對方場內算成功。對面有攔網，練習看攔網牆找縫、打手出界和旋球。',unit:'扣球得分'},
  recv:{name:'接發練習',stat:'rcv',role:r=>r,desc:'對方一直發球，你接起漂亮的一傳（品質 0.6 以上）算成功。',unit:'好球'},
  block:{name:'攔網練習',stat:'blk',role:r=>r==='set'?'mb':r,desc:'對方一直進攻，你碰到攔網算成功，攔網得分算兩次。',unit:'攔網'}};
export const TRAIN_T=60;
// 發球：一直輪到你發球 → 發過網、落在對方場內（或對方接到）算成功
DRILLS.serve={name:'發球練習',stat:'pow',role:r=>r,desc:'一直輪到你發球。按一下拋球，球掉回手的高度再按一下打出去；發進對方場內算成功。',unit:'發進'};

// ── 首次遊玩教學（2026-12-07，暫時版）──
// 一關只教一個動作，做對 need 次就過關。情境沿用訓練模式（sim/modes/training.js），畫面在 ui/tutorial.js。
//   k：情境代號　need：要做對幾次　coach：講話的角色（data/lobbyArt.js 的 id）　say：開頭那一句
//   title：這一關的名字　keys：畫面上要顯示的按鍵 [動作代號（input/keys.js）, 說明]，照順序按　learn：完成畫面列的「學會了什麼」
//   hint：做錯時的提示（why 由模擬和畫面一起判斷，見 ui/tutorial.js 的 tutWhy）；{鍵名} 會換成玩家實際綁的按鍵
export const TUT=[
  {k:'spike',need:2,coach:'haru',title:'扣球',say:'隊友會把球托給你。看到大字「跳！」就起跳，在空中按扣球！',
    keys:[['jump','看到「跳！」起跳'],['atk','空中扣球']],learn:'扣球：圈縮到橘圈就跳，空中按扣球',
    hint:{early:'太早跳了，等白圈縮到橘圈再按 {jump}',late:'太晚跳了，白圈一碰到橘圈就按 {jump}',far:'離球太遠了。先跑到圈圈下面再跳',nojump:'球托給你了！看到「跳！」就按 {jump}',noswing:'跳起來之後，在空中按 {atk} 扣球',miss:'差一點！起跳後馬上按 {atk}',noset:'這球沒托好，再來一次',
      net:'有扣到，但是掛網了。一離地就按 {atk}，在最高點打',out:'有扣到，但是出界了。準星對著對面場地裡面再打',blocked:'有扣到，但是被攔下來了。準星往旁邊移一點，從攔網的手旁邊打過去'}},
  {k:'move',need:4,coach:'akane',title:'移動和瞄準',say:'先用方向鍵跑到地上的落點圈裡等球；再轉滑鼠，把準星移到發亮的那半邊場地。準星對哪裡，球就打去哪裡。',
    keys:[['move','跑到地上的落點圈裡'],['look','準星移到發亮的那半邊']],learn:'移動和瞄準：跑到落點圈；準星對哪裡球就去哪裡',
    hint:{nomove:'球落地了。用 {move} 跑到地上的光圈裡面等球'}},
  {k:'recv',need:2,coach:'momo',title:'接球',say:'球會飛到你這邊。先按住接球鍵不要放，站穩等球掉到手上！',
    keys:[['rcv','按住不放，等球來']],learn:'接球：球來之前按住接球鍵站穩',
    hint:{nohold:'球落地了。球飛過來之前就按住 {rcv} 不放',miss:'有按到！按住 {rcv} 之後站著別動，球會自己掉到手上'}},
  {k:'serve',need:2,coach:'mio',title:'發球',say:'輪到你發球。按一下把球拋起來，球掉回手的高度再按一下。',
    keys:[['atk','按一下：拋球'],['atk','球掉下來再按一下：打出去']],learn:'發球：按一下拋球，掉下來再按一下',
    hint:{drop:'球掉到地上了。拋起來之後，等球掉回頭頂再按一次 {atk}',out:'沒發進去。準星對著對面場地中間，球掉到頭頂時再按 {atk}'}},
  {k:'block',need:2,coach:'gaku',title:'攔網',say:'……對面要扣了。看下面的圈，縮到橘圈、出現「攔！」就按。',
    keys:[['block','看到「攔！」就按']],learn:'攔網：等下面的圈縮到橘圈再按',
    hint:{early:'太早了，等下面的白圈縮到橘圈再按 {block}',late:'太晚了，白圈一碰到橘圈就按 {block}',nojump:'對面扣球了！看到「攔！」就按 {block}',miss:'時機差一點，盯著下面的圈再試一次',side:'時機對了，但球從旁邊過去——再靠近攻手一點'}},
  {k:'mini',need:3,coach:'haru',title:'迷你賽',say:'最後來打一場！先拿到 3 分的贏。剛剛學的都用得上。右下角的量表滿了，按 {skill} 可以放技能。',
    keys:[['jump','跳'],['atk','扣球・發球'],['rcv','接球'],['block','攔網'],['skill','量表滿了放技能']],learn:''}];
export const TUT_KEY='vb-tut';   // 存檔鍵：{done:1,at:時間}＝教學做過
