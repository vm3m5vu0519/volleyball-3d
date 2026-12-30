// 空的臉。沒寫的項目用 look-default.js 的共用底稿
import { EYES } from './eyes.js'
export const EYE = EYES.upturn
export const FORM = { faceW: 1.589, jawW: 1.17, jawLow: 0.755, chinW: 0.46, eyeW: .435, eyeH: 0.198, eyeGap: .95, eyeTilt: 10, lidUp: 0.055, irisW: 0.278, noseY: .624, noseOut: .085, mouthY: .375, mouthW: .33, mouthEnd: .017 }
export const BROW = { pts: [[.15, 1.05], [.48, 1.215], [.92, 1.41]], thick: 1.4 } // 眉頭壓低、長長地往外挑
export const MOUTH = { smile: [1.3, 1.3], grin: { open: .4, smile: [.8, .8], cup: .95 } } // 挑釁的露齒笑
export const NOSE = { side: -1, tip: .5 }
export const BLUSH = { a: .08, joy: .15 }
export const FACE = { brow: '#151b38' }
export const BANGS = [[-180, 460], [-177, 447], [-108, 336], [-104, 351], [-96, 304], [-88, 298], [-81, 298], [-69, 334], [-38, 372], [-35, 352], [-27, 352], [31, 402], [35, 332], [54, 275], [65, 275], [96, 311], [104, 351], [108, 336], [177, 447], [180, 460], [180, 200], [-180, 200]]
export const LID = { shape: { up: [[0, 0], [.13, .48], [.36, .88], [.62, 1], [.86, .84], [1, 0]] }, band: { w: [[0, .35], [.25, 1], [.55, 1.55], [.8, 2.2], [1, 2.4]], tail: [5.4, 1.8], sag: .5 }, teeth: [[.94, 4, 26, 3.2, -.12]], low: { w: [[0, .02], [.5, .3], [1, 1.3]], teeth: [], color: ['#a8788c', '#2c2c44'], inColor: '#c98f90' }, color: ['#0b0c14', '#161828', '#3a4470'] } // 粗黑、直直往外拉的上眼線，挑釁
export const CREASE = { color: '#a4604f', shade: '#e08a7c', gap: [.6, .9, .6] }
export const IRIS = { rim: '#06305c', rimLow: '#0f86bc', top: '#063a70', deep: '#0a6cb4', main: '#17aee6', light: '#8cecff', glow: '#ecfeff', accent: '#7f9cff', pupil: [0, 1, 17, 27], pupilTop: '#031a34', pupilLow: '#0a5a96', spark: .95 }
