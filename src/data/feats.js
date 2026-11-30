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
export const FEAT_EV={pass:'完美一傳',recv:'接發球到位',dig:'接起扣球',set:'完美舉球',ast:'助攻',blk:'攔到球',stuff:'攔網得分',
  kill:'扣球得分',perfk:'完美扣球得分',heavyk:'重扣得分',tipk:'吊球得分',quickk:'快攻得分',behind:'落後時扣球得分',
  ace:'發球得分',srvp:'發球破壞一傳',late:'20 分後拿分',run:'球隊連得 3 分'};
export const FEAT_ROLE={oh:'主攻',op:'對角',mb:'中間',set:'舉球'};
// 三個池子：弱＝容易達成、東西小；中＝要打出自己的打法；強＝很難，但拿到的東西會改變比賽
export const FEAT_TIER={1:{name:'弱',col:'#9fb0c8'},2:{name:'中',col:'#5ad1ff'},3:{name:'強',col:'#ffd23f'}};
// 解鎖的東西：t 屬於哪個池子、name 名字、get 效果、counter 怎麼剋它
//   mark＝解鎖當下直接掛在剛被攔到的攻手身上（條件只能是攔到球、攔網得分），warn＝被掛的人看到的提示；uses＝可以用幾次（沒寫＝1）；only＝只有這個位置的池子裡有
//   keep＝拿到之後整場都在（不會用掉）；now＝拿到當下就生效（不用留著）
export const FEATS=[
  {id:'iron',t:1,uses:2,name:'鐵壁',col:'#3ddc97',get:'接下來兩次接對方打過來的球，品質都比較好',counter:'吊球：鐵壁對吊球沒有用（也不會被消耗）'},
  {id:'press',t:1,name:'壓迫',col:'#b0c8ff',get:'對方下一次舉球會舉歪',counter:'舉球能力高、練了「舉球精準」專精的舉球員不太受影響'},
  {id:'seen',t:1,mark:1,name:'看穿',col:'#8fe3c0',get:'看穿剛被你攔到的那位攻手：他下一次扣球，你們全隊馬上起步、比較好接',counter:'被看穿的人改吊球就解開；或者換別人打，過幾分自己會解開',warn:'被看穿：吊球解開'},
  {id:'sky',t:1,name:'天花板發球',col:'#7ad7ff',get:'下次發球多一個「天花板」：打到快碰天花板再垂直掉下來，很難接到位',counter:'讓接球能力高、練了「一傳」專精的人去接'},
  {id:'edge',t:2,name:'死角',col:'#ffb020',get:'下一次扣球更快，對方防守晚一拍才起步',counter:'對方有接球能力高、練了「防重扣」專精的人，就幾乎不會晚'},
  {id:'brk',t:2,name:'破牆',col:'#ff4f6a',get:'下一次扣球撞開攔網：攔網的手擋不住',counter:'不要攔，退後防守：沒被攔網碰到的破牆球比較好接'},
  {id:'link',t:2,only:'set',name:'超快攻連動',col:'#ffd23f',get:'下一次舉球變成超快攻：攻手扣得更快，對方攔網手來不及壓',counter:'攔網判讀高的人（「攔網判讀」專精、特質「讀心」）照樣攔得住'},
  {id:'lock',t:2,mark:1,name:'鎖死',col:'#c89bff',get:'鎖住剛被你攔到的那位攻手：他下一次扣球變慢、變輕',counter:'被鎖的人改吊球就解開；或者換別人打，過幾分自己會解開',warn:'被鎖死：吊球解開'},
  {id:'dump',t:2,only:'set',name:'二次進攻',col:'#ff9ad5',get:'下一次吊球對方防守來不及反應',counter:'對方前排有攔網判讀高的人就騙不到'},
  {id:'fire',t:3,name:'火力全開',col:'#ff7a2a',get:'下一次扣球更快、更重',counter:'兩個人一起攔：有雙人攔網在面前就只剩一點點'},
  {id:'charge',t:3,now:1,name:'能量灌滿',col:'#fff06a',get:'技能能量馬上多一格（可以立刻放大絕）',counter:'對方喊暫停可以把能量打掉'},
  {id:'awake',t:3,keep:1,name:'大絕覺醒',col:'#ff5ad1',get:'這一場剩下的時間，你帶的大絕升級成另一招（每次發動都是升級版）',counter:'升級多出來的效果各有剋法（跟同名的解鎖一樣）；喊暫停可以打掉能量'}];
export const FEAT={};for(const f of FEATS)FEAT[f.id]=f;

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

