import { inkKit } from './ink.js'
import { fromOld, tones } from './tones.js'
export { H1, cutUp, nearHead, lockAt } from './ink.js'
// 舊 hair.js 的轉接頭：把 import 的 './panel.js' 改成 './old.js'，其他一行都不用改，就會換成新的畫法（外形不變）
// 用途是「先跑起來看」：線、陰影、光帶會先用預設值。之後照 頭髮用法.md 一片一片調，最後把 hairKit 換成 inkKit
//   hairKit 多吃一個 ink: { W, H, size, white, sets, den, tile }
//     W、H 整張圖多大；size 布料圖邊長；white: 1 白髮；sets 直接給新的顏色組（蓋掉換算出來的）；den 每單位幾個畫素；tile: s => ({ … }) 逐片改 strip 設定
export function hairKit({ HB: B, SETS, hiRow, ink = {} }) {
  const size = ink.size || B.y, W = ink.W || Math.max(4096, size + 1024), H = ink.H || Math.ceil(size * 1.625 / 64) * 64
  // 用到才換算：有的角色在 hairKit 之後才補幾組顏色
  const made = {}, C = new Proxy(made, { get: (o, k) => o[k] ??= ink.sets?.[k] || (SETS[k] ? { ...fromOld(SETS[k], { white: ink.white }), ...(ink.tone?.[k] || {}) } : undefined) })
  const kit = inkKit({ SIZE: size, W, H, SETS: C, hiRow }), { STRIPS } = kit; let P = null
  // 舊的 strip(寬, 設定)：set 是哪一類、pal 是哪組顏色
  const BASE = {
    fringe: { lock: 26, fine: .5, root: 8, shineL: 12, skipK: .1, den: 10 }, side: { lock: 34, fine: .5, wob: .45, root: 8, shineL: 12, skipK: .12, den: 9 }, back: { lock: 22, fine: .4, wob: .8, root: 5, shineL: 11, skipK: .25, calm: .85, den: 7 },
    lock: { lock: 14, fine: .3, root: 6, shine: 0, den: 8 }, inner: { lock: 26, fine: 0, root: 10, shine: 0, den: 3, shade: .6 },
  }
  const strip = (w, o) => { const k = o.set || 'back', pal = o.pal || (C[k] ? k : 'hair'); if (k === 'dark') return kit.strip({ set: k, pal: C[o.pal] ? o.pal : C.inner ? 'inner' : pal, flat: 1 }); const s = { set: k, ...(BASE[k] || BASE.back), ...(ink.den ? { den: ink.den } : {}), pal, seed: o.seed }; return kit.strip({ ...s, ...(ink.tile?.(o, s) || {}) }) }
  const halo = PANELS => { P = PANELS; for (const o of PANELS) if (o.nohalo) Object.assign(STRIPS[o.tile], { noRing: 1 }) }, pack = () => { if (!P) throw Error('hair() 之前要先 halo(PANELS)'); kit.fit(P) }
  return { ...kit, strip, halo, pack }
}
