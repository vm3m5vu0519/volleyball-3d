// 「好玩程度」量尺：真人（用照使用者打法寫的腳本 bots/mimic.mjs 代替）打電腦，量這些：
//   來回：每一分碰幾次球、球過網幾次、長來回的比例
//   比分：真人勝率、分差、領先換手幾次、最長連續失分
//   電腦出招多樣性：扣球和發球的落點、種類分得多散（熵，越大越多變）；「能被猜中的比例」（照攻手位置和舉球種類猜落點，猜中越少越難讀）
//   分數怎麼來的：真人自己打下來的、電腦自己失誤送的
// 2026-12-04 使用者：「真人打電腦隨便打…電腦很難感受到好玩跟刺激還有每球都不一樣的感覺」→ 要訓練「好玩的電腦」，先有一把尺，每一版都用同一把量。
//   node tests/node/fun-metrics.mjs [--n 場數] [--diff normal] [--learn 0~3] [--policy 訓練好的網路.json] [--json 輸出檔]
import fs from 'node:fs';
import { reseed } from './headless.mjs';
import { mimicEnv } from './mimic-play.mjs';
import { makeMimic, MIMIC_P } from './bots/mimic.mjs';
import { installPolicy } from './rl/runtime.mjs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const N = +opt('--n', 10), DIFF = opt('--diff', 'normal'), LEARN = +opt('--learn', 0), JSONOUT = opt('--json', null), TEAM = +opt('--team', 4);
const best = fs.existsSync('out/recordings/mimic-best.json') ? JSON.parse(fs.readFileSync('out/recordings/mimic-best.json', 'utf8')).params : {};
const P = { ...MIMIC_P, ...best };
const env = await mimicEnv(TEAM), { sim, G, newGame, lineup } = env, { W, S, MATCH, HOOKS } = sim;
const POLF = opt('--policy', null), POL = POLF ? installPolicy(G, (await sim.imp('sim/ai/policy.js')).POLICY, JSON.parse(fs.readFileSync(POLF, 'utf8'))) : null;
const cell = (d, z) => (d < 3 ? 0 : d < 6 ? 1 : 2) * 3 + (z < -1.5 ? 0 : z > 1.5 ? 2 : 1);
const H = a => { const n = a.length; if (!n) return NaN; const c = {}; for (const x of a) c[x] = (c[x] || 0) + 1; return -Object.values(c).reduce((s, v) => s + v / n * Math.log2(v / n), 0); };
const R = { rallies: [], aiAtk: [], aiSrv: [], why: { 真人得: {}, 電腦得: {} }, matches: [] };
const origPoint = HOOKS.point;
let rally = null, ME = 0;
HOOKS.point = (w, why) => { if (W.state === 'play' && rally) { rally.win = w === ME ? 1 : 0; rally.why = String(why || '落地').replace(/[A-Za-z0-9一-鿿]+(隊|方)?/, s => s).slice(0, 10); const k = rally.win ? '真人得' : '電腦得'; R.why[k][rally.why] = (R.why[k][rally.why] || 0) + 1; R.rallies.push(rally); rally = null; } return origPoint(w, why); };
for (let m = 0; m < N; m++) {
  reseed(900 + m); MATCH.mode = 'free'; S.diff = DIFF; S.win = 25; S.team = TEAM; S.learnAI = LEARN; lineup.prep.side = 0; lineup.prep.role = 'oh'; MATCH.noProf = false; newGame();
  ME = W.ME; if (POL) POL.reset(); const MB = makeMimic(G, P); let lastSer = -1, lastSide = 0, pend = null, lead = 0, changes = 0, run = 0, maxRun = 0, lastSc = '';
  for (let f = 0; f < 60 * 60 * 30; f++) {
    MB.think(); if (!sim.step() || W.state === 'over') break;
    const B = W.ball; if (!B) continue;
    if (W.state === 'play' && !rally) { rally = { touches: 0, cross: 0, aiAtk: 0 }; lastSide = Math.sign(B.x); }
    if (rally && W.state === 'play') { const sd = Math.sign(B.x); if (sd && sd !== lastSide) { rally.cross++; lastSide = sd; } if (B.serial !== lastSer) { lastSer = B.serial; if (B.lastP) rally.touches++;
        const p = B.lastP;
        if (p && p.team !== ME && (B.atk || B.tip) && !B.serve) { rally.aiAtk++; pend = { kind: 'atk', role: p.role, set: (B.setInfo && B.setInfo.type) || (B.touches === 1 ? 'dump' : 'free'), side: Math.sign(p.z * (p.team ? -1 : 1)) || 1, tip: B.tip ? 1 : 0, heavy: B.heavy ? 1 : 0, ser: B.serial }; }
        else if (p && p.team !== ME && B.serve) pend = { kind: 'srv', tag: B.serveTag || '一般', srvKind: B.srvKind, ser: B.serial };
        else if (pend && pend.ser !== B.serial) { pend.cell = cell(Math.abs(B.x), B.z * (ME ? -1 : 1)); (pend.kind === 'atk' ? R.aiAtk : R.aiSrv).push(pend); pend = null; } } }
    if (pend && W.state !== 'play') { const b = W.lastLand || B; pend.cell = cell(Math.abs(b.x), b.z * (ME ? -1 : 1)); (pend.kind === 'atk' ? R.aiAtk : R.aiSrv).push(pend); pend = null; }
    const sc = W.score.join(':'); if (sc !== lastSc) { lastSc = sc; const d = W.score[ME] - W.score[1 - ME], nl = Math.sign(d); if (nl && lead && nl !== lead) changes++; if (nl) lead = nl;
      const won = R.rallies.length && R.rallies[R.rallies.length - 1].win; run = won ? 0 : run + 1; maxRun = Math.max(maxRun, run); }
  }
  R.matches.push({ me: W.score[ME], ai: W.score[1 - ME], changes, maxRun });
  process.stdout.write(`第 ${m + 1} 場 ${W.score[ME]}:${W.score[1 - ME]}　`);
}
HOOKS.point = origPoint;
const avg = a => a.reduce((x, y) => x + y, 0) / a.length, pc = x => Math.round(x * 100) + '%', f2 = v => Number.isFinite(v) ? v.toFixed(2) : '—';
// 能被猜中：用一半的資料記「攻手位置＋舉球種類＋左右」最常打的那一格，猜另一半
const predict = (rows, key) => { const tr = rows.filter((_, i) => i % 2 === 0), te = rows.filter((_, i) => i % 2 === 1), M = {};
  for (const r of tr) { const k = key(r); (M[k] = M[k] || {})[r.cell] = (M[k][r.cell] || 0) + 1; }
  let hit = 0, n = 0; for (const r of te) { const t = M[key(r)]; if (!t) continue; n++; const best = +Object.entries(t).sort((a, b) => b[1] - a[1])[0][0]; if (best === r.cell) hit++; } return n ? hit / n : NaN; };
