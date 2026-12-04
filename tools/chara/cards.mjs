// 原創角色的設定卡（2026-12-04 使用者：「幫我設計這個遊戲的原生角色…先畫出可愛的 2D，再轉成 3D 模型，自己產」）。
// 同一張卡給 2D 設定圖（draw2d.mjs）和之後的 3D 模型用：髮型、配色、眼睛、表情、身高比例都從這裡讀。暫時版，等使用者挑。
export const TEAM = { jersey: '#ffffff', panel: '#ff7a2f', trim: '#1f2a52', shorts: '#1f2a52', shoe: '#ffffff', shoeTrim: '#ff7a2f', pad: '#2b2f45' };
export const CARDS = [
  { id: 'haru', name: '晴', kana: 'HARU', role: '主攻手', num: 5, line: '這球交給我！', h: 1.0, skin: '#ffe3cf', hair: '#f08a2c', hair2: '#c9601a', eye: '#ffb11f', eye2: '#c45a10', hairStyle: 'spiky', eyeStyle: 'round', mouth: 'open', brow: 'up', pose: 'fist', extra: 'ahoge' },
  { id: 'mio', name: '澪', kana: 'MIO', role: '舉球員', num: 2, line: '看我的手勢。', h: .97, skin: '#fff0e4', hair: '#2f3f7a', hair2: '#1f2a58', eye: '#5aa8ff', eye2: '#2456b8', hairStyle: 'bob', eyeStyle: 'calm', mouth: 'smile', brow: 'flat', pose: 'ball', extra: 'clip' },
  { id: 'ran', name: '嵐', kana: 'RAN', role: '攔中手', num: 11, line: '這裡過不去。', h: 1.08, skin: '#ffe9d6', hair: '#8fd3d0', hair2: '#5aa3a8', eye: '#2fb59a', eye2: '#167a6c', hairStyle: 'ponytail', eyeStyle: 'sharp', mouth: 'grin', brow: 'down', pose: 'block', extra: 'band' },
  { id: 'momo', name: '小桃', kana: 'MOMO', role: '接應／自由', num: 8, line: '掉不下來的啦～', h: .92, skin: '#ffeadf', hair: '#ff9ec4', hair2: '#e06a9c', eye: '#ff5f9a', eye2: '#b8306c', hairStyle: 'twin', eyeStyle: 'round', mouth: 'cat', brow: 'up', pose: 'peace', extra: 'ribbon' },
];
