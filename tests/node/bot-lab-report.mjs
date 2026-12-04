// bot-lab.mjs 的結果整理：發球／扣球各種打法的直接得分率
import fs from 'node:fs';
const R = fs.readFileSync(process.argv[2] || 'out/rl/lab.jsonl', 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
const tab = (rows, key, good, title) => { const g = {}; for (const r of rows) { const k = key(r); if (k === null) continue; (g[k] = g[k] || []).push(r); }
  console.log('\n' + title); for (const k of Object.keys(g).sort()) { const a = g[k]; console.log(`  ${k.padEnd(26)} ${String(a.length).padStart(5)} 球　好 ${Math.round(a.filter(good).length / a.length * 100)}%　壞 ${Math.round(a.filter(r => r.res === 'err' || r.res === 'lose').length / a.length * 100)}%`); } };
const S = R.filter(r => r.k === 'srv'), A = R.filter(r => r.k === 'atk'), ace = r => r.res === 'kill', bd = (v, e) => { for (let i = 0; i < e.length; i++) if (v < e[i]) return i; return e.length; };
tab(S, r => r.kind, ace, '發球：種類（好＝直接得分，壞＝失誤或這一分輸掉）');
tab(S, r => r.kind + ' 深' + ['<3', '3-5', '5-7', '7-8', '8+'][bd(r.d, [3, 5, 7, 8])], ace, '發球：種類 × 深度');
tab(S, r => r.kind + ' 邊' + ['中', '中偏', '邊', '貼線'][bd(Math.abs(r.z), [1.2, 2.6, 3.7])], ace, '發球：種類 × 左右');
tab(S.filter(r => r.kind === 'jf' || r.kind === 'jump'), r => r.kind + ' q' + bd(r.q, [.5, .8, .95]), ace, '發球：擊球品質');
tab(A, r => (r.tip ? '吊' : r.spin ? '旋' : '扣'), ace, '扣球：種類');
tab(A, r => (r.tip ? '吊' : '扣') + ' 深' + ['<2', '2-3', '3-5', '5-7', '7+'][bd(r.d, [2, 3, 5, 7])], ace, '扣球：種類 × 深度');
tab(A, r => (r.tip ? '吊' : '扣') + ' 邊' + ['中', '中偏', '邊', '貼線'][bd(Math.abs(r.z), [1.2, 2.6, 3.7])], ace, '扣球：種類 × 左右');
tab(A.filter(r => !r.tip), r => '離最近的人 ' + ['<1', '1-2', '2-3', '3-4', '4+'][bd(Math.min(...r.opp.filter(o => o[3] < .3).map(o => Math.hypot(o[0] - r.d, o[1] - r.z)), 9), [1, 2, 3, 4])], ace, '扣球：瞄的點離最近的對手');
tab(A.filter(r => !r.tip), r => '擊球離網 ' + ['<1', '1-2', '2-3', '3+'][bd(r.hx, [1, 2, 3])], ace, '扣球：在哪裡打');
tab(A.filter(r => !r.tip), r => '球速 ' + ['<14', '14-17', '17-20', '20-23', '23+'][bd(r.v, [14, 17, 20, 23])], ace, '扣球：球速');
tab(A.filter(r => !r.tip), r => '攔網人數 ' + r.opp.filter(o => o[3] > .3).length, ace, '扣球：對方跳起來幾個');
