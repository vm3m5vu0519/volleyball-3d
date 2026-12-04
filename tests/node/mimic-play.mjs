// 讓「照使用者打法寫的腳本」（tests/node/bots/mimic.mjs）在無畫面模擬裡打好幾場，用跟 record-play.mjs 一樣的格式記下來，
// 再用 record-analyze.mjs 分析，跟使用者自己打的那一場對照。也給 mimic-tune.mjs 呼叫（mimicEnv、playMimic）。
//   node tests/node/mimic-play.mjs [--n 場數] [--diff normal] [--role oh] [--team 4] [--params 參數檔.json]   → out/recordings/mimic-*.jsonl
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createSim, reseed } from './headless.mjs';
import { makeMimic, MIMIC_P } from './bots/mimic.mjs';
const ACTS = ['fwd', 'back', 'left', 'right', 'jump', 'atk', 'rcv', 'tip', 'block', 'mod', 'call', 'cam', 'pause', 'stype', 's1', 's2', 's3', 'skill', 'skill2'];
const r2 = v => Math.round(v * 100) / 100;
// 準備好模擬（一次就好，之後可以一直打）
export async function mimicEnv(TEAM = 4) {
  const sim = await createSim({ seed: 3, teamSize: TEAM }), { W, imp } = sim;
  const G = { W, rnd: Math.random, ...(await imp('sim/intent.js')), ...(await imp('sim/ball/physics.js')), ...(await imp('sim/world.js')), ...(await imp('sim/rules/rally.js')), ...(await imp('sim/player/motion.js')),
    ...(await imp('sim/actions/set.js')), ...(await imp('sim/rules/rotation.js')), ...(await imp('data/court.js')) };
  const { newGame } = await imp('sim/rules/rally.js'), lineup = await imp('model/lineup.js');
  return { sim, G, newGame, lineup };
}
// 用參數 P 打 N 場，回傳記錄（跟 record-play.mjs 同格式的物件陣列）和比數
export function playMimic(env, P, { N = 3, DIFF = 'normal', ROLE = 'oh', TEAM = 4, seed0 = 500, log = false } = {}) {
  const { sim, G, newGame, lineup } = env, { W, S, MATCH } = sim, lines = [];
  let won = 0, ptsF = 0, ptsA = 0;
  for (let m = 0; m < N; m++) {
    reseed(seed0 + m); MATCH.mode = 'free'; S.diff = DIFF; S.win = 25; S.team = TEAM; lineup.prep.side = 0; lineup.prep.role = ROLE; MATCH.noProf = false; newGame();
    const MB = makeMimic(G, P), L = MB.bot, h0 = W.human;
    lines.push({ k: 'match', info: `free/${DIFF},${DIFF}/${TEAM}/${h0.role}`, me: W.ME, name: 'mimic' });
    let lastSc = '', lastHit = -1;
    const oc = L.consume; L.consume = function () {
      const h = W.human, B = W.ball;
      if (h && B && (W.state === 'play' || W.state === 'serve' || W.state === 'point')) {
        const sc = W.score.join(':'); if (sc !== lastSc) { lastSc = sc; lines.push({ k: 'score', t: r2(W.time), sc }); }
        if (B.lastP === h && B.serial !== lastHit) { lastHit = B.serial; lines.push({ k: 'touch', t: r2(W.time), pose: h.pose, hitK: B.hitK, touches: B.touches, atk: !!B.atk, tip: !!B.tip, serve: !!B.serve, x: r2(h.x), y: r2(h.y), z: r2(h.z), bx: r2(B.x), by: r2(B.y), bz: r2(B.z) }); }
        lines.push({ k: 'f', t: r2(W.time), st: W.state, sv: W.server === h ? 1 : 0, p: [r2(h.x), r2(h.y), r2(h.z), r2(h.vx), r2(h.vy), r2(h.vz), r2(h.yaw)], pose: h.pose || '',
          b: [r2(B.x), r2(B.y), r2(B.z), r2(B.vx), r2(B.vy), r2(B.vz)], lt: B.lastTeam === null ? -1 : B.lastTeam === h.team ? 1 : 0, tc: B.touches, ser: B.serial, atk: B.atk ? 1 : 0, tip: B.tip ? 1 : 0, srv: B.serve ? 1 : 0, toss: B.toss ? 1 : 0,
          toMe: B.setInfo && B.setInfo.hitter === h ? B.setInfo.type : '', held: ACTS.filter(a => L.A(a)), trig: ACTS.filter(a => L.T(a)), aim: L.aim ? [r2(L.aim.x), r2(L.aim.z), L.aim.ok ? 1 : 0] : null, yaw: r2(L.yaw), srvT: h.srvType || '',
          opps: W.players.filter(p => p.team !== h.team).map(p => [r2(p.x), r2(p.y), r2(p.z), p.role]) }); }
      return oc.apply(this, arguments); };
    for (let f = 0; f < 60 * 60 * 30; f++) { MB.think(); if (!sim.step() || W.state === 'over') break; }
    const a = W.score[W.ME], b = W.score[1 - W.ME]; ptsF += a; ptsA += b; if (a > b) won++;
    if (log) console.log(`第 ${m + 1} 場 ${a}:${b}　扣球 ${MB.S.hit}、接球鍵 ${MB.S.rcv}、發球 ${MB.S.srv}、叫球 ${MB.S.req}、技能 ${MB.S.sk}`);
  }
  return { lines, won, ptsF: ptsF / N, ptsA: ptsA / N };
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
  const N = +opt('--n', 6), DIFF = opt('--diff', 'normal'), ROLE = opt('--role', 'oh'), TEAM = +opt('--team', 4), PF = opt('--params', null);
  const P = PF ? { ...MIMIC_P, ...JSON.parse(fs.readFileSync(PF, 'utf8')) } : MIMIC_P;
  const env = await mimicEnv(TEAM), r = playMimic(env, P, { N, DIFF, ROLE, TEAM, log: true });
  fs.mkdirSync('out/recordings', { recursive: true }); const FILE = `out/recordings/mimic-${ROLE}-${DIFF}-${TEAM}.jsonl`;
  fs.writeFileSync(FILE, r.lines.map(x => JSON.stringify(x)).join('\n') + '\n');
  console.log(`\n${N} 場（${TEAM} 人制 ${ROLE}、${DIFF}）：勝 ${r.won}，平均 ${r.ptsF.toFixed(1)}:${r.ptsA.toFixed(1)}　→ ${FILE}`);
}
