// 生涯模式「一學年」的資料（2026-12-07，暫時版）：12 週，第 4、8、12 週是正式比賽，其餘每週選一個行動，行動後可能發生一個事件。
// 設計參考了幾款運動遊戲的生涯／育成模式的共同結構（有限回合、每回合一個選擇、體力和受傷風險、隊友默契、教練信任、最後產出一名畢業球員）。
// 全部是純資料：條件（need）和效果（fx）只用固定幾個鍵，由 model/career.js 解讀。
export const CAR_WEEKS=12, CAR_MATCH={4:['hedi','nanmen','qingshan'],8:['gangdu','beichen','bailu'],12:['tiebi','leiting','cangqiong','wangzhe']};
export const CAR_TERM=['第一學期','第二學期','第三學期'];
export const CAR_STAT=['pow','jmp','spd','rcv','set','blk'];
export const CAR_MOOD=['','低潮','沒勁','普通','來勁','絕好調'], CAR_MOOD_X=[0,.6,.8,1,1.2,1.5];
// 每週可選的行動。cost＝體力變化；injury＝體力低時有受傷風險的行動
export const CAR_ACT={
  train:{name:'練習',desc:'選一項能力練。體力 −22；幹勁越高練得越多；體力低於 50 有受傷風險',sta:-22,injury:true},
  scrim:{name:'練習賽',desc:'跟隊友打一場短的。教練信任 +6、隨機一位隊友默契 +1、隨機一項能力 +1，體力 −18',sta:-18,injury:true},
  bond:{name:'陪隊友',desc:'選一位隊友一起自主練習、聊天。默契 +1、幹勁 +1、體力 +5',sta:5},
  scout:{name:'球探',desc:'去看下一個對手的比賽。下一場正式比賽的評分提高一級，教練信任 +3，體力 −5',sta:-5},
  rest:{name:'休息',desc:'好好睡一覺。體力 +40；幹勁低於普通時 +1',sta:40},
};
// 隊友（默契對象）：用立繪角色的代號
export const CAR_MATES=['haru','mio','gaku','akane','momo','ran','jin','sora'];
// 事件。w＝可以發生的週（含頭尾）；need：trustMin／trustMax／staMax／moodMax／flag／noflag／lost（上一場輸）；weight＝抽中的比重；once＝一輪只發生一次
// 選項的 fx：sta／trust／mood（加減）、bond:[誰,加多少]（誰＝代號或 'any'）、grow:[能力或 'any',加多少]、flag／unflag
export const CAR_EVENTS=[
  {id:'senior',w:[1,11],weight:3,once:true,who:'haru',text:'練習結束後，晴還留在體育館。「欸，要不要多打三十球？」',
    opts:[{t:'留下來陪她',fx:{bond:['haru',1],grow:['pow',1],sta:-10}},{t:'今天先回家',fx:{sta:10}}]},
  {id:'exam',w:[5,7],weight:5,once:true,text:'期中考到了。黑板上寫著「不及格的人禁止參加社團活動」。',
    opts:[{t:'認真唸書（這週不能練球，但心情輕鬆）',fx:{mood:1,sta:15}},{t:'邊唸邊偷練（很累）',fx:{grow:['any',1],sta:-20,mood:-1}}]},
  {id:'position',w:[2,10],weight:2,once:true,need:{trustMin:35},text:'教練：「下一場練習賽，你去打平常不打的位置試試。」',
    opts:[{t:'好，我試試看',fx:{trust:12,grow:['rcv',1],sta:-8}},{t:'我想專心練自己的位置',fx:{trust:-5,grow:['pow',1]}}]},
  {id:'ankle',w:[2,11],weight:3,need:{staMax:45},text:'落地的時候腳踝拐了一下。不嚴重，但是會痛。',
    opts:[{t:'去保健室，這週好好休息',fx:{sta:25,mood:-1}},{t:'貼個貼布繼續練',fx:{grow:['any',1],sta:-15,flag:'hurt'}}]},
  {id:'quarrel',w:[3,10],weight:2,once:true,who:'jin',text:'迅跟空為了誰該接那顆球吵起來了。兩個人都看著你。',
    opts:[{t:'站在迅那邊',fx:{bond:['jin',2],mood:-1}},{t:'站在空那邊',fx:{bond:['sora',2],mood:-1}},{t:'「下一球我來接。」',fx:{trust:8,bond:['jin',1]}}]},
  {id:'rival',w:[2,11],weight:3,once:true,text:'校門口站著別校的王牌。「聽說你們今年有新人？下一場，我會專打你。」',
    opts:[{t:'「來啊。」',fx:{mood:1,flag:'fired'}},{t:'笑笑不回話，回去加練接球',fx:{grow:['rcv',1],sta:-10}}]},
  {id:'camp',w:[5,9],weight:4,once:true,text:'連假三天，社團決定辦合宿。從早練到晚，晚上還要洗全隊的球衣。',
    opts:[{t:'全程參加',fx:{grow:['any',2],bond:['any',1],sta:-30}},{t:'只參加白天',fx:{grow:['any',1],sta:-10}}]},
  {id:'rain',w:[1,11],weight:2,text:'下大雨，體育館屋頂漏水。今天沒辦法上場地。',
    opts:[{t:'去重訓室',fx:{grow:['pow',1],sta:-10}},{t:'看比賽影片',fx:{grow:['set',1],trust:3}}]},
  {id:'bento',w:[1,11],weight:3,who:'momo',text:'小桃端著便當盒跑過來。「我做太多了，幫我吃！」',
    opts:[{t:'開動！',fx:{sta:30,bond:['momo',1]}}]},
  {id:'slump',w:[5,11],weight:5,need:{lost:true},text:'輸球之後，怎麼打都不對勁。球好像變重了。',
    opts:[{t:'找隊友聊聊',fx:{mood:1,bond:['any',1]}},{t:'一個人加練到天黑',fx:{grow:['any',1],sta:-25,mood:-1}}]},
  {id:'press',w:[5,12],weight:2,once:true,need:{trustMin:45},text:'校刊社來採訪。「請問這次大賽的目標是？」',
    opts:[{t:'「一場一場來。」',fx:{trust:8}},{t:'「當然是冠軍。」',fx:{mood:1,flag:'boast'}}]},
  {id:'junior',w:[9,12],weight:2,once:true,need:{trustMin:55},text:'一年級的學弟妹站在場邊偷看你練球。「學長姊，可以教我嗎？」',
    opts:[{t:'教他們接球',fx:{grow:['rcv',1],trust:5,flag:'mentor'}},{t:'「先看我打。」',fx:{grow:['pow',1]}}]},
  {id:'alumni',w:[6,11],weight:2,once:true,text:'畢業的學長回來看球。他把你拉到一邊，教了你一個小動作。',
    opts:[{t:'馬上練起來',fx:{grow:['jmp',1],grow2:['spd',1],sta:-8}}]},
  {id:'mio',w:[2,11],weight:3,once:true,who:'mio',text:'澪拿著筆記本走過來。「你的助跑，第三步太早了。要不要對一下時間？」',
    opts:[{t:'麻煩妳了',fx:{bond:['mio',1],grow:['jmp',1],sta:-8}},{t:'我自己再想想',fx:{mood:-1}}]},
  {id:'gaku',w:[2,11],weight:3,once:true,who:'gaku',text:'岳默默站到網子對面，舉起雙手。意思大概是：扣過來。',
    opts:[{t:'扣到他攔不到為止',fx:{bond:['gaku',1],grow:['pow',1],sta:-12}},{t:'換我攔他',fx:{bond:['gaku',1],grow:['blk',1],sta:-12}}]},
  {id:'akane',w:[2,11],weight:3,once:true,who:'akane',text:'茜：「放學後比折返跑，輸的請飲料。」',
    opts:[{t:'比就比',fx:{bond:['akane',1],grow:['spd',1],sta:-12}},{t:'我直接請妳',fx:{bond:['akane',1],mood:1}}]},
];
// 畢業評價的門檻（分數算法在 model/career.js 的 carScore）
export const CAR_RANK=[[125,'S'],[100,'A'],[70,'B'],[0,'C']];
