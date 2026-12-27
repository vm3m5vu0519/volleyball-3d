import { CAR_STORY } from './careerStory.js';
// 全國大賽的劇情（2026-12-07，暫時版；2026-12-09 整份重寫：每所學校一章、每位隊友有自己的加入橋段、選項各用各的旗標）：文字劇本＋解析。純資料，不碰畫面。
// 劇本寫法（角色工作室的劇情編輯器也是編這種文字）：
//   角色: 台詞        角色＝立繪代號（haru、mio…）、me（玩家）、其他文字（對手的名字，沒有立繪，只顯示名字）；沒有冒號的整行＝旁白
//   @bg 場景          club 社辦｜gym 體育館｜eve 傍晚的體育館｜street 放學路上｜bus 遠征巴士｜arena 大賽會場｜final 決賽場
//   @show 角色 [left|right|center]　@hide 角色　@fx shake|flash　@title 文字（章節標題卡）　@set 旗標
//   ? 選項文字 => 旗標   連續幾行 ? 是同一題；選了就立起那個旗標
//   [旗標] 任何一行      有那個旗標才播；[!旗標]＝沒有才播。賽後自動有的旗標：win、shutout（對手不到 8 分）、close（差 2 分以內）
//   台詞和說話的人可以用 {王牌} {位置} {特質} {特質說明} {對策}：播的時候換成這一場對手抽到的王牌（全國大賽每場重抽，寫死名字和打法會跟實際對不上）
//   ; 開頭是註解
// 隊友照預設陣容寫（茜、澪、嵐），播的時候換成實際上場的人；[cC] [j_haru] 這類選角旗標的意思見 model/storyCast.js。賽前、賽後輸球只寫場上這三位
// 場景代號：prologue（第一次進全國大賽）、<學校>.pre（出賽前，只自動播一次）、<學校>.win／<學校>.lose（賽後）、ending（打贏王者之後）
//   2026-12-26 加的演出指令：
//   @emo 角色 符號  頭旁邊跳出情緒符號：surprise！ question？ sweat anger heart spark note dots zzz（角色也可以是 me＝畫面下方）
//   @act 角色 動作  jump 跳｜shake 抖｜nod 點頭｜dash 衝進來｜back 退後　　@cam close 角色｜wide  鏡頭推近、拉遠
//   @prop 道具  中間秀一樣東西（STORY_PROP），下一次換場景或再寫 @prop 不帶名字就收起來　　@se 音效  STORY_SE　　@chibi 角色 角色…  Q 版小人排排跳出來
//   幕間：STORY_BEFORE[場景]＝第一次播這一場之前，先播的那一段（地區 → 縣市 → 全國之間的日常）
import { CHAR_LIST } from './chars/index.js';

