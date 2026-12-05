// 王牌登場演出的字卡資料（docs/tournament-design.md §4b；暫時版 2026-12-05，等使用者試玩）
//   純資料：ui/entrance.js 讀。校名、名字、位置、稱號、台詞來自 data/tournament.js 的 stars（開賽時抄到球員身上的 p.star、p.name、p.role、p.traits）
// 每個特質在字卡上的一句話（短，一眼看完；詳細說明在 data/traits.js 的 desc）
export const ENT_LINE={
  lefty:'用左手扣球，攔網看肩膀會猜錯邊',
  power:'球又重又快，接到也常被打飛',
  spring:'跳得很高，常從攔網上面打下來',
  libero:'怎麼打都救得起來，吊球沒什麼用',
  magic:'看不出要舉給誰，還會二次吊球',
  multi:'吊球、輕打、改線路都會，專打空檔',
  server:'發球很兇，專挑一傳最差的人',
  quick:'什麼球都打快的，攔網還沒站好球就過來了',
  sniper:'專打邊線和底線的角落',
  floater:'只發飄球，球會晃，很難接到位',
  reader:'攔網幾乎不會猜錯邊，假動作騙不到',
  shadow:'看過你打球，專挑你防不到的地方',
  mirror:'她學的是你的打法：你愛打哪裡，她就打哪裡',
  tower:'攔網手又寬又高，扣球很難過去'};
// 完整演出時多一個小框的特質：head 標題、lines 內容。影子的內容用 data/learned.js 的 LEARNED_SAY（照學到的數字寫的），所以這裡不放 lines
export const ENT_NOTE={
  shadow:{head:'他看過你打球，你的習慣他都記得'},
  mirror:{head:'她學的是你的打法',lines:['你愛打哪裡，她就打哪裡','想想自己最常打的落點，先守那裡']}};
// 秒數：full 完整演出第一位、next 第二位以後（縮短）、note 第二位以後有小框時多給的時間、card 只有字卡第一位、cardNext 字卡第二位以後、guard 開始後多久才收跳過
export const ENT_TIME={full:7.2,next:4.6,note:.8,card:2,cardNext:1.5,guard:.35};
