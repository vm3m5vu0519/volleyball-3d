import { Y } from './geo.js'
import { makeHand } from './handmesh.js'
// 手的形狀在 handmesh.js；這裡只給手腕的位置和茜的大小（手腕到中指尖約 63 單位＝15 公分，跟立繪的手臉比例一樣）
export const HAND = makeHand({ origin: [143, Y(351), -2], k: 1.08, finger: .98 })
export const { at, FINGERS, fingerAxis, fingerPoint, handSpace } = HAND
