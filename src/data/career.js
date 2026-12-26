// 生涯模式的資料（2026-12-07 第一版；2026-12-26 加後續：宿敵、邀約、年度志願、行事曆、抉擇的後果、校史室。都是暫時版）。
// 一輪最多三個學年，每年 12 週：第 4、8、12 週是正式比賽，其餘每週選一個行動，行動後可能發生一個事件。
// 設計參考了幾款運動遊戲的生涯／育成模式的共同結構（有限回合、每回合一個選擇、體力和受傷風險、隊友默契、教練信任、最後產出一名畢業球員）。
// 全部是純資料：條件（need）和效果（fx）只用固定幾個鍵，由 model/career.js 解讀。
export const CAR_WEEKS=12, CAR_MATCH={4:['hedi','nanmen','qingshan'],8:['gangdu','beichen','bailu'],12:['tiebi','leiting','cangqiong','wangzhe']};
export const CAR_YEARS=3, CAR_YEAR_N=['','一年級','二年級','三年級'];
export const CAR_MATCH_Y={1:CAR_MATCH,2:{4:['gangdu','beichen','bailu'],8:['tiebi','leiting'],12:['cangqiong','wangzhe']},3:{4:['bailu','tiebi'],8:['leiting','cangqiong'],12:['wangzhe']}};
// 每學期一個目標（學期＝4 週，過了就沒了）。k＝看什麼：bond 最高的默契、bond3 默契 3 以上的人數、grow 最高的能力、grow6 練到 6 的項數、trust 教練信任、grade 這學年拿過的最好評分（4＝S）、
//   winY 這學年贏幾場、rwin 贏宿敵幾次、inv 赴約幾次；fx＝達成的獎勵，retry＝多一次重賽
export const CAR_GOALS={1:[{t:'跟一位隊友的默契練到 2',k:'bond',n:2,fx:{mood:1,sta:20}},{t:'把一項能力練到 8',k:'grow',n:8,fx:{trust:10}},{t:'教練信任到 55',k:'trust',n:55,retry:1}],
  2:[{t:'三項能力都練到 6',k:'grow6',n:3,fx:{mood:1,sta:25}},{t:'兩位隊友的默契到 3',k:'bond3',n:2,fx:{trust:10}},{t:'正式比賽拿到 A 以上',k:'grade',n:3,retry:1}],
  3:[{t:'教練信任到 60',k:'trust',n:60,fx:{mood:2,sta:20}},{t:'把一項能力練到 18',k:'grow',n:18,fx:{trust:15}},{t:'跟一位隊友的默契練到 5',k:'bond',n:5,retry:1}]};
