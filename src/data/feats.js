// 場上解鎖（2026-11-30，暫時版）：這一場比賽裡累積做到某件事，就解鎖一個平常沒有的東西；用一次就沒了，要再達成條件才能再拿
//   使用者：「我這場接了 5 個完美一傳，可能會觸發什麼條件讓我特別強，或者跟隊友連動出新招，或者下次發球多一個天花板發球的選項，然後一樣有互相克制」
//   使用者（第二輪）：「條件要看每個位子給予不同的效果」
//   使用者（第三輪）：「每個位置都有不同類型的球員，現在每種球員都要有自己特別的條件至少十種，然後進遊戲這些條件是隨機生成的」
//     → 12 種球員類型（data/characters.js 的 type）各有一組「條件 → 解鎖」（FEAT_POOL，每種 12 個）
//   使用者（第四輪）：「條件要有一個強中弱的區分，這個強的池子裡有什麼這樣，然後有的技能達成後會將我的大絕升級成另一種技能」
//     → 條件分弱／中／強三個池子（FEAT_TIER），每場每個池子各抽一個；強池子裡有「大絕覺醒」：帶上場的主動技能升級成另一招（FEAT_AWAKE）
//   這裡只有定義。抽條件、計數、解鎖在 sim/feats/state.js，對球場計算的影響全部在 sim/feats/effects.js
import { CHARS } from './characters.js';

// 條件（事件）：什麼時候算一次，寫在 sim/feats/state.js
//   2026-11-30 使用者（第五輪）：「吊球得分根本不可能⋯每一張卡片都要重做，你的觸發條件也很沒創意，你也可以做那種例如我打的球被同一個人接過三次，下一次可能你的球打到他會彈開或者接不好」
//     → 整套重做成「卡片」（FEAT_CARDS）：每張卡＝一個有名字的小故事（觸發條件 → 拿到什麼）。條件分三種：
//       針對同一個對手（FEAT_TG：同一個人接起你幾次、同一個人攔到你幾次⋯，拿到的東西直接掛在那個人身上）、連續（FEAT_ROW：中斷就歸零）、累積
//     吊球得分、完美扣球得分這種幾乎做不到的拿掉了
export const FEAT_EV={
  dugBy:'被同一人接起',blkBy:'被同一人攔到',srvSame:'發球打亂同一人',digSame:'接起同一人的扣球',blkSame:'攔到同一人',
  killRow:'連續扣球得分',recvRow:'連續接發到位',srvRun:'自己發球時拿分（連續）',
  blkT:'攔網摸到球',
  // 2026-12-01 第七輪（每個池子 10 張）新增的條件
  touch:'碰球',rcvAny:'第一下接球',pt:'我方得分',sideout:'對方發球時拿分',tie:'平手時由你得分',comeback:'落後 3 分追平',setRow:'連續完美舉球',
  digWin:'接起扣球並拿下該分',recvWin:'接發到位並拿下該分',saveWin:'飛撲救起並拿下該分',blkWin:'攔網摸到並拿下該分',astq:'助攻快攻',asth:'助攻重扣',toolk:'借攔網的手得分',
  kill:'扣球得分',heavyk:'重扣得分',quickk:'快攻得分',behind3:'落後 3 分時扣球得分',dig:'接起扣球',save:'飛撲救起',blk:'攔到球',stuff:'攔網得分',
  set:'完美舉球',ast:'助攻',setVar:'連三球舉給不同人',srvp:'發球破壞一傳',ace:'發球得分',late:'比賽後段拿分',long:'贏下長回合',
  pass:'完美一傳',recv:'接發球到位',behind:'落後時扣球得分',run:'球隊連得 3 分',perfk:'完美扣球得分',tipk:'吊球得分'};   // 最後一行是舊條件（卡片沒有用，測試還會用到）
