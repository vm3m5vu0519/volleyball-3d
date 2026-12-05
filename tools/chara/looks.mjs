// 原創角色的外觀：中文設定卡＋ Danbooru 風格英文標籤（照 MECH-CORDON 立繪工房的寫法：提到的東西都會被畫出來，角色沒有的不要寫）。
// 畫風方向：手遊立繪——七頭身以上、臉小、四肢修長、細線、賽璐璐加漸層、黑白底配一個強調色、機能風混運動服。只取方向，不照任何既有角色。
export const STYLE = 'official art, game cg, (wuthering waves:0.6), newest, extremely detailed, intricate details, detailed clothes, fabric texture, detailed eyes, beautiful detailed face, glossy hair, hair highlights, soft shading, gradient shading, subtle rim light, sharp focus';
export const NEG = 'lowres, bad anatomy, bad hands, extra fingers, missing fingers, text, letters, logo, emblem, signature, watermark, username, artist name, jpeg artifacts, blurry, worst quality, low quality, chibi, child, dark background, gradient background, halo, mascot, weapon, sword, multiple views';
export const POSES = {
  full: { w: 832, h: 1216, prompt: 'full body, standing, contrapposto, (holding volleyball:1.2), (volleyball (object):1.1), ball under arm, hand on own hip, looking at viewer, white background, simple background', neg: 'cropped legs, out of frame, feet out of frame' },
  cowboy: { w: 832, h: 1216, prompt: 'cowboy shot, standing, holding volleyball, looking at viewer, white background, simple background', neg: '' },
  apose: { w: 832, h: 1216, prompt: 'full body, straight-on, a-pose, arms at sides, arms away from body, standing straight, legs slightly apart, looking at viewer, white background, simple background, flat lighting', neg: 'holding, ball, dynamic pose, shadow, cropped legs, feet out of frame' },
};
export const LOOKS = {
  haru: {
    name: '晴',
    zh: `【人設】晴，5 號，主攻手。全隊的王牌，愛笑、好勝，越關鍵越敢打。十九歲上下。
【臉】小臉，眼尾微微上揚的橘金色眼睛，自信的笑。
【髮型】白色短髮（到下巴），不對稱瀏海，髮內側是橘色，頭頂一撮翹毛。
【服裝】黑白底、橘色點綴的機能風球衣：無袖高領黑白拼接上衣，單邊黑色長袖套，披一件滑到肩下的短版黑外套（橘色滾邊），黑色短褲配橘色織帶和腰帶，單邊大腿束帶，黑色護膝，白色高筒運動鞋。
【姿勢】站姿，一手把排球夾在腰側，一手叉腰。
【不要出現】武器、文字和標誌、吉祥物、深色背景、露肚、大胸。`,
    prompt: '1girl, solo, original, young woman, slender, athletic, toned, long legs, small face, medium breasts, white hair, short hair, bob cut, asymmetrical bangs, colored inner hair, (orange inner hair:1.1), ahoge, (orange eyes:1.1), tsurime, confident smile, sportswear, techwear, sleeveless turtleneck, volleyball uniform, two-tone shirt, black and white shirt, asymmetrical clothes, single arm sleeve, black arm sleeve, cropped jacket, black jacket, off shoulder, jacket partially removed, orange trim, (black shorts:1.3), short shorts, bare legs, orange straps, belt, thigh strap, black knee pads, white high-top sneakers, black and white color scheme, orange accents',
    neg: 'pantyhose, leggings, tights, pants, bodysuit, skin tight, impossible clothes, covered navel, abs, long hair, ponytail, twintails, navel, midriff, crop top, cleavage, large breasts, skirt, hat, glasses, red, blue, green, pink, purple',
  },
};
