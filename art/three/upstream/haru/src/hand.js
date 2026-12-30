import { Y } from './geo.js'
// Hand space of the left hand at rest: d = down the hand, o = back of the hand, f = toward the thumb
const d = [.553, -.828, .09], o = [.832, .555, 0], f = [0, .1, 1]
export const at = (t, x, y) => [143, Y(351), -2].map((v, i) => v + 1.08 * (d[i] * t + o[i] * x + f[i] * y))
// index, middle, ring, little finger and thumb: base along and across the palm, length, radius, spread, joints
export const FINGERS = [{ y0: 9.2, len: 25, r: 3.1, sp: 1.6, t0: 27 }, { y0: 3.4, len: 28.5, r: 3.2, sp: .4, t0: 28.5 }, { y0: -2.6, len: 27, r: 3.1, sp: -.7, t0: 28.5 }, { y0: -8.2, len: 22, r: 2.7, sp: -2, t0: 26.5 }].map(F => ({ ...F, joints: [0, .42, .70] })).concat([{ thumb: true, len: 25, r: 4.8, joints: [.05, .40, .70] }])
export const fingerAxis = (F, s) => F.thumb ? [1 + s * 25, -1.5 - 3 * s, 8 + 7.5 * Math.sin(s * 1.9)] : [F.t0 + s * F.len, -5 * s * s, F.y0 + F.sp * s]
export const fingerPoint = (F, s) => at(...fingerAxis(F, s))
