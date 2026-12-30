// 小桃的臉。沒寫的項目用 look-default.js 的共用底稿
import { EYES } from './eyes.js'
export const EYE = EYES.round
export const FORM = { faceW: 1.63, jawW: 1.22, jawLow: .797, chinW: .48, eyeW: 0.429, eyeH: 0.297, eyeGap: .977, eyeTilt: 3.6, lidUp: 0.131, irisW: 0.305, noseY: .68, noseOut: .075, mouthY: .385, mouthW: .29, mouthEnd: .021 }
export const BROW = { pts: [[.36, 1.36], [.52, 1.4], [.7, 1.375]], thick: 1.15 }
export const MOUTH = { smile: [1.2, 1.2], end: [.6, .3], grin: { open: .6, smile: [.8, .8], cup: 1.5, bite: .13 } } // 開朗的笑
export const NOSE = { side: 0, tip: .5, light: '#ffffff' }
export const BLUSH = { color: '#ff929e', a: .34 }
export const MARKS = [{ kind: 'tape', x: 21.5, h: 22.6, w: 3, l: 8.2, a: -52 }, { kind: 'tape', x: -21.8, h: 23.8, w: 3, l: 7.6, a: 40 }, { kind: 'gauze', x: -19.6, h: 17.6, s: 7.2, a: 38 }] // 兩頰 OK 繃，她右臉一塊紗布
export const FACE = { lineAt: [[2, 3.4], [8, 2.5], [15, 3.2], [23, 2.4], [32, 2.2], [60, 2.2]], brow: '#b07482', shadow: '#f7d3c8' }
export const BANGS = [[-178,552],[-163,402],[-149,333],[-125,318],[-103,294],[-82,309],[-53,326],[-36,299],[-10,328],[10,361],[29,330],[43,304],[58,321],[77,299],[96,304],[134,330],[158,348],[168,412],[178,552],[180,200],[-180,200]]
export const LID = { band: { w: [[0, .35], [.25, 1.15], [.55, 1.85], [.8, 2.4], [1, 2.2]], tail: [3.4, .6] }, teeth: [[.98, 5.2, 20, 2, -.16], [.84, 5.2, 36, 1.5, -.2], [.66, 4.4, 54, 1.3, -.2], [.46, 3.3, 72, 1.1, -.18]], color: ['#1c0f12', '#33191d', '#7a3f48'], low: { color: ['#c98088', '#6a2f38'], inColor: '#d8959a' } }
export const CREASE = { color: '#b56a6c', shade: '#f08f98' }
export const IRIS = { rim: '#5e0c3e', rimLow: '#c4307f', line: 8, top: '#a3126a', deep: '#dd2c92', main: '#f7529f', light: '#ffa9da', glow: '#fff0fa', accent: '#ff8a7a', pupil: [0, 2, 21, 25], pupilTop: '#6a0640', pupilLow: '#d0246f', spark: 1.15 }