// 年度志願：每年第 1 週自己選一個，學年結束時結算。做到＝徽章＋升上去時的好處（fx）。i＝圖示
export const CAR_AMB={
  ace:{t:'三場全贏',i:'cup',k:'winY',n:3,fx:{trust:15,mood:1},yr:[1,2,3]},
  one:{t:'練出一招必殺（單項 10）',i:'star',k:'grow',n:10,fx:{grow:['any',3]},yr:[1]},
  crew:{t:'三位隊友默契到 3',i:'team',k:'bond3',n:3,fx:{bond:['any',1],mood:1},yr:[1]},
  all:{t:'四項能力都練到 6',i:'train',k:'grow6',n:4,fx:{grow:['any',3]},yr:[2]},
  date:{t:'赴隊友的約 12 次',i:'mail',k:'inv',n:12,fx:{bond:['any',2],mood:1},yr:[2]},
  duel:{t:'正式比賽贏宿敵 2 次',i:'fire',k:'rwin',n:2,fx:{trust:10},yr:[3]},
  heart:{t:'六位隊友默契到 3',i:'team',k:'bond3',n:6,fx:{mood:2},yr:[3]},
};
// 隊友故事：默契到 2、到 4 各一段（劇本在 data/careerStory.js 的 bond.<代號>.<默契>）。聽完：第一段幹勁 +1，第二段把他最拿手的教你（能力 +2）
export const CAR_TALE=[2,4], CAR_TEACH={haru:'pow',mio:'set',gaku:'blk',akane:'spd',momo:'rcv',ran:'blk',jin:'pow',sora:'jmp',hikari:'spd',nagi:'rcv',yuki:'set',saku:'set'};
export const CAR_TERM=['第一學期','第二學期','第三學期'];
export const CAR_STAT=['pow','jmp','spd','rcv','set','blk'];
export const CAR_MOOD=['','低潮','沒勁','普通','來勁','絕好調'], CAR_MOOD_X=[0,.6,.8,1,1.2,1.5];
// 每週可選的行動。cost＝體力變化；injury＝體力低時有受傷風險的行動
export const CAR_ACT={
  train:{name:'練習',desc:'選一項能力練，體力 −22。幹勁高、教練信任 60 以上會練得更多',sta:-22,injury:true},
  scrim:{name:'練習賽',desc:'教練信任 +6、隨機一位隊友默契 +1、隨機一項能力 +1，體力 −18',sta:-18,injury:true},
  bond:{name:'陪隊友',desc:'默契 +1、幹勁 +1、體力 +5。默契夠高，他在場上會變強，還會跟你說自己的事',sta:5},
  scout:{name:'球探',desc:'看下一個對手的比賽：下一場評分高一級、教練信任 +3，體力 −5',sta:-5},
  rest:{name:'休息',desc:'體力 +40；幹勁低落時 +1',sta:40},
};
// 隊友（默契對象）：用立繪角色的代號。CAR_JOIN＝那一年才加入的人（播登場動畫），之前不能選、也不會來約
export const CAR_JOIN={hikari:2,nagi:2,yuki:3,saku:3};
export const CAR_MATES=['haru','mio','gaku','akane','momo','ran','jin','sora','hikari','nagi','yuki','saku'];
// 邀約：每週有隊友來約你做一件事，照做＝默契多 1。train／bond＝他頭上冒的那句話；tale＝他想說自己的故事時的開場白（第一段、第二段）
export const CAR_INVITE={
  haru:{train:['pow','再三十球！陪我！'],bond:'肚子餓了，走！',tale:['「欸，陪我收球。……有話想說。」','「等我一下！我鞋帶、鞋帶鬆了！」']},mio:{train:['set','托球，我幫你看。'],bond:'……有空嗎。',tale:['「……今天，可以晚五分鐘走嗎。」','「有一件事，我算了三年還沒算出來。」']},gaku:{train:['blk','……攔網。'],bond:'……水。給你。',tale:['「……水。喝完再走。」','「……坐。」他拍了拍旁邊的地板。']},akane:{train:['spd','折返跑，輸的請客！'],bond:'陪我去買鞋！',tale:['「喂！今天走回去，不要跑。」','「先別走！我東西找不到。……騙你的。」']},
  momo:{train:['rcv','來丟球給我接！'],bond:'便當做太多了！',tale:['「多的便當，還有一個……你要不要？」','「我今天沒有吃完飯。你猜為什麼。」']},ran:{train:['blk','缺一個人扣球。你。'],bond:'剛好順路而已。',tale:['「你。留下來。……不是要罵你。」','「門我來鎖。你先不要走。」']},jin:{train:['pow','來比誰扣得大聲！'],bond:'喂，走了！',tale:['「欸，陪我去買個東西。一下就好。」','「我這件事只講一次。聽好。」']},sora:{train:['jmp','今天要摸到更高。'],bond:'去屋頂吹風？',tale:['「屋頂的門今天沒鎖。要不要上去？」','「你有沒有想過，天空其實很吵？」']},
  hikari:{train:['spd','快攻快攻！現在！'],bond:'福利社！跑！',tale:['「最後走的人關燈！……今天，我們一起最後。」','「等等我！今天換我等你。」']},nagi:{train:['rcv','爛球，丟給我看看。'],bond:'要不要喝茶？',tale:['「茶泡好了。不急著走吧？」','「有些話，熱的時候說比較好。」']},yuki:{train:['set','想學怎麼騙人嗎？'],bond:'陪我對帳，好嘛。',tale:['「幫我保密一件事。答應了才說。」','「今天不騙你。難得吧？」']},saku:{train:['set','猜猜我舉哪邊。'],bond:'有好東西給你看。',tale:['「有張照片，我想先給你看。」','「獨家。只講給一個人聽。」']}};
