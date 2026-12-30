import { Y } from './geo.js'
import { makeHand } from './handmesh.js'
// 手的形狀在 handmesh.js（八個人同一份）；這裡只給手腕的位置和大小。小桃的手小、手指短一點
export const HAND = makeHand({ origin: [143, Y(351), -2], k: 1.04, finger: .92, thumb: .96, thick: .94, palm: .98 })
export const { at, FINGERS, fingerAxis, fingerPoint, handSpace } = HAND
