// 發球大招：每種發球的效果（一傳評分、低手舉、被震開）和對方用「抵銷發球大招」的招擋下來
// 用哪一招從資料挑：發球大招＝ev.srv.ult、抵銷＝ev.rcv.ult，各找第一招沒有條件的主動
// 用法：node --no-warnings tests/node/serve-ult.mjs [每種幾球=150]
import { createSim } from './headless.mjs';
const N = +process.argv[2] || 150, sim = await createSim({ seed: 21 }), { W } = sim, { SRV_ULT, TSK } = await sim.imp('data/skilltree.js');
const pick = (e, k) => TSK.find(s => s.a === 1 && !s.if && s.ev && s.ev[e] && s.ev[e][k]), ULT = pick('srv', 'ult'), EYE = pick('rcv', 'ult');
const give = (p, s) => { p.tree = s ? { [s.id]: 1 } : {}; p.eq = s ? s.id : ''; p.eq2 = ''; p.sk = 0; p.skOn = s ? s.id : null; p.skS = s ? { [s.id]: 1 } : {}; };
console.log(`發球大招：${ULT.id}「${ULT.n}」；抵銷：${EYE.id}「${EYE.n}」`);
const G = 'ABCD', pc = (a, b) => (a / Math.max(1, b) * 100).toFixed(0) + '%';
function run(kind, mode) { const R = { n: 0, g: {}, bump: 0, stun: 0, cancel: 0, far: 0 }; sim.newMatch(); let armed = false, last = -1;
  for (let i = 0; i < 3e6 && R.n < N; i++) { if (!sim.step()) { sim.newMatch(); continue; } const b = W.ball, s = W.server;
    if (W.state === 'serve' && s && !b.toss) { for (const p of W.players) give(p, null); if (mode !== 'none') give(s, ULT); s.traits = kind === 'jump' ? ['server'] : kind === 'stand' ? [] : ['floater']; armed = true;   // 用特質逼出發球類型；之後照實際發出來的類型統計
      for (const p of W.players) if (p.team !== s.team) if (mode === 'eye') give(p, EYE); }
    if (!armed || W.state !== 'play' || b.serial === last) continue; last = b.serial;
    if (b.touches === 1 && b.passG && b.lastTeam !== s.team) { armed = false; if (b.srvKind !== kind) continue; R.n++; R.g[b.passG] = (R.g[b.passG] || 0) + 1; if (b.bumpSet) R.bump++; if (b.lastP.stun > .3) R.stun++; if (mode === 'eye' && !(b.lastP.skS && b.lastP.skS[EYE.id])) R.cancel++; if (Math.abs(b.vz) > 0 && b.passG !== 'D') { } }
    else if (b.touches !== 0 || b.lastTeam !== s.team) armed = false; }
  return R; }
for (const kind of Object.keys(SRV_ULT)) { console.log(`\n${SRV_ULT[kind].name}（${kind}）`);
  for (const [mode, name] of [['none', '沒開大招'], ['ult', '開大招'], ['eye', '開大招＋對方抵銷']]) { const R = run(kind, mode);
    console.log(`  ${name}：${R.n} 球　一傳 ${G.split('').map(k => `${k} ${pc(R.g[k] || 0, R.n)}`).join(' ')}｜低手舉 ${pc(R.bump, R.n)}｜接球的人被震開 ${pc(R.stun, R.n)}${mode === 'eye' ? `｜抵銷的招被用掉${pc(R.cancel, R.n)}` : ''}`); } }
process.exit(0);
