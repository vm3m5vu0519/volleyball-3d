// 關卡：對手強度、王牌人數


export const STAGES=[
  {name:'社團練習賽',opp:'校內社團',diff:'easy',bonus:0,win:15,aces:1,note:'暖身。對手常失誤，熟悉操作和技能。'},
  {name:'地區預賽',opp:'鄰校聯隊',diff:'normal',bonus:0,win:15,aces:1,note:'一般強度，攔網和防守開始會到位。'},
  {name:'縣市賽',opp:'市立強校',diff:'normal',bonus:1,win:21,aces:2,note:'對手能力全部 +1，扣球更重。'},
  {name:'全國八強',opp:'傳統名校',diff:'hard',bonus:0,win:21,aces:2,note:'困難 AI：判斷快、失誤少。'},
  {name:'全國四強',opp:'體育班',diff:'hard',bonus:1,win:25,aces:3,note:'困難 AI＋能力 +1。'},
  {name:'全國決賽',opp:'衛冕冠軍',diff:'hell',bonus:2,win:25,aces:4,note:'地獄 AI＋能力 +2。打贏就破關！'}];