export const FEAT_TG=['dugBy','blkBy','srvSame','digSame','blkSame'];   // 針對同一個對手：每個對手各算各的
export const FEAT_ROW=['killRow','recvRow','srvRun','setRow'];                    // 連續：中斷就歸零
export const FEAT_ROLE={oh:'左攻手',op:'右攻手',mb:'中間手',set:'舉球員'};
// 三個池子：弱＝容易達成、東西小；中＝要打出自己的打法；強＝很難，但拿到的東西會改變比賽
export const FEAT_TIER={1:{name:'弱',col:'#9fb0c8'},2:{name:'中',col:'#5ad1ff'},3:{name:'強',col:'#ffd23f'}};
// 解鎖的東西：t 屬於哪個池子、name 名字、get 效果、counter 怎麼剋它
//   mark＝解鎖當下直接掛在剛被攔到的攻手身上（條件只能是攔到球、攔網得分），warn＝被掛的人看到的提示；uses＝可以用幾次（沒寫＝1）；only＝只有這個位置的池子裡有
//   dmark＝解鎖當下掛在「那個對手」身上（只有針對同一個對手的條件才給），只對解鎖的人打過來的球有效
//   keep＝拿到之後整場都在（不會用掉）；now＝拿到當下就生效（不用留著）
export const FEATS=[
  {id:'iron',t:1,uses:2,name:'鐵壁',col:'#3ddc97',get:'接下來兩次接對方打過來的球，品質都比較好',counter:'吊球：鐵壁對吊球沒有用（也不會被消耗）'},
  {id:'press',t:1,name:'壓迫',col:'#b0c8ff',get:'對方下一次舉球會舉歪',counter:'舉球能力高、練了「舉球精準」專精的舉球員不太受影響'},
  {id:'seen',t:1,mark:1,name:'看穿',col:'#8fe3c0',get:'看穿剛被你攔到的那位攻手：他下一次扣球，你們全隊馬上起步、比較好接',counter:'被看穿的人改吊球就解開；或者換別人打，過幾分自己會解開',warn:'被看穿：吊球解開'},
  // srv＝解鎖的是一種發球（輪到發球時多一個選項，發出去就用掉）；base＝沒跳起來、或解鎖不在手上時退回哪一種
  //   2026-12-01 使用者：「發球類卡片可以多幾種，像是右旋跳發左旋跳發之類的」→ 右旋跳發、左旋跳發、下墜跳發（暫時版）
  {id:'hookR',t:1,srv:1,base:'jump',spin:{s:.75,t:0},name:'右旋跳發',col:'#ff9a5a',get:'下一次我方拿到發球權換你發球，多一個「右旋跳發」：跳發的球速，往你的右邊彎進去，落點還是準星的位置',counter:'看球的弧線提早移動；接球能力高、練了「一傳」專精的人影響小'},
  {id:'hookL',t:1,srv:1,base:'jump',spin:{s:-.75,t:0},name:'左旋跳發',col:'#5ad1ff',get:'下一次我方拿到發球權換你發球，多一個「左旋跳發」：跳發的球速，往你的左邊彎進去，落點還是準星的位置',counter:'看球的弧線提早移動；接球能力高、練了「一傳」專精的人影響小'},
  {id:'drop',t:1,srv:1,base:'jump',spin:{s:0,t:1.5},name:'下墜跳發',col:'#c89bff',get:'下一次我方拿到發球權換你發球，多一個「下墜跳發」：過網之後突然往下掉，看起來會出界的球掉進場內',counter:'不要太早判斷出界；接球能力高、練了「一傳」專精的人影響小'},
  {id:'sky',t:1,srv:1,base:'stand',name:'天花板發球',col:'#7ad7ff',get:'下一次我方拿到發球權換你發球，多一個「天花板」：打到快碰天花板再垂直掉下來，很難接到位',counter:'讓接球能力高、練了「一傳」專精的人去接'},
  {id:'edge',t:2,name:'死角',col:'#ffb020',get:'下一次扣球更快，對方防守晚一拍才起步',counter:'對方有接球能力高、練了「防重扣」專精的人，就幾乎不會晚'},
  {id:'brk',t:2,name:'破牆',col:'#ff4f6a',get:'下一次扣球撞開攔網：攔網的手擋不住',counter:'不要攔，退後防守：沒被攔網碰到的破牆球比較好接'},
  {id:'link',t:2,only:'set',name:'超快攻連動',col:'#ffd23f',get:'下一次舉球變成超快攻：攻手扣得更快，對方攔網手來不及壓',counter:'攔網判讀高的人（「攔網判讀」專精、特質「讀心」）照樣攔得住'},
  {id:'lock',t:2,mark:1,name:'鎖死',col:'#c89bff',get:'鎖住剛被你攔到的那位攻手：他下一次扣球變慢、變輕',counter:'被鎖的人改吊球就解開；或者換別人打，過幾分自己會解開',warn:'被鎖死：吊球解開'},
  {id:'grudge',t:2,dmark:1,name:'彈開',col:'#ff6b3d',get:'那個一直接起你的人：下一次接你的扣球會被彈開、接不好',counter:'換別人去接你的球；或者過幾分自己會解開',warn:'你被盯上：接他的球會彈開'},
  {id:'tool',t:2,dmark:1,name:'破手',col:'#ff9a3c',get:'那個一直攔到你的人：下一次攔你的扣球，手擋不住（容易打手出界）',counter:'換別人去攔他；或者乾脆不跳、退後防守',warn:'你被看破手型：攔他會擋不住'},
  {id:'hunt',t:2,dmark:1,name:'盯上',col:'#b0e0ff',get:'那個被你發球打亂的人：下一次接你們隊的發球品質更差',counter:'換別人去接發球',warn:'你被發球盯上'},
  {id:'dump',t:2,only:'set',name:'二次進攻',col:'#ff9ad5',get:'下一次吊球對方防守來不及反應',counter:'對方前排有攔網判讀高的人就騙不到'},
  {id:'fire',t:3,name:'火力全開',col:'#ff7a2a',get:'下一次扣球更快、更重',counter:'兩個人一起攔：有雙人攔網在面前就只剩一點點'},
  {id:'charge',t:3,now:1,name:'能量灌滿',col:'#fff06a',get:'技能能量馬上多一格（可以立刻放大絕）',counter:'對方喊暫停可以把能量打掉'},
  {id:'awake',t:3,keep:1,name:'大絕覺醒',col:'#ff5ad1',get:'這一場剩下的時間，你帶的大絕升級成另一招（每次發動都是升級版）',counter:'升級多出來的效果各有剋法（跟同名的解鎖一樣）；喊暫停可以打掉能量'}];
