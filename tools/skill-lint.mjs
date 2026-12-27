// 檢查角色技能資料（src/data/skills/）：張數、詞彙、上限、強度範圍、有沒有兩招其實一樣。用法：node tools/skill-lint.mjs [角色…] [-v]
import { SKSETS } from '../src/data/skills/index.js'; import { COND, EV, MOD, RST, WHEN, WHO, skDesc, skWorth } from '../src/data/skills/vocab.js'; import { TRAITS } from '../src/data/traits.js';
const a = process.argv.slice(2), V = a.includes('-v'), only = a.filter(x => x[0] !== '-'), BRS = ['atk', 'def', 'blk', 'set', 'cnt']; let bad = 0; const err = (c, i, s, m) => { bad++; console.log(`✗ ${c}-${i + 1} ${s.n}：${m}`); };
// 強度範圍（skWorth 的估計值；主動看單次、被動看平均）。條件越難成立、單次可以越強
export const ACT = f => [2.6, 8.2 / Math.pow(Math.max(f, .12), .3)], PAS = [.4, 1.75];
const chkM = (c, i, s, ev, m, cap = 1) => { for (const k in m) { const D = MOD[ev] && MOD[ev][k]; if (!D) { err(c, i, s, `${ev} 沒有「${k}」這個效果`); continue; } if (typeof m[k] !== 'number') err(c, i, s, `${ev}.${k} 要是數字`); else if (D.flag && m[k] !== 1) err(c, i, s, `${ev}.${k} 是開關，寫 1`); else if (!D.flag && Math.abs(m[k]) > D.max * cap + 1e-9) err(c, i, s, `${ev}.${k}=${m[k]} 超過上限 ${D.max * cap}`); } };
const names = new Map(), sigs = new Map(), subs = new Map();
for (const c in SKSETS) { const S = SKSETS[c], L = S.list, skip = only.length && !only.includes(c); if (c !== 'oh1' && S === SKSETS.oh1) { if (!skip) console.log('（' + c + ' 還沒寫）'); continue; }
  const n = L.filter(s => s.a).length; if (!skip && (L.length !== 49 || n !== 20)) { bad++; console.log(`✗ ${c}：${L.length} 招、主動 ${n}（要 49 招、主動 20，主動放前面）`); }
  if (!skip) { const cnt = BRS.map(b => b + ' ' + L.filter(s => s.br === b && s.a).length + '/' + L.filter(s => s.br === b && !s.a).length); console.log(c, '主動/被動：', cnt.join('　')); for (const b of BRS) if (L.filter(s => s.br === b).length < 5) { bad++; console.log(`✗ ${c}：${b} 不到 5 招`); }
    if (!Array.isArray(S.kits) || S.kits.length !== 3) { bad++; console.log(`✗ ${c}：要 3 套 kits`); } else for (const k of S.kits) { const I = k.ids || []; if (I.length !== 6 || new Set(I).size !== 6 || !L[I[0] - 1]?.a || !L[I[1] - 1]?.a || I.slice(2).some(x => !L[x - 1] || L[x - 1].a)) { bad++; console.log(`✗ ${c}「${k.n}」：ids 要是 2 張主動＋4 張被動、不重複`); } if (/重砲手|推薦/.test(k.n)) bad++; } }
  L.forEach((s, i) => { const E = s.ev || {}, T = s.th || [];
    if (names.has(s.n)) { if (!skip || only.includes(names.get(s.n).split('-')[0])) err(c, i, s, '名字跟 ' + names.get(s.n) + ' 一樣'); } else names.set(s.n, c + '-' + (i + 1));
    // 同樣的機制（數字不同也算同一招）：時機＋條件＋效果種類＋後續
    const sig = JSON.stringify([s.a, (s.if || []).slice().sort(), Object.keys(E).sort().map(k => [k, Object.keys(E[k]).sort()]), T.map(t => [t.w, t.to || 'me', !!t.sk, t.b ? [t.b.on, Object.keys(t.b.m).sort()] : 0]), s.stk ? [s.stk.w, s.stk.rst || 'lose'] : 0]);
    if (sigs.has(sig)) { if (!skip || only.includes(sigs.get(sig).split('-')[0])) err(c, i, s, '跟 ' + sigs.get(sig) + ' 是同一種機制（只有數字不同）'); } else sigs.set(sig, c + '-' + (i + 1));
    if (skip) return;
    if (!s.n || s.n.length > 8) err(c, i, s, '名字 1～8 個字'); if (!s.s || s.s.length > 20) err(c, i, s, `一句話最多 20 字（現在 ${(s.s || '').length}）`); if (/[0-9０-９%％]/.test(s.s || '')) err(c, i, s, '一句話不要寫數字'); if (!BRS.includes(s.br)) err(c, i, s, '分支錯');
    if (![0, 1, 2, 3].includes(s.a)) err(c, i, s, 'a 要是 0～3'); if ((i < 20) !== !!s.a) err(c, i, s, '前 20 招主動、後 29 招被動'); if (s.c && (!s.a || s.c > 2)) err(c, i, s, 'c 只有主動能寫，最多 2');
    if (s.a === 3 && (Object.keys(E).length || !T.length || T.some(t => t.w !== 'now'))) err(c, i, s, '馬上生效的（a:3）只寫 th，w 全部是 now'); if (s.a !== 3 && T.some(t => t.w === 'now')) err(c, i, s, "w:'now' 只有 a:3 能用");
    if (s.a === 1 && !Object.keys(E).some(k => !['move', 'team', 'info'].includes(k))) err(c, i, s, '「留到用掉」要有一個動作時機'); if (!s.a && E.sync) err(c, i, s, 'sync 只能是主動');
    for (const k of s.if || []) { const id = k.replace('!', ''), C = COND[id]; if (!C) err(c, i, s, '沒有條件「' + k + '」'); else if (C.on && !Object.keys(E).every(e => C.on.includes(e) || ['move', 'team', 'info'].includes(e) && 0)) err(c, i, s, `條件「${id}」只能用在 ${C.on.join('、')}`); }
    for (const e in E) if (!EV[e]) err(c, i, s, '沒有時機「' + e + '」'); else chkM(c, i, s, e, E[e], s.c === 2 ? 1.5 : 1);
    if (E.set && E.set.quick && (s.if || []).some(k => COND[k.replace('!', '')]?.on)) err(c, i, s, 'set.quick 不能搭配看攻手或球路的條件');
    for (const t of T) { if (!WHEN[t.w]) err(c, i, s, '沒有後續時機「' + t.w + '」'); if (t.to && !WHO[t.to]) err(c, i, s, '沒有對象「' + t.to + '」'); if (!t.sk && !t.b) err(c, i, s, '後續是空的'); if (t.b) { if (!EV[t.b.on]) err(c, i, s, 'b.on 錯'); else chkM(c, i, s, t.b.on, t.b.m); } if (Math.abs(t.sk || 0) > 60) err(c, i, s, '能量最多 ±60'); if (['ast'].includes(t.w) && !E.set && s.br !== 'set') err(c, i, s, 'ast 是舉球的後續'); }
    if (s.stk && (!WHEN[s.stk.w] || !(s.stk.max <= 5) || s.stk.rst && !RST[s.stk.rst])) err(c, i, s, 'stk 寫法錯');
    for (const v of s.vs || []) { if (!TRAITS[v]) err(c, i, s, '沒有特質「' + v + '」'); else (subs.get(c) || subs.set(c, new Set()).get(c)).add(v); }
    const W = skWorth(s), info = Object.keys(E).length === 1 && E.info, [lo, hi] = s.a ? ACT(W.f).map(x => x * (s.c || 1)) : PAS; if (!info && !E.sync && (W.v < lo || W.v > hi)) err(c, i, s, `強度 ${W.v.toFixed(2)} 不在 ${lo.toFixed(2)}～${hi.toFixed(2)}（條件成立 ${(W.f * 100).toFixed(0)}%）`);
    if (V) console.log(`${c}-${i + 1} ${s.a ? '主' : '被'} ${s.br} ${s.n}｜${s.s}｜${skDesc(s, 1)}（${W.v.toFixed(2)}，${(W.f * 100).toFixed(0)}%）`); });
  if (!skip) { const m = Object.keys(TRAITS).filter(t => !(subs.get(c) || new Set()).has(t)); if (m.length) { bad++; console.log(`✗ ${c}：沒有剋「${m.map(t => t + ' ' + TRAITS[t].name).join('、')}」的招（vs）`); } } }
console.log(bad ? `有 ${bad} 個問題` : '✓ 沒有問題'); process.exit(bad ? 1 : 0);
