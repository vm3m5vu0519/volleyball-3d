import { Y } from './geo.js'
import { makeHand } from './handmesh.js'
// 手的形狀在 handmesh.js（八個人同一份）；這裡只給手腕的位置和大小。
export const HAND = makeHand({ origin: [143, Y(351), -2], k: 1.08, finger: .98 })
export const { at, FINGERS, fingerAxis, fingerPoint, handSpace } = HAND
