import { Y } from './geo.js'
import { makeHand } from './handmesh.js'
// 手是全隊共用的 handmesh.js（正本在 art/three/shared/hand.js，內容不改）；這裡只給手腕的位置和小桃的大小：手小、手指短一點
export const HAND = makeHand({ origin: [143, Y(351), -2], k: 1.04, finger: .92, thumb: .96, thick: .94, palm: .98 })
export const { at, FINGERS, fingerAxis, fingerPoint, handSpace } = HAND
