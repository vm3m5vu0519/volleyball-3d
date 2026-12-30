// 從 h12（已修好長髮穿外套）的 hair.js 產生新頭骨版
import fs from 'node:fs'
let s = fs.readFileSync(new URL('../../h12/ran2/src/hair.js', import.meta.url), 'utf8')
const cut = (a, b, t) => { const i = s.indexOf(a), j = b ? s.indexOf(b, i + 1) : s.length; if (i < 0 || j < 0) throw Error('找不到 ' + a + ' / ' + b); s = s.slice(0, i) + t + s.slice(j) }, R = (a, b) => { if (!s.includes(a)) throw Error('找不到 ' + a); s = s.replace(a, () => b) }
cut("import { hairKit", "const vol", `import { inkKit, arcAmp, nearHead, H1, cutUp } from './ink.js'
import { VOL, HEMS, TUCK, studAt } from './onhead.js'
import { head, CHIN } from './head.js'
import { SIZE } from './paint.js'
// 嵐的頭髮（2026-12-28 新頭骨版）：頭帶、往上梳的一層、瀏海、兩側長鬢、薄荷綠髮尾的高馬尾。畫法用共用的 ink.js，用法看 kit/頭髮用法.md
`)
cut('const vol = table', 'const N =', `const vol = table(VOL.tied.map(([r, w, f, b]) => [r, w + 1.2 * smooth(54, 74, r), f + .8 * smooth(54, 74, r), b + .6 * smooth(54, 74, r) - 2 * smooth(104, 118, r) * smooth(140, 128, r)]))
`)
cut('const tuck = ', 'const at =', 'const tuck = (row, c) => 1 - .45 * smooth(100, 137, row) * smooth(.05, .75, -c)\n')
cut('const HEM = [[', 'const hem =', 'const HEM = [[0, 80], [20, 81], [40, 87], [58, 97], [67, 102], [74, 104], [80, 103.6], [86, 105.6], [92, 110.6], [98, 114.5], [104, 116], [114, 119], [124, 126], [134, 133], [146, 140], [150, 143], [180, 144], [214, 140], [226, 133], [236, 126], [246, 119], [256, 116], [261, 112], [266, 107], [271, 104], [279, 104.6], [286, 105.6], [293, 103], [302, 97], [320, 87], [340, 81], [360, 80]]\n')
cut('const puffy = ', 'const P =', 'const puffy = () => 0\n')
R('[3, 22.4, 77], [4, 25, 85], [5, 25.6, 94], [6, 25, 104], [7, 24.2, 114]]', '[3, 23, 77], [4, 26, 85], [5, 27.8, 94], [6, 28.6, 104], [7, 28, 114]]')
// 長鬢：耳朵往前了，靠耳朵那條邊也往前；下巴旁收窄
R('[4, 92, 85], [5, 95, 95], [6, 97, 105], [7, 98, 115]])', '[4, 90, 85], [5, 92, 95], [6, 91, 105], [7, 87, 114]])')
R('INL = table([[8, 23, 129, 18.5], [9, 22.8, 145, 24]', 'INL = table([[8, 25.6, 129, 16.5], [9, 23.6, 145, 23]'); R('EXL = table([[8, 39.4, 128, 1], [9, 38.6, 144, 9]', 'EXL = table([[8, 38.6, 128, 6], [9, 38, 144, 11]')
// ---- 顏色
cut('// ---- 顏色', 'const PANELS = []', `// ---- 顏色（從立繪和轉身圖量）。髮尾的薄荷綠寫在照列數的漸層裡；綠色那一段的陰影和線另外用一組綠的，用 mix 換過去
const GL = { gl1: '#5a5970', gl2: '#9a99b2', rim: '#5f5e74' }, DK = { lite: '#494856', s1: '#292833', s2: '#1f1e28', s3: '#15141c', ink: '#101016', ...GL }, MT = { lite: '#a6f3da', s1: '#58b498', s2: '#439a80', s3: '#2f7864', ink: '#276655', gl1: '#a6f3da', gl2: '#d6fff0', rim: '#a6f3da' }
const MD = { ...MT, lite: '#4a8073', s1: '#2e4f4b', s2: '#263f3e', s3: '#1d3231', ink: '#182a29' } // 黑到綠中間那一段用的線和陰影
const LR = [[50, '#3c3b47'], [84, '#3b3a46'], [128, '#363542'], [140, '#3d4a50'], [152, '#4a7a72'], [165, '#64b69c'], [184, '#7bd9bd'], [222, '#93ecd2']], TR = [[50, '#3f3e4b'], [110, '#3a3945'], [205, '#33323e'], [238, '#384a4e'], [260, '#4a8073'], [286, '#62b89d'], [328, '#7ddcc0'], [440, '#9af0d8']]
const SETS = {
  hair: { ...DK, rowRamp: [[50, '#3c3b47'], [84, '#3b3a46'], [96, '#393844'], [108, '#3a3742'], [120, '#4d454f']] },
  cheek: { ...DK, rowRamp: [[50, '#3c3b47'], [84, '#3b3a46'], [128, '#363542'], [146, '#33363f'], [160, '#3a4c50']] },
  cap: { ...DK, rowRamp: [[50, '#33323d'], [64, '#3a3945'], [96, '#3a3945'], [128, '#302f3a']] },
  lock: { ...DK, rowRamp: LR }, lockM: { ...MT, rowRamp: LR }, lockT: { ...MD, rowRamp: LR }, pony: { ...DK, rowRamp: TR }, ponyM: { ...MT, rowRamp: TR }, ponyT: { ...MD, rowRamp: TR },
  deep: { ...DK, lite: '#2e2d38', s1: '#201f29', s2: '#1a1922', rowRamp: [[50, '#2b2a35'], [215, '#272630'], [250, '#2c4043'], [290, '#3f7a6a'], [345, '#54a58c'], [440, '#68bfa5']] }, deepM: { ...MT, lite: '#6cc4aa', s1: '#3a7a69', s2: '#2f6a5a', rowRamp: [[50, '#2b2a35'], [215, '#272630'], [250, '#2c4043'], [290, '#3f7a6a'], [345, '#54a58c'], [440, '#68bfa5']] }, deepT: { ...MD, s1: '#26403d', s2: '#1f3432', rowRamp: [[50, '#2b2a35'], [215, '#272630'], [250, '#2c4043'], [290, '#3f7a6a'], [345, '#54a58c'], [440, '#68bfa5']] },
  dark: { s2: '#272630' }, ponyIn: { s2: '#23222c' },
}
const kit = inkKit({ SIZE, W: 4096, H: 3584, SETS, hiAmp: arcAmp({ at: -8, wide: 11, fade: 26, spots: [[58, 16, .7], [302, 16, .7], [150, 26, .7], [214, 20, .6]] }), hiRow: a => { const d = Math.abs(((a + 540) % 360) - 180); return d < 40 ? 97 - 1.5 * smooth(0, 30, d) : 84 - 2 * smooth(60, 110, d) - 8 * smooth(130, 180, d) } }), { strip, fit, uvAt, panel } = kit
export const { HB, paintHair, fitPaint } = kit
const BK = strip({ pal: 'dark', flat: 1 }), BKP = strip({ pal: 'ponyIn', flat: 1 }), HD = () => [['head', 1]]
const FR = { pal: 'hair', lock: 8.5, mixW: 1, flow: .9, fine: .3, short: 1, root: 0, den: 10, shineL: 11, tooth: 1.9, shineSoft: .25, arcTop: .5, calm: .85 }, CP_ = { pal: 'cap', lock: 11, mixW: 1, flow: .8, fine: .5, shade: .85, lineK: .9, glow: { rows: [60, 118], n: 2, w: 5, c: '#4f4e5f', al: .6, soft: 1.8 }, root: 9, den: 7, shineL: 13, tooth: 2.6, shineSoft: .5, calm: .85 }
const mint = (k, r, r2) => [{ pal: k + 'T', rows: [r, 1e4], len: 16 }, { pal: k + 'M', rows: [r2, 1e4], len: 22 }], LK_ = { pal: 'lock', lock: 11.5, mixW: 1, flow: .8, fine: .5, lit: 0, shade: .9, lineK: .9, root: 8, den: 7.5, shineL: 12, tooth: 2.4, shineSoft: .4, calm: .85, glow: [{ rows: [60, 132], n: 3, w: 5, c: '#545366', al: .6, soft: 1.8 }, { rows: [168, 215], n: 2, w: 3, c: '#a6f3da', al: .5, soft: 1.2 }], mix: mint('lock', 140, 170) }, PN = { pal: 'pony', lock: 25, mixW: 1, flow: .9, fine: .3, lit: 0, shade: .6, root: 12, den: 4.4, noRing: 1, shineAt: .13, shineL: 15, tooth: 4, hiVar: .5, skipK: .4, calm: .4, lineK: .85, glow: [{ rows: [120, 236], n: 2, w: 8, c: '#4d4c5b', al: .45, soft: 2.4 }, { rows: [250, 410], n: 4, w: 10, c: '#a6f3da', al: .5, soft: 2.6 }], mix: mint('pony', 226, 288) }, DEEP = strip({ ...PN, pal: 'deep', mix: mint('deep', 240, 322), shine: 0, glow: null, den: 3, seed: 220 })
`)
s = s.replace(/const PANELS = \[\], BK = .*\n/, 'const PANELS = []\n')
// ---- 往上梳的一層：寬窄差多一點
R('[1.1, .7, 1.4, .8, 1.2, 1.5, .7, 1.3, .8, 1.5, .7, 1.2, 1]', '[1.1, .6, 1.5, .7, 1.3, 1.9, .6, 1.5, .7, 1.7, .6, 1.3, 1]')
s = s.replace(/tile: strip\(back \? 128 : 100, \{.*?seed: 101 \+ i \* 3 \}\)/, 'tile: strip({ ...CP_, seed: 101 + i })')
R('capAt(am + x * ah, r, .5), b0: 66, gap: .6', 'capAt(am + x * ah, r, .9), b0: 66'); R('lift: [.1, .45, 0, .4, .15, .5, 0][i % 7], bulge: .7, th: .7, over: .035, nX: 6, line: .8, skin: HD,', 'lift: [.2, 0, .5, .1, .3, .6, 0][i % 7], bulge: 1, th: 1.2, over: .05, nX: 8, line: .9, skin: HD,')
// ---- 瀏海
R('lerp(-30, -32, smooth(72, 98, r))', 'lerp(-34, -33.5, smooth(72, 98, r))'); R('[[[1, 117, .25]], [[1.2, 113.8, .2], [.8, 112.6, .25]], [[1, 118.6, .6]], [[1, 111, .1]]]', '[[[1, 107.4, .35]], [[.6, 105, .3], [1.4, 108.6, .5]], [[.6, 109.4, .6], [1.2, 114, .8]], [[1, 111.5, -.2]]]'); R('rs: [110, 109, 107, 99][i]', 'rs: [101, 99, 100, 97][i]'); R('const um = (u0 + u1) / 2, uh = (u1 - u0) / 2, tip = F[i][0][1]', 'const um = (u0 + u1) / 2, uh = (u1 - u0) / 2')
s = s.replace(/tile: strip\(\[130, 210, 170, 110\]\[i\], \{.*?\}\), back/, 'tile: strip({ ...FR, seed: 3 + i }), back').replace(/tile: strip\(110, \{ set: 'fringe'.*?\}\), back/, 'tile: strip({ ...FR, seed: 12 + i }), back')
R('lift: [.1, .6, .2, .8][i], bulge: .8, th: .9, over: .14', 'lift: [.1, .8, 1.5, .4][i], bulge: 1.2, th: 1.5, over: .2'); R("nX: 12, line: .9,", "nX: 12, line: 1.2, l0: 74,")
R('lift: [.5, .1][i], bulge: .8, th: .8, over: .02, nX: 7, line: .9', 'lift: [.9, .1][i], bulge: 1.2, th: 1.4, over: .02, nX: 8, line: 1.2'); R('lerp(30, 33, smooth(72, 98, r))', 'lerp(34, 34.5, smooth(72, 98, r))')
// ---- 長鬢
s = s.replace(/tile: strip\(\[130, 200, 160\]\[i\], \{.*?\}\), back/, "tile: strip({ ...LK_, ...(i ? {} : { pal: 'cheek', mix: null, glow: { rows: [60, 128], n: 2, w: 5, c: '#545366', al: .55, soft: 1.8 } }), seed: (s > 0 ? 30 : 40) + i }), back")
R('lift: [1.5, .7, 0][i], bulge: .75, th: 1.2, over: .06, nX: 9, line: 1,', 'lift: [2.3, 1.2, 0][i], bulge: 2, th: 2, over: .06, nX: 10, line: 1.1, ib: 60,')
// ---- 馬尾：外圈寬窄差更多，裡面一圈暗的，外面再壓幾束長短不同的
R('W = [1.5, .9, 1.35, .8, 1.6, .95, 1.4, 1]', 'W = [1.5, .8, 1.6, .7, 1.9, .8, 1.6, .9]')
s = s.replace(/tile: strip\(Math\.round\(118 \+ 44 \* W\[i\]\), \{.*?seed: 201 \+ i \}\), back/, 'tile: strip({ ...PN, seed: 201 + i }), back: DEEP, back0').replace(/(PANELS\.push\(\{ )tile: BKP, back: BKP, (at: \(x, r\) => curl\(am, x)/, "$1tile: DEEP, back: DEEP, $2")
R('lift: [.4, 2.2, 0, 1.8, .5, 2.4, .2, 1.6][i], bulge: 3, th: 2,', 'lift: [.4, 3, 0, 2.8, .8, 3.2, 0, 2.4][i], bulge: 2.8, th: 2.4,'); R('nX: 12, line: 1.05, sharp: .74,', 'nX: 12, line: .9, sharp: .8,')
R('// [跟著哪一片, 往旁邊轉多少', `// 壓在馬尾外面的長條：[角度, 半寬, 從哪一列, 到哪一列, 浮多高, 深色嗎]。角度 180 度＝背面；根部從 0 寬開始、藏在底下
;[[150, 10, 120, 372, 6, 0], [205, 12, 96, 398, 6.6, 0], [252, 9, 130, 350, 5.6, 0], [106, 9, 136, 384, 5.4, 0], [96, 3, 150, 402, 9, 0], [266, 3, 150, 392, 9, 0], [286, 8, 140, 376, 5, 0], [72, 8, 144, 366, 5, 0]].forEach(([a, h, r0, end, up, dk], i) => { const am = a * RAD, ah = h * RAD, o = { sw: .07 + .06 * H1(i, 3), fr: 6 + 1.5 * H1(i, 4), ph: am + H1(i, 5), r1: end - 96, end, th: .5 + .9 * H1(i, 6), z: -.6, sg: Math.sign(Math.sin(am)) || 1 }
  PANELS.push({ tile: strip({ ...PN, ...(dk ? { pal: 'deep', glow: null, mix: mint('deep', 240, 322) } : { mix: mint('pony', 226, 288) }), lock: 60, mixW: 0, root: 0, shine: 0, edge: .2, den: 3.6, seed: 240 + i }), back: DEEP, r0, l0: r0 + 22, rs: r0 + 90, n1: 12, n2: 26, bulge: 1.5, th: 1.2, lift: 0, over: 0, nX: 6, line: .6, sharp: .9, pw: 1.4, fingers: [[1, end, 0]],
    at: (x, r) => { const g = smooth(r0, r0 + 100, r), q = curl(am, x * lerp(.02, 1, g), ah, r, 1, o); return { p: add(q.p, q.n, lerp(-2.4, up, smooth(r0, r0 + 40, r))), n: q.n } }, skin: (x, r) => tail(am + x * ah, am, r) }) })
// [跟著哪一片, 往旁邊轉多少`)
// tail 要拿到區塊外面用
R('const TIPS = [290, 410], MAIN =', 'const MAIN ='); R("tail = (a, mid, r) => rowSkin(CX, lerp(a, mid, smooth(...TIPS, r)), r)\n", "0\n  tail = (a, mid, r) => rowSkin(CX, lerp(a, mid, smooth(...TIPS, r)), r)\n"); s = s.replace(', 0\n  tail =', '\n  tail =')
R('const CP = [], PJ', 'let tail; const TIPS = [290, 410], CP = [], PJ')
s = s.replace('halo(PANELS)\n', ''); R('pack(); b.tag', 'fit(PANELS); b.tag'); R('panel(b, { ...o, line: (o.line ?? 1) * 1.35 })', 'panel(b, o)')
R('Y(132.6) + R * Math.cos(a), -9 + R * Math.sin(a)]', 'STUD[1] - 1.6 + R * Math.cos(a), STUD[2] + R * Math.sin(a)]'); R('return [30.2 + .5 * Math.sin(c)', 'return [STUD[0] + .5 * Math.sin(c)'); R("  // 耳環\n", "  // 耳環\n  const STUD = studAt(head, CHIN)\n")
R('puffy(a, r) - 1.7)', '-.5)'); 
s = s.replace(/back0: BKP, /, '').replace(/(seed: 201 \+ i.*?)vb: 'r', /, '$1').replace(/(back: DEEP, at: \(x, r\) => curl\(am, x.*?)vb: 'r', /, '$1')
R('const wrap = u => 1.7 + 1.9 * smooth(-.1, .7, Math.cos(u * 6.2832))', 'const wrap = u => 3.3 + .8 * smooth(-.1, .7, Math.cos(u * 6.2832))'); R("mat = 'white', o = 4.15", "mat = 'white', o = 4.75")
// 馬尾下段：波浪慢慢進來、幅度小一點、段數多一點，邊線才不會有折角
R('wv = 12 * Math.sin(t * 6.6 + o.ph) * smooth(0, .4, t)', 'wv = 8.5 * Math.sin(t * 5.2 + o.ph) * smooth(0, .8, t)'); R('6 * Math.cos(t * 6 + o.ph) * smooth(.1, .6, t)', '5 * Math.cos(t * 5 + o.ph) * smooth(0, .85, t)'); R('n1: 12, n2: 17,', 'n1: 14, n2: 24,'); R('sw: .24 + .12 * H1(i, 3), fr: 9 + 2 * H1(i, 4)', 'sw: .19 + .1 * H1(i, 3), fr: 7.5 + 1.8 * H1(i, 4)')
// 底層在耳朵附近往上收，不要從髮片底下露出一個三角
R('const h = hem(a % 360) - .4,', 'const D = Math.abs(((a + 540) % 360) - 180), h = hem(a % 360) - .4 - 6 * smooth(58, 68, D) * smooth(116, 104, D),')
fs.writeFileSync(new URL('./hair.js', import.meta.url), s)
