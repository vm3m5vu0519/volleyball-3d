// 場上解鎖（2026-11-30，暫時版）：這一場比賽裡累積做到某件事，就解鎖一個平常沒有的東西；用一次就沒了，要再達成條件才能再拿
//   使用者：「我這場接了 5 個完美一傳，可能會觸發什麼條件讓我特別強，或者跟隊友連動出新招，或者下次發球多一個天花板發球的選項，然後一樣有互相克制」
//   使用者（第二輪）：「條件要看每個位子給予不同的效果」
//   使用者（第三輪）：「每個位置都有不同類型的球員，現在每種球員都要有自己特別的條件至少十種，然後進遊戲這些條件是隨機生成的」
//     → 12 種球員類型（data/characters.js 的 type）各有一組「條件 → 解鎖」（FEAT_POOL，每組至少 10 個），開賽時每個人從自己那一組隨機抽 FEAT_N 個
//   這裡只有定義。抽條件、計數、解鎖在 sim/feats/state.js，對球場計算的影響全部在 sim/feats/effects.js
import { CHARS } from './characters.js';

// 條件（事件）：什麼時候算一次，寫在 sim/feats/state.js
export const FEAT_EV={pass:'完美一傳',recv:'接發球到位',dig:'接起扣球',set:'完美舉球',ast:'助攻',blk:'攔到球',stuff:'攔網得分',
  kill:'扣球得分',perfk:'完美扣球得分',heavyk:'重扣得分',tipk:'吊球得分',quickk:'快攻得分',behind:'落後時扣球得分',
  ace:'發球得分',srvp:'發球破壞一傳',late:'20 分後拿分',run:'球隊連得 3 分'};
export const FEAT_ROLE={oh:'主攻',op:'對角',mb:'中間',set:'舉球'};
// 解鎖的東西：name 名字、get 效果、counter 怎麼剋它
//   mark＝解鎖當下直接掛在剛被攔到的攻手身上（條件只能是攔到球、攔網得分），warn＝被掛的人看到的提示；uses＝可以用幾次（沒寫＝1）；only＝只有這個位置用得到
export const FEATS=[
  {id:'sky',name:'天花板發球',col:'#7ad7ff',get:'下次發球多一個「天花板」：打到快碰天花板再垂直掉下來，很難接到位',counter:'讓接球能力高、練了「一傳」專精的人去接'},
  {id:'dump',only:'set',name:'二次進攻',col:'#ff9ad5',get:'下一次吊球（第二球直接吊過去）對方防守來不及反應',counter:'對方前排有攔網判讀高的人就騙不到'},
  {id:'link',only:'set',name:'超快攻連動',col:'#ffd23f',get:'下一次舉球變成超快攻：攻手扣得更快，對方攔網手來不及壓',counter:'攔網判讀高的人（「攔網判讀」專精、特質「讀心」）照樣攔得住'},
  {id:'lock',mark:1,name:'鎖死',col:'#c89bff',get:'鎖住剛被你攔到的那位攻手：他下一次扣球變慢、變輕',counter:'被鎖的人改吊球就解開；或者換別人打，過幾分自己會解開',warn:'你被鎖死：吊球可以解開'},
  {id:'seen',mark:1,name:'看穿',col:'#8fe3c0',get:'看穿剛被你攔到的那位攻手：他下一次扣球，你們全隊馬上起步、比較好接',counter:'被看穿的人改吊球就解開；或者換別人打，過幾分自己會解開',warn:'你被看穿：吊球可以解開'},
  {id:'brk',name:'破牆',col:'#ff4f6a',get:'下一次扣球撞開攔網：攔網的手擋不住',counter:'不要攔，退後防守：沒被攔網碰到的破牆球比較好接'},
  {id:'edge',name:'死角',col:'#ffb020',get:'下一次扣球更快，對方防守晚一拍才起步',counter:'對方有接球能力高、練了「防重扣」專精的人，就幾乎不會晚'},
  {id:'press',name:'壓迫',col:'#b0c8ff',get:'對方下一次舉球會舉歪',counter:'舉球能力高、練了「舉球精準」專精的舉球員不太受影響'},
  {id:'fire',name:'火力全開',col:'#ff7a2a',get:'下一次扣球更快、更重',counter:'兩個人一起攔：有雙人攔網在面前就只剩一點點'},
  {id:'iron',uses:2,name:'鐵壁',col:'#3ddc97',get:'接下來兩次接對方打過來的球，品質都比較好',counter:'吊球：鐵壁對吊球沒有用（也不會被消耗）'}];
export const FEAT={};for(const f of FEATS)FEAT[f.id]=f;

