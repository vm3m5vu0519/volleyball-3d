// 顏色組的產生器（八位共用）：給幾個主色，算出 ink.js 要的一整組。每位在自己的 hair.js 開頭寫一段設定就好
const hx = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), st = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
// 往白色推多少，亮度才剛好多 d（0～255）
const lift = (c, d) => { const [r, g, b] = hx(c), l = .3 * r + .59 * g + .11 * b; return Math.min(.9, d / (255 - l + 1)) }
export const mixc = (a, b, t) => { const p = hx(a), q = hx(b); return st(p.map((v, i) => v + (q[i] - v) * t)) }
// 白髮、淺灰髮：把偏黃的部分拿掉。遊戲的著色器看到「亮、而且紅比藍多 .08 以上」會當成皮膚，陰影就變成肉色
export const cool = (c, keep = 8) => { const [r, g, b] = hx(c), d = r - b; if (d <= keep) return c; const k = (d - keep) / 2, m = (r + b) / 2; return st([r - k, Math.min(g, m), b + k]) }
// base 中段的主色、root 髮根、tip 髮尾、shade 第一階陰影、deep 第二階、line 主線、gleam [光帶外圈, 中間]；沒給的從 base 推。white: 1＝白髮（陰影、線都往冷灰藍推）
export function tones({ base, root, tip, lite, shade, deep, line, ink, gleam, white, ramp }) {
  const C0 = white ? '#8f9cc4' : '#2a0f1e', c = {}; c.base = base
  c.s1 = shade ?? mixc(base, C0, white ? .3 : .17); c.s2 = deep ?? mixc(base, C0, white ? .58 : .38); c.s3 = line ?? mixc(c.s2, white ? '#4a5480' : '#1a0a14', .35); c.ink = ink ?? mixc(c.s3, white ? '#3a4268' : '#12060e', .4)
  c.lite = lite ?? mixc(base, '#ffffff', white ? .55 : .1); c.gl1 = gleam?.[0] ?? mixc(base, '#ffffff', white ? .75 : lift(base, 38)); c.gl2 = gleam?.[1] ?? mixc(base, '#ffffff', white ? .95 : lift(base, 68)); c.rim = c.gl1
  const r = root ?? c.s1, t = tip ?? c.s1; c.ramp = ramp ?? [[0, r], [.2, mixc(r, base, .65)], [.5, mixc(base, c.lite, .5)], [.72, base], [.9, mixc(base, t, .6)], [1, t]]
  if (white) for (const k in c) c[k] = Array.isArray(c[k]) ? c[k].map(([q, v]) => [q, cool(v)]) : cool(c[k])
  delete c.base; return c
}
// 舊的顏色組（top／mid／low／tip／dark／line／lite／hi／ramp 照列數）換成新的一組。white: 1 同上
export function fromOld(C, { white } = {}) {
  const f = v => white ? cool(v) : v, g = v => /^#/.test(v || ''), mid = C.mid, dark = C.dark, line = g(C.line) ? C.line : mixc(dark, '#101018', .6), hi = C.hi || [], o = {}
  const T = white ? tones({ base: cool(mid), white: 1 }) : null
  o.s1 = T ? T.s1 : mixc(mid, dark, .5); o.s2 = T ? T.s2 : mixc(dark, line, .2); o.s3 = T ? T.s3 : mixc(dark, line, .6); o.ink = T ? T.ink : line; o.lite = f(mixc(mid, C.lite || mid, .4))
  // 光帶跟髮色的落差要有上限，深色頭髮直接用舊的最亮色會變成一塊一塊白色的牙齒
  const lum = c => { const [r, g, b] = hx(c); return .3 * r + .59 * g + .11 * b }, cap = (c, d) => { const D = lum(c) - lum(mid); return D > d ? mixc(mid, c, d / D) : c }
  o.gl1 = f(cap(hi[2] || mixc(mid, '#ffffff', .4), 34)); o.gl2 = f(cap(hi[3] || mixc(mid, '#ffffff', .7), 62)); o.rim = o.gl1
  const nm = v => g(v) ? v : C[v] || mid; o.rowRamp = (C.ramp || [[50, 'top'], [80, 'mid'], [120, 'low'], [170, 'tip']]).map(([r, v]) => [r, f(nm(v))]); return o
}
