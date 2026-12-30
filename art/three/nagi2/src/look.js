// 凪的臉。沒寫的項目用 look-default.js 的共用底稿
import { EYES } from './eyes.js'
export const EYE = EYES.slender
export const FORM = { faceW: 1.602, jawW: 1.06, jawLow: 0.79, chinW: 0.45, eyeW: .435, eyeH: 0.238, eyeGap: .905, eyeTilt: 5.6, lidUp: 0.074, irisW: 0.3, noseY: .64, noseOut: .078, noseW: .104, mouthY: .355, mouthW: .295, mouthEnd: .023 } // 量測目標表；眼睛、虹膜照立繪的感覺放大
export const BROW = { pts: [[.26, 1.255], [.52, 1.285], [.83, 1.25]], thick: 1 } // 平順細長的眉
export const MOUTH = { smile: [1.25, 1.25], w: [.5, .5, .7], end: [.9, .55] } // 兩邊一樣高的溫柔微笑
export const NOSE = { side: 0, tip: .55 }
export const BLUSH = { h: 27, rx: 12, ry: 6, a: .15 }
export const FACE = { brow: '#5e4432' }
export const BANGS = [[-178,531],[-163,434],[-149,348],[-130,318],[-101,275],[-74,256],[-53,285],[-24,318],[10,340],[29,333],[48,338],[77,323],[106,326],[134,328],[154,348],[168,434],[178,531],[180,200],[-180,200]]
export const LID = { shape: { up: [[0, 0], [.12, .56], [.34, .94], [.56, 1], [.82, .74], [1, 0]], low: [[0, 0], [.16, .6], [.4, .96], [.66, 1], [.88, .7], [1, 0]] }, band: { w: [[0, .4], [.25, 1.4], [.5, 2], [.8, 2.2], [1, 2]], tail: [3.8, .7], sag: .3 }, teeth: [[.92, 2.8, 22, 2.2, -.1]], low: { teeth: [], color: ['#b88468', '#4a3426'], inColor: '#cf9a80' }, color: ['#120d0a', '#241a14', '#6a4a36'] } // 濃黑、中間拱起來的上眼皮，下緣平，溫和
export const CREASE = { color: '#a06a54', shade: '#e09c80', shadeA: .4 }
export const IRIS = { rim: '#20401a', rimLow: '#8fb63a', top: '#1f4718', deep: '#3f7c24', main: '#86b935', light: '#d4ea6c', glow: '#fbfcc8', accent: '#ffe27a', pupil: [0, 0, 17, 27], pupilTop: '#12300f', pupilLow: '#3c7a24' }