export const STORY_BG={club:'社辦',gym:'體育館',eve:'傍晚的體育館',street:'放學路上',bus:'遠征巴士',arena:'大賽會場',final:'決賽場',class:'教室',roof:'屋頂',camp:'合宿的夜晚',fest:'祭典',infirm:'保健室',rain:'雨天'};
export const STORY_EMO=['surprise','question','sweat','anger','heart','spark','note','dots','zzz'], STORY_ACT=['jump','shake','nod','dash','back'], STORY_SE=['whistle','spike','floor','cheer','door'];
export const STORY_PROP={poster:'招生海報',net:'補過的球網',note:'筆記本',flag:'錦旗',ball:'舊球',form:'報名表',letter:'信',camera:'相機',drink:'熱飲',meat:'烤肉'};
export const STORY_BEFORE={'gangdu.pre':'inter.1','tiebi.pre':'inter.2','cangqiong.pre':'inter.3'};
// 哪一段劇情播完有誰加入（播登場動畫，並記在進度裡）；rar＝星數
export const STORY_JOIN={prologue:['akane','mio','ran'],'hedi.win':['haru'],'nanmen.win':['momo'],'qingshan.win':['sora'],'gangdu.win':['hikari'],'beichen.win':['yuki'],'bailu.win':['jin'],'tiebi.win':['gaku'],'leiting.win':['nagi'],'cangqiong.win':['saku']};   // 實際名單再照陣容和主角調整（model/storyCast.js 的 storyJoins）
export const STORY_RAR=Object.fromEntries(CHAR_LIST.filter(c=>c.rar>2).map(c=>[c.id,c.rar]));   // 登場動畫的星數（data/chars/<代號>.js 的 rar），沒列的是 2 星
// 每種王牌特質的一句對策（劇本裡的 {對策}；王牌每場重抽，所以賽前提示要跟著抽到的特質走）
export const STORY_TIP={lefty:'他是左手。看他舉哪隻手，往那邊站一步。',power:'別跟他比力氣。按住接球站穩就好。',spring:'他打得很高，別硬攔。退一步守後面。',libero:'硬扣沒用。打兩個人中間。',magic:'別猜她給誰。等球離手再動。',multi:'他在空中才決定。站好，別被騙走。',server:'他發球很兇。先接高就好。',quick:'他們很快。來不及攔就退下來守。',sniper:'他專打邊線。往線上靠一點。',floater:'他的球會晃。看到最後一刻再伸手。',reader:'他不吃假動作。打快，或打高。',shadow:'她看過你打球。每一球都換方向。',mirror:'她學你的打法。你愛打哪，就守哪。',tower:'正面打不穿。吊腳邊，或打手出界。'};
export const RIVAL_NICK={'白鳥':'白鳥 雅','隼':'疾風 隼','翔':'鳶沢 翔'};   // 劇本裡的簡稱
export const STORY={
prologue:`
@title 序章　月底就要廢社
@bg club
@prop poster
me: （「排球社招生中」。紙都黃了。）
@se door
@fx shake
@prop
@show akane left
@act akane dash
akane: 抓到了！你看超過三秒了！
@show mio right
@emo mio sweat
mio: 放手。上次妳抓的，是修冷氣的。
akane: 他也陪我們打了二十分鐘啊！
mio: 然後閃到腰。
@prop form
mio: 月底前湊不到四個人，就廢社。現在三個。
@prop
@cam close akane
akane: 欸！你會打排球嗎？
? 會一點 => brave
? 完全不會 => rookie
[brave] akane: 夠了夠了！剩下的邊跑邊學！
[rookie] akane: 最好！從頭教最快！
@cam wide
@show ran center
@emo me surprise
[cC] ran: ……我、我才沒有在等新人。剛好在門後面而已。
[!cC] ran: 歡迎。等你很久了。
mio: 她叫嵐，網前歸她。
akane: 目標，全國冠軍！
mio: 去年第一場就輸了。
me: （……不知道為什麼，我把名字寫上去了。）
`,
'hedi.pre':`
@title 第一章　河堤的大砲
@bg gym
@show mio left
mio: 河堤的王牌叫{王牌}，{特質說明}。
@show akane right
akane: 聽起來會痛！
mio: 會。輸了連社辦都沒有，更痛。
akane: 賽前不要講這個啦！
? 最重的那顆，我來接 => h1a
? 我來得分，後面拜託了 => h1b
[h1a] akane: 有種！第一球就往你那邊引！
[h1a] me: （等等，我不是說「請瞄準我」。）
[h1b] akane: 交給我們！追得到的都算我的！
[h1b] mio: 追不到的，算你的。
{王牌}: 喂——！聽說你們快廢社了？剛好，今天打完就解散啦！
@fx shake
akane: ……我現在超想跑起來。
me: （觀眾席有個人，拿著筆記本一直看這邊。）
`,
'hedi.win':`
@bg gym
@show akane left
@se cheer
@act akane jump
akane: 贏啦——！！
@fx flash
@show mio right
[shutout] mio: 他們不到八分。……嗯，還不錯。
[close] mio: 下次早點贏。我心臟不好。
[h1a] akane: 那顆你真的接了耶！手還在嗎？
[h1a] me: （在。只是沒感覺。）
{王牌}: 可惡……下次我一定贏回來！
[j_haru] @show haru center
[j_haru] @act haru dash
[j_haru] haru: 欸！最後那球，我在外面看到了！超帥！
[j_haru] haru: 我也要打！最關鍵的那種！
[j_haru] mio: 晴，五號，左攻手。先去借雙鞋。
[j_haru] haru: 好！……欸，妳怎麼知道我名字？
[j_haru] mio: 妳喊了整場，自己報的。
[g1] @show gaku center
[g1] @emo me surprise
[g1] me: （一個好高的人，站在門口。站了多久？）
[g1] gaku: ……岳。
[g1] akane: 哇！什麼時候在的！
[g1] gaku: ……第一球。
[g1] mio: 從第一球就在。十二號，中間手，歡迎。
`,
'hedi.lose':`
@bg gym
@show mio left
mio: 輸了。
@show akane right
akane: ……還沒廢社吧？
mio: 還沒。月底前都能再約一場。
akane: 那就再一次！現在！
mio: 明天。{對策}
me: （手臂還在麻。可是，我還想再接一次。）
`,
'nanmen.pre':`
@title 第二章　會亂飛的球
@bg street
@show akane left
akane: 欸，球網又破了。膠帶貼得住嗎？
@show mio right
mio: 第四十七捲。貼得住。
mio: 南門的{王牌}，{特質說明}。
akane: 好煩的打法。怎麼辦？
mio: {對策}
akane: 懂。就是別理他。
? 妳跑那麼快，怎麼來打排球？ => n2a
? 筆記本裡寫了什麼？ => n2b
[n2a] akane: 跑道只有一個方向，球會亂飛。比較好玩。
[n2a] akane: ……不准跟別人說我講「好玩」。
[n2b] mio: 對手的習慣。還有你們誰沒關燈。
[n2b] me: （……是我。）
{王牌}: 打贏河堤很得意喔？那是河堤太弱啦！
akane: 這個人，我要讓他閉嘴。
`,
'nanmen.win':`
@bg street
@show akane left
akane: 看吧，閉嘴了。
@show mio right
mio: 他最後五分都沒講話。有效。
[shutout] mio: 而且不到八分。我多寫了一頁空白。
[close] akane: 後面差點被追過去。……不算，贏了就是贏了！
[j_momo] @fx shake
[j_momo] 門口的聲音: 還沒落地————！！
[j_momo] @show momo center
[j_momo] @act momo dash
[j_momo] momo: 接到了！……咦？比賽呢？
[j_momo] akane: 早就結束了。那是在收球。
[j_momo] momo: 可是它還沒落地啊！
[j_momo] akane: ……報名表。快。
[j_momo] momo: 欸？我只是來還打氣筒的——！
[j_momo] mio: 小桃，八號，右攻手。
`,
'nanmen.lose':`
@bg street
@show akane left
akane: ……嘖。他還對我笑。
@show mio right
mio: 有人被牽著走了。
akane: 我知道！不用講是誰！
mio: {對策}
akane: 再一場。這次換我笑。
`,
'qingshan.pre':`
@title 第三章　落在中間的那一球
@bg eve
@show ran left
ran: 贏了，就是地區優勝吧。
@show mio right
mio: 青山的{王牌}，{特質說明}。
mio: {對策}
@show akane center
akane: 欸。去年，我們就是輸給青山。
@cam close akane
akane: 最後一球掉在我跟澪中間。誰都沒動。
@cam wide
mio: ……那球是我的。
akane: 是我的啦。
? 今年那種球，我來喊 => q3a
? 今年不會有球掉在中間 => q3b
[q3a] akane: 那要喊到隔壁場地都聽到喔！
[q3b] akane: ……嗯！說得好！
[cC] ran: 我、我也會去追啦。剛好順路的話。
{王牌}: 地區冠軍，我們不會讓的。
akane: 不好意思，今年我們是來拿的！
`,
'qingshan.win':`
@bg eve
@show akane left
akane: ………
@show ran right
ran: 喂。妳在哭？
@emo akane sweat
akane: 沒有！汗跑進眼睛了！
@fx flash
@show mio center
mio: 地區優勝。
[q3a] mio: 你喊了十一次「我的」。很吵。……很好。
[q3b] mio: 沒有一球掉在中間。你說到做到。
[shutout] mio: 去年那一球，可以劃掉了。
[j_sora] @show sora center
[j_sora] sora: 請問。攔網最高，可以到哪裡？
[j_sora] mio: 我們家的話，三公尺十。
[j_sora] sora: 籃框是三公尺零五。我摸得到。
[j_sora] sora: 可是籃球摸到了，也沒有分數。
[j_sora] akane: 那妳來對地方了！空，九號，左攻手！
[j_sora] sora: 那，我從更上面打下去。
`,
'qingshan.lose':`
@bg eve
@show akane left
akane: ……又是青山。
@show mio right
mio: 可是這次，我知道輸在哪。
@show ran center
ran: 知道就好啦。……毛巾，擦一下。
mio: {對策}
akane: 嗯！挑戰到贏為止！
`,
// 幕間（2026-12-26）：地區 → 縣市 → 全國之間的日常，交代隊伍怎麼變成一隊
'inter.1':`
@title 幕間　慶功宴
@bg fest
@se cheer
@show akane left
akane: 地區優勝！今天吃到飽！雪糕也算飽！
@show mio right
@prop form
mio: 社費剩三百四十元。
@emo akane sweat
akane: ……吃到半飽！
@prop
@chibi momo sora
[h_momo] momo: 我在幫大家接章魚燒！
[h_sora] sora: 她不讓它落地。
@show ran center
mio: 縣市的對手，平均高八公分。
@emo akane anger
akane: 妳一定要在這時候講嗎？
@prop meat
[cC] ran: 我、我吃飽了。這串給你，不是特地留的。
[!cC] ran: 這串給你。最後一串了。
me: （那串肉，她從剛剛就一直拿著。）
ran: 明天開始，早上六點跑步。
@emo me heart
me: （三百四十元的慶功宴。我應該會記很久。）
`,
'gangdu.pre':`
@title 第四章　第一班公車
@bg bus
@show akane left
akane: 我第一個到站牌！
@show ran right
[cC] ran: 我比妳早五分鐘。……只、只是買早餐。
[!cC] ran: 我比妳早五分鐘喔。
@show mio center
mio: 港都的{王牌}，{特質說明}。
akane: 好像很強。
mio: {對策}
? 嵐，網前交給妳 => g4a
? 嵐，我跟妳一起跳 => g4b
[g4a] ran: 不用你說。
[g4b] ran: ……不要跳輸我喔。
{王牌}: 搭公車來的？縣市可沒那麼好混喔。
@cam close ran
ran: 你等一下就知道了。
me: （她的早餐，買了四人份。）
`,
'gangdu.win':`
@bg bus
@show ran left
ran: ……贏了。哼。
@show akane right
akane: 妳笑了！剛剛笑了！
ran: 沒有！
@show mio center
[g4b] mio: 你們兩個一起跳的那幾球，很準。
[close] mio: 我要睡了。誰都不准叫我。
{王牌}: 喂，網前那個！下次我不會輸！
[j_hikari] @fx shake
[j_hikari] 後座的聲音: 我我我！我要加入！
[j_hikari] @show hikari center
[j_hikari] @act hikari dash
[j_hikari] hikari: 我是光！你們的快攻太慢了，我來！
[j_hikari] akane: 好！錄取！
[j_hikari] hikari: 耶！第一個！
[j_hikari] me: （第一個什麼？）
[j_hikari] hikari: 第一個在公車上加入的！
[j_hikari] mio: 公車上，坐好。
`,
'gangdu.lose':`
@bg bus
@show ran left
ran: ……
@show akane right
akane: 喂，妳倒是罵個兩句啊。
[cC] ran: 沒力氣罵。……下次再罵。
[!cC] ran: 下次，贏回來。
@show mio center
mio: {對策}
me: （沒有人說要放棄。也沒有人說要睡覺。）
`,
'beichen.pre':`
@title 第五章　板凳上的三年
@bg gym
@show akane left
akane: 北辰！聽說他們的快攻全縣第一！
@show mio right
mio: 王牌是{王牌}，{特質說明}。
mio: {對策}
[cB] me: （澪今天一直在翻筆記本。）
? 妳在緊張嗎？ => b5a
? 今天球多給我 => b5b
[cB] mio: ……他們的舉球員，國中跟我同隊。她先發，我坐板凳。三年。
[!cB] mio: 有一點。對面有認識的人。
[b5a] mio: 想知道，那三年有沒有用。
[b5b] me: 我多打一點，妳就少想一點。
[b5b] mio: ……很笨的方法。採用。
[cB] {王牌}: 坐板凳的那個，妳算算看，今天誰贏？
@cam close mio
mio: ……不算。我用看的。
akane: 喔喔，好帥！
`,
'beichen.win':`
@bg gym
@show mio left
mio: 最後那球想騙我。我看到了。
@show akane right
akane: 帥喔！
[b5a] mio: ……三年，沒有白坐。
[b5b] mio: 你打那麼多球，我很輕鬆。……謝謝。
[j_yuki] @show yuki center
[j_yuki] yuki: 呵呵，真精彩。我是學生會的會計，雪。
[j_yuki] yuki: 你們申請的球網修理費——
[j_yuki] @prop net
[j_yuki] yuki: 駁回。理由是「用膠帶貼就好」。
[j_yuki] @emo mio anger
[j_yuki] @prop
[j_yuki] mio: 妳想要什麼？
[j_yuki] yuki: 先發舉球員的位置。……開玩笑的。一半啦。
[j_yuki] mio: ……三號。球網的錢，明天撥。
[j_yuki] yuki: 成交。
`,
'beichen.lose':`
@bg gym
@show mio left
mio: ……我被騙了三次。
@show akane right
akane: 那我們就騙回去四次！
mio: 妳這個算法……可以。
mio: {對策}
akane: 走，跑回去！邊跑邊想！
`,
'bailu.pre':`
@title 第六章　影子
@bg eve
@show akane left
akane: 贏了白鷺，就是縣市優勝！
@show mio right
mio: 王牌是{王牌}，{特質說明}。
me: （拿筆記本的那個人，今天不在。）
me: （……不對。她在場上。）
@fx shake
@prop note
白鳥: 你們的五場比賽，我都在。
akane: 欸，粉絲？
@cam close 白鳥
白鳥: 是影子。你愛打哪裡，我比你清楚。
@cam wide
@prop
mio: ……那就不要有習慣。
? 我每一球都換方向 => s6a
? 先養一個習慣，再騙她 => s6b
[s6a] mio: 可以。打之前別想太久。
[s6b] akane: 你很壞耶！我喜歡！
白鳥: 選哪一種，我都會看著。
`,
'bailu.win':`
@bg eve
@show mio right
[s6a] mio: 你每一球都不一樣。她沒抓到你。
[s6b] mio: 先養再騙。……你這個人很可怕。
白鳥: ……五場的筆記，今天全部沒用。
白鳥: 下次，我會看得更久一點。
@show akane center
akane: 縣市優勝——！！全國耶！！
@fx flash
[j_jin] 門口的聲音: 吵死了。整條走廊都聽得到。
[j_jin] @cam close akane
[j_jin] akane: ……迅？
[j_jin] @show jin left
[j_jin] @cam wide
[j_jin] jin: 去年我說，這種社團打不出東西。
[j_jin] jin: ……我說錯了。
[j_jin] @fx shake
[j_jin] @emo akane anger
[j_jin] akane: 笨蛋！那你早點回來啊！！
[j_jin] jin: 所以我現在回來了！一號還空著嗎！
[j_jin] mio: 空著。沒人敢穿。
[j_jin] jin: 好——！！球全部給我！
[j_jin] mio: ……又多一個吵的。
`,
'bailu.lose':`
@bg eve
@show mio left
mio: 你一直打同一個地方。她早就在那等了。
@show akane right
akane: 那就亂打！亂到自己都不知道！
白鳥: 跟筆記一模一樣。……有點失望。
me: （被這樣說，比輸球還不甘心。）
`,
'inter.2':`
@title 幕間　最後一球的人
@bg camp
@se spike
@show akane left
@show jin right
akane: 你退社那天，為什麼不當面講？
@emo jin dots
jin: 怕妳留我。妳一留，我就走不掉。
akane: 那不就好了嗎！
jin: 就是啊！所以我才氣我自己！
@emo akane dots
akane: ……你的球衣，我每個月都洗。
@emo jin sweat
jin: 妳不覺得很蠢嗎。
akane: 會啊。所以你要穿到破。
[h_momo] @se floor
[h_momo] @show momo center
[h_momo] @emo momo zzz
[h_momo] momo: ……還沒……落地……
[h_momo] me: （小桃抱著球，從棉被裡滾出來。還在睡。）
@emo jin note
jin: 哈！……欸，再打一球？
akane: 就一球！
@chibi akane jin momo hikari yuki sora
me: （天亮的時候，全隊都在場上。）
`,
'tiebi.pre':`
@title 第七章　全國的牆
@bg arena
@show akane left
@se cheer
akane: 這就是……全國。
@show ran right
ran: 腿軟了？
akane: 才沒有！妳自己手在抖！
@emo ran sweat
ran: 這、這是冷氣太強！
@show mio center
mio: 音量。鐵壁的{王牌}，{特質說明}。
mio: {對策}
? 我當誘餌，把人引開 => t7a
? 我找他們的空檔 => t7b
[t7a] akane: 那就跳到最高、喊到最大聲！
[t7b] akane: 行！我在前面吵，你在後面偷。
{王牌}: 歡迎來到全國。這裡每一分都很貴喔。
akane: 那就一分一分買！
me: （第三排，白鳥坐在那裡。筆記本是新的。）
`,
'tiebi.win':`
@bg arena
@show ran left
ran: 還、還可以啦。
@show akane right
akane: 妳就不能說一句「打得好」嗎！
@fx shake
ran: 打得好啦————！！
[t7a] akane: 他們三個都去攔你，我前面沒人。爽！
[t7b] akane: 你偷的那幾分，他們還在想怎麼掉的。
[g2] @show gaku center
[g2] @emo me surprise
[g2] me: （一個好高的人，擋在選手通道中間。）
[g2] gaku: ……票。
[g2] akane: 啊？
[g2] gaku: ……買了。每一場。
[g2] mio: 他說，他每一場都在看。
[g2] gaku: ……我也，想擋。
[g2] mio: 岳，十二號，中間手。
[!g2] @show mio center
[!g2] mio: 全國第一勝。……我拍了記分板。三張。
`,
'tiebi.lose':`
@bg arena
@show akane left
akane: 可惡——！！撞不過去！
@show mio right
mio: 賽前說了，不要硬撞。
akane: 我只是想試一次！
mio: 試完了。{對策}
me: （牆比想像的高。可是，不是爬不過去。）
`,
'leiting.pre':`
@title 第八章　比雷還吵
@bg arena
@show ran left
ran: 雷霆的{王牌}，{特質說明}。
@show akane right
akane: 光聽就好吵！
ran: 聽好。{對策}
? 我跟他們硬碰硬 => l8a
? 我把球接起來，等他們失誤 => l8b
[l8a] ran: 瘋子。……好啦，攔網我幫你引開。
[l8b] ran: 哼，很會忍嘛。那我陪你。
{王牌}: 哈哈哈！來啊！看誰先撐不住！
@show mio center
mio: 音量輸了。
akane: 誰說的！吸氣！
@fx shake
akane: 還————沒————完————啦————！！
`,
'leiting.win':`
@bg arena
@show akane left
akane: 喉嚨好痛……可是贏了！
@show ran right
[l8a] ran: 居然真的對轟贏了。瘋子。
[l8b] ran: 他們最後自己打出界。你很能忍嘛。
[cC] ran: 你接的每一顆……我、我才沒有在數。
[j_nagi] @show nagi center
[j_nagi] @prop drink
[j_nagi] nagi: 哎呀，大家都長這麼大了。
[j_nagi] nagi: 我是凪。去年最後一場，被借來湊人數的那個。
[j_nagi] nagi: 本來想專心準備考試。可是全校都在聊你們呢。
[j_nagi] nagi: 所以我想，乾脆打完再考。
[j_nagi] @prop
[j_nagi] akane: 那考試怎麼辦？
[j_nagi] nagi: 會有辦法的。爛球給我，考卷也給我。
[!j_nagi] @show mio center
[!j_nagi] mio: 喉糖。一人一顆。
`,
'leiting.lose':`
@bg arena
@show ran left
ran: ……嘖。手被打開了。
@show akane right
akane: 對不起，有三顆我沒追到。
ran: 不是妳的問題。是我沒擋好。
ran: 下次。{對策}
akane: 嗯！再來一次！
`,
'inter.3':`
@title 幕間　先發名單
@bg bus
@show yuki left
yuki: 澪，準決賽的先發，讓給我好不好？
@show mio right
mio: 理由。
yuki: 妳昨天只睡兩小時。我查過妳的檯燈。
@emo mio surprise
mio: ……學生會連這個都管？
yuki: 舉球員累了，手指會騙到自己人喔。
? 「輪流上啊。」 => i3a
? 「澪，睡一下。」 => i3b
[i3a] yuki: 好主意。搶眼的後半場給我。
[i3a] mio: 成交。……我瞇一下。
[i3b] mio: ……二十分鐘。到了叫我。
@emo mio zzz
mio: ……
@show nagi center
@prop drink
nagi: 啊，靠在雪的肩膀上睡著了呢。
@emo yuki sweat
yuki: ……別拍照喔。
yuki: （小聲）球網的錢，第一天就准了。只是想看她來吵架。
@emo mio dots
mio: ……我知道。帳本，我看得懂。
`,
'cangqiong.pre':`
@title 第九章　八連錯的預測
@bg arena
@show mio left
mio: 準決賽，蒼穹大附。{王牌}，{特質說明}。
mio: {對策}
@prop camera
校刊社的人: 頭條預測：你們輸。三比七。
@show akane right
akane: 你從第一場就這樣寫耶！
校刊社的人: 八連錯。總該對一次了吧。
@prop
mio: 不用理他。你現在最有把握的是什麼？
? 扣球 => c9a
? 接球 => c9b
[c9a] mio: 那球都給你。
[c9b] akane: 那後面給你，前面有我們！
{王牌}: 你們沒有一項贏我們。很遺憾。
akane: 那就打到有為止！
`,
'cangqiong.win':`
@bg arena
@show mio left
mio: 贏了。……我的手在抖。不要看。
@show akane right
akane: 決賽！是決賽耶！！
[c9a] mio: 你今天的球，一顆比一顆重。
[c9b] akane: 你都接起來了，我都沒得追！
[j_saku] @show saku center
[j_saku] saku: 九連錯。我認輸。
[j_saku] saku: 我是朔。我只看數字，沒看你們怎麼變強的。
[j_saku] saku: 所以最後一場，我想從裡面看。我是舉球員。
[j_saku] akane: 又一個舉球員！
[j_saku] saku: 獨家：對面猜不到是誰舉。
[j_saku] akane: 聽不懂！但是錄取！七號！
mio: 最後一個對手。王者學園。
`,
'cangqiong.lose':`
@bg arena
@show akane left
akane: 輸了……
校刊社的人: 終於猜對一次。……奇怪，不開心。
@emo akane anger
akane: 那你下次給我猜錯！
@show mio right
mio: {對策}
akane: 嗯！讓他十連錯！
`,
'wangzhe.pre':`
@title 終章　王者
@bg club
@show akane left
@prop net
akane: 啊，你也睡不著？
me: （她在補那張球網。用針線，不是膠帶。）
akane: 其實那天，你答什麼我都會收。
akane: 你看海報的樣子，跟一年前的我一樣。
@prop
@cam close akane
akane: 那現在呢？
? 現在——我想贏 => fin1
? 現在——我不想讓這個社團結束 => fin2
[fin1] akane: 嗯！我也是！
[fin2] akane: ……笨蛋。贏了就不會結束啊。
@bg final
@show mio right
mio: 最後一頁，我只寫一行。{對策}
@show ran center
[cC] ran: 我、我只說一次。……一起贏。
[!cC] ran: 一起贏。
{王牌}: 不錯的眼神。你們為什麼爬上來？
@fx shake
akane: 理由有十二個！全部站在這裡！
`,
'wangzhe.win':`
@bg final
@fx flash
@show akane left
akane: ………贏了？
@show mio right
mio: 贏了。記分板我看了三次。
@fx shake
@se cheer
@act akane jump
@emo akane spark
akane: 贏了————！！！全國冠軍！！！
@show ran center
[cC] ran: ……今天，不是順路。我是專程來贏的。
[!cC] ran: ……贏了。真的贏了。
@cam close mio
me: （澪把筆記本抱在胸前。聲音有點抖。）
{王牌}: ……漂亮。明年，換我們來挑戰。
me: （白鳥站起來鼓掌。她的筆記本沒有打開。）
`,
'wangzhe.lose':`
@bg final
@show akane left
akane: ……差一點！真的差一點！
@show mio right
mio: 去年的我們，連這裡都沒看過。
akane: 球網我今晚再補一次。再來！
mio: 先睡。{對策}
`,
ending:`
@title 尾聲
@bg club
@show akane left
akane: 社辦，保住了！
@show mio right
mio: 冷氣也有人來修了。
akane: 那個大叔！？
@emo mio sweat
mio: 他說修完要再打二十分鐘。
@prop flag
@se door
[h_momo] @show momo center
[h_momo] momo: 錦旗差點落地！我接住了！
[h_sora] @show sora center
[h_sora] sora: 掛三公尺零五，剛好。
@show ran center
[cC] ran: 我、我只是順路進來。
[!cC] ran: 我也來了。
[h_saku] @show saku center
[h_saku] @prop camera
[h_saku] saku: 看這邊。頭條預測：會拍得很好。
@fx flash
@prop
@chibi akane mio ran haru momo sora hikari yuki jin gaku nagi saku
me: （照片裡，沒有一個人在看鏡頭。）
akane: 欸，明年的新生，換你去抓喔。
? 看超過三秒的，全部抓進來 => end1
? 先教他們修冷氣 => end2
[end1] akane: 哈哈哈！就是這樣！
[end2] mio: ……終於有人說了。
@prop letter
mio: 白鳥寄挑戰書來了。寫了八頁。
akane: 那就——全部接下來！
@fx flash
全國冠軍　排球社
`,
// ── 生涯模式（2026-12-25，暫時版）：career.*＝開學、升年級、畢業；bond.<代號>.<默契>＝隊友故事，默契到 2 和 4 時各播一次 ──
'career.start':`
@title 一年級　四月
@bg club
@show akane left
akane: 新人！這是你的置物櫃！門會自己彈開，閃快一點！
@show mio right
mio: 十二週，三場比賽。中間要做什麼，你自己決定。
akane: 有人約你就去啊！跑快一點，才約得完！
@emo akane sweat
mio: 累了就說。她都是倒下去才說。
akane: 啊，別校也有一個超強的新人喔！下週就會遇到了吧！
me: （十二週，聽起來很長。）
mio: 很短。去年我也以為很長。
`,
'career.y2':`
@title 二年級　四月
@bg gym
me: （球場的味道跟去年一樣。人不一樣了。）
@show mio right
mio: 去年的對手，研究了你一整年。
@show akane left
akane: 那我們也研究他們啊！
mio: 我研究了。所以我今天沒睡。
akane: ……欸，你去躺平啦！
門口的聲音: 請、請問……排球社是這裡嗎？
@fx flash
akane: 三秒！他在門口站超過三秒了！
me: （她衝出去了。原來從裡面看，是這個樣子。）
`,
'career.y3':`
@title 三年級　四月
@bg eve
@show jin left
jin: 最後一年。
@show ran right
ran: 你講這個幹嘛。……本來沒有在想的。
jin: 我去年浪費了半年。所以今年一天都不想浪費。
me: （球網上那幾針歪歪的線還在。每次扣球都會看到。）
ran: 最後一場如果是決賽，你要打哪裡？
? 打最難的那一球 => c3a
? 打給隊友最想要的那一球 => c3b
[c3a] ran: 哼。那我幫你把前面的牆推開。
[c3b] jin: 那就給我！……不對，給誰都可以。給最想要的那個人。
jin: 走吧。決賽在十二週後。
`,
'career.end.S':`
@title 三月
@bg final
@show akane left
akane: 欸……結束了耶。
@show mio right
@prop note
mio: 三年的紀錄，我整理成一本了。最後一頁是空的。
akane: 妳也有寫不出來的時候喔？
mio: ……數字寫不出來。
me: （體育館的燈一排一排關掉。球還在手上。）
akane: 最後再打一球！輸的關燈！
mio: 妳每次都說一球。
@fx flash
me: （那天我們打到警衛伯伯來趕人。他也打了兩球。）
`,
'career.end.A':`
@title 三月
@bg club
@show akane left
akane: 這個置物櫃，到最後還是會自己彈開！
@show gaku right
gaku: ……我修過。
akane: 啊？什麼時候？
gaku: ……每年。
me: （原來每年都壞，每年都有人修。）
gaku: ……以後，換他們修。
akane: 畢業快樂！下次回來，換我們當場邊很吵的學長姊！
`,
'career.end.B':`
@title 三月
@bg street
@show akane left
akane: 欸，你走路變快了。
me: （有嗎。）
akane: 有。一年級的時候你都走在最後面。
akane: 沒拿到想要的那個也沒關係啦。你追過的球我都有看到。
@show momo right
momo: 我也有看到！有一顆還沒落地，你就先哭了！
akane: 那個不要講出來！
`,
'career.end.mid':`
@title 春天
@bg club
@show akane left
akane: 真的要轉學喔。……幹嘛不早講！
@prop letter
me: （爸媽的工作。要搬到海邊去了。）
@show mio right
mio: 那邊也有球網。我查過了，四面。
@emo akane spark
akane: 那就大賽見！換你站對面，我一樣追得到！
@show gaku center
gaku: ……不會，手下留情。
@prop
me: （我的背號，他們說會先空著。）
`,
'career.end.C':`
@title 那天之後
@bg eve
me: （比賽結束得比想的早。更衣室很安靜。）
@show mio right
mio: 有一件事要跟你說。你最後那一球，我舉高了三公分。
mio: 是我的失誤。不要全部算在自己頭上。
@show akane left
akane: 我也有兩顆沒追到！
mio: 三顆。
akane: ……三顆啦！
mio: 所以，再來一次。這次我不會舉高。
`,
'bond.haru.2':`
@bg eve
@show haru center
haru: 欸，你知道我為什麼每天都最後一個走嗎？
me: （因為妳會把球弄得到處都是。）
haru: 那是一半啦！另一半是……關燈之前，體育館很大耶。
haru: 去年這個時間，這裡只有我一個人。對著牆打，球彈回來，再打。
haru: 牆很厲害喔，從來不漏接。但是牆不會跟我擊掌。
@fx flash
me: （我把手舉起來。）
haru: ……嘿嘿。好痛！你手勁變大了耶！
`,
'bond.haru.4':`
@bg club
@show haru center
@prop form
haru: 這個給你看。不可以笑喔。
me: （一張皺皺的紙，寫著「廢社申請書」。名字那一欄簽了一半。）
haru: 去年冬天寫的。「晴」寫完，下一個字就寫不下去了。
haru: 我想說，如果明天還是沒有人來，就把它寫完。
me: （然後呢？）
haru: 然後冷氣大叔來了！雖然抓錯人！
haru: ……再然後，是你。
haru: 所以我要把扣球的祕訣教你！手腕，最後才甩！不是一開始就用力！我想了兩年才懂的喔！
`,
'bond.mio.2':`
@bg club
@show mio center
@prop note
mio: 你在看我的筆記。
me: （被發現了。第十七頁是我。）
mio: 你可以看。那一頁寫的是你的助跑，左腳會多拖半步。
me: （旁邊用鉛筆寫了很小的一行：「但是他會自己改回來」。）
mio: 那行不是給你看的。
mio: ……也不是假的。
`,
'bond.mio.4':`
@bg gym
@show mio center
mio: 問你一件事。舉球的時候，我都在想機率。給誰最可能得分。
mio: 可是最近有幾球，我還沒算完，手就先舉給你了。
? 那幾球都打得很順 => bm1
? 算完再舉也可以 => bm2
[bm1] mio: 對。十一球，得了九分。比我算的還高。
[bm2] mio: 我試過了。算完的那幾球，慢了零點二秒。
mio: 結論是，有些東西不用算。這對我來說很麻煩。
mio: 站過來。我教你手指怎麼感覺球的重量。這個我沒有寫在筆記裡。
`,
'bond.gaku.2':`
@bg gym
@show gaku center
gaku: ……
@prop drink
me: （他遞給我一瓶水。已經幫我轉開了。）
gaku: ……你今天跳了四十二次。
me: （你有在數？）
gaku: ……我也跳了四十二次。
me: （原來他每次都陪我跳到最後一球。）
`,
'bond.gaku.4':`
@bg eve
@show gaku center
gaku: ……國中的時候，大家叫我不要講話。
gaku: 說我一開口，氣氛就會變重。
gaku: 所以我改用手。球過來，我就擋。這樣就不用說了。
me: （他今天說的話，比上個月加起來還多。）
gaku: ……這裡的人，我不講話也聽得懂。你也是。
gaku: 手，不要揮。往前伸，停住。牆是不會動的。
gaku: ……這是我的全部。給你。
`,
'bond.akane.2':`
@bg street
@show akane left
akane: 比到前面那根電線桿！
me: （輸了。差三步。）
akane: 三步喔。上個月差五步。你有在練嘛。
akane: 我以前在田徑隊，跑第一的時候旁邊都沒有人。很安靜。
akane: 排球就很吵。……我比較喜歡吵的。
`,
'bond.akane.4':`
@bg eve
@show akane center
akane: 田徑隊的學姊昨天來找我。叫我回去跑接力。
me: （妳怎麼說？）
akane: 我說「妳們的棒子掉了可以撿，我們的球掉了就沒了」。帥吧？
akane: ……其實我講完就跑掉了。因為我怕她再問一次。
akane: 我真的很喜歡跑。可是我更喜歡，跑到的時候後面有人喊「漂亮」。
akane: 來，教你第一步。不是用腳推，是先讓身體倒下去。倒下去之前，腳會自己跟上！
`,
'bond.momo.2':`
@bg gym
@show momo center
momo: 你看你看！膝蓋的瘀青，像不像一隻兔子？
me: （比較像台灣。）
momo: 欸——！那左邊這塊是兔子！
momo: 我媽說女生不要一直摔。可是我沒有在摔啊，我是在接球。
momo: 摔倒是因為沒有接到才叫摔倒！
`,
'bond.momo.4':`
@bg eve
@show momo center
momo: 我跟你說一個祕密。我其實很怕球。
me: （妳？）
momo: 小時候被躲避球打到臉。之後看到球就會閉眼睛。
momo: 後來我發現，閉著眼睛比較可怕，因為不知道它什麼時候來。所以我就決定一直看，看到最後一秒！
momo: 看久了，球就變慢了。真的喔！
momo: 你也試試看！不要看人，看球上面那條線。線在轉，就是還沒到！
`,
'bond.ran.2':`
@bg street
@show ran center
ran: 你家也往這邊？……喔。那就，順路。
me: （她家在反方向。全隊都知道。）
ran: 今天那顆，你落地歪了。腳踝沒事吧。
ran: 我不是關心你！少一個人練習很麻煩而已！
me: （她從書包拿出一捲全新的貼布。）
ran: ……買太多了。
`,
'bond.ran.4':`
@bg gym
@show ran center
ran: 我以前待過別的隊。很強。每個人都很強。
ran: 我攔到球，沒有人說話。沒攔到，也沒有人說話。
ran: 你們很奇怪。我攔到一顆，可以叫到隔壁班都聽到。
me: （妳不喜歡？）
ran: ……我又沒這樣說。
@fx shake
場邊的聲音: 剛剛那顆超帥——！！
ran: 看吧！就是這樣！吵死了！
ran: ……手張開。大拇指往上。這樣球才不會從中間漏掉。只教一次，看好。
`,
'bond.jin.2':`
@bg eve
@show jin center
jin: 你！剛剛那球為什麼不給我！
me: （你在後排，而且在綁鞋帶。）
jin: 綁鞋帶也可以打！
jin: ……算了。你那顆打得不錯。
jin: 我說「不錯」喔。你去問問看，我一年講幾次。
`,
'bond.jin.4':`
@bg club
@show jin center
@prop ball
jin: 這顆球，是我退社那天帶走的。
me: （很舊的球。皮都磨平了。）
jin: 我本來要還。走到體育館門口，聽到有人一個人在裡面打牆壁。
jin: 我就沒進去。站了二十分鐘，然後回家了。
jin: 之後每天都帶在書包裡。想說哪天進得去，就還。
jin: ……現在還了。你拿去打。
jin: 扣球不要想「用力」。想「快」。手比腦袋快，球自己就重了。
`,
'bond.sora.2':`
@bg gym
@show sora center
sora: 你覺得，跳起來最高的那一刻，有多久？
me: （零點幾秒吧。）
sora: 嗯。可是我覺得很久。久到可以看到對面每個人的臉。
sora: 籃球的時候我都在看籃框。現在我看得到人。
sora: ……剛剛你在下面張嘴巴。
`,
'bond.sora.4':`
@bg eve
@show sora center
sora: 我的膝蓋，醫生說不能一直這樣跳。
me: （……）
sora: 不是現在不能。是說，以後。
sora: 所以我每一次跳，都當成有人在幫我數。
sora: 我不想省著用。但是也不想浪費。
me: （她站起來，拍拍膝蓋。）
sora: 跳高不是往上，是往下踩。踩得越短，彈得越高。你來，我教你。
sora: 這樣就算有一天我跳不動了，這個跳法還在。
`,
};
Object.assign(STORY,CAR_STORY);
// 文字劇本 → 一步一步的清單。看不懂的行當旁白，不丟錯
export function storyParse(txt){const out=[];let ch=null;
  for(const raw of String(txt||'').split(/\r?\n/)){let l=raw.trim();if(!l||l[0]===';')continue;let cond='';const m=/^\[(!?\w+)\]\s*(.*)$/.exec(l);if(m){cond=m[1];l=m[2];if(!l)continue;}
    let st;
    if(l[0]==='@'){const a=l.slice(1).trim().split(/\s+/);st={t:a[0],a:a.slice(1)};ch=null;}
    else if(l[0]==='?'||l[0]==='？'){const m2=/^[?？]\s*(.*?)(?:\s*=>\s*(\w+))?$/.exec(l),o={text:m2[1],set:m2[2]||''};if(ch&&!cond){ch.opts.push(o);continue;}st=ch={t:'choice',opts:[o]};}
    else{const i=l.search(/[:：]/);st=i>0&&i<=12?{t:'say',who:l.slice(0,i).trim(),text:l.slice(i+1).trim()}:{t:'say',who:'n',text:l};ch=null;}
    if(cond)st.if=cond;out.push(st);}
  return out;}
