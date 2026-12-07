// 全國大賽的劇情（2026-12-07，暫時版）：文字劇本＋解析。純資料，不碰畫面。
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
@title 序章　只剩四個人的排球社
@bg club
@show haru left
haru: 所以說——再湊不到人，這個月底社辦就要還給學校了。
@show mio right
mio: 正確來說是「報不了名就廢社」。地區預賽的報名表，還差一個名字。
me: （門口貼著「排球社招生中」。紙已經黃了。）
haru: 喂，你！站在門口那個！會打排球嗎？
? 會一點 => brave
? 完全不會 => rookie
[brave] haru: 會一點就夠了！剩下的我教你。
[rookie] haru: 不會最好！沒有壞習慣，從頭教最快。
mio: ……晴，妳這樣會把人嚇跑。
@show gaku center
gaku: ……歡迎。
mio: 這位是岳，攔中。一天大概講三句話，剛剛那是今天的第一句。
haru: 人到齊了！目標只有一個——全國冠軍！
mio: 先打贏地區第一場再說。對手是河堤高中，他們每年都會出一個很難纏的王牌。
haru: 難纏才好玩嘛。走，練球！
`,
'hedi.pre':`
@title 第一章　河堤的大砲
@bg gym
@show mio left
mio: 河堤高中。這次他們的王牌是{位置}的{王牌}，外號「{特質}」。
@show haru right
haru: {特質說明}……聽起來很難纏耶。
mio: 所以先別想著贏他那一招。按住接球鍵站穩，球會自己進手臂；接起來，我們才有得打。
me: （接起來，交給澪，再打回去。就這麼簡單。）
? 我來對付{王牌} => brave
? 我負責得分，接球交給大家 => rookie
[brave] haru: 有種！那第一球就往你那邊引。
[rookie] haru: 行，你專心打。後面有我們。
{王牌}: 喂——對面的！聽說你們差點廢社？打完這場剛好可以解散啦！
@fx shake
haru: ……好，這場我火大了。
`,
'hedi.win':`
@bg gym
@show haru left
haru: 贏啦——！！
@fx flash
[shutout] mio: 對手不到八分。{王牌}那邊，你們幾乎沒讓他得分。
[close] mio: 只差一點點。心臟差點停了，下次不要這樣。
@show gaku right
gaku: ……接得好。
{王牌}: 可惡……下次，下次我一定贏回來！
haru: 隨時歡迎。下一場，南門商工！
`,
'hedi.lose':`
@bg gym
@show mio left
mio: 輸了。但{王牌}的習慣我記下來了。
@show haru right
haru: 再一次！出賽前先看一眼球探報告，他們下一場可能換人當王牌。
`,
'nanmen.pre':`
@bg street
@show akane left
akane: 南門商工。聽說他們今年的王牌是{位置}的{王牌}。
me: 很強嗎？
@show mio right
mio: 外號「{特質}」。{特質說明}。
akane: 聽起來很麻煩耶。那要怎麼打？
mio: {對策}
? 我去對付{王牌} => brave
? 我照澪說的穩穩打 => rookie
{王牌}: 嘿，就是你們打贏河堤的？今天換我們教你們打球。
`,
'nanmen.win':`
@bg street
@show akane left
akane: 看吧，我就說很簡單。
[brave] mio: 你一直纏著{王牌}，把他的節奏打亂了。
[rookie] mio: 你打得很穩。他們後來自己急了。
{王牌}: 嘖……你們比我想的難纏。
@show haru right
haru: 地區預賽只剩一場！青山高中，聽說他們很會守。
`,
'nanmen.lose':`
@bg street
@show mio left
mio: 輸了。{王牌}的「{特質}」比想像中難纏。
@show akane right
akane: 再來一次！
mio: 出賽前再看一次球探報告。記住：{對策}
`,
'qingshan.pre':`
@bg eve
@show momo left
momo: 青山高中！打贏這場就是地區優勝！
@show mio right
mio: 他們的王牌是{位置}的{王牌}，外號「{特質}」。{特質說明}。
momo: 嗚哇，那不是很難打嗎！
mio: {對策}
me: （照澪說的做……）
? 我來盯{王牌} => brave
? 我把自己的球打好 => rookie
{王牌}: 請多指教。地區的冠軍，我們不會讓出去的。
`,
'qingshan.win':`
@bg eve
@show momo left
momo: 贏了贏了贏了——！地區優勝！！
@fx flash
@show haru right
haru: 好耶！！縣市決賽，我們來了！
[shutout] mio: 對手不到八分。{王牌}今天完全被你們壓住了。
{王牌}: ……輸了呢。好久沒有這種感覺。謝謝你們。
mio: 別高興太早。縣市的隊伍，身高跟速度都是另一個等級。
`,
'qingshan.lose':`
@bg eve
@show mio left
mio: 輸了。{王牌}的「{特質}」比想像中難纏。
@show momo right
momo: 再來一次！
mio: 出賽前再看一次球探報告。記住：{對策}
`,
'gangdu.pre':`
@title 第二章　海邊的強敵
@bg bus
@show gaku left
gaku: ……港都海事。
me: （岳主動開口了。這是今天第幾句？）
@show mio right
mio: 縣市的第一個對手。王牌是{位置}的{王牌}，外號「{特質}」。{特質說明}。
gaku: ……有辦法。
mio: 岳的意思是：{對策}
? 我正面跟{王牌}拚 => brave
? 我找他們的空檔 => rookie
{王牌}: 地區上來的啊。縣市可沒有那麼好混喔。
gaku: ……試試看。
`,
'gangdu.win':`
@bg bus
@show gaku left
gaku: ……贏了。
@show haru right
haru: 岳！你今天好拚耶！
gaku: ……嗯。
[close] mio: 最後那幾分，我以為要被追過去了。
{王牌}: 喂，你們那個不講話的攔中。下次我不會輸給他。
`,
'gangdu.lose':`
@bg bus
@show mio left
mio: 輸了。{王牌}的「{特質}」比想像中難纏。
@show gaku right
gaku: ……再一次。
mio: 出賽前再看一次球探報告。記住：{對策}
`,
'beichen.pre':`
@bg gym
@show sora left
sora: 北辰學園！我早就想跟他們打了！
@show mio right
mio: 他們的王牌是{位置}的{王牌}，外號「{特質}」。{特質說明}。
sora: 那就更想打了啊！要怎麼贏？
mio: {對策}
me: （記住了。）
? 我盯{王牌} => brave
? 我跟著澪的指示走 => rookie
{王牌}: 妳就是那個很會算的舉球員？那妳算算看，今天誰會贏？
mio: ……我不算。我看。
`,
'beichen.win':`
@bg gym
@show mio left
mio: {王牌}最後一球想騙我。我看到了。
@show sora right
sora: 帥喔！
{王牌}: 被看穿了啊……妳叫澪？我記住了。全國見——如果你們上得去的話。
[shutout] sora: 而且他們幾乎沒得分耶！我們是不是變強了？
`,
'beichen.lose':`
@bg gym
@show mio left
mio: 輸了。{王牌}的「{特質}」比想像中難纏。
@show sora right
sora: 再來一次！
mio: 出賽前再看一次球探報告。記住：{對策}
`,
'bailu.pre':`
@bg eve
@show yuki left
yuki: 白鷺高中的白鳥，有個外號叫「影子」。
me: 影子？
yuki: 她會看對手的習慣。你愛打哪裡，她第二局就站在哪裡。
@show mio right
mio: 所以對付她很簡單，也很難——不要有習慣。
yuki: 每一球換一個方向。直線、斜線、吊球，輪著來。
? 我每球都換方向 => brave
? 我故意先養一個習慣再騙她 => rookie
白鳥: 你們之前的比賽，我都看過了。尤其是你——新來的那個。
@fx shake
me: （她在看我。從第一場就在看。）
`,
'bailu.win':`
@bg eve
@show yuki left
yuki: 呵，影子也有追不上的時候呢。
[rookie] yuki: 先讓她以為你只打斜線，再全部打直線。你很壞耶，我喜歡。
[brave] mio: 你每一球都不一樣。她到最後都沒抓到你。
白鳥: ……有趣。你讓我看不懂。下次，我會看得更久一點。
@show haru right
haru: 縣市優勝——！！全國大賽，我們真的要去了！
@fx flash
`,
'bailu.lose':`
@bg eve
@show mio left
mio: 你一直打同一個地方。她早就站在那裡等了。
@show yuki right
yuki: 換著打嘛。讓影子找不到本體。
`,
'tiebi.pre':`
@title 第三章　全國的牆
@bg arena
@show haru left
haru: 這就是……全國大賽的場館。
me: （天花板好高。觀眾席滿的。）
@show jin right
jin: 腿軟了？
haru: 才沒有！是興奮！
jin: 第一場，鐵壁工專。王牌是{位置}的{王牌}，外號「{特質}」。{特質說明}。
jin: {對策}
? 我當誘餌，把注意力引開 => brave
? 我抓他們露出來的空檔 => rookie
{王牌}: 歡迎來到全國。這裡的每一分，都要先問過我們。
`,
'tiebi.win':`
@bg arena
@show jin left
jin: 還行。
@show haru right
haru: 迅你就不能說一句「打得好」嗎！
jin: ……打得好。
[brave] jin: 你把他們的注意力都引走了。幹得不錯。
{王牌}: 我們……被繞過去了。厲害。
`,
'tiebi.lose':`
@bg arena
@show jin left
jin: 輸了。{王牌}的「{特質}」比想像中難纏。
@show gaku right
gaku: 再來一次！
jin: 出賽前再看一次球探報告。記住：{對策}
`,
'leiting.pre':`
@bg arena
@show ran left
ran: 雷霆學院。王牌是{位置}的{王牌}，外號「{特質}」。
@show momo right
momo: 欸欸欸，{特質說明}——那不是很可怕嗎！
ran: 所以這場靠妳，小桃。一傳到位，我們才有得打。
momo: 交給我！
ran: 還有一件事。{對策}
? 我跟他們硬碰硬 => brave
? 我把球接起來，等他們失誤 => rookie
{王牌}: 哈哈哈！來啊！看誰先撐不住！
`,
'leiting.win':`
@bg arena
@show momo left
momo: 手好麻——可是贏了！
@show ran right
ran: 妳接起來的每一球，都是一分。
[brave] ran: 你居然真的跟他們對轟贏了。瘋子。
[rookie] ran: 他們最後自己打出界三球。耐心也是武器。
{王牌}: 可惡，手感正好的說！你們給我記住！
`,
'leiting.lose':`
@bg arena
@show ran left
ran: 輸了。{王牌}的「{特質}」比想像中難纏。
@show momo right
momo: 再來一次！
ran: 出賽前再看一次球探報告。記住：{對策}
`,
'cangqiong.pre':`
@bg arena
@show nagi left
nagi: 蒼穹大附。準決賽。
me: 他們的王牌是誰？
@show mio right
mio: {位置}的{王牌}，外號「{特質}」。{特質說明}。
nagi: 聽起來沒有弱點呢。
mio: 有。{對策}
nagi: 還有，拿我們最強的東西去打。晴的扣球、岳的攔網、澪的托球。
mio: ……還有你。你現在最有把握的是什麼？
? 扣球 => brave
? 接球 => rookie
{王牌}: 我們研究過你們每一個人。很遺憾，你們沒有一項贏我們。
haru: 那就打到有為止！
`,
'cangqiong.win':`
@bg arena
@show nagi left
nagi: 贏了。……呼，其實我剛剛手一直在抖。
@show haru right
haru: 決賽！是決賽耶！！
{王牌}: 數據上你們不該贏的。……但是數據沒算到你們會在比賽中變強。
mio: 最後一個對手。王者學園。
`,
'cangqiong.lose':`
@bg arena
@show nagi left
nagi: 輸了。{王牌}的「{特質}」比想像中難纏。
@show mio right
mio: 再來一次！
nagi: 出賽前再看一次球探報告。記住：{對策}
`,
'wangzhe.pre':`
@title 終章　王者
@bg final
@show haru left
haru: 王者學園。連續五年的冠軍。
@show mio right
mio: 王牌是{位置}的{王牌}，外號「{特質}」。{特質說明}。全國第一不是叫假的。
me: （從第一天走進社辦，到現在站在這裡。）
haru: 欸，還記得嗎？那天我問你會不會打排球。
[brave] haru: 你說「會一點」。現在呢？
[rookie] haru: 你說「完全不會」。現在呢？
? 現在——我想贏 => brave
@show gaku center
gaku: ……一起。
mio: 決賽是三局兩勝。丟了一局也不要慌。記住：{對策}
{王牌}: 你們就是今年的挑戰者？……不錯的眼神。來吧，讓我看看你們爬上來的理由。
@fx shake
haru: 最後一分，交給我們——全員！
`,
'wangzhe.win':`
@bg final
@fx flash
@show haru left
haru: ………贏了？
@show mio right
mio: 贏了。記分板沒有錯。
haru: 贏了————！！！全國冠軍！！！
@fx shake
@show gaku center
gaku: ……太好了。
{王牌}: ……漂亮。王座交給你們了。明年，換我們當挑戰者。
`,
'wangzhe.lose':`
@bg final
@show mio left
mio: 輸了。{王牌}的「{特質}」比想像中難纏。
@show haru right
haru: 再來一次！
mio: 出賽前再看一次球探報告。記住：{對策}
`,
ending:`
@title 尾聲
@bg club
@show haru left
haru: 社辦，保住了。
@show mio right
mio: 何止保住。校長剛剛說要幫我們換新的球網。
me: （門口那張發黃的招生海報，旁邊多了一面錦旗。）
haru: 欸，明年的新生，換你去門口拉人喔。
mio: ……在那之前，還有很多隊伍想跟冠軍打一場。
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
export function storyCheck(txt,arts){const errs=[],S=storyParse(txt),CMD=['bg','show','hide','fx','title','set'];
  S.forEach((s,i)=>{if(s.t==='say'){if(!s.text)errs.push(`第 ${i+1} 步：沒有台詞`);}
    else if(s.t==='choice'){if(s.opts.some(o=>!o.text))errs.push(`第 ${i+1} 步：有選項沒有文字`);}
    else if(!CMD.includes(s.t))errs.push(`第 ${i+1} 步：不認得的指令 @${s.t}`);
    else if(s.t==='bg'&&!STORY_BG[s.a[0]])errs.push(`第 ${i+1} 步：沒有這個場景 ${s.a[0]||''}`);
    else if((s.t==='show'||s.t==='hide')&&arts&&!arts.includes(s.a[0]))errs.push(`第 ${i+1} 步：沒有這個角色的立繪 ${s.a[0]||''}`);
    else if(s.t==='show'&&s.a[1]&&!['left','right','center'].includes(s.a[1]))errs.push(`第 ${i+1} 步：位置只能是 left／right／center`);
    else if(s.t==='fx'&&!['shake','flash'].includes(s.a[0]))errs.push(`第 ${i+1} 步：效果只能是 shake／flash`);});
  if(!S.some(s=>s.t==='say'))errs.push('整段沒有任何台詞');return errs;}