// 每個人每場抽幾個條件
export const FEAT_N=3;
// 每種球員自己的一組條件：[條件, 要幾次, 解鎖什麼]。照這種球員的打法挑（重砲型靠重扣、防守型靠接球、高牆型靠攔網⋯）
export const FEAT_POOL={
  // 主攻・重砲型：重扣、得分數量
  oh1:[['heavyk',1,'brk'],['kill',3,'fire'],['kill',5,'press'],['perfk',1,'edge'],['behind',2,'fire'],['late',1,'brk'],['ace',1,'fire'],['run',2,'edge'],['pass',4,'sky'],['blk',1,'seen'],['srvp',3,'press']],
  // 主攻・高點型：完美擊球、攔網
  oh2:[['perfk',1,'brk'],['perfk',2,'fire'],['kill',4,'edge'],['blk',1,'seen'],['blk',2,'lock'],['stuff',1,'fire'],['late',2,'edge'],['behind',2,'brk'],['kill',3,'sky'],['run',2,'press'],['dig',3,'iron']],
  // 主攻・全能型：接球和進攻都有
  oh3:[['pass',3,'sky'],['recv',4,'iron'],['dig',2,'iron'],['kill',4,'brk'],['kill',3,'edge'],['tipk',1,'press'],['blk',1,'seen'],['srvp',3,'sky'],['run',2,'fire'],['late',1,'edge'],['pass',2,'fire']],
  // 中間・高牆型：攔網
  mb1:[['blk',2,'lock'],['blk',1,'seen'],['stuff',1,'lock'],['stuff',1,'press'],['blk',2,'iron'],['blk',1,'fire'],['kill',3,'press'],['quickk',2,'brk'],['run',2,'iron'],['late',1,'fire'],['stuff',1,'brk']],
  // 中間・速攻型：快攻
  mb2:[['quickk',2,'edge'],['quickk',2,'press'],['quickk',3,'brk'],['kill',3,'fire'],['perfk',1,'edge'],['kill',2,'press'],['blk',1,'seen'],['run',2,'fire'],['behind',1,'edge'],['ace',1,'press'],['late',1,'brk']],
  // 中間・平衡型：攔網、快攻、接球各一點
  mb3:[['blk',2,'lock'],['blk',1,'seen'],['quickk',2,'press'],['kill',3,'brk'],['kill',3,'fire'],['dig',2,'iron'],['pass',3,'sky'],['srvp',3,'press'],['run',2,'edge'],['late',1,'iron'],['stuff',1,'fire']],
  // 對角・速度型：防守範圍、發球
  op1:[['dig',2,'iron'],['dig',3,'edge'],['recv',4,'sky'],['pass',3,'sky'],['srvp',3,'press'],['ace',1,'edge'],['kill',4,'edge'],['tipk',1,'press'],['run',2,'iron'],['behind',2,'fire'],['blk',1,'seen']],
  // 對角・力量型：右邊重砲、攔網
  op2:[['kill',4,'edge'],['kill',3,'fire'],['heavyk',1,'brk'],['perfk',1,'brk'],['blk',1,'seen'],['blk',2,'lock'],['stuff',1,'fire'],['behind',2,'edge'],['late',1,'fire'],['ace',1,'brk'],['run',2,'press']],
  // 對角・防守型：一傳
  op3:[['pass',3,'sky'],['pass',2,'iron'],['recv',4,'iron'],['recv',5,'sky'],['dig',2,'iron'],['dig',3,'press'],['srvp',3,'sky'],['kill',3,'edge'],['tipk',1,'press'],['run',2,'iron'],['late',1,'edge']],
  // 舉球・精準型：完美舉球、助攻
  s1:[['set',8,'link'],['set',5,'press'],['ast',4,'link'],['ast',6,'iron'],['set',10,'sky'],['pass',2,'dump'],['dig',2,'iron'],['blk',1,'seen'],['run',2,'link'],['late',1,'dump'],['srvp',3,'press']],
  // 舉球・攻擊型：自己吊球、攔網
  s2:[['tipk',1,'dump'],['tipk',1,'press'],['ast',3,'dump'],['blk',1,'seen'],['blk',2,'lock'],['stuff',1,'dump'],['set',8,'link'],['ace',1,'dump'],['kill',1,'fire'],['run',2,'link'],['dig',2,'iron']],
  // 舉球・快攻型：助攻、節奏
  s3:[['ast',3,'link'],['ast',5,'press'],['set',6,'link'],['set',8,'sky'],['run',2,'link'],['run',2,'press'],['srvp',3,'sky'],['ace',1,'link'],['pass',2,'dump'],['dig',2,'iron'],['late',1,'link']]};
// 這位球員是哪一種：照他用的角色模板（data/characters.js 的 id）；模板跟現在打的位置不合，就照位置給第一種
const TYPE={};for(const r in CHARS)for(const c of CHARS[r])TYPE[c.id]={role:r,name:c.type};
export const featType=p=>{const id=p&&p.ch&&p.ch.id,r=p&&p.role;if(FEAT_POOL[id]&&(!CHARS[r]||TYPE[id].role===r))return id;return (CHARS[r]||CHARS.oh)[0].id;};
export const featTypeName=id=>TYPE[id]?`${FEAT_ROLE[TYPE[id].role]}・${TYPE[id].name}`:'';
