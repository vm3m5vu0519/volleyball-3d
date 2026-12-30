// 茜的臉。沒寫的項目用 look-default.js 的共用底稿；每項的意思也在那裡
import { EYES } from './eyes.js'
export const EYE = EYES.upturn
export const FORM = { eyeTilt: 10.8, lidUp: .035, irisW: .302, eyeW: .42, eyeH: .262, mouthW: .3, mouthY: .365, mouthEnd: .023, chinW: .45, jawLow: .79, noseY: .665 }
export const BROW = { pts: [[.25, 1.165], [.45, 1.255], [.68, 1.285]], thick: 1.15, leftUp: .3 } // 位置照立繪量的；她左邊那道挑高一點
export const LID = { color: ['#160a0a', '#23100e', '#7a3020'], shape: { low: [[0, 0], [.2, .7], [.42, 1], [.7, .97], [.9, .55], [1, 0]] }, band: { w: [[0, .05], [.14, .26], [.32, .9], [.55, 1.35], [.8, 1.95], [1, 2.2]], inner: [-.4, -.1], fade: .26 } } // 內眼角的線收細，側面才沒有深色鉤
export const MOUTH = { smile: [2.1, 1.9], end: [1.5, 1.1], w: [.52, .6, 1], flat: 2.7 } // 自信的笑：寬、中間平，兩端深色的小勾往上，她左邊多一點
export const BLUSH = { a: .22, joy: .22 }
export const FACE = { brow: '#8f4530' }
export const IRIS = { rim: '#062f38', rimLow: '#128088', top: '#04323e', deep: '#0b7a86', main: '#1fc0c2', light: '#86f2e8', glow: '#effffb', accent: '#7fc4ff', pupilTop: '#021a20', pupilLow: '#0c6a72' }
export const BANGS = [[-180, 460], [-177, 447], [-154, 410], [-146, 330], [-119, 300], [-69, 276], [-62, 276], [-52, 303], [-12, 284], [0, 288], [10, 311], [69, 258], [100, 220], [108, 220], [135, 285], [154, 410], [177, 447], [180, 460], [180, 200], [-180, 200]]
