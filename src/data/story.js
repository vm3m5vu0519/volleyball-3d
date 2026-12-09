// 全國大賽的劇情（2026-12-07，暫時版；2026-12-09 整份重寫：每所學校一章、每位隊友有自己的加入橋段、選項各用各的旗標）：文字劇本＋解析。純資料，不碰畫面。
// 劇本寫法（角色工作室的劇情編輯器也是編這種文字）：
//   角色: 台詞        角色＝立繪代號（haru、mio…）、me（玩家）、其他文字（對手的名字，沒有立繪，只顯示名字）；沒有冒號的整行＝旁白
//   @bg 場景          club 社辦｜gym 體育館｜eve 傍晚的體育館｜street 放學路上｜bus 遠征巴士｜arena 大賽會場｜final 決賽場
//   @show 角色 [left|right|center]　@hide 角色　@fx shake|flash　@title 文字（章節標題卡）　@set 旗標
//   ? 選項文字 => 旗標   連續幾行 ? 是同一題；選了就立起那個旗標
//   [旗標] 任何一行      有那個旗標才播；[!旗標]＝沒有才播。賽後自動有的旗標：win、shutout（對手不到 8 分）、close（差 2 分以內）
//   台詞和說話的人可以用 {王牌} {位置} {特質} {特質說明} {對策}：播的時候換成這一場對手抽到的王牌（全國大賽每場重抽，寫死名字和打法會跟實際對不上）
//   ; 開頭是註解
// 場景代號：prologue（第一次進全國大賽）、<學校>.pre（出賽前，只自動播一次）、<學校>.win／<學校>.lose（賽後）、ending（打贏王者之後）
export const STORY_BG={club:'社辦',gym:'體育館',eve:'傍晚的體育館',street:'放學路上',bus:'遠征巴士',arena:'大賽會場',final:'決賽場'};
// 哪一段劇情播完有誰加入（播登場動畫，並記在進度裡）；rar＝星數
export const STORY_JOIN={prologue:['haru','mio','gaku'],'hedi.win':['akane'],'nanmen.win':['momo'],'qingshan.win':['sora'],'gangdu.win':['hikari'],'beichen.win':['yuki'],'bailu.win':['jin'],'tiebi.win':['ran'],'leiting.win':['nagi'],'cangqiong.win':['saku']};
export const STORY_RAR={haru:3,mio:3,jin:3,ran:3};   // 沒列的是 2 星
// 每種王牌特質的一句對策（劇本裡的 {對策}；王牌每場重抽，所以賽前提示要跟著抽到的特質走）
export const STORY_TIP={lefty:'他用左手打，看他哪隻手舉起來，往那一邊多站一步。',power:'不要跟他比力氣。按住接球鍵站穩，球會自己進手臂。',spring:'他打點很高，硬攔會被從上面打下來；退一步守後面比較實在。',libero:'硬扣沒用，都會被救起來。打兩個人中間，或是打到他們移動不到的地方。',
  magic:'不要猜她舉給誰。等球離開她的手再動，太早跳會被騙。',multi:'他空中才決定打哪裡。站好自己的位置，不要被假動作帶走。',server:'他的發球很兇。先求接起來，接高一點就好，不用勉強接到位。',quick:'他們打得很快。攔網來不及就不要跳，直接退下來防守。',
  sniper:'他專打邊線和底線的角落。站位往線上靠一點。',floater:'他的發球會晃。盯著球到最後一刻，不要太早伸手。',reader:'假動作騙不到他。乾脆打快一點，或是打他攔不到的高度和角度。',shadow:'她看過你打球。不要一直打同一個地方，每一球換一個方向。',mirror:'她學你的打法。你平常愛打哪裡，今天就改守那裡。',tower:'正面打不穿。吊在他們腳邊，或是瞄手指尖打出界。'};
