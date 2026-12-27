// 每位角色的三套技能組合值多少：同一位角色「帶這一套」跟「什麼都不帶」比，我方得分率差多少（百分點）；其他人都不帶
//   用法：node --no-warnings tests/node/card-value.mjs [每套幾分=2400] [幾個同時跑=4] [角色,角色…]；結果 out/card-value.json
//   加 --skill：改成一招一招量（只帶那一招；很久，建議指定角色）
import fs from 'node:fs'; import { execFile } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { createSim } from './headless.mjs';
const ME = fileURLToPath(import.meta.url), a = process.argv.slice(2);
if (a[0] === '--one') { const [, id, n, sd] = a, N = +n, sim = await createSim({ seed: +sd, diff: 'normal' }), { W } = sim, { TS } = await sim.imp('model/loadout.js'), { kitLo, loIds, findChar } = await sim.imp('model/profile.js'), { jumpHeight } = await sim.imp('model/mechanics.js');
  const [ch, k] = id.split(':'), role = { o: ch.startsWith('oh') ? 'oh' : 'op', m: 'mb', s: 'set' }[ch[0]], ids = k === 'none' ? [] : /^\d$/.test(k) ? loIds(kitLo(ch, +k)) : [k];
  let w = 0, l = 0; const set = () => W.players.forEach(p => { p.human = false; p.tree = {}; p.eq = p.eq2 = ''; if (p.role === role && !p.team) { p.ch = findChar(ch); p.st = { ...p.ch.st }; p.jumpH = jumpHeight(p.st); for (const i of ids) p.tree[i] = 1; const A = ids.filter(i => TS[i].act); p.eq = A[0] || ''; p.eq2 = A[1] || ''; } });
  while (w + l < N) { sim.newMatch(); set(); let s0 = 0, s1 = 0; for (let i = 0; i < 4e6; i++) { const go = sim.step(); if (W.score[0] > s0) { w++; s0 = W.score[0]; } if (W.score[1] > s1) { l++; s1 = W.score[1]; } if (!go) break; } }
  console.log(JSON.stringify({ id, w, l })); process.exit(0); }
const per = a.includes('--skill'), A = a.filter(x => x !== '--skill'), N = +A[0] || 2400, K = +A[1] || 4, sim = await createSim({}), { SKC } = await sim.imp('data/skilltree.js'), { SKSETS } = await sim.imp('data/skills/index.js');
const chs = A[2] ? A[2].split(',') : Object.keys(SKC), ids = chs.flatMap(c => [c + ':none', ...(per ? SKC[c].filter(s => !s.noAI).map(s => c + ':' + s.id) : ['0', '1', '2'].map(k => c + ':' + k))]), R = {}; let i = 0;
await Promise.all(Array.from({ length: K }, async () => { while (i < ids.length) { const id = ids[i++]; await new Promise(f => execFile(process.execPath, ['--no-warnings', ME, '--one', id, N, 100], { maxBuffer: 1e8 }, (e, o) => { try { const r = JSON.parse(o.trim().split('\n').pop()); R[id] = r.w / (r.w + r.l) * 100; } catch { R[id] = null; console.log('錯誤', id, String(e).slice(0, 300)); } f(); })); } }));
const L = []; for (const id of ids) { const [c, k] = id.split(':'); if (k === 'none') continue; L.push({ id, name: per ? SKC[c].find(s => s.id === k).name : SKSETS[c].kits[+k].n, d: +(R[id] - R[c + ':none']).toFixed(1) }); }
for (const r of [...L].sort((x, y) => y.d - x.d)) console.log(((r.d >= 0 ? '+' : '') + r.d).padStart(6), r.id, r.name); fs.writeFileSync('out/card-value.json', JSON.stringify(L, null, 1)); process.exit(0);
