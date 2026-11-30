// 場上解鎖（sim/feats）：一場解鎖幾次、用了之後那一球的得分率（跟平常比）、狀態有沒有殘留（無畫面，全電腦對打）
//   node tests/node/feats.mjs [--n 幾場] [--diff hard]
import { createSim, reseed } from './headless.mjs';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const N = +arg('--n', 16), diff = arg('--diff', 'hard');
const sim = await createSim({ seed: 7 }); const { W } = sim;
const T = { earn: { sky: 0, link: 0 }, lock: 0, sky: [0, 0], srv: [0, 0], link: [0, 0], atk: [0, 0], lockEnd: { weak: 0, tip: 0, time: 0 }, pts: 0, bad: 0, prog: { pass: 0, set: 0, blk: 0 } };
for (let i = 0; i < N; i++) { reseed(900 + i); sim.newMatch({ diff });
  let last = 0, r = null; const had = new Map(), locked = new Map();
  const begin = () => { r = { srvT: -1, sky: false, link: -1, atkT: new Set() }; }; begin();
  for (let f = 0; f < 60 * 60 * 30 && sim.step(); f++) { const B = W.ball, tot = W.score[0] + W.score[1];
    for (const p of W.players) { if (!p.ft) { T.bad++; continue; } for (const k of ['sky', 'link']) { const h = !!p.ft.has[k], was = had.get(p.id + k); if (h && !was) T.earn[k]++; had.set(p.id + k, h); }
      const L = !!p.lock, wasL = locked.get(p.id); if (L && !wasL) T.lock++; if (!L && wasL) { const m = W.time - (p._lt || 0); T.lockEnd[p.lock === null && W.state !== 'point' ? (B.tip && B.lastP === p ? 'tip' : 'weak') : 'time']++; } locked.set(p.id, L); }
    if (W.state === 'play' && r.srvT < 0 && B.serve && B.lastP) { r.srvT = B.lastP.team; r.sky = B.srvKind === 'sky'; }
    if (B.linkT && B.linkT === W.time && B.attacker) r.link = B.attacker.team;
    if (B.atk && B.attacker) r.atkT.add(B.attacker.team);
    if (tot !== last) { const w = W.score[0] + W.score[1] > last ? (W.lastW ?? null) : null; const win = [0, 1].find(t => W.score[t] > (r.s0 ? r.s0[t] : 0));
      T.pts++; if (r.srvT >= 0) { const a = r.sky ? T.sky : T.srv; a[1]++; if (W.score[r.srvT] > r.sc[r.srvT]) a[0]++; }
      if (r.link >= 0) { T.link[1]++; if (W.score[r.link] > r.sc[r.link]) T.link[0]++; } else for (const t of r.atkT) { T.atk[1]++; if (W.score[t] > r.sc[t]) T.atk[0]++; }
      last = tot; begin(); }
    if (!r.sc) r.sc = [...W.score]; }
  for (const p of W.players) { T.prog.pass += p.ft.c.sky | 0; T.prog.set += p.ft.c.link | 0; T.prog.blk += p.ft.c.lock | 0; } }
const pc = a => a[1] ? Math.round(a[0] * 100 / a[1]) + '%' : '—';
console.log(`${N} 場（${diff}），共 ${T.pts} 分`);
console.log(`解鎖：天花板發球 ${(T.earn.sky / N).toFixed(1)} 次／場　超快攻連動 ${(T.earn.link / N).toFixed(1)} 次／場　鎖死 ${(T.lock / N).toFixed(1)} 次／場`);
console.log(`天花板發球：發球方那一分的得分率 ${pc(T.sky)}（${T.sky[1]} 球）　其他發球 ${pc(T.srv)}（${T.srv[1]} 球）`);
console.log(`超快攻連動：進攻方那一分的得分率 ${pc(T.link)}（${T.link[1]} 球）　其他有進攻的分 ${pc(T.atk)}（${T.atk[1]} 次）`);
console.log(`鎖死怎麼結束：扣球被削弱 ${T.lockEnd.weak}　吊球解開 ${T.lockEnd.tip}　過幾分自己解開 ${T.lockEnd.time}`);
console.log(T.bad ? '✘ 有球員沒有解鎖狀態' : '✔ 每位球員都有解鎖狀態'); process.exit(T.bad ? 1 : 0);