const RA = R.rallies, A = R.aiAtk, SV = R.aiSrv;
const out = {
  diff: DIFF, learn: LEARN, n: N, points: RA.length,
  humanWin: R.matches.filter(x => x.me > x.ai).length / N, margin: avg(R.matches.map(x => x.me - x.ai)), leadChanges: avg(R.matches.map(x => x.changes)), maxLoseRun: avg(R.matches.map(x => x.maxRun)),
  touches: avg(RA.map(r => r.touches)), crosses: avg(RA.map(r => r.cross)), longRally: RA.filter(r => r.cross >= 4).length / RA.length, oneShot: RA.filter(r => r.cross <= 1).length / RA.length,
  atkCellH: H(A.map(r => r.cell)), atkTip: A.length ? avg(A.map(r => r.tip)) : NaN, atkGuess: predict(A, r => r.role + r.set + r.side), srvCellH: H(SV.map(r => r.cell)), srvTagH: H(SV.map(r => r.tag)), srvGuess: predict(SV, r => 'x'),
  aiErrShare: (() => { const w = R.why.真人得, tot = Object.values(w).reduce((a, b) => a + b, 0); const err = Object.entries(w).filter(([k]) => /出界|掛網|觸網|犯規|發球失誤|四次|連擊/.test(k)).reduce((a, [, v]) => a + v, 0); return tot ? err / tot : NaN; })(),
  why: R.why };
console.log(`\n\n「好玩程度」量尺　對手 ${DIFF}${LEARN ? '　電腦學我的打法 ' + LEARN : ''}${POLF ? '　學出來的決策 ' + POLF : ''}　${N} 場 ${out.points} 分`);
console.log(`比分：真人勝 ${pc(out.humanWin)}　平均分差 ${f2(out.margin)}　每場領先換手 ${f2(out.leadChanges)} 次　真人最長連續失分 ${f2(out.maxLoseRun)}`);
console.log(`來回：每分碰球 ${f2(out.touches)} 次、過網 ${f2(out.crosses)} 次；一兩下就結束 ${pc(out.oneShot)}、長來回（過網 4 次以上）${pc(out.longRally)}`);
console.log(`電腦扣球 ${A.length} 次：落點分散 ${f2(out.atkCellH)}（9 格最多 3.17）、吊球 ${pc(out.atkTip)}、照位置和球種能猜中落點 ${pc(out.atkGuess)}`);
console.log(`電腦發球 ${SV.length} 次：落點分散 ${f2(out.srvCellH)}、策略分散 ${f2(out.srvTagH)}、猜中落點 ${pc(out.srvGuess)}`);
console.log(`真人得分裡電腦自己失誤送的 ${pc(out.aiErrShare)}`);
for (const k of ['真人得', '電腦得']) console.log(`  ${k}：` + Object.entries(out.why[k]).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([a, b]) => `${a} ${b}`).join('、'));
if (JSONOUT) { fs.writeFileSync(JSONOUT, JSON.stringify(out, null, 1)); console.log('寫出 ' + JSONOUT); }
