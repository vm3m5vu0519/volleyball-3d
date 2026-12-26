import { Y } from './geo.js'
// Hand space of the left hand at rest: d = down the hand, o = back of the hand, f = toward the thumb
const d = [.553, -.828, .09], o = [.832, .555, 0], f = [0, .1, 1]
export const at = (t, x, y) => [141.1, Y(360.6), -2].map((v, i) => v + 1.02 * (d[i] * t + o[i] * x + f[i] * y))
// index, middle, ring, little finger and thumb: base along and across the palm, length, radius, spread, joints
export const FINGERS = [{ y0: 8.9, len: 31, r: 2.95, sp: 5.6, t0: 25.6, c: 5 }, { y0: 3.3, len: 35.5, r: 3, sp: 1.4, t0: 27, c: 6.4 }, { y0: -2.4, len: 33, r: 2.92, sp: -2.4, t0: 27, c: 7.6 }, { y0: -7.8, len: 26.5, r: 2.55, sp: -6.2, t0: 25, c: 8 }].map(F => ({ ...F, joints: [0, .42, .70] })).concat([{ thumb: true, len: 35, r: 3.3, joints: [.05, .42, .72] }])
export const fingerAxis = (F, s) => F.thumb ? [2 + s * 33, -2.4 - 2.6 * s - 1.8 * s * s, 4.4 + 18.4 * Math.sin(s * 1.42) - 1.2 * s ** 3] : [F.t0 + s * F.len - 1.2 * s ** 3, -(F.c ?? 7) * Math.max(0, s) ** 1.8 + 12 * Math.min(0, s), F.y0 + F.sp * (s - .35 * s * s)]
export const fingerPoint = (F, s) => at(...fingerAxis(F, s))