export const FEAT={};for(const f of FEATS)FEAT[f.id]=f;
export const SRV_FEATS=FEATS.filter(f=>f.srv).map(f=>f.id);

// 大絕覺醒：帶上場的主動技能（data/skilltree.js 的 id）升級成什麼。原本的效果照舊，發動的時候再多拿 give 裡的解鎖（用法、剋法跟平常拿到的一樣）
export const FEAT_AWAKE={
  power:{name:'隕石重砲',give:['fire','brk'],sh:'＋火力全開＋破牆'},
  precise:{name:'穿針',give:['edge'],sh:'＋死角'},
  pierce:{name:'崩牆',give:['brk','fire'],sh:'＋破牆＋火力全開'},
  curve:{name:'幻影迴旋',give:['edge','fire'],sh:'＋死角＋火力全開'},
  feint:{name:'千面',give:['dump'],sh:'＋二次進攻'},
  eye:{name:'絕對接球',give:['iron','press'],sh:'＋鐵壁＋壓迫'},
  guard:{name:'不落',give:['iron'],sh:'＋鐵壁'},
  step:{name:'神速',give:['iron','edge'],sh:'＋鐵壁＋死角'},
  kipup:{name:'不倒翁',give:['fire'],sh:'＋火力全開'},
  focus:{name:'入神',give:['iron','edge'],sh:'＋鐵壁＋死角'},
  wall:{name:'絕壁',give:['press','iron'],sh:'＋壓迫＋鐵壁'},
  kill:{name:'處刑',give:['press','fire'],sh:'＋壓迫＋火力全開'},
  toss:{name:'神之手',give:['link'],sh:'＋超快攻連動'},
  ace:{name:'流星發球',give:['press','iron'],sh:'＋壓迫＋鐵壁'},
  timeout:{name:'戰術暫停',give:['iron','press'],sh:'＋鐵壁＋壓迫'},
  allout:{name:'總攻擊',give:['link','fire'],sh:'＋超快攻連動＋火力全開'}};

