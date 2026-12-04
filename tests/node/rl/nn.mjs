// 小型神經網路（純 JavaScript，不用安裝任何東西）：輸入 → 兩層隱藏層（tanh）→ 每個動作一個分數 → softmax 變成機率。
// 訓練用 REINFORCE（照「這個決定之後這一分贏了沒」調整機率）＋熵獎勵（機率不要縮到只剩一招，保持多變）＋ Adam。
export function makeNet(nIn, nOut, hid = [64, 64], seed = 1) {
  let s = seed >>> 0; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const sizes = [nIn, ...hid, nOut], L = [];
  for (let i = 0; i < sizes.length - 1; i++) { const a = sizes[i], b = sizes[i + 1], sc = Math.sqrt(2 / (a + b)), W = new Float64Array(a * b), B = new Float64Array(b);
    for (let k = 0; k < W.length; k++) W[k] = (r() * 2 - 1) * sc * (i === sizes.length - 2 ? .1 : 1); L.push({ a, b, W, B }); }   // 最後一層很小：一開始每個動作機率差不多
  return { sizes, L };
}
export const netToJSON = n => ({ sizes: n.sizes, L: n.L.map(l => ({ a: l.a, b: l.b, W: Array.from(l.W, v => +v.toFixed(6)), B: Array.from(l.B, v => +v.toFixed(6)) })) });
export const netFromJSON = o => ({ sizes: o.sizes, L: o.L.map(l => ({ a: l.a, b: l.b, W: Float64Array.from(l.W), B: Float64Array.from(l.B) })) });
// 前向：回傳每層的輸出（反向要用）和最後的機率
export function forward(n, x, mask) {
  const acts = [x]; let h = x;
  for (let i = 0; i < n.L.length; i++) { const { a, b, W, B } = n.L[i], o = new Float64Array(b);
    for (let j = 0; j < b; j++) { let v = B[j]; for (let k = 0; k < a; k++) v += h[k] * W[k * b + j]; o[j] = i < n.L.length - 1 ? Math.tanh(v) : v; }
    acts.push(o); h = o; }
  const z = h, p = new Float64Array(z.length); let m = -Infinity; for (let j = 0; j < z.length; j++) if (!mask || mask[j]) m = Math.max(m, z[j]);
  let s = 0; for (let j = 0; j < z.length; j++) { p[j] = mask && !mask[j] ? 0 : Math.exp(z[j] - m); s += p[j]; } for (let j = 0; j < z.length; j++) p[j] /= s;
  return { acts, p };
}
export function sample(p, rnd = Math.random) { let r = rnd(); for (let j = 0; j < p.length; j++) { r -= p[j]; if (r <= 0) return j; } let j = p.length - 1; while (j > 0 && !p[j]) j--; return j; }
// 一批樣本 {x, a, adv, mask} 的梯度（要「加」到參數上的方向：提高好結果的機率＋熵）
export function grads(n, batch, entCoef = .01) {
  const G = n.L.map(l => ({ W: new Float64Array(l.W.length), B: new Float64Array(l.B.length) }));
  let ent = 0;
  for (const s of batch) { const { acts, p } = forward(n, s.x, s.mask); let H = 0; for (const q of p) if (q > 0) H -= q * Math.log(q); ent += H;
    // d(adv·log p_a + c·H)/dz_j
    let d = new Float64Array(p.length); for (let j = 0; j < p.length; j++) { if (!p[j]) continue; const lp = Math.log(p[j]); d[j] = s.adv * ((j === s.a ? 1 : 0) - p[j]) - entCoef * p[j] * (lp + H); }
    for (let i = n.L.length - 1; i >= 0; i--) { const { a, b, W } = n.L[i], hin = acts[i], g = G[i], dn = new Float64Array(a);
      for (let j = 0; j < b; j++) { const dj = d[j]; if (!dj) continue; g.B[j] += dj; for (let k = 0; k < a; k++) { g.W[k * b + j] += hin[k] * dj; dn[k] += W[k * b + j] * dj; } }
      if (i > 0) { const h = acts[i]; for (let k = 0; k < a; k++) dn[k] *= 1 - h[k] * h[k]; } d = dn; } }
  const k = 1 / Math.max(1, batch.length); for (const g of G) { for (let i = 0; i < g.W.length; i++) g.W[i] *= k; for (let i = 0; i < g.B.length; i++) g.B[i] *= k; }
  return { G, ent: ent * k };
}
export function makeAdam(n, lr = 3e-3) { return { lr, t: 0, m: n.L.map(l => ({ W: new Float64Array(l.W.length), B: new Float64Array(l.B.length) })), v: n.L.map(l => ({ W: new Float64Array(l.W.length), B: new Float64Array(l.B.length) })) }; }
export function adamStep(n, opt, G, b1 = .9, b2 = .999) {
  opt.t++; const c1 = 1 - Math.pow(b1, opt.t), c2 = 1 - Math.pow(b2, opt.t);
  for (let i = 0; i < n.L.length; i++) for (const key of ['W', 'B']) { const P = n.L[i][key], g = G[i][key], m = opt.m[i][key], v = opt.v[i][key];
    for (let k = 0; k < P.length; k++) { m[k] = b1 * m[k] + (1 - b1) * g[k]; v[k] = b2 * v[k] + (1 - b2) * g[k] * g[k]; P[k] += opt.lr * (m[k] / c1) / (Math.sqrt(v[k] / c2) + 1e-8); } }
}
