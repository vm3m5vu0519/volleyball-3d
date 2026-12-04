// 把場上狀況轉成神經網路的輸入、把網路選的動作轉回落點。座標都換成「進攻方的視角」：d＝離網多遠（對方場地），z＝左右（乘 zm 讓兩隊方向一致）。
// 不 import 遊戲：要用的東西從 G 傳進來（W、team、sd、zm、M），訓練和之後放進遊戲都能用同一份。
export const CELL_D = [1.8, 4.6, 7.4], CELL_Z = [-3, 0, 3];
export const cellOf = (d, z) => (d < 3.2 ? 0 : d < 6 ? 1 : 2) * 3 + (z < -1.5 ? 0 : z > 1.5 ? 2 : 1);
const SET_T = ['high', 'fast', 'half', 'quick', 'bq', 'bkq', 'safe', 'back'];
// 對方每一格離最近的防守者多遠（在地上的人；攔網跳起來的不算）
function cellOpen(G, t) { const o = G.team(1 - t).filter(q => q.y < .3 && q.stun <= 0), so = G.sd(1 - t), m = G.zm(t), out = [];
  for (const d of CELL_D) for (const z of CELL_Z) out.push(Math.min(6, ...o.map(q => Math.hypot(Math.abs(q.x) - d, q.z * m - z))) / 4);
  return out; }
function oppPos(G, t) { const m = G.zm(t), o = G.team(1 - t).map(q => [Math.abs(q.x) / 9, q.z * m / 4.5, q.y > .3 ? 1 : 0]).sort((a, b) => a[0] - b[0]); const out = []; for (let i = 0; i < 6; i++) { const q = o[i] || [0, 0, 0]; out.push(q[0], q[1], q[2]); } return out; }
export const ATK_N = 19;   // 9 格 × 重扣／吊球，最後一個（18）＝照原本手寫的方式打（ai/planner.js）
// hist：這一隊最近幾次扣球每個動作用了幾成（讓網路知道自己最近一直打哪裡，才學得會換招）
export function atkFeat(G, p, B, hist) {
  const t = p.team, m = G.zm(t), W = G.W, b = W.ball, st = b.setInfo && b.setInfo.type, sc = W.score[t] - W.score[1 - t];
  const x = [Math.abs(p.x) / 3, p.z * m / 4.5, p.y, B && B.up ? 1 : 0, B && B.air ? 1 : 0, B && B.up && B.b ? (B.b.z - p.z) * m / 2 : 0, ...SET_T.map(k => st === k ? 1 : 0), b.touches === 1 ? 1 : 0,
    ...cellOpen(G, t), ...oppPos(G, t), Math.max(-1, Math.min(1, sc / 8)), Math.min(1, Math.max(W.score[0], W.score[1]) / 25), ...(hist || new Array(ATK_N).fill(0))];
  return Float64Array.from(x);
}
export function atkAct(G, p, a, rnd) { if (a >= 18) return null; const c = a % 9, tip = a >= 9, m = G.zm(p.team), d = CELL_D[Math.floor(c / 3)] + (rnd() - .5) * 1.4, z = (CELL_Z[c % 3] + (rnd() - .5) * 1.6) * m;
  return { k: tip ? 'tip' : 'power', d: Math.max(.8, Math.min(8.6, tip ? Math.min(d, 5.5) : d)), z: Math.max(-4.1, Math.min(4.1, z)) }; }
export const SRV_N = 10;   // 9 格，最後一個（9）＝照原本的方式發
export function srvFeat(G, p, hist) { const t = p.team, W = G.W, sc = W.score[t] - W.score[1 - t];
  return Float64Array.from([...cellOpen(G, t), ...oppPos(G, t), Math.max(-1, Math.min(1, sc / 8)), Math.min(1, Math.max(W.score[0], W.score[1]) / 25), p.st ? (p.st.pow || 5) / 10 : .5, ...(hist || new Array(SRV_N).fill(0))]); }
export function srvAct(G, p, a, rnd) { if (a >= 9) return null; const m = G.zm(p.team), d = CELL_D[Math.floor(a / 3)] + (rnd() - .5) * 1.2, z = (CELL_Z[a % 3] + (rnd() - .5) * 1.4) * m; return { d: Math.max(2.3, Math.min(8.6, d)), z: Math.max(-4, Math.min(4, z)) }; }
export const ATK_IN = 6 + SET_T.length + 1 + 9 + 18 + 2 + 18, SRV_IN = 9 + 18 + 3 + 9;