// 2026-12-01 使用者：「有些條件其實很難達成，像是天花板發球，我可能在我發球前一次都達成不了，然後我整場只發一次球，他的條件還是要我發球破壞一傳」
//   量測（tests/node/feats-reach.mjs，全電腦）：4 人制打 15 分每人只輪到發球 1.9 次；發球類弱卡只有 23～27% 的場次達成、強卡有 0～2% 的。
//   改法：靠發球的弱卡降到 1 次；幾乎做不到的降次數或換條件；need 是「打到 25 分」的次數，比賽分數少就照比例減（state.js featNeed）；
//         「比賽後段拿分」的門檻跟著比賽長度（六成分數之後）；拿到天花板發球的人下一次我方發球權直接換他發（rules/rally.js）。
// 卡片：id、t 池子（1 弱 2 中 3 強）、name 名字、ev 條件、need 要幾次、give 拿到什麼
export const FEAT_CARDS=[
  // ---- 弱：打幾球就會碰到 ----
  {id:'w_recv',t:1,name:'穩住陣腳',ev:'recv',need:1,give:'iron'},
  {id:'w_dig',t:1,name:'撿球魂',ev:'dig',need:1,give:'iron'},
  {id:'w_save',t:1,name:'魚躍',ev:'save',need:1,give:'press'},
  {id:'w_blk',t:1,name:'摸到了',ev:'blkT',need:1,give:'seen'},
  {id:'w_set',t:1,name:'手感來了',ev:'set',need:4,give:'press'},
  {id:'w_var',t:1,name:'聲東擊西',ev:'setVar',need:3,give:'press'},
  {id:'w_srvp',t:1,name:'發球壓制',ev:'srvp',need:1,give:'sky'},
  {id:'w_kill',t:1,name:'開張',ev:'kill',need:2,give:'iron'},
  {id:'w_long',t:1,name:'纏鬥',ev:'long',need:2,give:'iron'},
  {id:'w_quick',t:1,name:'先聲奪人',ev:'quickk',need:1,give:'press'},
  {id:'w_run',t:1,name:'順風球',ev:'srvRun',need:1,give:'hookR'},
  {id:'w_spinL',t:1,name:'手腕熱了',ev:'kill',need:2,give:'hookL'},
  {id:'w_spinR',t:1,name:'抓到手感',ev:'recv',need:1,give:'hookR'},
  {id:'w_drop',t:1,name:'壓腕',ev:'long',need:2,give:'drop'},
  {id:'w_dropB',t:1,name:'攔出信心',ev:'blkT',need:1,give:'drop'},
  {id:'w_skyS',t:1,name:'抬頭看',ev:'set',need:4,give:'sky'},
  {id:'w_ast',t:1,name:'穿針引線',ev:'ast',need:2,give:'iron'},
  // ---- 中：跟某個對手的恩怨、打出自己的節奏 ----
  {id:'m_grudge',t:2,name:'記仇',ev:'dugBy',need:2,give:'grudge'},
  {id:'m_tool',t:2,name:'看破手型',ev:'blkBy',need:1,give:'tool'},
  {id:'m_hunt',t:2,name:'盯上你了',ev:'srvSame',need:1,give:'hunt'},
  {id:'m_seen',t:2,name:'摸透了',ev:'digSame',need:2,give:'seen'},
  {id:'m_lock',t:2,name:'同一招沒用',ev:'blkSame',need:1,give:'lock'},
  {id:'m_row',t:2,name:'手感發燙',ev:'killRow',need:2,give:'edge'},
  {id:'m_back',t:2,name:'逆風',ev:'behind3',need:1,give:'brk'},
  {id:'m_heavy',t:2,name:'重砲校正',ev:'heavyk',need:2,give:'brk'},
  {id:'m_quick',t:2,name:'速攻節拍',ev:'quickk',need:2,give:'edge'},
  {id:'m_ast',t:2,name:'默契',ev:'ast',need:5,give:'link'},
  {id:'m_set',t:2,name:'掌控節奏',ev:'set',need:8,give:'link'},
  {id:'m_var',t:2,name:'二段變速',ev:'setVar',need:6,give:'dump'},
  {id:'m_dig',t:2,name:'反擊起點',ev:'dig',need:2,give:'edge'},
  // ---- 強：很難，拿到會改變比賽 ----
  {id:'s_row',t:3,name:'火熱',ev:'killRow',need:3,give:'fire'},
  {id:'s_stuff',t:3,name:'一夫當關',ev:'stuff',need:1,give:'awake'},
  {id:'s_kill',t:3,name:'王牌的責任',ev:'kill',need:5,give:'awake'},
  {id:'s_ace',t:3,name:'發球機器',ev:'srvp',need:2,give:'charge'},
  {id:'s_late',t:3,name:'關鍵先生',ev:'late',need:2,give:'charge'},
  {id:'s_ast',t:3,name:'指揮家',ev:'ast',need:12,give:'awake'},
  {id:'s_dig',t:3,name:'地板不存在',ev:'dig',need:3,give:'awake'},
  {id:'s_long',t:3,name:'消耗戰',ev:'long',need:8,give:'charge'},
  {id:'s_rival',t:3,name:'宿敵',ev:'digSame',need:2,give:'awake'},
  {id:'s_set',t:3,name:'絕對精準',ev:'set',need:15,give:'awake'},
  {id:'s_heavy',t:3,name:'破壞王',ev:'heavyk',need:3,give:'fire'},
  {id:'s_run',t:3,name:'連莊王',ev:'srvRun',need:3,give:'charge'},
  {id:'s_blk',t:3,name:'銅牆鐵壁',ev:'blk',need:1,give:'awake'},
  {id:'s_revenge',t:3,name:'報仇雪恨',ev:'blkBy',need:1,give:'fire'},
  // ---- 2026-12-01 第七輪：每個池子擴到 10 張（使用者：「卡片張數能增加到 10 張」→ 每種球員的弱、中、強池子各 10 張）----
  {id:'w_touch',t:1,name:'暖身完畢',ev:'touch',need:12,give:'iron'},
  {id:'w_pt',t:1,name:'氣勢',ev:'pt',need:8,give:'press'},
  {id:'w_side',t:1,name:'一攻到位',ev:'sideout',need:3,give:'press'},
  {id:'w_any',t:1,name:'球感',ev:'rcvAny',need:5,give:'iron'},
  {id:'w_digw',t:1,name:'守住再說',ev:'digWin',need:1,give:'drop'},
  {id:'w_setrow',t:1,name:'穩定輸出',ev:'setRow',need:2,give:'sky'},
  {id:'w_recvw',t:1,name:'一傳一攻',ev:'recvWin',need:1,give:'iron'},
  {id:'m_setrow',t:2,name:'行雲流水',ev:'setRow',need:3,give:'link'},
  {id:'m_astq',t:2,name:'快攻搭檔',ev:'astq',need:2,give:'link'},
  {id:'m_asth',t:2,name:'餵球',ev:'asth',need:2,give:'dump'},
  {id:'m_sideS',t:2,name:'一攻機器',ev:'sideout',need:9,give:'link'},
  {id:'m_runS',t:2,name:'掌舵',ev:'run',need:2,give:'dump'},
  {id:'m_comeS',t:2,name:'逆轉節奏',ev:'comeback',need:1,give:'link'},
  {id:'m_side',t:2,name:'穩定火力',ev:'sideout',need:9,give:'edge'},
  {id:'m_come',t:2,name:'逆轉',ev:'comeback',need:1,give:'brk'},
  {id:'m_toolk',t:2,name:'借手',ev:'toolk',need:2,give:'brk'},
  {id:'m_tie',t:2,name:'關鍵一擊',ev:'tie',need:1,give:'edge'},
  {id:'m_digw',t:2,name:'防守反擊',ev:'digWin',need:2,give:'edge'},
  {id:'m_blkw',t:2,name:'攔出氣勢',ev:'blkWin',need:1,give:'brk'},
  {id:'m_run',t:2,name:'乘勝追擊',ev:'run',need:2,give:'edge'},
  {id:'m_pass',t:2,name:'完美一傳',ev:'pass',need:2,give:'edge'},
  {id:'s_setrow',t:3,name:'入定',ev:'setRow',need:4,give:'awake'},
  {id:'s_astq',t:3,name:'光速連線',ev:'astq',need:3,give:'awake'},
  {id:'s_come',t:3,name:'不死鳥',ev:'comeback',need:1,give:'charge'},
  {id:'s_tie',t:3,name:'大心臟',ev:'tie',need:2,give:'fire'},
  {id:'s_side',t:3,name:'滴水不漏',ev:'sideout',need:13,give:'charge'},
  {id:'s_quick',t:3,name:'閃電',ev:'quickk',need:4,give:'fire'},
  {id:'s_toolk',t:3,name:'借力使力',ev:'toolk',need:3,give:'fire'},
  {id:'s_savew',t:3,name:'絕境',ev:'saveWin',need:2,give:'awake'}];
