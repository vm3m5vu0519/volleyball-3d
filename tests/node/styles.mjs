// 打法風格和球隊戰術有沒有真的改變電腦的行為：同樣的對戰，把藍隊全員設成某種打法／戰術，量球路和發球的分布
//   node tests/node/styles.mjs [--n 每種幾場]
import { createSim, reseed } from './headless.mjs';
const N = +(process.argv[process.argv.indexOf('--n') + 1] || 12);
const sim = await createSim({ seed: 5 }); const { W, imp } = sim;
const { PSTYLE } = await imp('data/playstyles.js');
function run(label, ps, tac) { const shot = {}, srv = {}, tag = {}; let n = 0, kills = 0, setTo = { oh: 0, mb: 0, op: 0 }, blkJ = 0, pts = [0, 0];
  for (let i = 0; i < N; i++) { reseed(900 + i); sim.newMatch({ diff: 'hard' }); for (const p of W.players) if (p.team === 1 && ps) p.ps = ps; if (tac) W.tac[1] = Object.assign({ off: 'bal', srv: 'bal', def: 'bal' }, tac);
    let lastSer = -1, lastSet = -1, lastSrv = -1;
    for (let f = 0; f < 60 * 60 * 30 && sim.step(); f++) { const b = W.ball; if (!b) continue;
      const H = b.setInfo && b.setInfo.hitter; if (H && H.team === 1 && b.touches === 2 && H.plan && H.y > 0 && b.serial !== lastSer) { lastSer = b.serial; const k = H.plan.k; shot[k] = (shot[k] || 0) + 1; n++; }
      if (b.lastTeam === 1 && b.setInfo && b.touches === 2 && b.serial !== lastSet) { lastSet = b.serial; const r = b.setInfo.hitter && b.setInfo.hitter.role; if (r in setTo) setTo[r]++; }
      if (b.serve && b.lastTeam === 1 && b.serial !== lastSrv) { lastSrv = b.serial; srv[b.srvKind] = (srv[b.srvKind] || 0) + 1; tag[b.serveTag || '一般'] = (tag[b.serveTag || '一般'] || 0) + 1; } }
    pts[0] += W.score[0]; pts[1] += W.score[1]; for (const p of W.players) if (p.team === 1) { kills += (p.ms && p.ms.kill) || 0; blkJ += (p.ms && p.ms.bj) || 0; } }
  const pc = o => { const s = Object.values(o).reduce((a, b) => a + b, 0) || 1; return Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + Math.round(v * 100 / s) + '%').join(' '); };
  console.log(`${label.padEnd(10, '　')} 球路[${pc(shot)}]\n${''.padEnd(10, '　')} 發球[${pc(srv)}] 落點[${pc(tag)}] 舉給[${pc(setTo)}] 攔網起跳 ${(blkJ / N).toFixed(0)}／場 比數 ${(pts[0] / N).toFixed(1)}:${(pts[1] / N).toFixed(1)}`); }
run('均衡', 'bal'); for (const k of Object.keys(PSTYLE)) if (k !== 'bal') run('打法 ' + PSTYLE[k].name, k);


run('戰術 守重扣', 'bal', { def: 'deep' }); run('戰術 防吊球', 'bal', { def: 'up' });
run('戰術 王牌', 'bal', { off: 'ace' }); run('戰術 快攻', 'bal', { off: 'quick' }); run('戰術 兩翼', 'bal', { off: 'wide' });
run('戰術 追人', 'bal', { srv: 'hunt' }); run('戰術 壓深', 'bal', { srv: 'deep' }); run('戰術 短球', 'bal', { srv: 'short' }); run('戰術 強攻發', 'bal', { srv: 'bomb' });
