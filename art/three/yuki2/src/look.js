// 雪的臉。沒寫的項目用 look-default.js 的共用底稿
import { EYES } from './eyes.js'
export const EYE = EYES.droop
export const FORM = { lidOut: -0.018,faceW: 1.616, jawW: 1.13, jawLow: 0.86, chinW: 0.48, chinLen: 0.173, eyeW: 0.429, eyeH: 0.183, eyeGap: 0.905, eyeTilt: 0.64, lidUp: 0.078, irisW: 0.268, noseY: 0.64, noseOut: 0.078, noseW: 0.104, mouthY: 0.355, mouthW: 0.31, mouthEnd: 0.013}
export const BROW = { pts: [[.3, 1.34], [.5, 1.4], [.74, 1.31]], thick: 1.1, move: .12 } // 瀏海上那組眉是畫死的，所以真的眉毛幾乎不動。彎彎的細眉，眉尾往下
export const MOUTH = { smile: [1.35, 1.35], w: [.45, .45, .6], end: [.9, .5] } // 淺淺的、兩邊一樣高的笑
export const NOSE = { tip: .45 }
export const BLUSH = { a: .13 }
export const FACE = { brow: '#7a5f9e' }
export const BANGS = [[-178,250],[-163,285],[-154,314],[-115,313],[-110,307],[-106,316],[-58,322],[-43,321],[-29,318],[-24,323],[38,323],[48,326],[82,323],[86,318],[91,315],[154,314],[163,285],[178,250],[180,200],[-180,200]]
export const LID = { color: ['#2a1420', '#4e2a3c', '#a0646c'], low: { color: ['#c08a88', '#74404a'], inColor: '#cf9d98' }, white: { shade: '#b0aad0' } }
export const CREASE = { color: '#9c5f5a', shade: '#e8a795', shadeA: .5, shadeUp: 1.8, gap: [.9, 1.5, 1.1] }
export const IRIS = { rim: '#3d2a6e', rimLow: '#8a66c0', line: 8, top: '#3a2768', deep: '#7452ae', main: '#a884dc', light: '#d8c0f6', glow: '#fbf4ff', accent: '#f0a6d8', pupil: [0, 0, 17, 27], pupilTop: '#2a184e', pupilLow: '#6a48a6', spark: .95 }