// 哪些位置抽得到這張卡（沒寫＝四個位置都可以）：照條件做不做得到、拿到的東西用不用得到（超快攻連動、二次進攻只有舉球員；死角、破牆、火力全開要會扣球）
const A3='oh,mb,op',W2='oh,op',ST='set';
export const CARD_R={w_recv:A3,w_save:W2,w_set:ST,w_var:ST,w_kill:A3,w_quick:'mb',w_ast:ST,w_spinL:A3,w_spinR:W2,w_skyS:ST,w_any:A3,w_blk:A3,w_dropB:A3,w_setrow:ST,w_recvw:A3,
  m_lock:A3,m_grudge:A3,m_tool:A3,m_seen:A3,m_row:A3,m_back:A3,m_heavy:W2,m_quick:'mb',m_ast:ST,m_set:ST,m_var:ST,m_dig:A3,m_setrow:ST,m_astq:ST,m_asth:ST,m_sideS:ST,m_runS:ST,m_comeS:ST,m_side:A3,m_come:A3,m_toolk:A3,m_tie:A3,m_digw:A3,m_blkw:A3,m_run:A3,m_pass:W2,
  s_stuff:A3,s_blk:A3,s_row:A3,s_kill:A3,s_ast:ST,s_dig:A3,s_rival:W2,s_set:ST,s_heavy:W2,s_revenge:A3,s_setrow:ST,s_astq:ST,s_tie:A3,s_quick:'mb',s_toolk:A3,s_savew:W2};
