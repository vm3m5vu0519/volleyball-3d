import { Y, table, section, lerp, clamp, smooth } from './geo.js'
// 脖子：跟基礎頭同一套（從後面斜著往前伸），八個人共用。身體檔從這裡拿 neckShape、neckPoint、yokePoint，不要自己再寫一份
// [身體的第幾列, 半寬, 前緣, 後緣]。114 在下巴裡面，176 接到肩膀
export const neckShape = table([[114, 13.4, 2, 20], [124, 13.6, 5, 20.5], [134, 13.6, 8, 20.4], [143, 13.5, 11.6, 18.2], [147, 13.4, 14.4, 17.2], [151, 13.3, 14, 17], [156, 13.4, 13.1, 17.4], [162, 13.8, 11.4, 18.6], [168, 14.8, 10.6, 20], [176, 17, 10.8, 23]])
// 第 r 列、繞一圈的第 u 個位置（0～1），往外鼓 g：兩條脖筋和喉頭的小起伏也在這裡
export const neckPoint = (r, u, g = 0) => { const [w, f, k] = neckShape(r), a = u * 360 > 180 ? 360 - u * 360 : u * 360, cord = .75 * Math.exp(-(((a - lerp(66, 20, clamp((r - 126) / 36))) / 9) ** 2)) + .6 * Math.exp(-((a / 8) ** 2) - ((r - 146) / 5) ** 2), [x, z] = section(u, w + cord + g, f + cord + g, k + g, 2.05); return [x, Y(r), z] }
// 領口裡面那圈皮膚（under.top，160～180 列）：上緣貼著脖子，下緣接到每個人自己的肩寬 [半寬, 前, 後]
export const yokePoint = (r, u, [W, F, B]) => { const k = smooth(163, 180, r), [x, z] = section(u, lerp(13.6, W, k * k), lerp(11.2, F, k), lerp(18.4, B, k)); return [x, Y(r), z] }
// 領子跟著脖子往前：新脖子比原本那位的脖子（oldNeck，每位身體檔自己留著）往外多少，貼著脖子的布就往外移多少，間隔不變；離脖子 8 以外的不動；皮膚不動
const radius = ([w, f, k], x, z) => { const s = (Math.abs(x / w) ** 2.05 + Math.abs(z / (z > 0 ? f : k)) ** 2.05) ** (1 / 2.05); return Math.hypot(x, z) / s }
export function followNeck(b, make, oldNeck) {
  const v0 = b.p.length / 3; make(b); for (let i = v0; i < b.p.length / 3; i++) { const x = b.p[i * 3], z = b.p[i * 3 + 2], r = Y(0) - b.p[i * 3 + 1], R = Math.hypot(x, z); if (b.a[i * 4] === 1 || r < 130 || r > 186 || R < 1) continue
    const a = radius(oldNeck(Math.min(r, 176)), x, z), d = R - a, m = Math.max(0, radius(neckShape(Math.min(r, 176)), x, z) - a) * smooth(8, 1, d) * smooth(186, 172, r); if (d > -3 && m > 0) { b.p[i * 3] *= 1 + m / R; b.p[i * 3 + 2] *= 1 + m / R } }
}
// 下巴落在脖子上的影子，邊是平滑的一條線。at：正中間影子到第幾列；slope：前面比後面多低幾列
export const neckShade = (at, slope = 2) => (r, u) => clamp((at + slope * Math.cos(u * Math.PI * 2) - r) / 6, -1, 1.5)
