import * as L from './look.js'
import { DEF } from './look-default.js'
// 把一位角色的 look.js 疊在共用底稿上。look.js 只要寫跟底稿不一樣的地方
const isObj = v => v && typeof v === 'object' && !Array.isArray(v), mix = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b || {})) o[k] = isObj(v) && isObj(a[k]) ? mix(a[k], v) : v; return o }
const E = L.EYE || {}, one = k => mix(mix(DEF[k], E[k]), L[k])
export const FORM = { ...E.form, ...L.FORM }, BROW = one('BROW'), LID = one('LID'), PROFILE = one('PROFILE'), CREASE = one('CREASE'), MOUTH = one('MOUTH'), NOSE = one('NOSE'), BLUSH = one('BLUSH'), FACE = one('FACE'), IRIS = one('IRIS'), MARKS = L.MARKS || DEF.MARKS, BANGS = L.BANGS || []
