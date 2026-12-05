// 原創角色的外觀：中文設定卡＋ Danbooru 風格英文標籤（照 MECH-CORDON 立繪工房的寫法：提到的東西都會被畫出來，角色沒有的不要寫）。
// 畫風方向：手遊立繪——七頭身以上、臉小、四肢修長、細線、賽璐璐加漸層、黑白底配一個強調色、機能風混運動服。只取方向，不照任何既有角色。
export const STYLE = 'official art, game cg, (wuthering waves:0.6), newest, extremely detailed, intricate details, detailed clothes, fabric texture, detailed eyes, beautiful detailed face, glossy hair, hair highlights, soft shading, gradient shading, subtle rim light, sharp focus, athletic, toned, (toned legs:1.2), (muscle definition:1.1), thigh muscles, calf muscles, detailed skin, shiny skin, skin highlights';
export const NEG = 'lowres, bad anatomy, bad hands, extra fingers, missing fingers, text, letters, numbers, jersey number, number print, sports jersey, clothes writing, print, logo, emblem, signature, watermark, username, artist name, jpeg artifacts, blurry, worst quality, low quality, chibi, child, dark background, gradient background, halo, mascot, weapon, sword, multiple views';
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
    prompt: '1girl, solo, original, young woman, slender, tall, long legs, small face, small breasts, (dark blue hair:1.2), (black hair:0.6), very long hair, straight hair, blunt bangs, colored inner hair, (light blue inner hair:1.1), silver hairclip, (ice blue eyes:1.1), calm, expressionless, light smile, closed mouth, sportswear, techwear, sleeveless turtleneck, sleeveless shirt, two-tone shirt, (black and white shirt:1.3), color block, asymmetrical clothes, black turtleneck, chest strap, cropped jacket, white jacket, see-through jacket, off shoulder, jacket partially removed, light blue trim, light blue lining, (blue stripes:1.1), (black shorts:1.3), short shorts, bare legs, light blue straps, belt, fingerless gloves, black knee pads, white sneakers, black and white color scheme, light blue accents',
    pose: 'full body, standing, contrapposto, head tilt, (holding volleyball:1.2), (volleyball \\(object\\):1.1), holding ball with both hands, ball in front of chest, looking at viewer, white background, simple background',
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
    prompt: '1girl, solo, original, young woman, slender, very tall, athletic, toned, long legs, small face, medium breasts, black hair, long hair, high ponytail, gradient hair, (mint green hair tips:1.1), sidelocks, (mint green headband:1.2), sweatband, (mint green eyes:1.1), tsurime, sharp eyes, serious, closed mouth, sportswear, techwear, sleeveless turtleneck, (black shirt:1.2), white trim, (jacket around waist:1.1), (black jacket:1.2), mint green lining, (mint green stripes:1.1), (black shorts:1.3), short shorts, bare legs, mint green straps, belt, (white arm sleeves:1.2), bandaged fingers, black knee pads, white high-top sneakers, black and white color scheme, mint green accents',
    pose: 'full body, standing, contrapposto, crossed arms, chin up, looking down at viewer, (volleyball \\(object\\):1.1), ball under arm, white background, simple background',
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
    prompt: '1girl, solo, original, young woman, petite, short stature, slender, small face, small breasts, light pink hair, short twintails, medium hair, messy bangs, white scrunchie, (pink eyes:1.1), big eyes, open mouth, grin, :d, (single bandaid on cheek:1.1), sportswear, techwear, short sleeves, black shirt, pink trim, hooded jacket, white jacket, oversized jacket, open jacket, off shoulder, sleeves rolled up, pink lining, (pink stripes:1.1), (black shorts:1.3), short shorts, bare legs, pink straps, belt, white knee pads, elbow pads, white sneakers, pink shoelaces, black and white color scheme, pink accents',
    pose: 'full body, standing, leaning forward, one leg up, v, peace sign, (holding volleyball:1.2), (volleyball \\(object\\):1.1), ball under arm, looking at viewer, white background, simple background',
    neg: 'pantyhose, leggings, tights, pants, bodysuit, skin tight, impossible clothes, covered navel, abs, long hair, ponytail, navel, midriff, crop top, cleavage, large breasts, skirt, hat, glasses, loli, toddler, multiple bandaids, bandage on face, gauze, giant ball, red, orange, blue, green, purple, yellow',
  },
  jin: {
    name: '迅',
    zh: `【人設】迅，1 號，右攻（對角）。全隊的得分機器，熱血、嗓門大，球越難打越興奮。二十歲上下。
【臉】輪廓分明，眼尾上揚的紅色眼睛，咧嘴笑，露出虎牙。
【髮型】黑色短髮、往上抓的刺蝟頭，前額一撮紅色挑染。
【服裝】黑白底、紅色點綴的機能風球衣：無袖黑色緊身上衣外搭白色無袖連帽背心（紅色滾邊），黑色及膝短褲配紅色織帶和腰帶，單邊手臂紅色護臂套，手指纏白色運動貼布，黑色護膝，白色高筒運動鞋配紅色鞋底。
【姿勢】站姿，一手把排球頂在肩上，一手握拳。
【不要出現】武器、文字和標誌、深色背景、女性特徵、肌肉過度誇張。`,
    prompt: '1boy, solo, original, (bishounen:1.1), handsome, adult, mature male, male focus, tall, slim, lean, broad shoulders, long legs, small head, sharp jawline, black hair, short hair, messy hair, hair between eyes, streaked hair, (red streak:1.1), (red eyes:1.1), sharp eyes, smirk, closed mouth, confident, sportswear, techwear, (loose shirt:1.1), short sleeves, high collar, two-tone shirt, black and white shirt, red stripes, asymmetrical clothes, single arm sleeve, black arm sleeve, (knee-length shorts:1.3), (baggy shorts:1.2), black shorts, red side stripes, belt, red straps, bandaged fingers, wristband, black knee pads, (black socks:1.1), calf socks, white high-top sneakers, red soles, black and white color scheme, red accents, open jacket, white jacket, sleeveless jacket, red lining',
    pose: 'full body, standing, contrapposto, (holding volleyball:1.2), (volleyball \\(object\\):1.1), ball under arm, hand in pocket, looking at viewer, white background, simple background',
    neg: '1girl, female, breasts, long hair, twintails, skirt, bodysuit, shirtless, bare chest, navel, midriff, bodybuilder, muscular, abs, pectorals, thick thighs, bare legs, short shorts, tight clothes, skin tight, shiny skin, oily skin, sleeveless, old, beard, facial hair, hat, child, shota, chibi, round face, big eyes, fang, spiked hair, long eyelashes, makeup, tactical vest, military, pouch, holster, harness, leggings, pantyhose, tights, long pants, gloves, coat, cape, armor, boots, brand logo, glasses, orange, blue, green, pink, purple, yellow',
  },
  gaku: {
    name: '岳',
    zh: `【人設】岳，12 號，攔中手。全隊最高的一堵牆，話很少、表情不多，但該擋的一球都不會放過。二十一歲上下。
【臉】長臉、下巴線條俐落，細長的紫色眼睛，半睜、沒什麼表情。
【髮型】銀灰色短髮，兩側剃短、上面往後梳，右側一道剃線。
【服裝】黑白底、紫色點綴的機能風球衣：黑色高領短袖上衣（白色肩線），外面一件黑色無袖機能背心（紫色滾邊、胸前扣帶），黑色及膝短褲配紫色織帶，雙手白色護腕和纏指貼布，黑色護膝配紫色線條，黑色高筒運動鞋配白色鞋底。
【姿勢】站姿，單手把排球垂在身側抓著，另一手插口袋。
【不要出現】武器、文字和標誌、深色背景、女性特徵、鬍子。`,
    prompt: '1boy, solo, original, (bishounen:1.1), handsome, adult, mature male, male focus, tall, slim, lean, broad shoulders, long legs, small head, sharp jawline, very tall, (grey hair:1.1), silver hair, short hair, undercut, slicked back hair, (purple eyes:1.1), narrow eyes, half-closed eyes, expressionless, closed mouth, cool, sportswear, techwear, (loose shirt:1.1), short sleeves, high collar, two-tone shirt, black and white shirt, purple stripes, asymmetrical clothes, white arm sleeves, (knee-length shorts:1.3), (baggy shorts:1.2), black shorts, purple side stripes, belt, purple straps, bandaged fingers, wristband, black knee pads, (black socks:1.1), calf socks, white high-top sneakers, purple soles, black and white color scheme, purple accents, jacket around waist, black jacket',
    pose: 'full body, standing, contrapposto, crossed arms, looking at viewer, white background, simple background',
    neg: '1girl, female, breasts, long hair, twintails, skirt, bodysuit, shirtless, bare chest, navel, midriff, bodybuilder, muscular, abs, pectorals, thick thighs, bare legs, short shorts, tight clothes, skin tight, shiny skin, oily skin, sleeveless, old, beard, facial hair, hat, child, shota, chibi, round face, big eyes, fang, spiked hair, long eyelashes, makeup, tactical vest, military, pouch, holster, harness, leggings, pantyhose, tights, long pants, gloves, coat, cape, armor, boots, brand logo, glasses, red, orange, blue, green, pink, yellow',
  },
  saku: {
    name: '朔',
    zh: `【人設】朔，7 號，舉球員。愛算計的軍師，總是笑笑的，沒人猜得到他下一球要給誰。十九歲上下。
【臉】柔和的臉，眼尾下垂的金黃色眼睛，瞇眼微笑，戴細框眼鏡。
【髮型】淺金色中短髮，微捲，瀏海側分蓋住一點眉毛，後面紮一小撮短馬尾。
【服裝】黑白底、金黃點綴的機能風球衣：白色短袖高領上衣（黑色側邊拼接），外面一件披在肩上的黑色短版外套（金黃滾邊），黑色及膝短褲配金黃織帶和腰帶，單手黑色露指手套，黑色護膝，白色運動鞋配金黃鞋帶。
【姿勢】站姿，單手用指尖把排球頂在面前轉，另一手推眼鏡。
【不要出現】武器、文字和標誌、深色背景、女性特徵。`,
    prompt: '1boy, solo, original, (bishounen:1.1), handsome, adult, mature male, male focus, tall, slim, lean, broad shoulders, long legs, small head, sharp jawline, (blonde hair:1.1), light blonde hair, short hair, wavy hair, swept bangs, (yellow eyes:1.1), tareme, smile, closed mouth, smug, semi-rimless eyewear, glasses, sportswear, techwear, (loose shirt:1.1), short sleeves, high collar, two-tone shirt, black and white shirt, yellow stripes, asymmetrical clothes, single arm sleeve, black arm sleeve, (knee-length shorts:1.3), (baggy shorts:1.2), black shorts, yellow side stripes, belt, yellow straps, bandaged fingers, wristband, black knee pads, (black socks:1.1), calf socks, white high-top sneakers, yellow soles, black and white color scheme, yellow accents, track jacket, white jacket, jacket on shoulders',
    pose: 'full body, standing, contrapposto, (holding volleyball:1.2), (volleyball \\(object\\):1.1), ball in one hand, adjusting eyewear, looking at viewer, white background, simple background',
    neg: '1girl, female, breasts, long hair, twintails, skirt, bodysuit, shirtless, bare chest, navel, midriff, bodybuilder, muscular, abs, pectorals, thick thighs, bare legs, short shorts, tight clothes, skin tight, shiny skin, oily skin, sleeveless, old, beard, facial hair, hat, child, shota, chibi, round face, big eyes, fang, spiked hair, long eyelashes, makeup, tactical vest, military, pouch, holster, harness, leggings, pantyhose, tights, long pants, gloves, coat, cape, armor, boots, brand logo, red, orange, blue, green, pink, purple',
  },
};
