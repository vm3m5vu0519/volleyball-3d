// 捏臉的參數。1（或 0）＝範本的樣子，改這裡就好，臉的形狀、五官貼圖、睫毛、臉部骨頭會一起跟著動
//   eye 眼睛大小、eyeX 眼距（到中線）、eyeY 眼睛高度、tilt 眼尾上揚（弧度）、chin 下半臉長短、jaw 下巴寬窄、flat 臉的陰影（越大越少）
//   nose 鼻子上下（負的往上）、noseInk 鼻子線條濃淡、mouth 嘴寬、mouthY 嘴上下、lips 唇色濃淡、browY 眉毛上下、browTilt 眉尾上揚、browThin 眉毛粗細、blush 腮紅
export const FACE = { lidUp: 0.84, lidLow: 0.86, eye: 1.14, eyeX: 80, eyeY: 359, tilt: 0, chin: 1, jaw: 0.94, flat: 1.5, nose: 0, noseInk: 0.12, mouth: 0.85, mouthY: 0, lips: 0.12, browY: 0, browTilt: 0, browThin: 0.6, blush: 1 }
// 瀏海落在臉上的影子：照這個角色的瀏海下緣描，[往她左手邊的距離, 高度]（跟五官同一個座標，眼睛約在 360）
export const BANGS = [[-180, 452], [-128, 432], [-118, 374], [-97, 366], [-80, 342], [-60, 342], [-34, 344], [-10, 320], [22, 285], [32, 250], [66, 224], [100, 262], [126, 306], [165, 346], [180, 360]]
