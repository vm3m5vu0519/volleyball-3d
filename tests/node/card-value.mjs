// 每張技能卡值多少：整隊 4 個人都帶同一張卡，跟「只帶強力扣球、沒有被動」的同一隊比，量得分率差多少（百分點）
//   用法：node --no-warnings tests/node/card-value.mjs [每張幾分=3000] [幾個同時跑=6]   ；結果 out/card-value.json
//   只量電腦會用的卡（noAI 的隊長技能、給玩家看資訊的卡不能這樣量）。誤差約 ±1.8 個百分點（3000 分）
import fs from 'node:fs'; import { execFile } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { createSim } from './headless.mjs';
const ME = fileURLToPath(import.meta.url), a = process.argv.slice(2);
if (a[0] === '--one') { const id = a[1], N = +a[2], seed = +a[3], sim = await createSim({ seed, diff: 'normal' }), { W } = sim, { TS } = await sim.imp('model/loadout.js'), c = TS[id];
  let w = 0, l = 0, s0 = 0, s1 = 0; const set = () => W.players.forEach(p => { p.tree = p.team ? { power: 3 } : id === 'none' ? {} : id === 'base' ? { power: 3 } : c.act ? { [id]: c.max } : { power: 3, [id]: c.max }; p.eq = id === 'none' && !p.team ? '' : p.team || id === 'base' || !c.act ? 'power' : id; p.eq2 = ''; });
  while (w + l < N) { sim.newMatch(); set(); s0 = s1 = 0; for (let i = 0; i < 4e6; i++) { const go = sim.step(); if (W.score[0] > s0) { w++; s0 = W.score[0]; } if (W.score[1] > s1) { l++; s1 = W.score[1]; } if (!go) break; } }
  console.log(JSON.stringify({ id, w, l })); process.exit(0); }
const N = +a[0] || 3000, K = +a[1] || 6, sim = await createSim({}), { TSK } = await sim.imp('data/skilltree.js');
const ids = a[2] ? ['base', 'base', 'base', ...a[2].split(',')] : ['base', 'base', 'base', 'base', ...TSK.filter(s => !s.noAI && !['c_read', 'c_setread', 'c_lefty', 's_scout'].includes(s.id)).map(s => s.id), ...TSK.filter(s => s.noAI && !s.act && s.id !== 's_scout').map(s => s.id)], R = []; let i = 0;
await Promise.all(Array.from({ length: K }, async () => { while (i < ids.length) { const n = i++, id = ids[n]; await new Promise(f => execFile(process.execPath, ['--no-warnings', ME, '--one', id, N, 100 + n * 17], { maxBuffer: 1e8 }, (e, o) => { try { R.push(JSON.parse(o.trim().split('\n').pop())); } catch { R.push({ id, err: String(e).slice(0, 200) }); } f(); })); } }));
const B = R.filter(r => r.id === 'base'), bw = B.reduce((n, r) => n + r.w, 0) / B.reduce((n, r) => n + r.w + r.l, 0); console.log('基準得分率', (bw * 100).toFixed(1) + '%', B.map(r => (r.w / (r.w + r.l) * 100).toFixed(1)).join(' '));
const L = R.filter(r => r.id !== 'base').map(r => ({ id: r.id, name: (TSK.find(s => s.id === r.id) || { name: '都不帶' }).name, act: !!(TSK.find(s => s.id === r.id) || {}).act, d: r.err ? null : (r.w / (r.w + r.l) - bw) * 100, err: r.err })).sort((x, y) => y.d - x.d);
for (const r of L) console.log((r.err ? '錯誤 ' + r.err : (r.d >= 0 ? '+' : '') + r.d.toFixed(1)).padStart(6), r.act ? '主動' : '被動', r.name, r.id); fs.writeFileSync('out/card-value.json', JSON.stringify(L, null, 1)); process.exit(0);
