// 生涯後續的劇本（2026-12-26，暫時版）：宿敵 rv.<代號>.<年／win／lose／end>、二三年級加入的四位隊友故事 bond.*、畢業後的尾聲 career.pal.*。
// 寫法跟 data/story.js 一樣（多了 @emo 情緒符號、@act 動作、@cam 鏡頭、@prop 道具、@chibi 小人劇場、@se 音效，說明在 story.js 開頭）。每段 4～9 句，一句不超過兩行。
export const CAR_STORY={
'rv.shiro.1':`
@bg street
@show 白鳥 center
白鳥: 體育館的燈，你總是最後一個關。
me: （白鷺的球衣。這個人是誰？）
@prop note
白鳥: 週四，三十一球。最後五球都打歪了，因為你在想晚餐。
@emo me surprise
me: （……她連這個都看得出來？）
@cam close 白鳥
白鳥: 白鳥雅。第八週，我會在網子對面。
白鳥: 請繼續練。你越認真，我的筆記越好看。
`,
'rv.shiro.2':`
@bg rain
@show 白鳥 center
白鳥: 你換了起跳的腳。
me: （下雨天，她撐著傘站在體育館外面。不知道站了多久。）
@prop note
白鳥: 去年這一本，是寫「怎麼贏你」。
白鳥: 寫到一半，變成「你為什麼會變強」。
@emo 白鳥 dots
白鳥: ……我沒有寫過這種筆記。有點困擾。
`,
'rv.shiro.3':`
@bg roof
@show 白鳥 center
me: （她今天沒有帶筆記本。）
白鳥: 看別人打球，看了六年。
白鳥: 上禮拜我第一次，想不起來對手的習慣。因為我只顧著打。
@emo 白鳥 heart
白鳥: 很開心。是你害的。
@cam close 白鳥
白鳥: 第八週。不看了。來打。
`,
'rv.shiro.win':`
@bg arena
@show 白鳥 center
白鳥: 最後那幾分。你打了一個，我沒看過的方向。
me: （我自己也沒看過。）
@emo 白鳥 spark
白鳥: 那一球，我要留一整頁。
`,
'rv.shiro.lose':`
@bg arena
@show 白鳥 center
白鳥: 跟筆記上寫的，一樣。
@emo 白鳥 sweat
白鳥: ……我本來希望，不一樣。
me: （被期待了。比輸球還難受。）
`,
'rv.shiro.win2':`
@bg arena
@show 白鳥 center
@prop note
白鳥: 第三本，寫不下了。
me: （她把筆記本翻過來。背面也寫滿了。）
白鳥: 今年你贏的那幾分，我一個都沒猜到。
@emo 白鳥 spark
白鳥: ……猜不到，原來這麼好玩。
`,
'rv.shiro.win3':`
@bg arena
@show 白鳥 center
白鳥: 輸了。
@emo 白鳥 heart
白鳥: 可是我沒有在看。我從頭到尾，都在打。
me: （她的手在抖。她在笑。）
白鳥: 謝謝你，把我從看台上拉下來。
`,
'rv.shiro.lose2':`
@bg arena
@show 白鳥 center
白鳥: 第二局開始，你就在趕時間。
@emo me sweat
me: （……被看到了。）
白鳥: 明年慢一點。我不會跑掉。
`,
'rv.shiro.lose3':`
@bg arena
@show 白鳥 center
白鳥: 最後一次，是我贏。
@emo 白鳥 dots
白鳥: ……為什麼不高興呢。
me: （因為沒有下一次了。兩個人都沒有說出來。）
白鳥: 社團結束以後，週四的體育館，借我站一下。
`,
'rv.hayate.win2':`
@bg arena
@show 隼 center
@emo 隼 surprise
隼: 你剛剛……等我先跳？
me: （對。學你去年的膝蓋。急的人會先痛。）
隼: 可惡，好聰明。
@emo 隼 anger
隼: 明年我也等！我等超久！等到你受不了！
`,
'rv.hayate.win3':`
@bg arena
@show 隼 center
隼: ……呼。
me: （他第一次，沒有喊「再一次」。）
隼: 剛剛那球，我用全速了。你還是在那裡。
@emo 隼 note
隼: 三年啊。原來我一直是在跟你比，不是跟時間。
`,
'rv.hayate.lose2':`
@bg arena
@show 隼 center
隼: 贏了！……嘖，膝蓋。
@emo 隼 sweat
me: （他扶著網柱站了一下，不讓人看到。）
隼: 不准同情我。明年用跑的來追。
`,
'rv.hayate.lose3':`
@bg arena
@show 隼 center
@act 隼 dash
隼: 我先到終點了！
@emo 隼 dots
隼: ……終點好無聊。只有我一個人。
隼: 喂，過來啊。這裡位子很大。
`,
'rv.shou.win2':`
@bg arena
@show 翔 center
翔: 今天只跳了十二次。每一次，都很值得。
@emo 翔 spark
翔: 第十二次，你在上面等我。
me: （他把鞋底翻給我看。磨平了。）
翔: 明年換新鞋。你最好也換。
`,
'rv.shou.win3':`
@bg arena
@show 翔 center
翔: 啊——輸了！
me: （他躺在地板上，看著天花板。）
翔: 體育館的天花板，原來是這個樣子。以前都太近了，沒看清楚。
@emo 翔 heart
翔: 船上會很想念這個吧。
`,
'rv.shou.lose2':`
@bg arena
@show 翔 center
翔: 今天是順風！
me: （體育館裡面沒有風。）
@emo 翔 note
翔: 有喔。你跳起來的時候，會帶一點過來。
`,
'rv.shou.lose3':`
@bg arena
@show 翔 center
翔: 這樣我就能安心上船了。
@emo me anger
me: （……誰准你安心的。）
@emo 翔 surprise
翔: 哈哈！好，那就不安心。每個港口，我都練。
`,
'rv.shiro.end':`
@bg street
@show 白鳥 center
@prop note
白鳥: 三年份。總共十一本。
白鳥: 最後一頁，換你寫。
? 「下次也來看。」 => shiroA
? 「下次一起打。」 => shiroB
[shiroA] 白鳥: 我會坐第一排。這次不記筆記。
[shiroB] 白鳥: ……嗯。你舉，我打。
@emo 白鳥 heart
白鳥: 影子，也想站在光那一邊看看。
`,
'rv.hayate.1':`
@bg street
@act 隼 dash
@show 隼 center
隼: 慢！
me: （一陣風。書包被撞歪了。）
隼: 北辰，疾風隼。聽說你是河邊那間的新人？
隼: 我打完一球，喝口水，你們才剛起跳。
@emo me anger
me: （這個人好煩。）
@cam close 隼
隼: 第八週見。你要是跟得上，我就記你的名字。
`,
'rv.hayate.2':`
@bg infirm
@show 隼 center
me: （運動中心的診間外面。隼坐在長椅上，膝蓋上一包冰。）
@emo 隼 sweat
隼: 看什麼看。跑太快而已。
隼: 醫生說休息兩週，我說三天。他回我：「你以為是在殺價嗎？」
me: （原來閃電也會痛。）
隼: 欸。你有變快吧？
隼: 不准比我先停下來。
`,
'rv.hayate.3':`
@bg eve
@show 隼 center
隼: 我教練說，我的快攻已經到頂了。
隼: 再上去，就不是比誰快。是比誰敢等。
@emo 隼 dots
隼: 等。……我最討厭的字。
@cam close 隼
隼: 可是上次看你打，你最後一刻才出手。帥得很火大。
隼: 所以我也學會等了。第八週，讓你看。
`,
'rv.hayate.win':`
@bg arena
@show 隼 center
@se cheer
隼: 我跳了。你還在地上。
隼: 然後球就在我後面了。
@emo 隼 anger
隼: 再一次！現在！……啊，體育館要關了？可惡！
`,
'rv.hayate.lose':`
@bg arena
@show 隼 center
隼: 看吧，太慢。
@act 隼 back
隼: ……最後那球不算。最後那球，你有跟上。
me: （他頭也不回地走了。走得比平常慢。）
`,
'rv.hayate.end':`
@bg street
@show 隼 center
隼: 欸。你叫什麼名字？
@emo me surprise
me: （三年了！）
@emo 隼 note
隼: 騙你的。第一年就記住了。
隼: 比到那根電線桿。輸的人，要繼續打球。
@se spike
@act 隼 dash
me: （兩個人都沒有要輸的意思。所以，兩個人都會繼續打。）
`,
'rv.shou.1':`
@bg street
@show 翔 center
翔: 喂——下面的！
me: （圍牆上坐著一個人。港都海事的外套，被風吹得鼓鼓的。）
翔: 這裡看得到你們體育館。你跳起來的時候，眼睛都看地板耶。
@emo me surprise
me: （……有嗎？）
翔: 多可惜。上面的風景超好的。
@cam close 翔
翔: 鳶沢翔。第八週，上來找我。
`,
'rv.shou.2':`
@bg roof
@show 翔 center
翔: 我們港口啊，船要出去之前，會先繞一圈。
翔: 我爸說，那是在跟岸上的人說「還會回來」。
me: （他今天講話比較慢。）
@emo 翔 sweat
翔: 教練說我膝蓋再亂跳，就飛不久了。
翔: 所以我現在，只在值得的時候跳。
翔: 你那場，算值得。
`,
'rv.shou.3':`
@bg eve
@show 翔 center
翔: 畢業以後，我要上船。
@emo me surprise
me: （不打了？）
翔: 船上也有球網啦！……用漁網改的。
@emo 翔 note
翔: 所以第八週，是我在「有天花板的地方」最後一次跟你打。
@cam close 翔
翔: 飛高一點喔。我想看你在旁邊。
`,
'rv.shou.win':`
@bg arena
@show 翔 center
@emo 翔 surprise
翔: 哇——。
翔: 我跳到最高，結果你在我上面。
翔: 原來從下面看，是這種感覺。……不錯嘛。
`,
'rv.shou.lose':`
@bg arena
@show 翔 center
翔: 可惜！差兩根手指。
翔: 不過你今天有往上看。
@emo 翔 note
翔: 風景，好看吧？
`,
'rv.shou.end':`
@bg street
@show 翔 center
@prop letter
翔: 地址寫好了。郵票你自己貼。
me: （明信片背面，畫了一條船。甲板上有球網，還有兩個小人。）
@emo 翔 heart
翔: 左邊那個是你。跳得比我高的那個。
翔: 只有明信片上才讓你喔！
`,
// ── 二年級加入：光、凪；三年級加入：雪、朔 ──
'career.join2':`
@bg club
@se door
@act hikari dash
@show hikari left
hikari: 第一個！我是第一個到的對不對！
@show mio right
mio: 今天沒有集合。
@emo hikari surprise
hikari: 那我更早了！
@show nagi center
nagi: 打擾了。我來還去年借的護膝。……咦，已經算進來了？
mio: 名單早就印好了。
@emo nagi sweat
nagi: 準備得真周到呢。那，請多指教。
@chibi hikari nagi akane momo
`,
'career.join3':`
@bg club
@show yuki left
yuki: 學生會來查帳。這筆「膠帶，四十七捲」是什麼？
@show akane right
@emo akane sweat
akane: 球網啊！它撐很久了欸！
yuki: 呵。那我留下來，親自盯著。反正舉球員，再多一個也不嫌多吧？
@show saku center
[!sub] @se door
[!sub] saku: 頭條：學生會會計，加入排球社。內幕：還有一個人也是。
[!sub] @emo akane question
[!sub] akane: 誰啊？
[!sub] saku: 我。獨家喔。
[sub] saku: 頭條：學生會會計，加入排球社。……我等這條新聞，等了兩年。
[sub] yuki: 你早就知道我會來？
[sub] @emo saku note
[sub] saku: 膠帶是我多報的。
@chibi yuki saku mio akane
`,
'bond.hikari.2':`
@bg street
@show hikari center
hikari: 福利社，第一個！鞋櫃，第一個！
me: （妳為什麼什麼都要第一個？）
@emo hikari dots
hikari: 我是五個小孩裡面最小的。
hikari: 什麼都是哥哥姊姊先。連浴缸的水，輪到我都涼了。
@emo hikari spark
hikari: 可是快攻不一樣！球一定先到我這裡！
`,
'bond.hikari.4':`
@bg eve
@show hikari center
hikari: 今天教我「等」。
@emo me surprise
me: （妳？）
hikari: 我每次都第一個跳。然後第一個落地，然後看著你們打完。
hikari: 有點……寂寞。
@act hikari jump
hikari: 所以我想跟大家同時落地！
hikari: 交換！我教你快。腳不要想，耳朵聽。球離開手指有「啵」一聲，那時候你就要在上面了！
`,
'bond.nagi.2':`
@bg roof
@show nagi center
@prop drink
nagi: 你喝這個，不燙了。
me: （她總是先試過溫度，再拿給別人。）
nagi: 大家的爛球都丟給我，我很高興喔。
nagi: 表示你們覺得，丟給我就會沒事。
@emo nagi sweat
nagi: ……其實我也常常覺得，會有事呢。
`,
'bond.nagi.4':`
@bg club
@show nagi center
nagi: 我把考古題寫完了。每一題旁邊，都畫了一顆球。
nagi: 我媽問我，是不是很累。
nagi: 我說不是。是想打球想到，手會自己畫。
? 「那就打。」 => nagiA
? 「考完再打，球不會跑。」 => nagiB
[nagiA] nagi: 嗯。先打，再念。我會有辦法的。
[nagiB] nagi: 會跑的喔。……不過，你會幫我接著吧。
@emo nagi heart
nagi: 爛球的處理方法很簡單。不要想救成好球。只要救成「下一個人碰得到的球」就好。
`,
'bond.yuki.2':`
@bg class
@show yuki center
yuki: 呵，你猜我右手拿什麼？
me: （糖果。）
yuki: 答對了。那左手呢？
@emo yuki dots
me: （……也是糖果？）
yuki: 是你剛剛放桌上的鑰匙。看右手的人，都會忘記左手喔。
@emo me surprise
yuki: 舉球也是這樣。……還你。糖果也給你。
`,
'bond.yuki.4':`
@bg eve
@show yuki center
yuki: 我騙人很厲害。但有一次沒騙過。
yuki: 國中最後一場，我想吊球。舉起來的瞬間，隊友已經跳了。
yuki: 她相信我會舉給她。
@emo yuki dots
yuki: 我還是吊了。得分。大家都說好聰明。……她沒有說話。
@cam close yuki
yuki: 所以現在，我只騙對面。
yuki: 教你。手指騙人，眼睛不要騙。這樣隊友才知道，球是真的要來了。
`,
'bond.saku.2':`
@bg class
@show saku center
@prop camera
saku: 給你看。這三年我拍的球，兩千四百張。
me: （每一張，球都在最邊邊，快要出去的樣子。）
@emo saku sweat
saku: 我按快門，永遠慢半拍。
saku: 所以我才去算。算得到，就不用等。
saku: ……這張是你。這張，我沒有慢。
`,
'bond.saku.4':`
@bg club
@show saku center
saku: 我寫了三年的報導，從來沒有寫過「我」。
saku: 記者要站在線外面。那裡很安全。
@emo saku dots
saku: 上禮拜輸球，我寫標題，寫到一半手停了。「我們輸了」。
saku: 我打了「我們」。
? 「就用這個標題。」 => sakuA
? 「下次換『我們贏了』。」 => sakuB
[sakuA] saku: 總編會罵我。……總編就是我。准了。
[sakuB] saku: 這個預測，我敢全押。
saku: 來。教你怎麼讓對面算錯：同一個姿勢，舉三種球。第三種，你自己也不要先決定。
`,
// ── 畢業後的尾聲：跟最要好的那位各一段 ──
'career.pal.haru':`
@bg gym
@show haru center
haru: 嘿嘿。我回來當教練了！第一天就把冷氣大叔抓進來！
@act haru jump
haru: 欸！那邊那個！你看海報超過三秒了喔！
`,
'career.pal.mio':`
@bg street
@show mio center
@prop note
mio: 新的筆記本。第一頁，我先寫了你。
mio: ……不是習慣。是電話號碼。
`,
'career.pal.gaku':`
@bg street
@show gaku center
gaku: ……下禮拜六。
gaku: ……打球。
@emo gaku note
gaku: ……你會來吧。
me: （今天的三句，全部用在這裡了。）
`,
'career.pal.akane':`
@bg street
@act akane dash
@show akane center
akane: 到車站！輸的請客！
me: （同時到。）
@emo akane note
akane: ……那就，兩個人都請。
`,
'career.pal.momo':`
@bg roof
@show momo center
momo: 新的瘀青！你看，這次真的像兔子！
me: （……真的。是兔子。）
@emo momo heart
momo: 對吧！我就說總有一天會像！
`,
'career.pal.ran':`
@bg street
@show ran center
ran: 我、我只是剛好搬到這附近。
@prop letter
me: （她手上那張地址，是我三個月前寫給她的。）
@emo ran anger
ran: ……笑什麼！順路啦！
`,
'career.pal.jin':`
@bg eve
@show jin center
@prop ball
jin: 那顆舊球，還在你那邊？
me: （在。）
jin: 不要還喔。
@emo jin spark
jin: 這樣我就有理由，一直去你那裡打球了！
`,
'career.pal.sora':`
@bg roof
@show sora center
sora: 醫生說，恢復得很好。
sora: 他問我是怎麼練的。我說，有個人每天幫我數。
@emo sora heart
sora: ……今天數到幾了？
`,
'career.pal.hikari':`
@bg street
@show hikari center
hikari: 我現在會等人了喔！
me: （她在校門口。不知道等了多久。）
@act hikari jump
hikari: 第一個到，然後等你！兩個都要！
`,
'career.pal.nagi':`
@bg street
@show nagi center
nagi: 考上了。志願第一格。
@prop drink
nagi: 宿舍旁邊有體育館。鑰匙，我多打了一把。
@emo nagi heart
nagi: 不燙了，喝吧。
`,
'career.pal.yuki':`
@bg class
@show yuki center
yuki: 最後一筆帳。「你欠我一場球」。
me: （有這種帳？）
@emo yuki heart
yuki: 有喔。利息很高的，要還一輩子。……一半是開玩笑。
`,
'career.pal.saku':`
@bg class
@show saku center
@prop camera
saku: 校刊最後一期。頭版就一張照片，沒有字。
me: （全隊都在笑。球在正中間，清清楚楚。）
saku: 這張，我沒有慢。
`,
};
