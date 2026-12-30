import { Y } from './geo.js'
import { makeHand } from './handmesh.js'
// 手的形狀在 handmesh.js（八個人同一份）；這裡只給手腕的位置和大小。雪的手指修長一點
export const HAND = makeHand({ origin: [141.1, Y(360.6), -2], k: 1.07, finger: 1.04, thick: .93, palm: .97 })
export const { at, FINGERS, fingerAxis, fingerPoint, handSpace } = HAND
