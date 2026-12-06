// 全國大賽的劇情（2026-12-07，暫時版）：文字劇本＋解析。純資料，不碰畫面。
// 劇本寫法（角色工作室的劇情編輯器也是編這種文字）：
//   角色: 台詞        角色＝立繪代號（haru、mio…）、me（玩家）、其他文字（對手的名字，沒有立繪，只顯示名字）；沒有冒號的整行＝旁白
//   @bg 場景          club 社辦｜gym 體育館｜eve 傍晚的體育館｜street 放學路上｜bus 遠征巴士｜arena 大賽會場｜final 決賽場
//   @show 角色 [left|right|center]　@hide 角色　@fx shake|flash　@title 文字（章節標題卡）　@set 旗標
//   ? 選項文字 => 旗標   連續幾行 ? 是同一題；選了就立起那個旗標
//   [旗標] 任何一行      有那個旗標才播；[!旗標]＝沒有才播。賽後自動有的旗標：win、shutout（對手不到 8 分）、close（差 2 分以內）
//   台詞和說話的人可以用 {王牌} {位置} {特質} {特質說明}：播的時候換成這一場對手抽到的王牌（全國大賽每場重抽，寫死名字和打法會跟實際對不上）
//   ; 開頭是註解
// 場景代號：prologue（第一次進全國大賽）、<學校>.pre（出賽前，只自動播一次）、<學校>.win／<學校>.lose（賽後）、ending（打贏王者之後）
export const STORY_BG={club:'社辦',gym:'體育館',eve:'傍晚的體育館',street:'放學路上',bus:'遠征巴士',arena:'大賽會場',final:'決賽場'};
// 哪一段劇情播完有誰加入（播登場動畫，並記在進度裡）；rar＝星數
export const STORY_JOIN={prologue:['haru','mio','gaku'],'hedi.win':['akane'],'nanmen.win':['momo'],'qingshan.win':['sora'],'gangdu.win':['hikari'],'beichen.win':['yuki'],'bailu.win':['jin'],'tiebi.win':['ran'],'leiting.win':['nagi'],'cangqiong.win':['saku']};
export const STORY_RAR={haru:3,mio:3,jin:3,ran:3};   // 沒列的是 2 星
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
akane: 南門商工的左近，是左撇子喔。
me: 左撇子有差嗎？
@show mio right
mio: 差很多。右手打者習慣的斜線，他打出來是反方向。你的身體會站錯邊。
akane: 簡單啦，他起跳的時候看他哪隻手舉起來，往那邊多站一步。
mio: 還有，攔網的手要蓋他的左手邊。
? 我去攔他 => brave
? 我守他的斜線 => rookie
左近: 嘿，右撇子們。今天讓你們看看什麼叫「反過來的世界」。
`,
'nanmen.win':`
@bg street
@show akane left
akane: 看吧，我就說很簡單。
[brave] mio: 你攔下來的那幾球，把他的節奏打亂了。
[rookie] mio: 斜線守得很穩。他後來只敢打直線。
左近: 嘖……你們是第一隊沒被我騙到的。
@show haru right
haru: 地區預賽只剩一場！青山高中，聽說他們很會守。
`,
'nanmen.lose':`
@bg street
@show mio left
mio: 被他的反方向球騙了太多次。記住：看手，不要看身體。
@show akane right
akane: 再來！這次我先去攔他。
`,
'qingshan.pre':`
@bg eve
@show momo left
momo: 青山高中！他們的守谷學姊超厲害，什麼球都接得起來！
@show mio right
mio: 還有早瀨的發球。飄球，接不好就直接送分。
momo: 所以這場換我們比誰比較會守！
mio: 不對。對會守的隊伍，硬扣沒有用。要打他們「人跟人中間」。
me: （準星瞄兩個人中間的地板……）
momo: 還有輕吊！他們站得很後面，網前是空的！
? 我用吊球騙他們 => brave
? 我瞄空檔扣 => rookie
守谷: 請多指教。我們不太會得分，但是——球不會落地的。
`,
'qingshan.win':`
@bg eve
@show momo left
momo: 贏了贏了贏了——！地區優勝！！
@fx flash
@show haru right
haru: 好耶！！縣市決賽，我們來了！
[shutout] mio: 連早瀨的發球都沒丟幾分。你們今天接得比青山還好。
守谷: ……球落地了呢。好久沒有這種感覺。謝謝你們。
mio: 別高興太早。縣市的隊伍，身高跟速度都是另一個等級。
`,
'qingshan.lose':`
@bg eve
@show mio left
mio: 扣了那麼多球，都被接起來了。力氣不是答案。
@show momo right
momo: 吊球啦吊球！還有，打兩個人中間！
`,
'gangdu.pre':`
@title 第二章　海邊的巨塔
@bg bus
@show gaku left
gaku: ……港都海事。很高。
me: （岳主動開口了。這是今天第幾句？）
@show mio right
mio: 攔中的鳶沢跳得高，副攻的巌本身就高。他們的攔網像一面牆。
gaku: ……牆有縫。
mio: 岳的意思是：起跳之後看網上的紅色框，那是他們的手。打縫隙，或是打手指尖出界。
gaku: ……還有。高的人，腳邊慢。
mio: 對，吊在他們腳邊，他們蹲不下去。
? 我打手出界 => brave
? 我吊他們腳邊 => rookie
巌: 小不點們，從下面看我們，脖子不痠嗎？
gaku: ……不痠。
`,
'gangdu.win':`
@bg bus
@show gaku left
gaku: ……贏了。
@show haru right
haru: 岳！你今天攔了好幾球耶！
gaku: ……牆，我也會。
[close] mio: 最後那幾分，我以為要被追過去了。
鳶沢: 喂，你們那個不講話的攔中。下次我要跳得比他高。
`,
'gangdu.lose':`
@bg bus
@show mio left
mio: 正面撞牆撞太多次了。看紅框，打縫隙。
@show gaku right
gaku: ……腳邊。
`,
'beichen.pre':`
@bg gym
@show sora left
sora: 北辰學園！快攻超快的那一隊！我早就想跟他們打了！
@show mio right
mio: 他們的舉球員北斗，托球之前完全看不出要給誰。
sora: 那就不要猜啊。球離開她的手再動，跳得夠快就來得及。
mio: ……空說的是對的。太早起跳會被騙，等球出手再跳。
me: （疾風的快攻，從舉球到落地不到一秒。）
? 我盯疾風 => brave
? 我盯北斗的手 => rookie
北斗: 妳就是那個舉球員？聽說妳很會算。那妳算算看，我下一球給誰？
mio: ……我不算。我看。
`,
'beichen.win':`
@bg gym
@show mio left
mio: 北斗最後一球想騙我。她的肩膀先動了。
@show sora right
sora: 帥喔！
北斗: 被看穿了啊……妳叫澪？我記住了。全國見——如果你們上得去的話。
[shutout] sora: 而且他們的快攻幾乎沒得分耶！我們是不是變強了？
`,
'beichen.lose':`
@bg gym
@show mio left
mio: 我們跳太早了。全部被她騙。
@show sora right
sora: 等球出手再跳！我陪你練！
`,
'bailu.pre':`
@bg eve
@show yuki left
yuki: 白鷺高中的白鳥，有個外號叫「影子」。
me: 影子？
yuki: 她會看對手的習慣。你愛打哪裡，她第二局就站在哪裡。
@show mio right
mio: 還有鷺宮，會照著我們的打法打回來。
yuki: 所以對付她們很簡單喔。——不要有習慣。
mio: 每一球換一個方向。直線、斜線、吊球，輪著來。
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
jin: 第一場，鐵壁工專。三個人一起跳的攔網，全國最硬。
@show gaku center
gaku: ……我去撞。
jin: 撞不開的。要讓他們「跳錯」。快攻、後排、兩邊輪著來，讓他們來不及併攏。
? 我當誘餌，把攔網引開 => brave
? 我打他們還沒併攏的那一下 => rookie
鋼田: 歡迎來到全國。這裡的每一球，都要先問過我們的手。
`,
'tiebi.win':`
@bg arena
@show jin left
jin: 還行。
@show haru right
haru: 迅你就不能說一句「打得好」嗎！
jin: ……打得好。
[brave] jin: 你那幾次假跳，把他們三個人都騙起來了。
鋼田: 我們的牆……被繞過去了。厲害。
`,
'tiebi.lose':`
@bg arena
@show jin left
jin: 正面打，一百次也打不穿。
@show gaku right
gaku: ……讓他們跳錯。
`,
'leiting.pre':`
@bg arena
@show ran left
ran: 雷霆學院。三個重砲，連舉球員的發球都會咬人。
@show momo right
momo: 欸欸欸，那不就是每一球都很痛！
ran: 所以這場靠妳，小桃。一傳到位，我們才有得打。
momo: 交給我！痛的球我最會接了！
ran: 還有一件事。他們只會攻，不會守。把球打回去，他們自己會亂。
? 我跟他們對轟 => brave
? 我把球接起來，等他們失誤 => rookie
轟: 哈哈哈！來啊！看誰先被打穿！
`,
'leiting.win':`
@bg arena
@show momo left
momo: 手好麻——可是贏了！
@show ran right
ran: 妳接起來的每一球，都是一分。
[brave] ran: 你居然真的跟他們對轟贏了。瘋子。
[rookie] ran: 他們最後自己打出界三球。耐心也是武器。
雷電: 可惡，手感正好的說！你們給我記住！
`,
'leiting.lose':`
@bg arena
@show ran left
ran: 被他們的節奏帶著跑了。
@show momo right
momo: 先接起來！接起來再說！
`,
'cangqiong.pre':`
@bg arena
@show nagi left
nagi: 蒼穹大附。沒有弱點的隊伍。
me: 沒有弱點要怎麼打？
nagi: 沒有弱點，也就是沒有特別強的地方。
@show mio right
mio: 凪說得對。他們每一項都是九十分，但沒有一百分。
nagi: 所以拿我們的一百分去打。晴的扣球、岳的攔網、妳的托球。
mio: ……還有你。你現在最有把握的是什麼？
? 扣球 => brave
? 接球 => rookie
天野: 我們研究過你們每一個人。很遺憾，你們沒有一項贏我們。
haru: 那就打到有為止！
`,
'cangqiong.win':`
@bg arena
@show nagi left
nagi: 贏了。……呼，其實我剛剛手一直在抖。
@show haru right
haru: 決賽！是決賽耶！！
天野: 數據上你們不該贏的。……但是數據沒算到你們會在比賽中變強。
mio: 最後一個對手。王者學園。
`,
'cangqiong.lose':`
@bg arena
@show nagi left
nagi: 跟他們比全部，會輸。
@show mio right
mio: 只比一項。把最強的那一招用到底。
`,
'wangzhe.pre':`
@title 終章　王者
@bg final
@show haru left
haru: 王者學園。連續五年的冠軍。
@show mio right
mio: 皇獅王。全國第一的主攻手。高、重、準，三樣都有。
me: （從第一天走進社辦，到現在站在這裡。）
haru: 欸，還記得嗎？那天我問你會不會打排球。
[brave] haru: 你說「會一點」。現在呢？
[rookie] haru: 你說「完全不會」。現在呢？
? 現在——我想贏 => brave
@show gaku center
gaku: ……一起。
mio: 決賽是三局兩勝。丟了一局也不要慌，我們有時間。
皇: 你們就是今年的挑戰者？……不錯的眼神。來吧，讓我看看你們爬上來的理由。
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
皇: ……漂亮。王座交給你們了。明年，換我們當挑戰者。
`,
'wangzhe.lose':`
@bg final
@show mio left
mio: 這就是全國第一。……但是，不是打不到。
@show haru right
haru: 再來！我們已經摸到他的球了！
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
