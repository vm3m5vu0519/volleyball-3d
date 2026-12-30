// 光的臉。沒寫的項目用 look-default.js 的共用底稿
import { EYES } from './eyes.js'
export const EYE = EYES.upturn
export const FORM = { faceW: 1.576, jawW: 1.142, jawLow: .83, chinW: .47, eyeW: .435, eyeH: 0.25, eyeGap: .87, eyeTilt: 6.2, lidUp: 0.082, irisW: 0.272, noseY: .7, noseOut: .078, mouthY: .39, mouthW: .312, mouthEnd: .021 }
export const BROW = { pts: [[.27, 1.2], [.46, 1.265], [.68, 1.262]], thick: 1.15 } // 壓低往外挑：淘氣、有幹勁
export const MOUTH = { smile: [1.1, 1.1], end: [.12, .05], w: [.3, .42, .5], grin: { open: .7, smile: [.76, .76], cup: 1, bite: 0 } } // 大笑加一顆虎牙
export const NOSE = { side: 0, tip: .6 }
export const BLUSH = { a: .24 }
export const FACE = { lineAt: [[2, 3.4], [8, 2.5], [15, 3.2], [23, 2.4], [32, 2.2], [60, 2.2]], toothShade: '#efebf1', brow: '#c08f6a', shadow: '#fadccf' }
export const BANGS = [[-178,498],[-158,396],[-144,345],[-115,318],[-82,280],[-70,316],[-55,321],[-43,280],[-14,353],[7,380],[24,343],[41,309],[48,348],[58,309],[67,289],[96,316],[130,340],[149,348],[163,402],[178,498],[180,200],[-180,200]]
export const LID = { shape: { up: [[0, 0], [.13, .54], [.36, .93], [.6, 1], [.86, .72], [1, 0]] }, band: { w: [[0, .3], [.25, .8], [.55, 1.25], [.8, 1.8], [1, 1.9]], tail: [3.8, 1.7] }, teeth: [[.94, 3.4, 36, 2.6, -.14]], low: { from: .4, teeth: [], color: ['#cf9468', '#6a3c22'], inColor: '#dda27c' }, color: ['#24120b', '#45281a', '#9a6240'] } // 圓、亮、眼尾翹，線比較細的棕色，貓一樣
export const CREASE = { color: '#b8774e', shade: '#efa27c', shadeA: .42 }
export const IRIS = { rim: '#6e3c08', rimLow: '#c98612', line: 9, top: '#7c4406', deep: '#c77f0c', main: '#f6b820', light: '#ffe678', glow: '#fffde0', accent: '#ffb24a', pupil: [0, -1, 15, 24], pupilTop: '#4a2006', pupilLow: '#94500e', spark: 1.05 }
