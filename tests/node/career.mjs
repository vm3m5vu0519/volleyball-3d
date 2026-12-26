// 生涯模式的規則測試（純邏輯，不開網頁）：同一個種子結果一樣、資源不會超出範圍、事件資料都合法、
// 用幾種固定打法各跑 200 輪看分布（評價有高有低、不會卡住、12 週一定結束）。　node tests/node/career.mjs
import { CAR_ACT, CAR_AMB, CAR_BADGE, CAR_EVENTS, CAR_FIX, CAR_INVITE, CAR_JOIN, CAR_RIVALS, CAR_YEARS, CAR_MATES, CAR_STAT, CAR_WEEKS, CAR_MATCH } from '../../src/data/career.js';
import { CAR_STORY } from '../../src/data/careerStory.js';
import { STORY } from '../../src/data/story.js';
import { LOBBY_ART } from '../../src/data/lobbyArt.js';
import { SCHOOLS } from '../../src/data/tournament.js';
globalThis.localStorage = { getItem: () => null, setItem() {} };
const M = await import('../../src/model/career.js');
let bad = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad++; };
// 資料檢查
const arts = LOBBY_ART.map(a => a.id), FXK = ['sta', 'trust', 'mood', 'grow', 'grow2', 'bond', 'bond2', 'flag', 'unflag', 'later', 'rv'], NK = ['trustMin', 'trustMax', 'staMax', 'moodMax', 'flag', 'noflag', 'lost'];
let derr = [];
for (const e of CAR_EVENTS) { if (!e.text || !e.opts?.length || (!e.fix && !e.chain && (!(e.weight > 0) || e.w[0] > e.w[1]))) derr.push(e.id + ' 基本欄位'); if (e.who && !arts.includes(e.who)) derr.push(e.id + ' who');
  for (const k in e.need || {}) if (!NK.includes(k)) derr.push(e.id + ' need.' + k);
  for (const o of e.opts) { if (!o.t) derr.push(e.id + ' 選項沒字'); if (!o.r) derr.push(e.id + ' 選項沒有反應'); if (o.fx?.later && !CAR_EVENTS.some(x => x.chain && x.id === o.fx.later[1])) derr.push(e.id + ' later'); for (const k in o.fx || {}) { if (!FXK.includes(k)) derr.push(e.id + ' fx.' + k); }
    for (const g of [o.fx?.grow, o.fx?.grow2]) if (g && g[0] !== 'any' && !CAR_STAT.includes(g[0])) derr.push(e.id + ' grow ' + g[0]); for (const b of [o.fx?.bond, o.fx?.bond2]) if (b && !['any', 'pal', '@'].includes(b[0]) && !CAR_MATES.includes(b[0])) derr.push(e.id + ' bond ' + b[0]); } }
