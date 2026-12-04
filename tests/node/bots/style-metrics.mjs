// 打法指標：從 record-play.mjs／mimic-play.mjs 格式的記錄算出一組數字，拿來比「腳本打得像不像使用者」。
// 數字的意思跟 tests/node/record-analyze.mjs 一樣，只挑能比的。
export function styleMetrics(lines) {
  const L = typeof lines === 'string' ? lines.split('\n').filter(Boolean).map(l => JSON.parse(l)) : lines;
  const F = L.filter(x => x.k === 'f'), T = L.filter(x => x.k === 'touch'), SC = L.filter(x => x.k === 'score'), Mt = L.filter(x => x.k === 'match');
  const med = a => { a = a.filter(Number.isFinite); if (!a.length) return NaN; const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };
  const idxAt = t => { let lo = 0, hi = F.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (F[m].t < t) lo = m + 1; else hi = m; } return lo; };
  // 一場一場切開（時間會重來）
  const pts = []; let prev = null;
  for (const s of SC) { const c = s.sc.split(':').map(Number); if (prev && c[0] + c[1] === prev[0] + prev[1] + 1) pts.push({ t: s.t, win: c[0] > prev[0] ? 1 : 0, i: L.indexOf(s) }); prev = c; }
  const nextPt = (t, li) => pts.find(p => p.i > li && p.t > t);
  const sp = T.filter(t => t.atk && !t.serve), sv = T.filter(t => t.serve);
  const S = [];
  for (const s of sp) { const li = L.indexOf(s), i = idxAt(s.t); let j = i; while (j > 0 && F[j].t > s.t - 2 && F[j].t <= s.t && !F[j].trig.includes('jump')) j--;
    let a = i; while (a > 0 && F[a].t > s.t - 1.5 && F[a].t <= s.t && !F[a].trig.includes('atk')) a--;
    let k = i; while (k > 0 && F[k].t > s.t - 4 && F[k].t <= s.t && F[k].toMe) k--; const setF = F[k + 1] && F[k + 1].toMe ? F[k + 1] : null;
    const jf = F[j] && F[j].trig.includes('jump') ? F[j] : null, af = F[a] && F[a].trig.includes('atk') ? F[a] : null, aim = af && af.aim;
    const opp = (F[i] && F[i].opps) || [], np = nextPt(s.t, li), clean = np ? !T.some(x => L.indexOf(x) > li && L.indexOf(x) < np.i) && np.win === 1 : false;
    S.push({ hitX: Math.abs(s.x), jumpV: jf ? Math.hypot(jf.p[3], jf.p[5]) : NaN, jumpD: jf ? Math.abs(jf.p[0]) : NaN, setToJump: jf && setF ? jf.t - setF.t : NaN,
      aimOpp: aim ? Math.min(...opp.map(o => Math.hypot(o[0] - aim[0], o[2] - aim[1]))) : NaN, aimD: aim ? Math.abs(aim[0]) : NaN, cross: aim ? (Math.abs(aim[1] - s.z) > 1.5 ? 1 : 0) : NaN, clean: clean ? 1 : 0, safe: setF && setF.toMe === 'safe' ? 1 : 0 }); }
  const V = sv.map(s => { const i = idxAt(s.t); const f0 = F[Math.max(0, i - 1)], li = L.indexOf(s), np = nextPt(s.t, li); return { jf: f0 && f0.srvT === 'jf' ? 1 : 0, ace: np ? (!T.some(x => L.indexOf(x) > li && L.indexOf(x) < np.i) && np.win === 1 ? 1 : 0) : 0 }; });
  const mean = a => { a = a.filter(Number.isFinite); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN; };
  const zone = (f, d) => f.st === 'play' && d(f);
  const zD = d => med(F.filter(f => zone(f, d)).map(f => Math.abs(f.p[0])));
  const nMatch = Math.max(1, Mt.length), wonPts = pts.filter(p => p.win).length;
  return {
    hitX: med(S.map(s => s.hitX)), jumpV: med(S.map(s => s.jumpV)), jumpD: med(S.map(s => s.jumpD)), setToJump: med(S.map(s => s.setToJump)),
    aimOpp: med(S.map(s => s.aimOpp)), aimD: med(S.map(s => s.aimD)), cross: mean(S.map(s => s.cross)), clean: mean(S.map(s => s.clean)), safe: mean(S.map(s => s.safe)),
    srvJF: mean(V.map(v => v.jf)), ace: mean(V.map(v => v.ace)),
    dRecv: zD(f => f.lt === 0 && f.srv), dDef: zD(f => f.lt === 0 && f.tc === 2), dWait: zD(f => f.lt === 1 && f.tc === 1 && !f.toMe),
    spikesPerMatch: S.length / nMatch, ptShare: pts.length ? wonPts / pts.length : NaN, n: S.length };
}
// 像不像：每一項的差除以「容許差」，平方加起來（越小越像）。權重照使用者在意的打起來的樣子：助跑、碰球點、瞄準
export const STYLE_TOL = { hitX: .4, jumpV: .5, setToJump: .12, aimOpp: .5, cross: .12, clean: .08, srvJF: .12, ace: .15, dRecv: .5, dDef: .5, dWait: .6 };
export function styleDist(a, b, tol = STYLE_TOL) { let s = 0; const parts = {}; for (const k in tol) { if (!Number.isFinite(a[k]) || !Number.isFinite(b[k])) continue; const d = (a[k] - b[k]) / tol[k]; parts[k] = +(d * d).toFixed(2); s += d * d; } return { score: +s.toFixed(2), parts }; }
