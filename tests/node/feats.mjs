// 場上解鎖（sim/feats）：每個位置一場解鎖幾次、用了之後那一分的得分率（跟平常比）、狀態有沒有殘留（無畫面，全電腦對打）
//   node tests/node/feats.mjs [--n 幾場] [--diff hard]
import { createSim, reseed } from './headless.mjs';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const N = +arg('--n', 16), diff = arg('--diff', 'hard');
const sim = await createSim({ seed: 7 }); const { W } = sim;
const IDS = ['sky', 'dump', 'link', 'brk', 'edge', 'press'], MK = ['lock', 'seen'], NAME = { sky: '天花板發球', dump: '二次進攻', link: '超快攻連動', brk: '破牆', edge: '死角', press: '壓迫', lock: '鎖死', seen: '看穿' };
const T = { earn: {}, role: {}, use: {}, mark: {}, srv: [0, 0], atk: [0, 0], pts: 0, bad: 0 };
for (const k of IDS) { T.earn[k] = 0; T.use[k] = [0, 0]; } for (const k of MK) T.mark[k] = 0;
for (let i = 0; i < N; i++) { reseed(900 + i); sim.newMatch({ diff });
  let last = 0, r = null; const had = new Map(), mk = new Map();
  const begin = () => { r = { srvT: -1, sky: false, used: {}, atkT: new Set(), sc: [...W.score] }; }; begin();
  for (let f = 0; f < 60 * 60 * 30 && sim.step(); f++) { const B = W.ball, tot = W.score[0] + W.score[1];
    if (tot !== last) { T.pts++; const won = t => W.score[t] > r.sc[t];
      if (r.srvT >= 0 && !r.sky) { T.srv[1]++; if (won(r.srvT)) T.srv[0]++; }
      for (const k in r.used) { T.use[k][1]++; if (won(r.used[k])) T.use[k][0]++; }
      if (!Object.keys(r.used).some(k => k !== 'sky')) for (const t of r.atkT) { T.atk[1]++; if (won(t)) T.atk[0]++; }
      last = tot; begin(); }
    for (const p of W.players) { if (!p.ft) { T.bad++; continue; }
      for (const k of IDS) { const h = !!p.ft.has[k], was = had.get(p.id + k); if (h && !was) { T.earn[k]++; T.role[k + '/' + p.role] = (T.role[k + '/' + p.role] || 0) + 1; } if (!h && was) r.used[k] = p.team; had.set(p.id + k, h); }
      for (const k of MK) { const h = !!p[k], was = mk.get(p.id + k); if (h && !was) T.mark[k]++; mk.set(p.id + k, h); } }
    if (W.state === 'play' && r.srvT < 0 && B.serve && B.lastP) { r.srvT = B.lastP.team; r.sky = B.srvKind === 'sky'; }
    if (B.atk && B.attacker) r.atkT.add(B.attacker.team); } }
const pc = a => a[1] ? Math.round(a[0] * 100 / a[1]) + '%（' + a[1] + ' 次）' : '—';
console.log(`${N} 場（${diff}），共 ${T.pts} 分`);
console.log('每場解鎖次數：' + IDS.map(k => `${NAME[k]} ${(T.earn[k] / N).toFixed(1)}`).join('　') + '　' + MK.map(k => `${NAME[k]} ${(T.mark[k] / N).toFixed(1)}`).join('　'));
console.log('哪個位置拿到：' + Object.entries(T.role).map(([k, v]) => `${k} ${v}`).join('　'));
console.log(`對照：一般發球，發球方那一分得分率 ${pc(T.srv)}　沒用到解鎖、有進攻的隊伍得分率 ${pc(T.atk)}`);
for (const k of IDS) console.log(`${NAME[k]}：用的那一隊那一分得分率 ${pc(T.use[k])}`);
console.log(T.bad ? '✘ 有球員沒有解鎖狀態' : '✔ 每位球員都有解鎖狀態'); process.exit(T.bad ? 1 : 0);