ok(!derr.length, `事件資料 ${CAR_EVENTS.length} 個都合法 ${derr.join('；')}`);
ok(CAR_MATES.every(m => arts.includes(m)) && Object.values(CAR_MATCH).flat().every(s => SCHOOLS[s]), '隊友都有立繪、比賽的學校都存在');
{ const need = []; for (const m of CAR_MATES) { for (const n of [2, 4]) need.push(`bond.${m}.${n}`); need.push('career.pal.' + m); if (!CAR_INVITE[m]) derr.push('沒有邀約 ' + m); if ((CAR_INVITE[m]?.tale || []).length !== 2) derr.push('沒有開場白 ' + m); } for (const r in CAR_RIVALS) { for (let y = 1; y <= CAR_YEARS; y++) { need.push(`rv.${r}.${y}`); if (!CAR_RIVALS[r].ev[y]) derr.push('宿敵事件 ' + r + y); } for (const y of ['', 2, 3]) need.push(`rv.${r}.win${y}`, `rv.${r}.lose${y}`); need.push(`rv.${r}.end`); if (!SCHOOLS[CAR_RIVALS[r].school]?.stars.some(x => x.name === CAR_RIVALS[r].name)) derr.push('宿敵不在學校名單 ' + r); }
  for (const y in CAR_FIX) for (const w in CAR_FIX[y]) if (CAR_MATCH[w]) derr.push('行事曆撞到比賽'); const miss = need.filter(k => !STORY[k]); ok(!miss.length && !derr.length, `隊友、宿敵、尾聲的劇情都有（${need.length} 段）${miss.join('、')}${derr.join('、')}`);
  // 每個引發後續的選項都真的會發生後續
  ok(CAR_EVENTS.filter(e => e.chain && e.id !== 'lonely').every(e => CAR_EVENTS.some(x => x.opts.some(o => o.fx?.later?.[1] === e.id))), '每個後續事件都有選項會引發'); }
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
const top = run(5, P.會休息, 1).card, lowR = run(5, P.只休息, 0), low = lowR.card; ok(top.score > low.score + 50 && !low.early && lowR.c.week === 13, `全勝 ${top.rank}（${top.score} 分）比全敗 ${low.rank}（${low.score} 分）高很多；全敗也能走完一年，不會中途斷掉`);
ok(Object.values(M.carBoost(top.grow ? { grow: top.grow } : a.c)).every(v => v >= 0 && v <= 3), '比賽加成每項 0～3');
// 三年走完：每年升級、目標、志願、宿敵、邀約、後續事件、小劇場都接得上；評價不會每個人都滿分，也不會都墊底
function full(seed, policy, pWin, opt = {}) { const c = M.carNew('oh', seed, opt.mentor, opt); const T = { tales: 0, evs: new Set(), rep: 0, inv: 0, big: [], quiet: 0, maxQuiet: 0, g: [], pw: [], twist: 0 };
  for (let y = 1; y <= 3; y++) { let n = 0; while (!c.done && n++ < 400) { const t = M.carTale(c); if (t) { T.tales++; M.carTaleDone(c); continue; }
      for (const k of CAR_STAT) if (!(c.grow[k] >= 0 && c.grow[k] <= 30)) throw new Error('能力超出範圍'); for (const m of CAR_MATES) if (!(c.bond[m] >= 0 && c.bond[m] <= 5)) throw new Error('默契超出範圍'); if (!(c.res.sta >= 0 && c.res.sta <= 100 && c.res.trust >= 0 && c.res.trust <= 100)) throw new Error('資源超出範圍');
      if (M.carIsMatch(c)) { if (M.carSchool(c) === CAR_RIVALS[c.rival.id].school) T.pw.push(M.carPower(c) - M.carRivalPower(c)); const r = M.carMatchDone(c, { win: M.carRnd(c) < pWin, pts: 6, err: 2 }); if (r.retry && opt.accept) { if (!M.carAccept(c).ok) throw new Error('不能接受結果'); } continue; }
      const [a, arg] = policy(c), iv = c.inv.length, r = M.carAct(c, a, arg); if (!r.ok) throw new Error('行動被拒絕'); const hit = r.out.some(o => o[0] === 'inv'); if (hit) T.inv++;
      if (c.pend) { const e = M.carEvent(c); if (!e || !e.opts.length) throw new Error('事件壞掉 ' + c.pend); const key = e.id + '.' + y; if (T.evs.has(e.id) && !['amb', 'rv'].includes(e.id)) T.rep++; T.evs.add(e.id); M.carChoose(c, Math.floor(M.carRnd(c) * e.opts.length)); T.quiet = 0; } else if (iv) T.quiet = 0; else { T.quiet++; T.maxQuiet = Math.max(T.maxQuiet, T.quiet); } }
    if (n >= 400) throw new Error('第 ' + y + ' 年卡住'); T.g.push(CAR_STAT.reduce((q, k) => q + c.grow[k], 0)); if (y < 3 && !M.carNextYear(c)) throw new Error('升不上去'); }
  return { c, T, card: M.carGraduate(c, 't'), bad: M.carBadges(c) }; }
{ const inv = c => { const v = c.inv[0]; return v && (v.act !== 'train' || c.res.sta >= 45) ? [v.act, v.arg] : null; };
  const PL = { 會玩: [c => c.res.sta < 50 ? ['rest'] : inv(c) || (c.week % 4 === 3 ? ['scout'] : ['train', CAR_STAT[Math.floor(c.week / 2) % 3]]), .8], 普通: [c => c.res.sta < 40 ? ['rest'] : c.week % 2 ? inv(c) || ['train', 'jmp'] : ['train', CAR_STAT[c.week % 6]], .6], 只練一項: [c => c.res.sta < 50 ? ['rest'] : ['train', 'pow'], .6], 隨便玩: [() => ['train', 'pow'], .3], 全輸: [c => c.res.sta < 50 ? ['rest'] : ['scrim'], 0], 全贏: [c => c.res.sta < 50 ? ['rest'] : inv(c) || ['train', CAR_STAT[c.week % 6]], 1] }, X = {};
  for (const n in PL) { const R = {}, N = 200, S = { tl: 0, sc: 0, mx: 0, ev: 0, rep: 0, inv: 0, q: 0, bg: 0, amb: 0, rw: 0, g: [0, 0, 0], pw: [0, 0, 0], early: 0 }, sc = [];
    for (let s = 1; s <= N; s++) { const r = full(s * 7919, PL[n][0], PL[n][1], { accept: s % 5 === 0 }); R[r.card.rank] = (R[r.card.rank] || 0) + 1; sc.push(r.card.score); S.tl += r.T.tales; S.sc += r.card.score; S.mx = Math.max(S.mx, ...Object.values(M.carBoost(r.c))); S.ev += r.T.evs.size; S.rep += r.T.rep; S.inv += r.T.inv; S.q = Math.max(S.q, r.T.maxQuiet); S.bg += r.bad.length; S.amb += Object.values(r.c.amb).filter(a => a.end >= CAR_AMB[a.id].n).length; S.rw += r.c.rival.w; r.T.g.forEach((v, i) => S.g[i] += v); r.T.pw.slice(0, 3).forEach((v, i) => S.pw[i] += v); if (r.card.early) S.early++; }
    sc.sort((a, b) => a - b); X[n] = { R, ...S, N }; const a = v => (v / N).toFixed(1);
    console.log(`  三年・${n}（勝率 ${PL[n][1]}）：分數 ${sc[0]}～${sc[N - 1]}、中位 ${sc[N / 2]}｜S ${R.S || 0}・A ${R.A || 0}・B ${R.B || 0}・C ${R.C || 0}｜走完三年 ${N - S.early}／${N}｜能力總和 ${S.g.map(a).join(' → ')}｜跟宿敵的戰力差 ${S.pw.map(a).join('、')}｜不同事件 ${a(S.ev)} 種、重複 ${a(S.rep)} 次、小劇場 ${a(S.tl)} 段、赴約 ${a(S.inv)} 次｜志願達成 ${a(S.amb)}／3｜徽章 ${a(S.bg)}｜贏宿敵 ${a(S.rw)}｜最多連續幾週沒事發生 ${S.q}｜單項加成最高 ${S.mx}`); }
  ok(Object.values(X).every(x => !x.early), '三年：每一種打法 200 輪都走得完，沒有人中途斷掉');
  ok((X.會玩.R.S || 0) > (X.普通.R.S || 0) && (X.會玩.R.S || 0) < 160 && (X.普通.R.S || 0) < 60, '三年：會玩的 S 比較多，但不會幾乎人人 S'); ok((X.隨便玩.R.S || 0) + (X.隨便玩.R.A || 0) < 20 && !X.全輸.R.S, '三年：隨便玩、全輸拿不到好評價'); ok((X.全贏.R.S || 0) > 120, '三年：全贏的大多是 S');
  ok(Object.values(X).every(x => x.mx <= 5), '三年：單項加成不超過 5（跟以前的上限一樣，不影響球場平衡）'); ok(X.會玩.q <= 3 && X.普通.q <= 3, '三年：不會連續超過 3 週什麼事都沒有'); ok(X.會玩.rep / 200 < 5, '三年：重複的事件少於 5 次'); ok(X.會玩.amb / 200 > .8 && X.會玩.amb / 200 < 2.8, '三年：志願有挑戰但做得到'); ok(X.會玩.g[2] > X.會玩.g[1] + 12 && X.會玩.g[1] > X.會玩.g[0] + 12, '三年：每一年都還在成長');
  const lg = [0, 15].map(b => { let n = 0; for (let s = 1; s <= 200; s++) n += full(s * 31, ...PL.普通, { badges: b }).card.score; return n / 200; }); console.log(`  傳承：沒有徽章平均 ${lg[0].toFixed(0)} 分、收滿 ${lg[1].toFixed(0)} 分`); ok(lg[1] > lg[0] && lg[1] < lg[0] * 1.25, '傳承有幫助，但不會讓人一開始就爆衝');
  let ch = 0; for (let s = 1; s <= 200; s++) { const L = [...full(s * 13, ...PL.普通).T.evs]; if (L.some(id => CAR_EVENTS.find(e => e.id === id)?.chain)) ch++; } ok(ch > 120, `200 輪裡 ${ch} 輪遇到「前面的選擇引來的後果」`); }
