// 發球影響力：每種發球的結果（發球失誤、直接得分、一傳評分 A/B/C/D）
// 用法：node --no-warnings tests/node/serve-impact.mjs [幾球=1200] [難度=hard] [人數=4]
import { createSim } from './headless.mjs';
const N = +process.argv[2] || 1200, diff = process.argv[3] || 'hard', sim = await createSim({ seed: 7 }), { W } = sim;
const R = {}, pc = (a, b) => (a / Math.max(1, b) * 100).toFixed(0).padStart(3) + '%', NAME = { stand: '飄球', jump: '跳發', jfloat: '平飄', jf: '跳飄' };
sim.newMatch({ diff, teamSize: +process.argv[4] || 4 }); let cur = null, n = 0, sc = 0;
for (let i = 0; i < 2e7 && n < N; i++) { if (!sim.step()) { sim.newMatch({ diff, teamSize: +process.argv[4] || 4 }); cur = null; sc = 0; continue; } const b = W.ball, tot = W.score[0] + W.score[1];
  if (W.state === 'play' && b.serve && !cur) { cur = { k: b.srvKind, t: b.lastTeam, g: null }; sc = tot; }
  if (cur && !cur.g && W.state === 'play' && b.touches === 1 && b.lastTeam !== cur.t && b.passG && b.passSer === b.serial) cur.g = b.passG;
  if (cur && (W.state === 'point' || tot !== sc)) { const r = R[cur.k] = R[cur.k] || { n: 0, err: 0, ace: 0, A: 0, B: 0, C: 0, D: 0, win: 0 }; r.n++; n++; const w = W.score[cur.t] !== undefined && tot !== sc ? (W.lastWin ?? null) : null;
    const srvWon = W.serveTeam === cur.t;   // 得分的隊伍下一球發球
    if (srvWon) r.win++; if (!cur.g) { if (srvWon) r.ace++; else r.err++; } else { r[cur.g]++; if (srvWon && W.ball.touches <= 2 && W.ball.lastTeam !== cur.t && cur.g === 'D') r.ace++; } cur = null; sc = tot; } }
for (const k of Object.keys(NAME)) { const r = R[k]; if (!r) continue; const p = r.A + r.B + r.C + r.D;
  console.log(`${NAME[k]}｜${String(r.n).padStart(4)} 球｜發球失誤 ${pc(r.err, r.n)}｜直接得分 ${pc(r.ace, r.n)}｜一傳 A ${pc(r.A, p)} B ${pc(r.B, p)} C ${pc(r.C, p)} D ${pc(r.D, p)}｜發球方拿下這一分 ${pc(r.win, r.n)}`); }
process.exit(0);
