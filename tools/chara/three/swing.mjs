// 頭髮、衣服的擺動設定：從調好的模型抽出來存成 <角色資料夾>/swing.json，轉檔（export_vrm.mjs）會自動套用
//   node tools/chara/three/swing.mjs <調好的.vrm.wasm> <角色資料夾>          抽出來
//   node tools/chara/three/swing.mjs --check <模型.vrm.wasm> <角色資料夾>    看模型有沒有套到
import fs from 'node:fs'; import path from 'node:path';
const read = f => { const b = fs.readFileSync(f), n = b.readUInt32LE(12); return JSON.parse(b.subarray(20, 20 + n)); };
const KEYS = ['hitRadius', 'stiffness', 'gravityPower', 'dragForce'], r5 = v => +v.toFixed(5);
export function takeSwing(file) { const j = read(file), e = j.extensions.VRMC_springBone, chains = {};
  for (const s of e.springs) chains[s.name] = { limit: s.extras && s.extras.limit, ...(s.extras && s.extras.push ? { push: s.extras.push } : {}), hit: !!s.colliderGroups, j: s.joints.map(q => KEYS.map(k => r5(q[k]))) };
  return { from: path.basename(file), chains, colliders: (e.colliders || []).map(c => ({ bone: j.nodes[c.node].name, shape: JSON.parse(JSON.stringify(c.shape, (k, v) => typeof v === 'number' ? r5(v) : v)) })) }; }
// 名字一樣的直接用；沒有的（新加的髮束）找同類的（去掉數字）；節數不同就照比例取
export function putSwing(S, springs) { const kind = n => n.replace(/\d+.*$/, ''), miss = [];
  for (const s of springs) { const c = S.chains[s.name] || Object.entries(S.chains).filter(([n]) => kind(n) === kind(s.name)).map(q => q[1])[0]; if (!c) { miss.push(s.name); continue; }
    if (c.limit !== undefined) s.extras = { ...s.extras, limit: c.limit }; if (c.push) s.extras = { ...s.extras, push: c.push }; if (c.hit) s.colliderGroups = [0]; else delete s.colliderGroups;
    s.joints.forEach((q, i, L) => { const x = i / (L.length - 1) * (c.j.length - 1), a = Math.floor(x), b = Math.min(c.j.length - 1, a + 1), u = x - a; KEYS.forEach((k, n) => { q[k] = c.j[a][n] * (1 - u) + c.j[b][n] * u; }); }); }
  return miss; }
if (process.argv[1] && path.resolve(process.argv[1]).endsWith('swing.mjs')) { const A = process.argv.slice(2);
  if (A[0] === '--check') { const S = JSON.parse(fs.readFileSync(path.join(A[2], 'swing.json'))), N = takeSwing(A[1]), no = Object.entries(N.chains).filter(([, c]) => c.limit === undefined).map(q => q[0]), diff = Object.entries(N.chains).filter(([n, c]) => S.chains[n] && (S.chains[n].limit !== c.limit || S.chains[n].push !== c.push)).map(q => q[0]);
    console.log(path.basename(A[1]), '沒有上限', no.length, '上限不同', diff.length, '碰撞', N.colliders.length + '/' + S.colliders.length); process.exitCode = no.length || diff.length || N.colliders.length !== S.colliders.length ? 1 : 0; }
  else { const S = takeSwing(A[0]); fs.writeFileSync(path.join(A[1], 'swing.json'), JSON.stringify(S)); console.log(A[1], Object.keys(S.chains).length, '條', S.colliders.length, '個碰撞'); } }
