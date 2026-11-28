// 發球大招：每種發球的效果（一傳評分、低手舉、被震開）和鷹眼抵銷
// 用法：node --no-warnings tests/node/serve-ult.mjs [每種幾球=150]
import { createSim } from './headless.mjs';
const N = +process.argv[2] || 150, sim = await createSim({ seed: 21 }), { W } = sim, { SRV_ULT } = await sim.imp('data/skilltree.js');
const G = 'ABCD', pc = (a, b) => (a / Math.max(1, b) * 100).toFixed(0) + '%';
function run(kind, mode) { const R = { n: 0, g: {}, bump: 0, stun: 0, cancel: 0, far: 0 }; sim.newMatch(); let armed = false, last = -1;
  for (let i = 0; i < 3e6 && R.n < N; i++) { if (!sim.step()) { sim.newMatch(); continue; } const b = W.ball, s = W.server;
    if (W.state === 'serve' && s && !b.toss) { s.eq = 'ace'; s.sk = 0; s.skOn = mode === 'none' ? null : 'ace'; s.skS = mode === 'none' ? {} : { ace: 1 }; s.traits = kind === 'jump' ? ['server'] : kind === 'stand' ? [] : ['floater']; armed = true;   // 用特質逼出發球類型；之後照實際發出來的類型統計
      for (const p of W.players) if (p.team !== s.team) { p.skOn = mode === 'eye' ? 'eye' : null; p.skS = mode === 'eye' ? { eye: 1 } : {}; if (mode === 'eye') { p.eq = 'eye'; } } }
    if (!armed || W.state !== 'play' || b.serial === last) continue; last = b.serial;
    if (b.touches === 1 && b.passG && b.lastTeam !== s.team) { armed = false; if (b.srvKind !== kind) continue; R.n++; R.g[b.passG] = (R.g[b.passG] || 0) + 1; if (b.bumpSet) R.bump++; if (b.lastP.stun > .3) R.stun++; if (mode === 'eye' && !(b.lastP.skS && b.lastP.skS.eye)) R.cancel++; if (Math.abs(b.vz) > 0 && b.passG !== 'D') { } }
    else if (b.touches !== 0 || b.lastTeam !== s.team) armed = false; }
  return R; }
for (const kind of Object.keys(SRV_ULT)) { console.log(`\n${SRV_ULT[kind].name}（${kind}）`);
  for (const [mode, name] of [['none', '沒開大招'], ['ult', '開大招'], ['eye', '開大招＋對方鷹眼']]) { const R = run(kind, mode);
    console.log(`  ${name}：${R.n} 球　一傳 ${G.split('').map(k => `${k} ${pc(R.g[k] || 0, R.n)}`).join(' ')}｜低手舉 ${pc(R.bump, R.n)}｜接球的人被震開 ${pc(R.stun, R.n)}${mode === 'eye' ? `｜鷹眼被用掉（抵銷）${pc(R.cancel, R.n)}` : ''}`); } }
process.exit(0);