export const STORY={
prologue:`
@title 序章　月底就要廢社
@bg club
me: （放學後的舊校舍三樓。走廊盡頭的門上貼著一張紙。）
me: （「排球社招生中」。紙已經黃了，膠帶換過三次。）
@fx shake
@show haru left
haru: 抓到了！
me: （門突然打開，一隻手抓住我的書包。）
haru: 你剛剛看那張海報超過三秒對不對！超過三秒就是有興趣！
@show mio right
mio: 晴，放手。上次妳這樣抓人，對方是來修冷氣的。
haru: 那個大叔後來不是也陪我們打了二十分鐘嗎！
mio: 然後他閃到腰，冷氣到現在沒修。
me: （難怪這間這麼熱。）
haru: 我是晴，主攻手！她是澪，舉球員，我們社的大腦。
mio: 講重點。月底前報不了名，排球社就廢社。報名表還差一個名字。
haru: 所以！你會打排球嗎？
? 會一點 => brave
? 完全不會 => rookie
[brave] haru: 會一點就夠了！剩下的我教你！
[rookie] haru: 不會最好！沒有壞習慣，從頭教最快！
mio: ……她對每個答案都會說「最好」。你剛剛答什麼都一樣。
@show gaku center
gaku: ……歡迎。
me: （好高。他什麼時候站在那裡的？）
mio: 這位是岳，攔中。一天大概講三句話。剛剛是今天第一句，恭喜你。
haru: 人到齊了！目標只有一個——全國冠軍！
mio: 我們去年地區第一場就輸了。
haru: 所以今年進步空間超大！
me: （……這個人是認真的。）
me: （不知道為什麼，我把名字寫上去了。）
mio: 第一場是河堤高中。他們每年都會出一個很難纏的王牌。
haru: 難纏才好玩嘛。走，練球！
gaku: ……球網，破了。
mio: 第二句。那個洞先用膠帶貼，撐過這個月再說。
`,
'hedi.pre':`
@title 第一章　河堤的大砲
@bg gym
@show mio left
mio: 河堤高中。王牌是{位置}的{王牌}，外號「{特質}」。
@show haru right
haru: {特質說明}……嗯，聽起來會痛。
mio: 會。所以先別想著贏他那一招。按住接球鍵站穩，球會自己進手臂；接起來，我們才有得打。
me: （接起來，交給澪，再打回去。聽起來很簡單。）
mio: 聽起來簡單的事通常最難。順便提醒，輸了的話月底就沒有社辦了。
haru: 澪！賽前不要講這個！
mio: 我是在提供動力。
? 那顆最重的球，我來接 => h1a
? 我負責得分，接球拜託大家 => h1b
[h1a] haru: 有種！那第一球就往你那邊引！
[h1a] me: （等一下，我是說「我來接」，不是「請瞄準我」。）
[h1b] haru: 行！你專心打，後面有我們！
[h1b] mio: 「我們」是指我跟岳。晴的接球，有一半是用臉。
{王牌}: 喂——對面的！聽說你們快廢社了？打完這場剛好可以解散啦！
@fx shake
haru: ……澪。
mio: 嗯。
haru: 我現在動力很夠了。
me: （觀眾席最上面有個人拿著筆記本，一直看著這邊。別校的？）
`,
'hedi.win':`
@bg gym
@show haru left
haru: 贏啦——！！
@fx flash
haru: 去年第一場就輸，今年第一場就贏！進步了百分之……澪，多少？
@show mio right
mio: 去年是零勝。除以零不能算。
[shutout] mio: 不過對手不到八分。{王牌}那一招，你們幾乎沒讓他打出來。
[close] mio: 只差一點點。我的心臟不是消耗品，下次請早點贏。
[h1a] haru: 那顆最重的你真的接起來了耶！手還在嗎？
[h1a] me: （在。只是暫時沒有感覺。）
@show gaku center
gaku: ……接得好。
mio: 今天第二句。他心情不錯。
{王牌}: 可惡……！下次，下次我一定贏回來！
haru: 隨時歡迎！
@show akane center
akane: 欸。你們就是排球社？
me: （一個穿田徑隊外套的女生靠在門邊。）
akane: 我在跑道上看完整場。有三球沒人追，那種球我用走的都追得到。
haru: 那妳來追啊！
akane: ……好啊。反正學姊說我「嘴巴比腳還快」，叫我出來冷靜一下。
mio: 報名表還能補登記。茜，四號，右攻。歡迎。
akane: 妳怎麼知道我的名字？
mio: 妳的外套上有繡。
`,
'hedi.lose':`
@bg gym
@show mio left
mio: 輸了。
@show haru right
haru: ……還沒廢社吧？
mio: 還沒。報名截止前可以再挑戰。而且{王牌}的習慣我記下來了。
haru: 那就再一次！
mio: 這次記住。{對策}
me: （手臂還在麻。但奇怪的是，我還想再接一次。）
`,
'nanmen.pre':`
@title 第二章　會亂飛的球
@bg street
@show akane left
akane: 所以那張破掉的球網，你們是用膠帶貼的？
me: 澪說先撐過這個月。
akane: ……我到底加入了什麼社團。
@show mio right
mio: 下一場，南門商工。王牌是{位置}的{王牌}，外號「{特質}」。{特質說明}。
akane: 聽起來很麻煩。怎麼打？
mio: {對策}
akane: 懂了。簡單講就是別被他牽著走。
mio: 我講的比較詳細。
akane: 我講的比較快。
me: （這兩個人好像合不來，又好像很合。）
? 茜，妳跑那麼快，為什麼來打排球？ => n2a
? 澪，妳的筆記本裡到底寫了什麼？ => n2b
[n2a] akane: 跑道只有一個方向。球場上的球會亂飛，比較好玩。
[n2a] akane: ……不准告訴晴我說了「好玩」。
[n2b] mio: 對手的習慣、隊友的習慣。還有岳每天講了幾句話。
[n2b] me: （最後那個有必要記嗎。）
{王牌}: 嘿，就是你們打贏河堤的？別誤會了，那只是河堤太弱。今天換我們教你們打球。
akane: 喔——。這個人，我想讓他閉嘴。
me: （觀眾席上，那個拿筆記本的人又來了。）
`,
'nanmen.win':`
@bg street
@show akane left
akane: 看吧。閉嘴了。
@show mio right
mio: {王牌}最後五分都沒有再講話。有效。
[shutout] mio: 而且對手不到八分。茜，妳追到的球比我算的多四顆。
[close] akane: 雖然最後差點被追過去啦。……那不算，贏了就是贏了。
{王牌}: 嘖……你們比我想的難纏。
@show haru center
haru: 兩連勝！排球社史上最長連勝紀錄！
mio: 因為以前的紀錄是零。
@fx shake
門口的聲音: 還沒落地————！！
me: （一個小小的身影從場邊飛撲出來，接住一顆滾向門口的球。）
@show momo center
momo: 接到了！……咦，比賽結束了嗎？
akane: 結束五分鐘了。那是收球的球。
momo: 可是它還沒落地啊！
akane: ……澪。
mio: 我知道。報名表給她。
momo: 欸？欸欸？我只是來還上禮拜借的打氣筒——
mio: 小桃，八號，自由球員。地區預賽只剩一場，青山高中。
momo: 妳怎麼知道我的名字！
mio: 打氣筒的借用單上有寫。
`,
'nanmen.lose':`
@bg street
@show akane left
akane: ……嘖。
@show mio right
mio: 輸了。{王牌}的「{特質}」比想像中難纏。
akane: 他賽後還對我笑。我要再打一次。現在。
mio: 現在球場有人在用。先看球探報告，記住。{對策}
akane: 我講快一點的版本。下次別被他牽著走。
`,
'qingshan.pre':`
@title 第三章　落在中間的那一球
@bg eve
@show momo left
momo: 青山高中！打贏這場就是地區優勝！！
@show mio right
mio: 小聲一點。他們的王牌是{位置}的{王牌}，外號「{特質}」。{特質說明}。
momo: 嗚哇，那不是很難打嗎！！
mio: 再小聲一點。{對策}
@show haru center
haru: 欸，你們知道嗎。去年我們就是輸給青山。
me: （晴難得沒有在笑。）
haru: 那時候只有三個人，加兩個借來的。最後一球落在我跟澪中間，誰都沒動。
mio: ……那一球是我的。
haru: 是我的啦。所以今年——
? 今年那種球，我來喊 => q3a
? 今年不會有球落在中間 => q3b
[q3a] haru: 哈！那你要喊大聲一點喔。比小桃還大聲！
[q3a] momo: 那很難耶！
[q3b] haru: ……嗯！說得好！
[q3b] mio: 我記下來了。說出口的話要負責。
{王牌}: 請多指教。地區的冠軍，我們不會讓出去的。
haru: 那就不好意思了。今年我們是來拿的。
`,
'qingshan.win':`
@bg eve
@show momo left
momo: 贏了贏了贏了——！地區優勝！！
@fx flash
@show haru right
haru: ………
momo: 晴學姊？
haru: 沒事！眼睛進汗了！好耶——！！縣市決賽，我們來了！
@show mio center
[q3a] mio: 你今天喊了十一次「我的」。很吵。……很好。
[q3b] mio: 今天沒有一球落在兩個人中間。你說到做到。
[shutout] mio: 對手不到八分。去年那一球，可以從筆記本上劃掉了。
{王牌}: ……輸了呢。好久沒有這種感覺。謝謝你們。
@show sora center
sora: 打擾了。請問排球的攔網，最高可以伸到多高？
me: （籃球隊的外套。她站得很直，眼睛一直看著球網上面。）
haru: 看人吧。我們家的岳伸直大概三公尺十。
sora: 籃框是三公尺零五。我摸得到，可是學姊說「摸到又不能得分」。
sora: 所以我想找一個，跳得比別人高就能贏的地方。
haru: 那妳來對地方了！空，對吧？九號給妳，左攻！
sora: 攔網再高，我也會從上面打下去。
haru: 就是這個氣勢！不過先說，縣市的隊伍，身高跟速度都是另一個等級喔。
sora: 那更好。
`,
'qingshan.lose':`
@bg eve
@show haru left
haru: ……又是青山。
@show mio right
mio: 輸了。但跟去年不一樣，這次我知道輸在哪裡。{王牌}的「{特質}」。
@show momo center
momo: 再來一次！這次我一顆都不讓它落地！
mio: 記住。{對策}
haru: 嗯。再來。今年可以一直挑戰到贏為止。
`,
'gangdu.pre':`
@title 第四章　第一班公車
@bg bus
me: （縣市決賽的會場在海邊。學校出不起車錢，我們搭的是早上第一班公車。）
@show sora left
sora: 我第一個到站牌喔。
@show akane right
akane: 我比妳早五分鐘，只是去買早餐。
me: （這兩個人什麼都要比。）
@show gaku center
gaku: ……港都海事。
me: （岳主動開口了。）
@show mio left
mio: 今天第一句，比平常早兩個小時。岳，你緊張？
gaku: ……（搖頭）
mio: 縣市的第一個對手。王牌是{位置}的{王牌}，外號「{特質}」。{特質說明}。
gaku: ……有辦法。
mio: 岳的意思是，{對策}
akane: 妳現在連他沒講的都翻譯得出來喔。
? 岳，網前交給你 => g4a
? 岳，我跟你一起跳 => g4b
[g4a] gaku: ……嗯。
[g4b] gaku: ……（看了我很久，然後伸出拳頭）
[g4b] me: （我碰了一下。他的拳頭跟我的臉差不多大。）
{王牌}: 地區上來的啊。搭公車來的？縣市可沒有那麼好混喔。
gaku: ……試試看。
mio: 第三句。今天的額度用完了。
`,
'gangdu.win':`
@bg bus
@show gaku left
gaku: ……贏了。
@show haru right
haru: 岳！你今天攔了幾顆啊！
gaku: ……沒數。
@show mio center
mio: 我數了。另外，剛剛那是今天第五句。破紀錄。
[g4b] mio: 還有你。跟岳一起跳的那幾球，時間對得很準。
[close] mio: 最後那幾分我以為要被追過去。回程我要睡覺，不要叫我。
{王牌}: 喂，你們那個不講話的攔中。下次我不會輸給他。
@fx shake
後座的聲音: 我我我！我要加入！
me: （回程的公車上，一個女生從最後一排衝到最前面。）
@show hikari center
hikari: 我是光！剛剛在觀眾席看完了！你們的快攻太慢，我來打會快一倍！
haru: 好！錄取！
hikari: 耶！我第一個！
me: （第一個什麼？）
hikari: 第一個在公車上加入的！
haru: 光，十號，快攻手！
gaku: ……公車上，請坐好。
me: （第六句。司機也回頭看了一眼。）
`,
'gangdu.lose':`
@bg bus
@show gaku left
gaku: ……
@show mio right
mio: 輸了。{王牌}的「{特質}」比想像中難纏。
gaku: ……再一次。
mio: 他說再一次。我也這麼想。記住。{對策}
me: （回程的公車上沒有人說話。但也沒有人說要放棄。）
`,
'beichen.pre':`
@title 第五章　板凳上的三年
@bg gym
@show hikari left
hikari: 北辰學園！我早就想跟他們打了！聽說他們的快攻全縣最快！
@show mio right
mio: 他們的王牌是{位置}的{王牌}，外號「{特質}」。{特質說明}。
hikari: 那就更想打了！要怎麼贏？
mio: {對策}
me: （澪今天翻筆記本的次數比平常多。）
? 澪，妳在緊張嗎？ => b5a
? 澪，今天球多給我一點 => b5b
[b5a] mio: ……北辰的先發舉球員，國中跟我同一隊。她先發，我坐板凳，坐了三年。
[b5a] mio: 不是緊張。是想知道，我在板凳上看的那三年，有沒有用。
[b5b] mio: 理由？
[b5b] me: 妳在想事情的時候我來打，妳就不用想那麼多。
[b5b] mio: ……很笨的方法。採用。
{王牌}: 妳就是那個筆記本舉球員？我們隊上有人提過妳。那妳算算看，今天誰會贏？
mio: ……我不算。我看。
hikari: 喔喔，澪學姊好帥！
`,
'beichen.win':`
@bg gym
@show mio left
mio: {王牌}最後一球想騙我。我看到了。
@show hikari right
hikari: 帥喔！！而且我今天比他們的快攻還快對不對！對不對！
[b5a] mio: ……三年的板凳，沒有白坐。
[b5b] mio: 你今天打了很多球。我只需要看，很輕鬆。……謝謝。
[shutout] hikari: 而且他們幾乎沒得分耶！我們是不是變強了？
{王牌}: 被看穿了啊……澪是吧。我記住了。
@show yuki center
yuki: 呵呵，真是精彩。
me: （學生會的臂章。她手上拿著一疊單子。）
yuki: 我是學生會的會計，雪。來通知排球社，你們申請的球網修理費——
mio: 我上個月送的。
yuki: 駁回了。理由是「用膠帶貼就好」。
mio: ……
yuki: 不過呢，社團裡如果有學生會的人，預算會比較好過喔。
yuki: 順帶一提，我國中是舉球員。會自己偷偷把球吊過去的那種。
mio: 妳想要什麼？
yuki: 想看妳被我搶走先發時的表情。開玩笑的。一半啦。
mio: ……雪，三號，舉球員。球網的錢，明天撥。
yuki: 成交。
`,
'beichen.lose':`
@bg gym
@show mio left
mio: ……輸了。我被騙了三次。
@show hikari right
hikari: 澪學姊，再來一次啦！下次我跳更快！
mio: 嗯。{王牌}的「{特質}」，我會再看一次。記住。{對策}
`,
'bailu.pre':`
@title 第六章　影子
@bg eve
@show yuki left
yuki: 白鷺高中。打贏就是縣市優勝呢。
@show mio right
mio: 今天排出來的王牌是{位置}的{王牌}，外號「{特質}」。{特質說明}。
mio: {對策}
me: （觀眾席上那個拿筆記本的人，今天不在。）
me: （……不對。她在場上。穿著白鷺的球衣。）
@fx shake
白鳥: 終於見面了。我是白鷺的白鳥。
白鳥: 河堤、南門、青山、港都、北辰。你們的五場比賽，我都在。
yuki: 哎呀，是粉絲嗎？
白鳥: 是影子。你們愛打哪裡，我比你們自己還清楚。尤其是你——新來的那個。
me: （她在看我。從第一場就在看。）
mio: ……對付這種人的方法很簡單，也很難。不要有習慣。
yuki: 每一球換一個方向。直線、斜線、吊球，輪著來。
? 我每一球都換方向 => s6a
? 我先故意養一個習慣，再騙她 => s6b
[s6a] mio: 可以。打之前不要想太久，想越久越像你自己。
[s6b] yuki: 喔？你很壞耶。我喜歡。
白鳥: 無論你選哪一種，我都會看著。
`,
'bailu.win':`
@bg eve
@show yuki left
yuki: 呵，影子也有追不上的時候呢。
[s6b] yuki: 先讓她以為你只打斜線，再全部打直線。你真的很壞，我更喜歡了。
@show mio right
[s6a] mio: 你每一球都不一樣。她到最後都沒抓到你。
白鳥: ……看不懂。五場比賽的筆記，今天全部沒用。
白鳥: 你在比賽裡變了。我的筆記本裡，沒有今天的你。
白鳥: 全國大賽我也會去看。下次，我會看得更久一點。
me: （她把筆記本闔起來，對我鞠了個躬。）
@show haru center
haru: 縣市優勝——！！全國大賽，我們真的要去了！
@fx flash
門口的聲音: 吵死了。整條走廊都聽得到。
me: （體育館門口站著一個人。手上拿著一顆很舊的排球。）
haru: ……迅？
@hide yuki
@show jin left
jin: 聽說排球社打進全國了。我還以為是誰在亂傳。
me: （晴的表情我沒看過。不是笑，也不是生氣。）
haru: 你去年說「這種社團打不出東西」，然後就不來了。
jin: 我說過。……我錯了。
jin: 每一場我都有去看。站在最後面，怕被妳看到。
@fx shake
haru: ……笨蛋！那你早點回來啊！！
jin: 所以我現在回來了！一號還空著嗎！
mio: 空著。沒人敢穿。迅，一號，右攻。
jin: 好——！！全國是吧！後排也是我的起跳點，球全部給我！
mio: ……又多一個吵的。
`,
'bailu.lose':`
@bg eve
@show mio left
mio: 你一直打同一個地方。她早就站在那裡等了。
@show yuki right
yuki: 換著打嘛。讓影子找不到本體。
白鳥: 跟我的筆記一模一樣。……有點失望。你應該不只這樣。
me: （被對手這樣說，比輸球還不甘心。）
`,
'tiebi.pre':`
@title 第七章　全國的牆
@bg arena
@show haru left
haru: 這就是……全國大賽的場館。
me: （天花板好高。觀眾席是滿的。地板亮到會反光。）
@show jin right
jin: 腿軟了？
haru: 才沒有！是興奮！你自己手在抖！
jin: 這是熱身！
me: （兩個人的聲音在場館裡有回音。隔壁的隊伍都在看我們。）
@show mio center
mio: 兩位，音量。第一場，鐵壁工專。王牌是{位置}的{王牌}，外號「{特質}」。{特質說明}。
mio: {對策}
jin: 簡單講就是不要硬撞。……可惡，我最想硬撞。
? 我當誘餌，把他們的注意力引開 => t7a
? 我找他們露出來的空檔 => t7b
[t7a] jin: 喔？那你要演得像一點。喊大聲，跳到最高。球我來打。
[t7b] jin: 行。我在前面吵，你在後面偷。
{王牌}: 歡迎來到全國。這裡的每一分，都要先問過我們。
haru: 那就一分一分問！
me: （觀眾席第三排，白鳥坐在那裡。筆記本是新的。）
`,
'tiebi.win':`
@bg arena
@show jin left
jin: 還行。
@show haru right
haru: 迅你就不能說一句「打得好」嗎！
jin: ……打得好。
haru: 太小聲！平常不是很吵嗎！
@fx shake
jin: 打得好————！！
[t7a] jin: 尤其是你。他們三個人都跳去攔你，我前面一個人都沒有。爽。
[t7b] jin: 你偷的那幾分，他們到現在還不知道球是怎麼掉的。
{王牌}: 我們……被繞過去了。厲害。
@show ran center
ran: 喂。
me: （一個很高的女生擋在選手通道中間。校服是我們學校的。）
ran: 我、我只是剛好來這附近。剛好有票。剛好坐在第一排。
haru: 全國大賽的票要三個星期前預購耶？
ran: ……妳很煩！
ran: 你們的攔網，中間只有那個不講話的。他一個人擋兩邊，會累死。
ran: 所以我是說……如果缺人的話。網前那一步，我不會讓。
haru: 妳每天放學都經過體育館對不對！我有看到！
ran: 那是順路！！
jin: 嵐，十一號，攔中。……岳在後面一直點頭，他說歡迎。
`,
'tiebi.lose':`
@bg arena
@show jin left
jin: 可惡——！！撞不過去！
@show mio right
mio: 所以賽前說了不要硬撞。
jin: 我知道！我只是想試一次！
mio: 試完了。下次照計畫。{對策}
me: （全國的第一場。牆比想像的高，但不是爬不過去。）
`,
'leiting.pre':`
@title 第八章　比雷還吵
@bg arena
@show ran left
ran: 雷霆學院。王牌是{位置}的{王牌}，外號「{特質}」。
@show momo right
momo: 欸欸欸，{特質說明}——那不是很可怕嗎！
ran: 怕的話就站我後面。
momo: 可是自由球員本來就站妳後面啊？
ran: ……我是在安慰妳！
me: （嵐加入之後，小桃多了一個可以躲的地方，嵐多了一個會吐槽她的人。）
ran: 總之這場靠妳。一傳到位，我們才有得打。
momo: 交給我！還沒落地的球，都是我的！
ran: 還有一件事。{對策}
? 我跟他們硬碰硬 => l8a
? 我把球接起來，等他們自己失誤 => l8b
[l8a] ran: 瘋子。……好啦，你打的時候我幫你把攔網引開。
[l8b] momo: 那我們一起接！你左邊，我右邊！
{王牌}: 哈哈哈！來啊！看誰先撐不住！
momo: 聲音好大……
ran: 小桃。妳比他還吵。拿出來。
@fx shake
momo: 還————沒————落————地————！！
`,
'leiting.win':`
@bg arena
@show momo left
momo: 手好麻——可是贏了！
@show ran right
ran: 妳接起來的每一球，都是一分。……我有在數。
momo: 嵐學姊在誇我！
ran: 沒有！我只是在陳述事實！
[l8a] ran: 還有你。居然真的跟他們對轟贏了。瘋子。
[l8b] ran: 他們最後自己打出界三球。耐心也是武器。
{王牌}: 可惡，手感正好的說！你們給我記住！
@show nagi center
nagi: 哎呀，大家都長這麼大了。
me: （一位學姊提著一大袋飲料走進休息室。）
nagi: 我是三年級的凪。去年跟晴、澪一起打到最後一球的那個「借來的」。
nagi: 本來想專心準備考試的。可是每次模擬考，旁邊的人都在聊排球社。
nagi: 題目一個字都看不進去。所以我想，乾脆打完再考。
momo: 那考試怎麼辦？
nagi: 會有辦法的。爛球給我，我來處理。考卷也一樣。
ran: ……這個人講的話莫名有說服力。
nagi: 六號，左攻。請多指教喔。
`,
'leiting.lose':`
@bg arena
@show ran left
ran: ……嘖。手被打開了。
@show momo right
momo: 對不起，有三顆我沒接到……
ran: 不是妳的問題。是我沒把路擋好。
ran: 下次。{對策}
momo: 嗯！再來一次！
`,
'cangqiong.pre':`
@title 第九章　八連錯的預測
@bg arena
@show nagi left
nagi: 蒼穹大附。準決賽。
me: 他們的王牌是誰？
@show mio right
mio: {位置}的{王牌}，外號「{特質}」。{特質說明}。
nagi: 聽起來沒有弱點呢。
mio: 有。{對策}
校刊社的人: 我賭你們輸。三比七。
me: （一個掛著記者證的男生靠在牆邊，笑笑的。）
校刊社的人: 從地區第一場開始，我每一場都預測你們輸。
nagi: 那你每一場都猜錯了呢。
校刊社的人: 八連錯。所以這場我很有信心，總該對一次了。
mio: ……不用理他。拿我們最強的東西去打。晴的扣球、岳的攔網、小桃的一傳。
mio: 還有你。你現在最有把握的是什麼？
? 扣球 => c9a
? 接球 => c9b
[c9a] nagi: 那就打。打不好的球丟給我，我幫你收。
[c9b] nagi: 那後面交給你。前面有我們。
{王牌}: 我們研究過你們每一個人。很遺憾，你們沒有一項贏我們。
@show haru center
haru: 那就打到有為止！
`,
'cangqiong.win':`
@bg arena
@show nagi left
nagi: 贏了。……呼，其實我剛剛手一直在抖。
@show haru right
haru: 決賽！是決賽耶！！
{王牌}: 數據上你們不該贏的。……但是數據沒算到，你們會在比賽中變強。
[c9a] nagi: 你今天的扣球，一球比一球重呢。
[c9b] nagi: 你今天接起來的球，我一顆都不用補。有點寂寞呢。
@show saku center
saku: 九連錯。我認輸。
me: （校刊社的那個人把記者證拿下來，放進口袋。）
saku: 我是朔。預測一直錯，是因為我只看數字，沒看數字是怎麼變的。
saku: 所以最後一場，我想從裡面看。順帶一提，我是舉球員。
haru: 又一個舉球員！澪有三個對手了！
saku: 不是對手。澪負責看，雪負責騙，我負責讓對面猜不到現在場上是哪一個。
haru: 聽不懂！但是錄取！七號！
nagi: 最後一個對手。王者學園。
`,
'cangqiong.lose':`
@bg arena
@show nagi left
nagi: 輸了呢。{王牌}的「{特質}」，比想像中難纏。
@show mio right
mio: 再來一次。
校刊社的人: 終於猜對一次。……奇怪，沒有想像中開心。
nagi: 那下次請你再猜錯一次吧。記住。{對策}
`,
'wangzhe.pre':`
@title 終章　王者
@bg club
me: （決賽前一晚。睡不著，走到社辦，燈是亮的。）
@show haru left
haru: 啊，你也睡不著？
me: （晴一個人在補那張球網。用的是針線，不是膠帶。）
haru: 雪撥的錢可以買新的。可是這張，我想帶去決賽會場，掛在休息室。
haru: 欸，還記得嗎？那天我抓著你的書包，問你會不會打排球。
[brave] haru: 你說「會一點」。
[rookie] haru: 你說「完全不會」。
haru: 其實那天你答什麼我都會收。因為你看那張海報的樣子，跟一年前的我一模一樣。
haru: 那現在呢？
? 現在——我想贏 => fin1
? 現在——我不想讓這個社團結束 => fin2
[fin1] haru: 嗯！我也是！
[fin2] haru: ……笨蛋。贏了就不會結束啊。
@bg final
@show mio right
mio: 王者學園。連續五年的冠軍。王牌是{位置}的{王牌}，外號「{特質}」。{特質說明}。
mio: 我的筆記本寫滿了。最後一頁只有一行。{對策}
@show gaku center
gaku: ……一起。
mio: 今天第一句。剩下兩句，留到贏的時候講。
mio: 決賽是三局兩勝。丟了一局也不要慌。
{王牌}: 你們就是今年的挑戰者？……不錯的眼神。來吧，讓我看看你們爬上來的理由。
@fx shake
haru: 理由有十三個！全部都站在這裡！
haru: 最後一分，交給我們——全員！
`,
'wangzhe.win':`
@bg final
@fx flash
@show haru left
haru: ………贏了？
@show mio right
mio: 贏了。記分板沒有錯。我看了三次。
@fx shake
haru: 贏了————！！！全國冠軍！！！
@show gaku center
gaku: ……太好了。
gaku: ……大家，謝謝。
mio: 第二句、第三句。……岳，你真的留到現在。
me: （澪的聲音有點抖。她把筆記本抱在胸前。）
{王牌}: ……漂亮。王座交給你們了。明年，換我們當挑戰者。
me: （觀眾席上，白鳥站起來鼓掌。她的筆記本沒有打開。）
`,
'wangzhe.lose':`
@bg final
@show haru left
haru: ……差一點。
@show mio right
mio: 輸了。但這是我們第一次站在這裡。{王牌}的「{特質}」，現在我們親手碰過了。
haru: 嗯。球網我今晚再補一次。再來！
mio: 記住。{對策}
`,
ending:`
@title 尾聲
@bg club
@show haru left
haru: 社辦，保住了。
@show mio right
mio: 何止保住。校長說要幫我們換新的球網，冷氣也終於有人來修了。
haru: 是上次那個大叔嗎？
mio: 是。他說修完想再打二十分鐘。
me: （門口那張發黃的招生海報，旁邊多了一面錦旗。）
me: （補過的舊球網沒有丟，掛在牆上。針腳歪歪的，是晴縫的。）
haru: 欸，明年的新生，換你去門口抓人喔。
? 看海報超過三秒的，全部抓進來 => end1
haru: 哈哈哈！對！就是這樣！
mio: ……在那之前，還有很多隊伍想跟冠軍打一場。白鷺的白鳥已經寄挑戰書來了，寫了八頁。
haru: 那就——全部接下來！
@fx flash
全國冠軍　排球社
`,
};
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
export function storyCheck(txt,arts){const errs=[],S=storyParse(txt),CMD=['bg','show','hide','face','fx','title','set'];
  S.forEach((s,i)=>{if(s.t==='say'){if(!s.text)errs.push(`第 ${i+1} 步：沒有台詞`);}
    else if(s.t==='choice'){if(s.opts.some(o=>!o.text))errs.push(`第 ${i+1} 步：有選項沒有文字`);}
    else if(!CMD.includes(s.t))errs.push(`第 ${i+1} 步：不認得的指令 @${s.t}`);
    else if(s.t==='bg'&&!STORY_BG[s.a[0]])errs.push(`第 ${i+1} 步：沒有這個場景 ${s.a[0]||''}`);
    else if(s.t==='face'&&!s.a[0])errs.push(`第 ${i+1} 步：@face 要寫角色代號（後面接表情名稱，不寫就是平常的臉）`);
    else if((s.t==='show'||s.t==='hide')&&arts&&!arts.includes(s.a[0]))errs.push(`第 ${i+1} 步：沒有這個角色的立繪 ${s.a[0]||''}`);
    else if(s.t==='show'&&s.a[1]&&!['left','right','center'].includes(s.a[1]))errs.push(`第 ${i+1} 步：位置只能是 left／right／center`);
    else if(s.t==='fx'&&!['shake','flash'].includes(s.a[0]))errs.push(`第 ${i+1} 步：效果只能是 shake／flash`);});
  if(!S.some(s=>s.t==='say'))errs.push('整段沒有任何台詞');return errs;}