// 宿敵：開局抽一位，每年第 2 週出現、第 8 週碰頭。school＝他的學校（正式比賽真的跟這所打）（畫像在 ui/aceArt.js）、up＝每週成長、col 用學校的顏色
//   ev[年]＝那一年出現時的選項；劇情在 data/careerStory.js 的 rv.<代號>.<年>
export const CAR_RIVALS={
  shiro:{name:'白鳥 雅',nick:'影子',school:'bailu',line:['我會看著你。','你又變了。','筆記本，換第三本了。'],
    ev:{1:{text:'白鳥把筆記本翻到新的一頁，寫上你的名字。',opts:[{t:'「寫好看一點。」',r:'她真的重寫了一次。',fx:{mood:1,rv:1}},{t:'偷看她寫了什麼',r:'「助跑多半步」。……被說中了。',fx:{grow:['jmp',1]}}]},
      2:{text:'她把去年的筆記本遞過來。「送你。已經沒用了。」',opts:[{t:'收下，回家看完',r:'原來我去年是這樣打的。',fx:{grow:['any',2],sta:-10}},{t:'「妳再寫一本吧。」',r:'她笑了。第一次看到。',fx:{mood:1,trust:4,rv:2}}]},
      3:{text:'她兩手空空。「今年不看了。今年我想跟你打。」',opts:[{t:'「我也是。」',r:'她伸出手。手指上都是繭。',fx:{mood:2,rv:3}},{t:'當場打一球給她',r:'她接起來了，然後甩了甩手。',fx:{grow:['pow',2],sta:-12}}]}}},
  hayate:{name:'疾風 隼',nick:'閃電',school:'beichen',line:['太慢了。','哦？跟得上了嘛。','這次換我追你。'],
    ev:{1:{text:'「喂，慢郎中。」隼在馬路對面倒退著跑，還是比你快。',opts:[{t:'追上去',r:'差三步。他說「不錯嘛」。',fx:{grow:['spd',1],sta:-10}},{t:'「球場上見。」',r:'「那你可要先看得到我。」',fx:{mood:1,rv:1}}]},
      2:{text:'隼的膝蓋貼著貼布。「別看。你再不變快，我就太無聊了。」',opts:[{t:'把自己的冰袋丟給他',r:'「……謝了。這不算欠你。」',fx:{trust:5,rv:2}},{t:'「那就讓你忙一點。」',r:'他眼睛亮了一下。',fx:{grow:['spd',2],sta:-15}}]},
      3:{text:'「以前是你追我。」隼把鞋帶綁緊。「現在，好像反過來了。」',opts:[{t:'跟他跑最後一次',r:'同時到。兩個人都說是自己贏。',fx:{grow:['spd',2],mood:1,sta:-12}},{t:'「別放水。」',r:'「你才是。」',fx:{mood:2,rv:3}}]}}},
  shou:{name:'鳶沢 翔',nick:'海港之鷹',school:'gangdu',line:['下面的風景好看嗎？','你也開始飛了啊。','天空有點擠了。'],
    ev:{1:{text:'翔坐在圍牆上往下看。「你跳起來，看得到對面的人嗎？」',opts:[{t:'「下次就看得到。」',r:'「好，我在上面等你。」',fx:{mood:1,rv:1}},{t:'跳起來摸圍牆頂',r:'差兩根手指。他笑到差點掉下來。',fx:{grow:['jmp',1],sta:-10}}]},
      2:{text:'翔這次站在地上。「圍牆不坐了。教練說那是浪費膝蓋。」',opts:[{t:'問他怎麼練的',r:'他真的教了。教得還很細。',fx:{grow:['jmp',2],sta:-15}},{t:'「那你變矮了。」',r:'「球場上再說一次。」',fx:{mood:1,rv:2}}]},
      3:{text:'翔遞給你一張海港的明信片。背面寫著：「贏我的人，才可以留著。」',opts:[{t:'先收下',r:'「喂！還沒贏欸！」',fx:{mood:2,rv:3}},{t:'「賽後再跟你拿。」',r:'他把明信片折好，放回胸前。',fx:{trust:8,rv:2}}]}}}};