export const POOL_N=10;
export const FEAT_CARD={};for(const c of FEAT_CARDS)FEAT_CARD[c.id]=c;

// 每種球員自己的三個池子：{1:弱, 2:中, 3:強}，每個池子至少 4 張卡（FEAT_CARDS 的 id）；開賽時每個池子各抽一張
//   照這種球員的打法挑（重砲型靠重扣、防守型靠接球、高牆型靠攔網⋯）
const POOL_CORE={
  oh1:{1:['w_kill','w_recv','w_long','w_srvp','w_spinL'],2:['m_grudge','m_tool','m_heavy','m_back','m_row'],3:['s_kill','s_heavy','s_row','s_revenge']},
  oh2:{1:['w_kill','w_blk','w_dig','w_long','w_spinL','w_dropB'],2:['m_tool','m_grudge','m_row','m_lock','m_back'],3:['s_kill','s_row','s_stuff','s_late']},
  oh3:{1:['w_recv','w_dig','w_kill','w_save','w_spinR','w_drop'],2:['m_grudge','m_seen','m_hunt','m_dig','m_row'],3:['s_kill','s_dig','s_long','s_late']},
  mb1:{1:['w_blk','w_quick','w_long','w_kill','w_dropB'],2:['m_lock','m_seen','m_quick','m_tool'],3:['s_stuff','s_blk','s_row','s_late']},
  mb2:{1:['w_quick','w_kill','w_blk','w_run','w_spinL'],2:['m_quick','m_row','m_tool','m_lock','m_grudge'],3:['s_row','s_kill','s_ace','s_stuff']},
  mb3:{1:['w_blk','w_dig','w_quick','w_recv','w_drop'],2:['m_lock','m_seen','m_quick','m_dig'],3:['s_stuff','s_kill','s_late','s_long']},
  op1:{1:['w_dig','w_save','w_srvp','w_recv','w_spinR'],2:['m_hunt','m_seen','m_dig','m_grudge','m_back'],3:['s_dig','s_rival','s_ace','s_long']},
  op2:{1:['w_kill','w_blk','w_long','w_srvp','w_spinL','w_drop'],2:['m_heavy','m_tool','m_lock','m_grudge','m_row'],3:['s_kill','s_heavy','s_stuff','s_revenge']},
  op3:{1:['w_recv','w_dig','w_save','w_long','w_spinR','w_drop'],2:['m_seen','m_dig','m_hunt','m_grudge'],3:['s_dig','s_rival','s_long','s_late']},
  s1:{1:['w_set','w_var','w_ast','w_dig','w_skyS','w_drop'],2:['m_set','m_ast','m_var','m_hunt'],3:['s_set','s_ast','s_long','s_late']},
  s2:{1:['w_ast','w_blk','w_var','w_dig','w_dropB','w_run'],2:['m_var','m_ast','m_lock','m_hunt'],3:['s_ast','s_stuff','s_ace','s_run']},
  s3:{1:['w_ast','w_var','w_set','w_run','w_skyS'],2:['m_ast','m_set','m_var','m_hunt'],3:['s_ast','s_set','s_run','s_ace']}};
