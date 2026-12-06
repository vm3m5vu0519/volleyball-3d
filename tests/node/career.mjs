// 生涯模式的規則測試（純邏輯，不開網頁）：同一個種子結果一樣、資源不會超出範圍、事件資料都合法、
// 用幾種固定打法各跑 200 輪看分布（評價有高有低、不會卡住、12 週一定結束）。　node tests/node/career.mjs
import { CAR_ACT, CAR_EVENTS, CAR_MATES, CAR_STAT, CAR_WEEKS, CAR_MATCH } from '../../src/data/career.js';
import { LOBBY_ART } from '../../src/data/lobbyArt.js';
import { SCHOOLS } from '../../src/data/tournament.js';
globalThis.localStorage = { getItem: () => null, setItem() {} };
const M = await import('../../src/model/career.js');
let bad = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad++; };
// 資料檢查
const arts = LOBBY_ART.map(a => a.id), FXK = ['sta', 'trust', 'mood', 'grow', 'grow2', 'bond', 'flag', 'unflag'], NK = ['trustMin', 'trustMax', 'staMax', 'moodMax', 'flag', 'noflag', 'lost'];
let derr = [];
for (const e of CAR_EVENTS) { if (!e.text || !e.opts?.length || !(e.weight > 0) || e.w[0] > e.w[1]) derr.push(e.id + ' 基本欄位'); if (e.who && !arts.includes(e.who)) derr.push(e.id + ' who');
  for (const k in e.need || {}) if (!NK.includes(k)) derr.push(e.id + ' need.' + k);
  for (const o of e.opts) { if (!o.t) derr.push(e.id + ' 選項沒字'); for (const k in o.fx || {}) { if (!FXK.includes(k)) derr.push(e.id + ' fx.' + k); }
    for (const g of [o.fx?.grow, o.fx?.grow2]) if (g && g[0] !== 'any' && !CAR_STAT.includes(g[0])) derr.push(e.id + ' grow ' + g[0]); if (o.fx?.bond && o.fx.bond[0] !== 'any' && !CAR_MATES.includes(o.fx.bond[0])) derr.push(e.id + ' bond ' + o.fx.bond[0]); } }
ok(!derr.length, `事件資料 ${CAR_EVENTS.length} 個都合法 ${derr.join('；')}`);
ok(CAR_MATES.every(m => arts.includes(m)) && Object.values(CAR_MATCH).flat().every(s => SCHOOLS[s]), '隊友都有立繪、比賽的學校都存在');
// 跑一輪：policy(c) 回傳 [行動, 參數]；比賽勝率 pWin
function run(seed, policy, pWin) { const c = M.carNew('oh', seed); let steps = 0, evs = 0, inj = 0;
  while (!c.done && steps++ < 200) {
    if (c.res.sta < 0 || c.res.sta > 100 || c.res.trust < 0 || c.res.trust > 100 || c.res.mood < 1 || c.res.mood > 5) throw new Error('資源超出範圍 ' + JSON.stringify(c.res));
    if (M.carIsMatch(c)) { const win = M.carRnd(c) < pWin; M.carMatchDone(c, { win, pts: win ? 9 : 3, err: 2 }); continue; }
    const [a, arg] = policy(c), r = M.carAct(c, a, arg); if (!r.ok) throw new Error('行動被拒絕 ' + a); if (r.injured) inj++;
    if (c.pend) { evs++; const e = M.carEvent(c); M.carChoose(c, Math.floor(M.carRnd(c) * e.opts.length)); } }
  return { c, steps, evs, inj, card: M.carGraduate(c, '測試') }; }
const P = { 只練習: c => ['train', 'pow'], 會休息: c => c.res.sta < 50 ? ['rest'] : ['train', CAR_STAT[c.week % 6]], 交朋友: c => c.res.sta < 40 ? ['rest'] : c.week % 2 ? ['bond', CAR_MATES[c.week % CAR_MATES.length]] : ['scrim'], 只休息: c => ['rest'] };
const a = run(123, P.會休息, .6), b = run(123, P.會休息, .6); ok(JSON.stringify(a.c) === JSON.stringify(b.c), '同一個種子、同樣的選擇：結果完全一樣');
const c2 = run(124, P.會休息, .6); ok(JSON.stringify(a.c.log) !== JSON.stringify(c2.c.log), '換一個種子：過程不一樣');
for (const name in P) { const R = {}, N = 200; let sc = 0, wk = 0, ev = 0, inj = 0, early = 0;
  for (let s = 1; s <= N; s++) { const r = run(s * 7919, P[name], .6); R[r.card.rank] = (R[r.card.rank] || 0) + 1; sc += r.card.score; wk += r.c.week; ev += r.evs; inj += r.inj; if (r.c.early) early++; if (!r.c.done) throw new Error('沒有結束'); }
  console.log(`  ${name}：平均 ${Math.round(sc / N)} 分｜評價 S ${R.S || 0}・A ${R.A || 0}・B ${R.B || 0}・C ${R.C || 0}｜事件 ${(ev / N).toFixed(1)} 個／輪｜受傷 ${(inj / N).toFixed(1)} 次／輪｜提前畢業 ${early}`);
  P[name].res = { R, avg: sc / N, inj: inj / N }; }
ok(P.會休息.res.avg > P.只休息.res.avg + 15, '會安排練習和休息的，分數明顯高於一直休息');
ok(P.只練習.res.inj > P.會休息.res.inj, '只練習不休息：受傷比較多');
ok(P.會休息.res.avg >= P.只練習.res.avg, '顧體力的打法不輸給硬練');
ok((P.只休息.res.R.S || 0) === 0, '一直休息拿不到 S');
const top = run(5, P.會休息, 1).card, low = run(5, P.只休息, 0).card; ok(top.score > low.score && low.early, `全勝 ${top.rank}（${top.score} 分）比全敗提前畢業 ${low.rank}（${low.score} 分）高`);
ok(Object.values(M.carBoost(top.grow ? { grow: top.grow } : a.c)).every(v => v >= 0 && v <= 3), '比賽加成每項 0～3');
console.log(bad ? `有 ${bad} 項沒過` : '全部通過'); process.exit(bad ? 1 : 0);
