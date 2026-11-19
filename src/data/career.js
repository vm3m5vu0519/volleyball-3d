// 生涯模式：三級聯賽，每一季跟同聯賽的 5 支球隊各打一場
// 每支球隊：diff＝AI 強度、bonus＝能力加成、aces＝王牌人數、lv＝對手技能等級（同關卡挑戰的算法）
export const CAREER_NEED=3;   // 一季贏幾場以上升級（最高級聯賽＝奪冠）
export const LEAGUES=[
  {name:'地區聯賽',win:15,teams:[
    {n:'河堤高中',diff:'easy',bonus:0,aces:1,lv:1},{n:'南門商工',diff:'easy',bonus:1,aces:1,lv:2},{n:'青山高中',diff:'normal',bonus:0,aces:1,lv:3},
    {n:'港都海事',diff:'normal',bonus:0,aces:2,lv:4},{n:'北辰學園',diff:'normal',bonus:1,aces:2,lv:5}]},
  {name:'全國聯賽',win:21,teams:[
    {n:'東陽體中',diff:'normal',bonus:1,aces:2,lv:6},{n:'白鷺高中',diff:'hard',bonus:0,aces:2,lv:7},{n:'鐵壁工專',diff:'hard',bonus:0,aces:3,lv:8},
    {n:'雷霆學院',diff:'hard',bonus:1,aces:3,lv:9},{n:'蒼穹大附',diff:'hard',bonus:1,aces:3,lv:10}]},
  {name:'職業聯賽',win:25,teams:[
    {n:'赤焰隊',diff:'hard',bonus:1,aces:3,lv:11},{n:'海王星隊',diff:'hell',bonus:0,aces:3,lv:12},{n:'黑曜隊',diff:'hell',bonus:1,aces:3,lv:13},
    {n:'天狼隊',diff:'hell',bonus:1,aces:4,lv:14},{n:'王者隊',diff:'hell',bonus:2,aces:4,lv:15}]}];