// 每個池子補到 POOL_N 張：先放上面照打法挑的（核心），不夠的從這個位置抽得到的同一級卡片補；同位置的三種球員從不同的地方開始補，補進來的才不會都一樣
export const FEAT_POOL={};for(const k in POOL_CORE){const role=k[0]==='s'?'set':k.slice(0,2),no=+k.slice(-1)-1;FEAT_POOL[k]={};
  for(const t of [1,2,3]){const L=[...POOL_CORE[k][t]],C=FEAT_CARDS.filter(c=>c.t===t&&!L.includes(c.id)&&(!CARD_R[c.id]||CARD_R[c.id].split(',').includes(role)));
    for(let i=0;i<C.length&&L.length<POOL_N;i++)L.push(C[(i+no*Math.ceil(C.length/3))%C.length].id);FEAT_POOL[k][t]=L;}}
// 這位球員是哪一種：照他用的角色模板（data/characters.js 的 id）；模板跟現在打的位置不合，就照位置給第一種
const TYPE={};for(const r in CHARS)for(const c of CHARS[r])TYPE[c.id]={role:r,name:c.type};
export const featType=p=>{const id=p&&p.ch&&p.ch.id,r=p&&p.role;if(FEAT_POOL[id]&&(!CHARS[r]||TYPE[id].role===r))return id;return (CHARS[r]||CHARS.oh)[0].id;};
export const featTypeName=id=>TYPE[id]?`${FEAT_ROLE[TYPE[id].role]}・${TYPE[id].name}`:'';
