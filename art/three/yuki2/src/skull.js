import { table, FLOOR, lerp, clamp, smooth } from './geo.js'
import { ROW0, STEP, HALF_WIDTH } from './face-depth.js'
// 後腦的形狀：跟頭髮、頭皮底層同一套（頭髮是貼著它做的）。只用在臉皮外圍那一圈後面
const S = .208, CHIN = 593.2, LOW = .895, low = l => l > 340 ? 340 + (l - 340) / LOW : l
const hw = r => { const f = clamp((r - ROW0) / STEP, 0, HALF_WIDTH.length - 1), i = Math.min(HALF_WIDTH.length - 2, Math.floor(f)); return lerp(HALF_WIDTH[i], HALF_WIDTH[i + 1], f - i) }
const jaw = table([[418, -6], [440, -1], [462, 6], [482, 15], [500, 29], [514, 48], [525, 70], [534, 88], [540, 95], [546, 101]])
// 後腦比原本的頭形深多少：只往後長，寬、前面、頭頂都不變（頭深÷頭寬拉回正常值 1.11 以上）
export const DEEP = 1.19
const back = table([[76, 20], [88, 87], [100, 112], [124, 146], [148, 165], [184, 185], [220, 196], [256, 200], [292, 198], [328, 189], [364, 172], [390, 145], [410, 60], [430, -14], [455, -6], [480, 14], [505, 36], [526, 52], [538, 84], [546, 103]].map(([r, v]) => [r, r < 420 ? -v * DEEP : v]))
// <1＝在頭裡面。h 從下巴往上
export const skullAt = ([x, h, z]) => { const r = low(76 + (FLOOR - (h + CHIN) - 59.5) / S); if (r < 77 || r > 545) return 2; const w = hw(r) * S, e = jaw(r)[0] * S, b = Math.min(e - 4, back(r)[0] * S), d = z - 2; return (x / w) ** 2 + (d < e ? ((d - e) / (e - b)) ** 2 : 0) }