// 舊存檔：2026-12-25 版的三種存檔（進行到一半、有事件等著選、提前畢業）都接得下去，走得完三年
{ const old = o => ({ ver: 1, seed: 77, week: 6, role: 'oh', res: { sta: 60, trust: 48, mood: 4 }, bond: { haru: 3, mio: 1, gaku: 0, akane: 0, momo: 0, ran: 2, jin: 0, sora: 0 }, grow: { pow: 8, jmp: 2, spd: 0, rcv: 1, set: 0, blk: 0 }, flags: { boast: 1 }, seen: ['senior'], retry: 1, log: [{ w: 4, y: 1, vs: 'hedi', win: true, grade: 'A' }], wins: 1, losses: 1, pend: null, done: false, vs: { 4: 'hedi', 8: 'beichen', 12: 'tiebi' }, year: 1, years: [], goals: { '1.0': 1 }, tale: ['ran.2'], told: ['haru.2'], best: { 1: 3 }, ...o });
  const cases = { 進行到一半: old({}), 有事件等著選: old({ pend: 'camp' }), 被拿掉的事件: old({ pend: '沒有這個' }), 剛好在比賽週: old({ week: 8 }), 二年級: old({ year: 2, week: 9, vs: { 4: 'gangdu', 8: 'tiebi', 12: 'wangzhe' } }), 第一版沒有學年: (() => { const c = old({}); for (const k of ['year', 'years', 'goals', 'tale', 'told', 'best']) delete c[k]; return c; })() };
  for (const n in cases) { const S = M.carLoadFix({ cur: JSON.parse(JSON.stringify(cases[n])), hall: [{ id: 'g1', name: '老王', role: 'oh', rank: 'S', year: 3, grow: { pow: 20 }, best: 'pow', pal: 'haru' }] }), c = S.cur, b0 = { ...cases[n].bond }; let i = 0; if (Object.keys(b0).some(k => c.bond[k] !== b0[k]) || c.grow.pow !== 8 || c.week !== cases[n].week) throw new Error('舊進度被改掉');
    while (i++ < 500) { if (M.carTale(c)) { M.carTaleDone(c); continue; } if (c.pend) { M.carChoose(c, 0); continue; } if (c.done) { if (!M.carNextYear(c)) break; continue; } if (M.carIsMatch(c)) { M.carMatchDone(c, { win: i % 3 > 0, pts: 6, err: 1 }); continue; } if (!M.carAct(c, c.res.sta < 50 ? 'rest' : 'train', 'jmp').ok) throw new Error('卡住'); }
    ok(c.done && c.year === 3 && c.log.some(x => x.ev === 'rv') && S.book.includes('three') && S.book.includes('rankS') && S.gen === 1, `舊存檔（${n}）：原本的進度沒動，接著走完三年，也遇得到宿敵；名人堂換算成 ${S.book.length} 個徽章`); }
  const e = M.carLoadFix({ cur: old({ done: true, early: true, week: 8 }), hall: [] }); ok(M.carGraduate(e.cur, 'x').early && !M.carCanNext(e.cur), '舊存檔（已經提前畢業）：照樣可以收進名人堂'); const j = JSON.stringify(e); M.carLoadFix(e); ok(JSON.stringify(e) === j, '補過的存檔再讀一次不會再變'); ok(M.carLoadFix({ cur: null, hall: [] }).book.length === 0 && CAR_BADGE.length === 15, '空存檔也讀得進來'); }
