// 原創角色的外觀：中文設定卡＋ Danbooru 風格英文標籤（照 MECH-CORDON 立繪工房的寫法：提到的東西都會被畫出來，角色沒有的不要寫）。
// 畫風方向：手遊立繪——七頭身以上、臉小、四肢修長、細線、賽璐璐加漸層、黑白底配一個強調色、機能風混運動服。只取方向，不照任何既有角色。
export const STYLE = 'official art, game cg, (wuthering waves:0.6), newest, extremely detailed, intricate details, detailed clothes, fabric texture, detailed eyes, beautiful detailed face, glossy hair, hair highlights, soft shading, gradient shading, subtle rim light, sharp focus';
export const NEG = 'lowres, bad anatomy, bad hands, extra fingers, missing fingers, text, letters, numbers, jersey number, clothes writing, print, logo, emblem, signature, watermark, username, artist name, jpeg artifacts, blurry, worst quality, low quality, chibi, child, dark background, gradient background, halo, mascot, weapon, sword, multiple views';
export const POSES = {
  full: { w: 832, h: 1216, prompt: 'full body, standing, contrapposto, (holding volleyball:1.2), (volleyball \(object\):1.1), ball under arm, hand on own hip, looking at viewer, white background, simple background', neg: 'cropped legs, out of frame, feet out of frame, multiple balls, floating ball, shadow, grey background' },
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
  mio: {
    name: '澪',
    zh: `【人設】澪，2 號，舉球員。全隊的大腦，話少、冷靜，習慣先看完對面站位才出手。二十歲上下。
【臉】小臉，眼尾平、偏細長的冰藍色眼睛，表情淡，嘴角只有一點點笑。
【髮型】深藍黑色長直髮到腰，齊瀏海，髮內側是淺藍色，右側一個銀色髮夾。
【服裝】黑白底、冰藍點綴的機能風球衣：無袖高領黑白拼接排球上衣，外面一件半透明的白色短版防風外套（冰藍滾邊），黑色短褲配冰藍織帶和腰帶，露指手套，黑色護膝，白色運動鞋。
【姿勢】站姿，雙手在胸前捧著排球。
【不要出現】武器、文字和標誌、眼鏡、深色背景、露肚、大胸。`,
    prompt: '1girl, solo, original, young woman, slender, tall, long legs, small face, small breasts, (dark blue hair:1.2), (black hair:0.6), very long hair, straight hair, blunt bangs, colored inner hair, (light blue inner hair:1.1), silver hairclip, (ice blue eyes:1.1), calm, expressionless, light smile, closed mouth, sportswear, techwear, sleeveless turtleneck, volleyball uniform, two-tone shirt, (black and white shirt:1.2), black turtleneck, cropped jacket, white jacket, see-through jacket, open jacket, light blue trim, (black shorts:1.3), short shorts, bare legs, light blue straps, belt, fingerless gloves, black knee pads, white sneakers, black and white color scheme, light blue accents',
    pose: 'full body, standing, (holding volleyball:1.2), (volleyball \\(object\\):1.1), holding ball with both hands, ball in front of chest, looking at viewer, white background, simple background',
    neg: 'pantyhose, leggings, tights, pants, bodysuit, skin tight, impossible clothes, covered navel, abs, short hair, ponytail, twintails, navel, midriff, crop top, cleavage, large breasts, skirt, hat, glasses, red, orange, green, pink, purple, yellow',
  },
  ran: {
    name: '嵐',
    zh: `【人設】嵐，11 號，攔中手。全隊最高，嘴硬心軟，網前一步都不讓。二十歲上下。
【臉】小臉，眼尾上揚的銳利薄荷綠眼睛，不服輸的表情，嘴抿著。
【髮型】黑色長髮綁高馬尾，髮尾漸層成薄荷綠，兩側留長鬢髮，額頭一條薄荷綠運動頭帶。
【服裝】黑白底、薄荷綠點綴的機能風球衣：無袖高領、黑色為主的排球上衣（白色滾邊），短版黑外套綁在腰上，黑色短褲配薄荷綠織帶，雙臂白色護臂套，手指纏白色運動貼布，黑色護膝，白色高筒運動鞋。
【姿勢】站姿，雙手抱胸，排球夾在手臂下。
【不要出現】武器、文字和標誌、深色背景、露肚、大胸。`,
    prompt: '1girl, solo, original, young woman, slender, very tall, athletic, toned, long legs, small face, medium breasts, black hair, long hair, high ponytail, gradient hair, (mint green hair tips:1.1), sidelocks, (mint green headband:1.2), sweatband, (mint green eyes:1.1), tsurime, sharp eyes, serious, closed mouth, sportswear, techwear, sleeveless turtleneck, volleyball uniform, (black shirt:1.2), white trim, (jacket around waist:1.1), (black jacket:1.2), (black shorts:1.3), short shorts, bare legs, mint green straps, belt, (white arm sleeves:1.2), bandaged fingers, black knee pads, white high-top sneakers, black and white color scheme, mint green accents',
    pose: 'full body, standing, crossed arms, (volleyball \\(object\\):1.1), ball under arm, looking at viewer, white background, simple background',
    neg: 'pantyhose, leggings, tights, pants, bodysuit, skin tight, impossible clothes, covered navel, abs, short hair, twintails, navel, midriff, crop top, cleavage, large breasts, skirt, hat, glasses, red, orange, blue, pink, purple, yellow',
  },
  momo: {
    name: '小桃',
    zh: `【人設】小桃，8 號，自由球員。全隊最矮也最吵，什麼球都想救，摔了馬上爬起來。十八歲上下（成年，只是個子小）。
【臉】圓一點的小臉，大大的桃紅色眼睛，張嘴大笑，左臉頰一塊 OK 繃。
【髮型】淺粉色短雙馬尾（到肩膀），蓬蓬的，白色髮圈，瀏海有點亂。
【服裝】自由球員穿跟隊友相反的配色：黑色為主、粉色點綴的短袖排球上衣，寬鬆的白色連帽短外套敞開、袖子捲起，黑色短褲配粉色織帶，白色護膝，護肘，白色運動鞋配粉色鞋帶。
【姿勢】站姿，一手比 V，一手把排球抱在腰側。
【不要出現】武器、文字和標誌、吉祥物、深色背景、露肚、大胸、小孩臉。`,
    prompt: '1girl, solo, original, young woman, petite, short stature, slender, small face, small breasts, light pink hair, short twintails, medium hair, messy bangs, white scrunchie, (pink eyes:1.1), big eyes, open mouth, grin, :d, (bandaid on cheek:1.3), sportswear, techwear, short sleeves, volleyball uniform, black shirt, pink trim, hooded jacket, white jacket, oversized jacket, open jacket, sleeves rolled up, (black shorts:1.3), short shorts, bare legs, pink straps, belt, white knee pads, elbow pads, white sneakers, pink shoelaces, black and white color scheme, pink accents',
    pose: 'full body, standing, v, peace sign, (holding volleyball:1.2), (volleyball \\(object\\):1.1), ball under arm, looking at viewer, white background, simple background',
    neg: 'pantyhose, leggings, tights, pants, bodysuit, skin tight, impossible clothes, covered navel, abs, long hair, ponytail, navel, midriff, crop top, cleavage, large breasts, skirt, hat, glasses, loli, toddler, red, orange, blue, green, purple, yellow',
  },
};
