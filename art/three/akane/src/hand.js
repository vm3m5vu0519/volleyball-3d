import { Y } from './geo.js'
// Hand space of the left hand at rest: d = down the hand, o = back of the hand, f = toward the thumb
const d = [.553, -.828, .09], o = [.832, .555, 0], f = [0, .1, 1]
export const at = (t, x, y) => [143, Y(351), -2].map((v, i) => v + 1.08 * (d[i] * t + o[i] * x + f[i] * y))
// index, middle, ring, little finger and thumb: base along and across the palm, length, radius, spread, joints
export const FINGERS = [{ y0: 8.8, len: 28, r: 3.05, sp: 4.4, t0: 25.4 }, { y0: 3.2, len: 31.6, r: 3.15, sp: 1, t0: 26.6 }, { y0: -2.5, len: 29.8, r: 3.05, sp: -2, t0: 26.6 }, { y0: -7.7, len: 24.4, r: 2.65, sp: -5.4, t0: 24.8 }].map(F => ({ ...F, joints: [0, .42, .70] })).concat([{ thumb: true, len: 25, r: 4.45, joints: [.05, .40, .70] }])
export const fingerAxis = (F, s) => F.thumb ? [1 + s * 25, -1.5 - 3 * s, 8 + 10.5 * Math.sin(s * 1.8)] : [F.t0 + s * F.len, -(7.4 - F.y0 * .42) * s * s, F.y0 + F.sp * s]
export const fingerPoint = (F, s) => at(...fingerAxis(F, s))
