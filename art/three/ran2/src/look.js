// 嵐的臉。沒寫的項目用 look-default.js 的共用底稿
import { EYES } from './eyes.js'
export const EYE = EYES.upturn
export const FORM = { chinLen: 0.205, faceW: 1.4, jawW: .97, jawLow: 0.73, chinW: 0.405, eyeW: .435, eyeH: 0.21, eyeGap: .82, eyeTilt: 10.8, lidUp: 0.05, irisW: .262, noseY: .65, noseOut: .085, mouthY: .365, mouthW: .2, mouthEnd: .006 } // 尖下巴，八位裡下半臉最窄
export const BROW = { pts: [[.2, 1.18], [.45, 1.278], [.75, 1.355]], thick: .72 } // 直眉，眉頭壓低往內斜
export const MOUTH = { smile: [0, 0], down: 0, end: [.1, -.1], w: [.42, .2, .42], lipW: .4, lip: 'rgba(214,128,108,.35)' } // 不笑，平的小嘴
export const NOSE = { tip: .45 }
export const BLUSH = { a: .12, joy: .25 }
export const FACE = { brow: '#2b2a31' }
export const BANGS = [[-180, 420], [-162, 392], [-146, 382], [-128, 352], [-100, 354], [-78, 366], [-56, 356], [-40, 350], [-16, 362], [0, 370], [12, 348], [28, 326], [46, 262], [60, 216], [88, 216], [110, 282], [140, 325], [160, 375], [180, 420], [180, 200]]
export const LID = { shape: { up: [[0, 0], [.14, .42], [.38, .82], [.64, 1], [.87, .8], [1, 0]], low: [[0, 0], [.22, .55], [.48, .96], [.7, 1], [.9, .56], [1, 0]] }, band: { w: [[0, .35], [.25, .95], [.55, 1.5], [.8, 2.2], [1, 2.4]], tail: [5, 2.4], fade: .2, inner: [-.15, 0] }, teeth: [[.7, 2.6, 52, 1.7, -.12], [.83, 3.6, 42, 2.1, -.14], [.95, 4.8, 31, 2.8, -.14]], low: { teeth: [], color: ['#b06a62', '#4a2830'], inColor: '#c98a80' }, color: ['#0c0a0e', '#1a171d', '#5a343a'] } // 細長上挑、上眼皮壓住虹膜，兇
export const CREASE = { color: '#8f4440', shade: '#d66864', shadeA: .55, gap: [.7, 1.3, .8] } // 偏紅的眼影
export const IRIS = { rim: '#0b2f2c', rimLow: '#1f7d66', top: '#0b3f3a', deep: '#15806a', main: '#3cc59e', light: '#a5f7d6', glow: '#ecfff7', accent: '#7fd6f6', pupil: [0, 2, 16, 27], pupilTop: '#04191a', pupilLow: '#0e5248', spark: .9 }
