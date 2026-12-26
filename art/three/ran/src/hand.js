import { Y } from './geo.js'
import { makeHand } from './handmesh.js'
// 手是全隊共用的 handmesh.js（正本在 art/three/shared/hand.js）；這裡只給手腕的位置
export const HAND = makeHand({ origin: [143, Y(351), -2] })
export const { at, FINGERS, fingerAxis, fingerPoint, handSpace } = HAND