// 行事曆：這幾週一定發生的事（週曆上看得到圖示）。amb＝選年度志願、rv＝宿敵出現
export const CAR_FIX={1:{1:'amb',2:'rv',3:'debut',6:'camp',10:'fest'},2:{1:'amb',2:'rv',6:'sports',10:'fest2'},3:{1:'amb',2:'rv',6:'lastcamp',10:'hanabi'}};
export const CAR_FIX_I={amb:'flag',debut:'team',rv:'fire',camp:'tent',fest:'lantern',sports:'cup',fest2:'lantern',lastcamp:'tent',hanabi:'spark'};
// 當週格子裡直接寫的短名稱
export const CAR_FIX_S={amb:'志願',debut:'搭檔',rv:'宿敵',camp:'合宿',fest:'文化祭',sports:'運動會',fest2:'文化祭',lastcamp:'合宿',hanabi:'花火'};
export const CAR_FIX_N={amb:'今年的志願',debut:'第一場的搭檔',rv:'宿敵出現',camp:'合宿',fest:'文化祭',sports:'運動會',fest2:'文化祭',lastcamp:'最後的合宿',hanabi:'花火大會'};
// 事件。w＝可以發生的週（含頭尾）；yr＝幾年級起；need：trustMin／trustMax／staMax／moodMax／flag／noflag／lost（上一場輸）；weight＝抽中的比重；once＝一輪只發生一次；bg＝場景
//   field＝選人的選項只留真的會上場的隊友（model/storyCast.js 的 storyField）；fix＝只由行事曆排；chain＝只由前面的選擇引發（fx.later:[幾週後,事件,誰]）；dyn＝說話的人由引發它的選擇決定；max＝最多顯示幾個選項（多寫的是有人不在隊上時的候補）
// 選項：t＝按鈕上的字、r＝選了之後的反應（一句）。fx：sta／trust／mood（加減）、bond／bond2:[誰,加多少]（誰＝代號或 'any'）、grow／grow2:[能力或 'any',加多少]、flag／unflag、later、rv（宿敵成長）
export const CAR_EVENTS=[
  {id:'debut',fix:true,field:true,max:3,bg:'gym',also:['haru','mio'],text:'下週第一場比賽。教練：「上場的時候，你想要誰站在旁邊？」',
    opts:[{t:'晴（一起衝）',r:'「好！那我們把體育館打穿！」',fx:{bond:['haru',1],grow:['pow',1],later:[2,'debut2','haru']}},{t:'澪（一起想）',r:'「……那我今天多寫三頁。」',fx:{bond:['mio',1],grow:['set',1],later:[2,'debut2','mio']}},{t:'岳（一起擋）',r:'「……嗯。」他往你這邊站了一步。',fx:{bond:['gaku',1],grow:['blk',1],later:[2,'debut2','gaku']}},{t:'茜（一起追）',r:'「好！那我先跑，你記得跟上！」',fx:{bond:['akane',1],grow:['spd',1],later:[2,'debut2','akane']}},{t:'嵐（一起守網前）',r:'「誰、誰要跟你站……過來一點啦。」',fx:{bond:['ran',1],grow:['blk',1],later:[2,'debut2','ran']}},{t:'空（一起跳）',r:'「那你要看上面喔。」',fx:{bond:['sora',1],grow:['jmp',1],later:[2,'debut2','sora']}},{t:'迅（一起吵）',r:'「哼，跟得上再說！」',fx:{bond:['jin',1],grow:['pow',1],later:[2,'debut2','jin']}},{t:'小桃（一起撲）',r:'「我們一顆都不讓它落地！」',fx:{bond:['momo',1],grow:['rcv',1],later:[2,'debut2','momo']}},{t:'「全隊都站過來。」',r:'擠成一團，教練笑了。',fx:{bond:['any',1],mood:1}}]},
  {id:'debut2',chain:true,dyn:true,bg:'eve',text:'「上次站在你旁邊的感覺，還不錯。」下一場也想一起嗎？',
    opts:[{t:'「下一場也拜託了。」',r:'擊掌。聲音很大，手很痛。',fx:{bond:['@',1],mood:1}},{t:'「換你教我一招。」',r:'練到燈一排一排關掉。',fx:{bond:['@',1],grow:['any',1],sta:-10}}]},
  {id:'senior',w:[1,11],weight:3,once:true,who:'haru',bg:'eve',text:'「欸，要不要多打三十球？」',
    opts:[{t:'留下來陪她',r:'「三十球……再三十球！」',fx:{bond:['haru',1],grow:['pow',1],sta:-10}},{t:'今天先回家',r:'「那我把燈留給你！」',fx:{sta:10}}]},
  {id:'exam',w:[5,7],weight:5,once:true,bg:'class',text:'期中考。黑板上寫著：不及格的人，禁止社團。',
    opts:[{t:'認真唸書',r:'及格！教練比你還高興。',fx:{mood:1,sta:15}},{t:'邊唸邊偷練',r:'數學那一頁，沾到球的灰。',fx:{grow:['any',1],sta:-20,later:[2,'exam2']}}]},
  {id:'exam2',chain:true,who:'mio',bg:'class',text:'「你的數學，三十八分。」澪把考卷還你。「補考前，歸我管。」',
    opts:[{t:'乖乖被她管',r:'「把它想成球的角度。」……突然懂了。',fx:{bond:['mio',1],sta:-5,trust:3}},{t:'「球場上算得到就好。」',r:'教練聽到了。',fx:{trust:-6,mood:1}}]},
  {id:'position',w:[2,10],weight:2,once:true,need:{trustMin:35},bg:'gym',text:'教練：「下一場練習賽，你去打平常不打的位置。」',
    opts:[{t:'好，我試試看',r:'原來從這裡看，隊友是這個樣子。',fx:{trust:12,grow:['rcv',1],sta:-8}},{t:'我想專心練自己的',r:'教練點頭，沒說話。',fx:{trust:-5,grow:['pow',1]}}]},
  {id:'ankle',w:[2,11],weight:3,need:{staMax:45},bg:'infirm',text:'落地的時候，腳踝拐了一下。',
    opts:[{t:'去保健室躺好',r:'枕頭好軟。……睡著了。',fx:{sta:25,mood:-1}},{t:'貼個貼布繼續',r:'沒事。應該沒事。',fx:{grow:['any',1],sta:-15,flag:'hurt',later:[2,'ankle2']}}]},
  {id:'ankle2',chain:true,who:'ran',bg:'infirm',text:'「你走路是歪的。」嵐擋在門口。「不要以為沒人在看。」',
    opts:[{t:'乖乖坐下',r:'她蹲下來包紮，包得超級緊。',fx:{bond:['ran',1],sta:15,unflag:'hurt'}},{t:'「真的沒事！」',r:'「……隨便你。」貼布丟了過來。',fx:{grow:['any',1],sta:-15,mood:-1}}]},
  {id:'quarrel',w:[3,10],weight:3,once:true,who:'jin',also:['sora'],bg:'gym',text:'迅跟空在吵誰該打那顆球。兩個人都看著你。',
    opts:[{t:'站迅那邊',r:'空沒說話，去撿球了。',fx:{bond:['jin',2],later:[2,'quarrelS']}},{t:'站空那邊',r:'迅把毛巾往頭上一蓋。',fx:{bond:['sora',2],later:[2,'quarrelJ']}},{t:'「下一球我打。」',r:'兩個人同時：「憑什麼！」',fx:{trust:6,later:[3,'quarrel3']}}]},
  {id:'quarrelS',chain:true,who:'sora',bg:'roof',text:'空一個人在屋頂摸高。「……我沒有在生氣。只是想再高一點。」',
    opts:[{t:'陪她跳到天黑',r:'「剛剛那下，你比我高喔。」',fx:{bond:['sora',2],grow:['jmp',1],sta:-15}},{t:'「迅其實很佩服妳。」',r:'「他自己不會講喔！」',fx:{bond:['sora',1],bond2:['jin',1]}}]},
  {id:'quarrelJ',chain:true,who:'jin',bg:'street',text:'迅走在前面。「我不是輸給空。是輸給你選她。」',
    opts:[{t:'「下次你讓我沒得選。」',r:'「——好！明天六點！」',fx:{bond:['jin',2],grow:['pow',1],sta:-12}},{t:'請他喝汽水',r:'「一瓶就想打發我？……兩瓶。」',fx:{bond:['jin',1],mood:1}}]},
  {id:'quarrel3',chain:true,who:'jin',bg:'gym',text:'迅和空一起擋在你前面。「比一場。我們兩個，打你一個。」',
    opts:[{t:'打！',r:'輸慘了。可是他們擊掌了。',fx:{bond:['jin',1],bond2:['sora',1],grow:['rcv',1],sta:-15}},{t:'拉岳當隊友',r:'「……好。」全場安靜。',fx:{bond:['gaku',1],mood:1,sta:-10}}]},
  {id:'camp',fix:true,bg:'camp',text:'合宿第一晚。枕頭從右邊飛過來了。',
    opts:[{t:'丟回去！',r:'打中教練。全隊跑操場。',fx:{bond:['any',1],bond2:['any',1],grow:['spd',1],sta:-20}},{t:'裝睡，明天早起練',r:'早上五點，體育館只有你。',fx:{grow:['any',2],sta:-20}},{t:'去跟澪排戰術',r:'她用枕頭當球員，排了三套。',fx:{bond:['mio',1],grow:['set',1],trust:4}}]},
  {id:'fest',fix:true,bg:'fest',text:'文化祭！排球社要擺什麼攤？',
    opts:[{t:'鬼屋（岳站著就好）',r:'客人尖叫。岳說：「……抱歉。」',fx:{bond:['gaku',2],mood:1}},{t:'炒麵（小桃掌廚）',r:'賣光了。自己吃掉一半。',fx:{bond:['momo',2],sta:15}},{t:'扣球挑戰（晴當關主）',r:'冷氣大叔又來了，還是第一名。',fx:{bond:['haru',2],trust:4}}]},
  {id:'rain',w:[1,11],weight:2,bg:'rain',text:'下大雨，體育館漏水。今天沒辦法上場。',
    opts:[{t:'去重訓室',r:'跟雨聲比誰比較久。',fx:{grow:['pow',1],sta:-10}},{t:'看比賽影片',r:'原來他是先看左邊再打右邊。',fx:{grow:['set',1],trust:3}}]},
  {id:'bento',w:[1,11],weight:2,who:'momo',bg:'roof',text:'「我做太多了，幫我吃！」便當盒有三層。',
    opts:[{t:'開動！',r:'第三層全是玉子燒。',fx:{sta:30,bond:['momo',1]}},{t:'分給全隊',r:'最後小桃自己沒吃到。大家去買麵包給她。',fx:{sta:10,bond:['any',1],mood:1}}]},
  {id:'slump',w:[5,11],weight:5,need:{lost:true},bg:'eve',text:'輸球之後，球好像變重了。',
    opts:[{t:'找隊友聊聊',r:'「我也是。」原來不只我。',fx:{mood:1,bond:['any',1]}},{t:'加練到天黑',r:'第一百球，聲音對了。',fx:{grow:['any',1],sta:-25}}]},
  {id:'press',w:[5,12],weight:2,once:true,need:{trustMin:45},who:'saku',bg:'class',text:'校刊社的朔舉起相機。「這次的目標是？」',
    opts:[{t:'「一場一場來。」',r:'「老實。標題不好下呢。」',fx:{trust:8}},{t:'「當然是冠軍。」',r:'喀嚓。「頭版決定了。」',fx:{mood:1,flag:'boast',later:[1,'poster']}}]},
  {id:'poster',chain:true,bg:'class',text:'走廊貼滿你的大頭照。標題：「冠軍預定」。',
    opts:[{t:'抬頭挺胸走過去',r:'有人幫你鼓掌。',fx:{mood:1,trust:3}},{t:'偷偷撕掉',r:'背面也有印。',fx:{bond:['any',1],sta:-5}}]},
  {id:'junior',w:[5,11],yr:2,weight:4,once:true,need:{trustMin:40},bg:'gym',text:'學弟妹站在場邊偷看你。「可、可以教我嗎？」',
    opts:[{t:'教他們接球',r:'第一顆就飛到二樓。',fx:{grow:['rcv',1],trust:4,flag:'mentor',later:[3,'junior2']}},{t:'「先看我打。」',r:'三雙眼睛，亮得像燈。',fx:{grow:['pow',1],mood:1}}]},
  {id:'junior2',chain:true,bg:'gym',text:'你教的學弟第一次上場。他一直看你，忘了看球。',
    opts:[{t:'「看球！」',r:'接起來了！他自己最驚訝。',fx:{trust:8,grow:['rcv',1]}},{t:'比一個大拇指',r:'球打到他的臉。他還是比了回來。',fx:{mood:2}}]},
  {id:'alumni',w:[6,11],weight:2,once:true,bg:'gym',text:'畢業的{師傅}回來看球，教了你一個小動作。',
    opts:[{t:'馬上練起來',r:'「我那時候練了半年喔。」',fx:{grow:['jmp',1],grow2:['spd',1],sta:-8}},{t:'請學長姊打一場',r:'還是打不贏。真不甘心。',fx:{mood:1,trust:5,sta:-10}}]},
  {id:'mio',w:[2,11],weight:3,once:true,who:'mio',bg:'gym',text:'「你的助跑，第三步太早。要不要對一下？」',
    opts:[{t:'麻煩妳了',r:'她真的拿出碼表。',fx:{bond:['mio',1],grow:['jmp',1],sta:-8}},{t:'我自己再想想',r:'「……好。答案我寫在第十七頁。」',fx:{grow:['jmp',1],mood:-1}}]},
  {id:'gaku',w:[2,11],weight:3,once:true,who:'gaku',bg:'gym',text:'岳站到網子對面，舉起雙手。意思大概是：扣過來。',
    opts:[{t:'扣到他攔不到',r:'「……漂亮。」今天第一句。',fx:{bond:['gaku',1],grow:['pow',1],sta:-12}},{t:'換我攔他',r:'手整個麻掉。原來是這種感覺。',fx:{bond:['gaku',1],grow:['blk',1],sta:-12}}]},
  {id:'akane',w:[2,11],weight:3,once:true,who:'akane',bg:'street',text:'「比到車站，輸的請飲料！」',
    opts:[{t:'比就比',r:'輸半步。她還在等你一起進站。',fx:{bond:['akane',1],grow:['spd',1],sta:-12}},{t:'我直接請妳',r:'「不行！重來！要跑過才好喝！」',fx:{bond:['akane',1],mood:1}}]},
  {id:'lonely',chain:true,dyn:true,bg:'street',text:'「你最近……很忙喔。」',
    opts:[{t:'「今天陪你。」',r:'「真的？那走慢一點。」',fx:{bond:['@',2],sta:-5}},{t:'「抱歉，比賽要到了。」',r:'「嗯。加油。」走得有點快。',fx:{bond:['@',-1],grow:['any',1]}}]},
  // 二、三年級才會發生
  {id:'kohai',yr:2,w:[3,5],weight:6,once:true,who:'haru',bg:'club',text:'三個新生在門口擠成一團，沒有人敢先進來。',
    opts:[{t:'「超過三秒了吧？進來。」',r:'晴在後面用力點頭。',fx:{trust:8,mood:1}},{t:'先打一球給他們看',r:'「哇——！」這個聲音，好懷念。',fx:{grow:['pow',1],mood:1,sta:-8}}]},
  {id:'number',yr:2,w:[2,8],weight:3,once:true,need:{trustMin:40},bg:'club',text:'教練丟來一件新球衣。「背號自己選。選了就要扛。」',
    opts:[{t:'選最前面的號碼',r:'背後好像重了一點。',fx:{trust:10,mood:1}},{t:'「我想留著原本的。」',r:'隊友偷偷幫你把舊號碼縫好了。',fx:{bond:['any',1],trust:4}}]},
  {id:'video',yr:2,w:[2,11],weight:3,once:true,who:'mio',bg:'class',text:'「這是去年的你。起跳前會吸一口氣，對手都知道。」',
    opts:[{t:'改掉它',r:'改了一百次，忘記呼吸。',fx:{grow:['jmp',2],sta:-15}},{t:'留著，拿來騙人',r:'「……你越來越像雪了。」',fx:{grow:['set',1],mood:1,flag:'fired'}}]},
  {id:'wall2',yr:2,w:[3,11],weight:3,once:true,who:'ran',bg:'gym',text:'嵐的手舉得比去年高。「再來。我還沒攔夠。」',
    opts:[{t:'打到手抬不起來',r:'「……明天還要。」',fx:{bond:['ran',1],grow:['pow',2],sta:-22}},{t:'換妳教我攔',r:'「大拇指。往上。我說往上！」',fx:{bond:['ran',1],grow:['blk',1],sta:-10}}]},
  {id:'letter',yr:2,w:[5,11],weight:2,once:true,bg:'class',text:'鞋櫃裡有一封信。是去年輸給你們的學校。',
    opts:[{t:'帶全隊過去打',r:'他們準備了三大箱西瓜。',fx:{trust:6,grow:['any',2],sta:-20}},{t:'回信：「大賽見。」',r:'對方回了一個字：「好。」',fx:{mood:1,flag:'boast'}}]},
  {id:'sports',fix:true,bg:'street',text:'運動會，最後一棒。排球社落後兩個身位。',
    opts:[{t:'我來跑！',r:'最後一步，追到了！',fx:{grow:['spd',2],mood:1,sta:-15}},{t:'交給茜和光',r:'兩個人搶同一根棒子。還是第一。',fx:{bond:['akane',1],bond2:['hikari',1],mood:1}},{t:'去加油席喊到沒聲音',r:'嗓子沒了。全隊都聽到了。',fx:{bond:['any',1],bond2:['any',1],trust:4}}]},
  {id:'fest2',fix:true,bg:'fest',text:'文化祭要演話劇。劇名：《最後一球》。你演——',
    opts:[{t:'那顆球',r:'被全隊丟來丟去。謝幕三次。',fx:{bond:['any',1],bond2:['any',1],mood:2}},{t:'主角',r:'忘詞。凪在台下用嘴型提醒你。',fx:{bond:['nagi',2],trust:4}},{t:'負責燈光',r:'澪說時間差了零點三秒。',fx:{bond:['mio',2],grow:['set',1]}}]},
  {id:'future',yr:3,w:[3,7],weight:6,once:true,who:'nagi',bg:'class',text:'志願調查表。「畢業後」那一欄，你盯著看了很久。',
    opts:[{t:'寫「繼續打球」',r:'筆尖停了一下，寫得很大。',fx:{mood:1,trust:5,flag:'pro'}},{t:'寫「想當教練」',r:'「很像你呢。」凪蓋了章。',fx:{trust:10,flag:'coach'}},{t:'先空著，去練球',r:'紙飛機飛得比想像中遠。',fx:{grow:['any',2],sta:-12}}]},
  {id:'net',yr:3,w:[3,11],weight:3,once:true,who:'haru',bg:'club',text:'晴蹲著縫球網。「這張網子比我們還老喔。」',
    opts:[{t:'坐下來一起縫',r:'縫歪了。「剛剛好！」',fx:{bond:['haru',1],mood:1,sta:10}},{t:'補好了先打第一球',r:'網子晃了晃，撐住了。',fx:{bond:['haru',1],grow:['pow',1],sta:-8}}]},
  {id:'lastcamp',fix:true,bg:'camp',text:'最後一次合宿。全隊躺在體育館地板上，沒人要去睡。',
    opts:[{t:'聊到天亮',r:'話題是：第一次見面，誰最怪。',fx:{bond:['any',2],bond2:['any',1],mood:1,sta:-15}},{t:'「六點集合，遲到洗球衣。」',r:'全員準時。教練自己遲到。',fx:{trust:10,grow:['any',1]}},{t:'半夜再打一場',r:'月光很亮，不用開燈。',fx:{grow:['any',2],mood:1,sta:-22}}]},
  {id:'captain',yr:3,w:[3,9],weight:4,once:true,need:{trustMin:45},bg:'gym',text:'教練：「我今年不喊暫停了。場上的事，你決定。」',
    opts:[{t:'「交給我。」',r:'哨子從教練脖子換到你手上。',fx:{trust:12,flag:'fired'}},{t:'「那我問大家。」',r:'十二個人，十二種答案。都想贏。',fx:{bond:['any',2],trust:4}}]},
  {id:'hanabi',fix:true,bg:'fest',text:'花火大會。煙火還沒開始，你想站在誰旁邊？',
    opts:[{t:'最要好的{夥伴}',r:'「明年也……啊，沒有明年了。」',fx:{bond:['pal',2],mood:1}},{t:'全隊擠在一起',r:'拍出來的照片，全部都在講話。',fx:{bond:['any',1],bond2:['any',1],mood:1}},{t:'{宿敵}也來了',r:'兩個人都沒講話。煙火很大聲。',fx:{mood:2,rv:2}}]},
];
// 校史室的徽章：跨輪收集。k 由 model/career.js 的 badgeOf 判斷；i＝圖示
export const CAR_BADGE=[
  {id:'grad',n:'第一張畢業照',d:'打完任何一個學年',i:'cap'},{id:'three',n:'三年，沒有請假',d:'打滿三個學年',i:'cal'},{id:'rival',n:'跟上了',d:'正式比賽贏宿敵一次',i:'fire'},{id:'swin',n:'全部拿下',d:'一個學年三場全贏',i:'cup'},
  {id:'king',n:'王座換人坐',d:'第三年贏下最後一場',i:'trophy'},{id:'rival3',n:'三次都是我',d:'同一輪贏宿敵三次',i:'crown'},{id:'five',n:'背後有人',d:'三位隊友默契到 5',i:'heart'},{id:'crew',n:'大家的名字',d:'同一輪八位隊友默契到 3',i:'team'},
  {id:'stat',n:'一招吃遍天下',d:'一項能力練到 24',i:'star'},{id:'even',n:'沒有弱點',d:'六項能力都練到 9',i:'train'},{id:'amb3',n:'說到做到',d:'同一輪三個志願全達成',i:'flag'},{id:'rankS',n:'傳說的學長姊',d:'三年級拿 S 畢業',i:'spark'},
  {id:'trio',n:'沒有對手了？',d:'三位宿敵都贏過',i:'crown'},{id:'pal6',n:'六封信',d:'跟六位不同隊友走到尾聲',i:'mail'},{id:'gen5',n:'第五代',d:'送走五位三年級畢業生',i:'cal'}];
// 傳承：徽章收到幾個，之後每一輪開局就多一樣好處（自動生效）
export const CAR_LEGACY=[{n:3,t:'開局教練信任 +10',i:'trust',fx:{trust:10}},{n:5,t:'重賽機會 +1',i:'retry',retry:1},{n:7,t:'開局兩位隊友默契 +1',i:'team',fx:{bond:['any',1],bond2:['any',1]}},{n:10,t:'開局隨機能力 +4',i:'star',fx:{grow:['any',2],grow2:['any',2]}},{n:13,t:'開局體力全滿、幹勁 +1',i:'sta',fx:{sta:40,mood:1}}];
// 畢業評價的門檻（分數算法在 model/career.js 的 carScore）
export const CAR_RANK=[[125,'S'],[100,'A'],[70,'B'],[0,'C']];
