// 澪的臉。沒寫的項目用 look-default.js 的共用底稿
import { EYES } from './eyes.js'
export const EYE = EYES.slender
export const FORM = { faceW: 1.535, jawW: 1.09, jawLow: 0.785, chinW: 0.45, eyeW: .435, eyeH: 0.24, eyeGap: .92, eyeTilt: 3.4, lidUp: 0.052, irisW: 0.308, noseY: .68, noseOut: .08, mouthY: 0.358, mouthW: .24, mouthEnd: .006 } // 瘦長的鵝蛋臉
export const BROW = { pts: [[.27, 1.205], [.5, 1.21], [.76, 1.185]], thick: .72 } // 細、平、低
export const MOUTH = { smile: [.06, .1], down: .04, end: [.05, -.05], w: [.38, .26, .32] } // 冷淡：小嘴、嘴角往下一點
export const NOSE = { tip: .45 }
export const BLUSH = { a: .2 }
export const MARKS = [{ kind: 'mole', x: 24.2, h: 31.1, r: .5 }] // 她左眼眼尾下面的痣
export const FACE = { brow: '#2c2f55' }
export const BANGS = [[-180, 470], [-160, 430], [-160, 340], [-120, 338], [-60, 332], [0, 326], [50, 318], [66, 306], [71, 260], [74, 190], [90, 208], [130, 262], [166, 308], [180, 334], [180, 200]]
export const LID = { shape: { up: [[0, 0], [.1, .58], [.3, .94], [.58, 1], [.84, .84], [1, 0]], low: [[0, 0], [.14, .55], [.4, .97], [.64, 1], [.88, .6], [1, 0]] }, band: { w: [[0, .35], [.3, 1.1], [.6, 1.6], [.85, 1.9], [1, 1.9]], tail: [5, .3], sag: .2 }, teeth: [[.92, 3, 14, 2, -.08]], low: { w: [[0, .02], [.5, .3], [1, 1.05]], teeth: [], color: ['#c08a90', '#5e3440'], inColor: '#cf9a9c' }, color: ['#1c0f16', '#38222c', '#8a4452'] } // 上眼皮平、半垂、眼尾微長，冷淡
export const CREASE = { color: '#9a5660', shade: '#dd9a98', shadeA: .4, gap: [.8, 1.3, 1] }
export const IRIS = { rim: '#1b2c5e', rimLow: '#3f86c4', top: '#1c3170', deep: '#2f62b0', main: '#4fa4e6', light: '#a8e4fc', glow: '#eefcff', accent: '#a9a4f6', pupil: [0, 0, 17, 28], pupilTop: '#0e1838', pupilLow: '#2f62a8', spark: .95 }