// 每種球員自己的三個池子：{1:弱, 2:中, 3:強}，每個池子 4 個 [條件, 要幾次, 解鎖什麼]；開賽時每個池子各抽一個
//   照這種球員的打法挑（重砲型靠重扣、防守型靠接球、高牆型靠攔網⋯）
export const FEAT_POOL={
  // 主攻・重砲型：重扣、得分數量
  oh1:{1:[['heavyk',1,'press'],['kill',2,'iron'],['recv',2,'sky'],['run',1,'iron']],
       2:[['kill',3,'brk'],['behind',2,'edge'],['heavyk',2,'brk'],['pass',2,'edge']],
       3:[['kill',5,'awake'],['heavyk',3,'fire'],['behind',3,'awake'],['ace',1,'charge']]},
  // 主攻・高點型：完美擊球、攔網
  oh2:{1:[['kill',2,'press'],['run',1,'iron'],['blk',1,'seen'],['dig',1,'iron']],
       2:[['kill',3,'edge'],['perfk',1,'brk'],['behind',2,'brk'],['blk',2,'lock']],
       3:[['kill',5,'awake'],['perfk',2,'fire'],['stuff',1,'awake'],['late',2,'fire']]},
  // 主攻・全能型：接球和進攻都有
  oh3:{1:[['dig',1,'iron'],['pass',1,'sky'],['recv',2,'iron'],['kill',2,'press']],
       2:[['kill',3,'edge'],['pass',2,'brk'],['dig',3,'edge'],['run',2,'brk']],
       3:[['kill',5,'awake'],['pass',4,'awake'],['tipk',1,'charge'],['late',2,'fire']]},
  // 中間・高牆型：攔網
  mb1:{1:[['blk',1,'seen'],['blk',1,'iron'],['run',1,'press'],['kill',1,'iron']],
       2:[['blk',2,'lock'],['quickk',2,'brk'],['stuff',1,'edge'],['kill',2,'edge']],
       3:[['stuff',2,'awake'],['blk',4,'awake'],['kill',4,'fire'],['quickk',3,'fire']]},
  // 中間・速攻型：快攻
  mb2:{1:[['quickk',1,'press'],['kill',2,'iron'],['blk',1,'seen'],['run',1,'iron']],
       2:[['quickk',2,'edge'],['kill',3,'brk'],['behind',1,'edge'],['blk',2,'lock']],
       3:[['quickk',4,'awake'],['kill',5,'fire'],['perfk',1,'charge'],['ace',1,'awake']]},
  // 中間・平衡型：攔網、快攻、接球各一點
  mb3:{1:[['blk',1,'seen'],['dig',1,'iron'],['kill',1,'press'],['pass',1,'sky']],
       2:[['blk',2,'lock'],['quickk',2,'brk'],['kill',3,'edge'],['dig',3,'edge']],
       3:[['kill',4,'awake'],['stuff',1,'fire'],['blk',3,'awake'],['late',2,'charge']]},
  // 對角・速度型：防守範圍、發球
  op1:{1:[['dig',1,'iron'],['pass',1,'sky'],['srvp',1,'press'],['recv',2,'iron']],
       2:[['dig',3,'edge'],['kill',3,'edge'],['srvp',3,'brk'],['behind',2,'brk']],
       3:[['dig',5,'awake'],['ace',1,'awake'],['kill',5,'fire'],['tipk',1,'charge']]},
  // 對角・力量型：右邊重砲、攔網
  op2:{1:[['heavyk',1,'press'],['kill',2,'iron'],['blk',1,'seen'],['run',1,'iron']],
       2:[['kill',3,'edge'],['heavyk',2,'brk'],['blk',2,'lock'],['behind',2,'brk']],
       3:[['kill',6,'awake'],['heavyk',3,'awake'],['stuff',1,'fire'],['late',2,'fire']]},
  // 對角・防守型：一傳
  op3:{1:[['pass',1,'iron'],['recv',2,'sky'],['dig',1,'press'],['srvp',1,'sky']],
       2:[['pass',3,'edge'],['dig',3,'brk'],['kill',2,'edge'],['recv',4,'brk']],
       3:[['pass',5,'awake'],['dig',5,'awake'],['kill',4,'fire'],['tipk',1,'charge']]},
  // 舉球・精準型：完美舉球、助攻
  s1:{1:[['set',4,'press'],['ast',2,'iron'],['dig',1,'iron'],['set',4,'sky']],
      2:[['set',6,'link'],['ast',4,'link'],['pass',2,'dump'],['run',2,'link']],
      3:[['set',12,'awake'],['ast',8,'awake'],['run',3,'charge'],['late',2,'charge']]},
  // 舉球・攻擊型：自己吊球、攔網
  s2:{1:[['ast',3,'press'],['dig',1,'iron'],['blk',1,'seen'],['set',3,'sky']],
      2:[['ast',3,'dump'],['set',6,'link'],['blk',2,'lock'],['tipk',1,'dump']],
      3:[['tipk',1,'awake'],['ast',8,'awake'],['kill',1,'fire'],['ace',1,'charge']]},
  // 舉球・快攻型：助攻、節奏
  s3:{1:[['ast',3,'press'],['set',3,'sky'],['dig',1,'iron'],['run',1,'iron']],
      2:[['ast',3,'link'],['set',6,'link'],['run',2,'link'],['pass',2,'dump']],
      3:[['ast',8,'awake'],['set',12,'awake'],['ace',1,'charge'],['run',3,'charge']]}};
// 這位球員是哪一種：照他用的角色模板（data/characters.js 的 id）；模板跟現在打的位置不合，就照位置給第一種
const TYPE={};for(const r in CHARS)for(const c of CHARS[r])TYPE[c.id]={role:r,name:c.type};
export const featType=p=>{const id=p&&p.ch&&p.ch.id,r=p&&p.role;if(FEAT_POOL[id]&&(!CHARS[r]||TYPE[id].role===r))return id;return (CHARS[r]||CHARS.oh)[0].id;};
export const featTypeName=id=>TYPE[id]?`${FEAT_ROLE[TYPE[id].role]}・${TYPE[id].name}`:'';
