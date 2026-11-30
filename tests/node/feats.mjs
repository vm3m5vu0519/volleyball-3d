// 場上解鎖（sim/feats）：每種球員抽到的條件一場達成幾次、每種解鎖一場幾次、用了之後那一分的得分率（跟平常比）、狀態有沒有殘留（無畫面，全電腦對打）
//   node tests/node/feats.mjs [--n 幾場] [--diff hard]
import { createSim, reseed } from './headless.mjs';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const N = +arg('--n', 16), diff = arg('--diff', 'hard');
const sim = await createSim({ seed: 7 }); const { W } = sim;
const IDS = ['sky', 'dump', 'link', 'brk', 'edge', 'press', 'fire', 'iron', 'awake'], MK = ['lock', 'seen', 'grudge', 'tool', 'hunt'], NAME = { sky: '天花板發球', dump: '二次進攻', link: '超快攻連動', brk: '破牆', edge: '死角', press: '壓迫', fire: '火力全開', iron: '鐵壁', lock: '鎖死', seen: '看穿', awake: '大絕覺醒', grudge: '彈開', tool: '破手', hunt: '盯上' };
const ENT = {}; // 每一個「球員類型／條件／次數／解鎖」：被抽到幾次、達成幾次
const T = { earn: {}, role: {}, use: {}, mark: {}, srv: [0, 0], atk: [0, 0], pts: 0, bad: 0 };
for (const k of IDS) { T.earn[k] = 0; T.use[k] = [0, 0]; } for (const k of MK) T.mark[k] = 0;
for (let i = 0; i < N; i++) { reseed(900 + i); sim.newMatch({ diff });
  let last = 0, r = null; const had = new Map(), mk = new Map();
  for (const p of W.players) { if (!p.ft || p.ft.list.length !== 3) T.bad++; for (const e of p.ft.list) { const k = `${p.ft.type} ${"弱中強"[e.tier - 1]}:${e.name}(${e.ev}×${e.need}→${e.id})`; e._k = k; e._p = 0; (ENT[k] = ENT[k] || [0, 0])[0]++; } }
  const begin = () => { r = { srvT: -1, sky: false, used: {}, atkT: new Set(), sc: [...W.score] }; }; begin();
  for (let f = 0; f < 60 * 60 * 30 && sim.step(); f++) { const B = W.ball, tot = W.score[0] + W.score[1];
    if (tot !== last) { T.pts++; const won = t => W.score[t] > r.sc[t];
      if (r.srvT >= 0 && !r.sky) { T.srv[1]++; if (won(r.srvT)) T.srv[0]++; }
      for (const k in r.used) { T.use[k][1]++; if (won(r.used[k])) T.use[k][0]++; }
      if (!Object.keys(r.used).some(k => k !== 'sky')) for (const t of r.atkT) { T.atk[1]++; if (won(t)) T.atk[0]++; }
      last = tot; begin(); }
    for (const p of W.players) { if (!p.ft) { T.bad++; continue; } for (const e of p.ft.list) { const d = e.done | 0; if (d > e._p) ENT[e._k][1] += d - e._p; e._p = d; }
      for (const k of IDS) { const h = !!p.ft.has[k], was = had.get(p.id + k); if (h && !was) { T.earn[k]++; T.role[k + '/' + p.role] = (T.role[k + '/' + p.role] || 0) + 1; } if (!h && was) r.used[k] = p.team; had.set(p.id + k, h); }
      for (const k of MK) { const h = !!p[k], was = mk.get(p.id + k); if (h && !was) T.mark[k]++; mk.set(p.id + k, h); } }
    if (W.state === 'play' && r.srvT < 0 && B.serve && B.lastP) { r.srvT = B.lastP.team; r.sky = B.srvKind === 'sky'; }
    if (B.atk && B.attacker) r.atkT.add(B.attacker.team); } }
const pc = a => a[1] ? Math.round(a[0] * 100 / a[1]) + '%（' + a[1] + ' 次）' : '—';
console.log(`${N} 場（${diff}），共 ${T.pts} 分`);
console.log('每場解鎖次數：' + IDS.map(k => `${NAME[k]} ${(T.earn[k] / N).toFixed(1)}`).join('　') + '　' + MK.map(k => `${NAME[k]} ${(T.mark[k] / N).toFixed(1)}`).join('　'));
console.log('哪個位置拿到：' + Object.entries(T.role).map(([k, v]) => `${k} ${v}`).join('　'));
{ const by = {}; for (const k in ENT) { const [ty, e] = k.split(' '); (by[ty] = by[ty] || []).push(`${e} ${(ENT[k][1] / ENT[k][0]).toFixed(1)}`); } console.log('每個條件被抽到的那一場平均達成幾次：'); for (const ty in by) console.log('  ' + ty + '：' + by[ty].join('　')); }
console.log(`對照：一般發球，發球方那一分得分率 ${pc(T.srv)}　沒用到解鎖、有進攻的隊伍得分率 ${pc(T.atk)}`);
for (const k of IDS) console.log(`${NAME[k]}：用的那一隊那一分得分率 ${pc(T.use[k])}`);
console.log(T.bad ? '✘ 有球員沒有解鎖狀態' : '✔ 每位球員都有解鎖狀態'); process.exit(T.bad ? 1 : 0);
