// 場上解鎖・達成率：每張卡片被抽到的那一場，有幾成的場次至少達成一次、第一次達成在比賽的哪個階段、拿到的東西有沒有用掉（無畫面，全電腦對打）
//   2026-12-01 使用者：「有些條件其實很難達成，像是天花板發球，我可能在我發球前一次都達成不了，然後我整場只發一次球，他的條件還是要我發球破壞一傳」
//   node tests/node/feats-reach.mjs [--n 幾場] [--win 15|25] [--team 4|6] [--diff hard]
import { createSim, reseed } from './headless.mjs';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const N = +arg('--n', 120), win = +arg('--win', 25), teamSize = +arg('--team', 4), diff = arg('--diff', 'hard');
const sim = await createSim({ seed: 7, teamSize }); const { W } = sim;
const { FEAT } = await sim.imp('data/feats.js');
const C = {}, SV = { turns: [], serves: [] }, G = {}; let pts = 0;
for (let i = 0; i < N; i++) {
  reseed(4000 + i); sim.newMatch({ diff, win, teamSize });
  const P = new Map(); for (const p of W.players) { P.set(p.id, { turns: 0, serves: 0 }); for (const e of p.ft.list) { e._first = -1; e._has = 0; e._got = 0; e._used = 0; } }
  let lastState = '', lastSrv = null, lastTot = -1;
  for (let f = 0; f < 60 * 60 * 40 && sim.step(); f++) {
    const tot = W.score[0] + W.score[1];
    if (W.state === 'play' && lastState === 'serve' && W.server) { const s = P.get(W.server.id); s.serves++; if (lastSrv !== W.server.id) { s.turns++; lastSrv = W.server.id; } }
    if (tot !== lastTot) { lastTot = tot; }
    lastState = W.state;
    for (const p of W.players) for (const e of p.ft.list) { if ((e.done | 0) > 0 && e._first < 0) e._first = tot; const h = p.ft.has[e.id] | 0; if (h > e._has) e._got++; if (h < e._has) e._used++; e._has = h; }
  }
  const end = W.score[0] + W.score[1]; pts += end;
  for (const p of W.players) { const s = P.get(p.id); SV.turns.push(s.turns); SV.serves.push(s.serves);
    for (const e of p.ft.list) { const c = C[e.card] = C[e.card] || { name: e.name, tier: e.tier, ev: e.ev, need: e.need, give: e.id, n: 0, ok: 0, at: 0, done: 0 }; c.n++; c.done += e.done | 0; if (e._first >= 0) { c.ok++; c.at += e._first / end; }
      const F = FEAT[e.id]; if (!F.mark && !F.dmark && !F.now && !F.keep) { const g = G[e.id] = G[e.id] || { got: 0, used: 0 }; g.got += e._got; g.used += e._used; } } }
}
const avg = a => a.reduce((x, y) => x + y, 0) / a.length, pc = (a, b) => b ? Math.round(a * 100 / b) + '%' : '—';
const hist = a => { const h = {}; for (const v of a) h[v] = (h[v] || 0) + 1; return Object.keys(h).sort((x, y) => x - y).map(k => `${k} 次 ${pc(h[k], a.length)}`).join('　'); };
console.log(`${teamSize} 人制　打到 ${win} 分　${N} 場（${diff}），平均每場 ${(pts / N).toFixed(0)} 分`);
console.log(`每人每場發球：平均 ${avg(SV.serves).toFixed(1)} 球、輪到 ${avg(SV.turns).toFixed(1)} 次`); console.log('  輪到發球的次數分布：' + hist(SV.turns));
console.log('卡片（抽到的場次 → 至少達成一次的比例｜第一次達成時比賽打了幾成｜平均達成幾次）');
for (const t of [1, 2, 3]) { console.log(' ' + '弱中強'[t - 1] + '：'); for (const [id, c] of Object.entries(C).filter(x => x[1].tier === t).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n))
  console.log(`   ${pc(c.ok, c.n).padStart(4)}　${c.name}（${c.ev}×${c.need}→${FEAT[c.give].name}）　抽到 ${c.n}｜${c.ok ? Math.round(c.at / c.ok * 100) + '%' : '—'}｜${(c.done / c.n).toFixed(1)}`); }
console.log('拿到之後有沒有用掉：' + Object.entries(G).map(([k, g]) => `${FEAT[k].name} ${pc(g.used, g.got)}（${g.got}）`).join('　'));