// 開頭三週：每週都有一個兩個以上選項、看得到會變什麼的事件（2026-12-26 試玩員說前三週沒得選）
{ let few = 0, blind = 0, n = 0; for (let s = 1; s <= 300; s++) { const c = M.carNew('oh', s * 17); while (c.week < 4) { M.carAct(c, c.week % 2 ? 'bond' : 'train', c.week % 2 ? 'mio' : 'pow'); const e = c.pend && M.carEvent(c); n++; if (!e || e.opts.length < 2) few++; else if (e.opts.some(o => !Object.keys(o.fx || {}).length)) blind++; if (e) M.carChoose(c, s % e.opts.length); } } ok(!few && !blind, `第 1～3 週：${n} 週裡每一週都有兩個以上選項的事件，每個選項都有後果（少的 ${few}、沒後果的 ${blind}）`); }
// 主角跟隊友同一張臉：那位整輪不會出現（名單、邀約、事件、默契），有人補位；沒有同臉就跟以前一樣
{ for (const me of ['', ...CAR_MATES]) { let hit = 0, few = 99, stuck = 0; for (let s = 1; s <= 40; s++) { const c = M.carNew('oh', s * 101, { best: 'pow', pal: me || 'haru', name: '老王' }, { me, badges: 15 }); let i = 0; few = Math.min(few, M.carMatesNow(c).length);
      while (i++ < 600) { if (me && (M.carMatesNow(c).includes(me) || c.bond[me] || (c.inv || []).some(v => v.who === me) || M.carBuddy(c) === me)) hit++; if (M.carTale(c)) { if (M.carTale(c).startsWith(me + '.')) hit++; M.carTaleDone(c); continue; } if (c.pend) { const e = M.carEvent(c); if (me && e.who === me) hit++; if (e.opts.length < 2) stuck++; M.carChoose(c, i % e.opts.length); continue; } if (c.done) { if (!M.carNextYear(c)) break; continue; } if (M.carIsMatch(c)) { M.carMatchDone(c, { win: i % 3 > 0, pts: 6, err: 1 }); continue; } const L = M.carMatesNow(c); if (!M.carAct(c, c.res.sta < 50 ? 'rest' : i % 2 ? 'bond' : 'train', i % 2 ? L[i % L.length] : 'jmp').ok) stuck++; } if (c.year !== 3 || !c.done) stuck++; }
    ok(!hit && !stuck && few === 8, `主角的臉＝${me || '不是隊友'}：一年級 ${few} 位夥伴、那位出現 ${hit} 次、卡住 ${stuck} 次`); } }
console.log(bad ? `有 ${bad} 項沒過` : '全部通過'); process.exit(bad ? 1 : 0);