// 檢查一段劇本：回傳問題清單（給編輯器和測試用）。arts＝有立繪的代號清單
export function storyCheck(txt,arts){const errs=[],S=storyParse(txt),CMD=['bg','show','hide','face','fx','title','set','emo','act','cam','prop','chibi','se'];
  S.forEach((s,i)=>{if(s.t==='say'){if(!s.text)errs.push(`第 ${i+1} 步：沒有台詞`);}
    else if(s.t==='choice'){if(s.opts.some(o=>!o.text))errs.push(`第 ${i+1} 步：有選項沒有文字`);}
    else if(!CMD.includes(s.t))errs.push(`第 ${i+1} 步：不認得的指令 @${s.t}`);
    else if(s.t==='bg'&&!STORY_BG[s.a[0]])errs.push(`第 ${i+1} 步：沒有這個場景 ${s.a[0]||''}`);
    else if(s.t==='emo'&&!STORY_EMO.includes(s.a[1]))errs.push(`第 ${i+1} 步：@emo 要寫角色和符號（${STORY_EMO.join('／')}）`);
    else if(s.t==='act'&&!STORY_ACT.includes(s.a[1]))errs.push(`第 ${i+1} 步：@act 要寫角色和動作（${STORY_ACT.join('／')}）`);
    else if(s.t==='cam'&&!(s.a[0]==='wide'||s.a[0]==='close'&&s.a[1]))errs.push(`第 ${i+1} 步：@cam 只能是 close 角色／wide`);
    else if(s.t==='prop'&&s.a[0]&&!STORY_PROP[s.a[0]])errs.push(`第 ${i+1} 步：沒有這個道具 ${s.a[0]}`);
    else if(s.t==='se'&&!STORY_SE.includes(s.a[0]))errs.push(`第 ${i+1} 步：音效只能是 ${STORY_SE.join('／')}`);
    else if(s.t==='chibi'&&(!s.a.length||arts&&s.a.some(x=>!arts.includes(x))))errs.push(`第 ${i+1} 步：@chibi 後面要寫立繪代號`);
    else if(s.t==='face'&&!s.a[0])errs.push(`第 ${i+1} 步：@face 要寫角色代號（後面接表情名稱，不寫就是平常的臉）`);
    else if((s.t==='show'||s.t==='hide')&&arts&&!arts.includes(s.a[0])&&!RIVAL_NICK[s.a[0]])errs.push(`第 ${i+1} 步：沒有這個角色的立繪 ${s.a[0]||''}`);
    else if(s.t==='show'&&s.a[1]&&!['left','right','center'].includes(s.a[1]))errs.push(`第 ${i+1} 步：位置只能是 left／right／center`);
    else if(s.t==='fx'&&!['shake','flash'].includes(s.a[0]))errs.push(`第 ${i+1} 步：效果只能是 shake／flash`);});
  if(!S.some(s=>s.t==='say'))errs.push('整段沒有任何台詞');return errs;}
