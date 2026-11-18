// 訓練項目


// 扣球：對面送球過來 → 隊友一傳 → 舉球一定給你 → 扣進對方場內（對方有攔網）
// 接發：對方一直發球給你們 → 你接到好球（品質 0.6 以上）算成功
// 攔網：對方一直進攻 → 你碰到攔網算成功、攔網得分算兩次
export const DRILLS={
  spike:{name:'扣球練習',stat:'pow',stat2:'jmp',role:r=>r==='set'?'oh':r,desc:'舉球一定托給你，扣進對方場內算成功。對面有攔網，練習看攔網牆找縫、打手出界和旋球。',unit:'扣球得分'},
  recv:{name:'接發練習',stat:'rcv',role:r=>r,desc:'對方一直發球，你接起漂亮的一傳（品質 0.6 以上）算成功。',unit:'好球'},
  block:{name:'攔網練習',stat:'blk',role:r=>r==='set'?'mb':r,desc:'對方一直進攻，你碰到攔網算成功，攔網得分算兩次。',unit:'攔網'}};
export const TRAIN_T=60;
