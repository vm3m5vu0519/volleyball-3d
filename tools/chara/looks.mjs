// 原創角色的外觀：中文設定卡＋ Danbooru 風格英文標籤（照 MECH-CORDON 立繪工房的寫法：提到的東西都會被畫出來，角色沒有的不要寫）。
// 畫風方向：手遊立繪——七頭身以上、臉小、四肢修長、細線、賽璐璐加漸層、黑白底配一個強調色、機能風混運動服。只取方向，不照任何既有角色。
export const STYLE = 'official art, game cg, (wuthering waves:0.6), newest, extremely detailed, intricate details, detailed clothes, fabric texture, detailed eyes, beautiful detailed face, glossy hair, hair highlights, soft shading, gradient shading, subtle rim light, sharp focus, athletic, toned, (toned legs:1.2), (muscle definition:1.1), thigh muscles, calf muscles, detailed skin, shiny skin, skin highlights';
export const NEG = 'lowres, bad anatomy, bad hands, extra fingers, missing fingers, text, letters, numbers, jersey number, number print, sports jersey, clothes writing, print, logo, emblem, signature, watermark, username, artist name, jpeg artifacts, blurry, worst quality, low quality, chibi, child, dark background, gradient background, halo, mascot, weapon, sword, multiple views';
export const POSES = {
  full: { w: 832, h: 1216, prompt: 'full body, standing, contrapposto, (holding volleyball:1.2), (volleyball \(object\):1.1), ball under arm, hand on own hip, looking at viewer, white background, simple background', neg: 'cropped legs, out of frame, feet out of frame, multiple balls, floating ball, shadow, grey background' },
  cowboy: { w: 832, h: 1216, prompt: 'cowboy shot, standing, holding volleyball, looking at viewer, white background, simple background', neg: '' },
  face: { w: 1024, h: 1024, prompt: 'portrait, close-up, face focus, straight-on, looking at viewer, head centered, symmetrical face, white background, simple background, flat lighting', neg: 'from side, head tilt, profile, hair over eyes, hair over one eye, one eye closed, shadow, hand, hands' },   // 3D 貼臉用的正面臉
  l2d: { w: 896, h: 1152, prompt: 'full body, straight-on, symmetrical, (a-pose:1.2), arms at sides, arms away from body, standing straight, legs slightly apart, head straight, looking at viewer, eyes wide open, both eyes visible, closed mouth, gentle smile, empty hands, white background, simple background, flat lighting', neg: 'holding, ball, dynamic pose, head tilt, from side, hair over one eye, hair over eyes, one eye closed, open mouth, teeth, hands in pockets, arms behind back, crossed arms, shadow, cropped legs, feet out of frame' },   // 拆層用的主圖：正面、對稱、手臂離身體、兩眼全露、閉嘴
  l2dk: { w: 896, h: 1152, prompt: 'cowboy shot, thighs, straight-on, symmetrical, (a-pose:1.2), arms at sides, arms away from body, standing straight, head straight, looking at viewer, eyes wide open, both eyes visible, closed mouth, gentle smile, empty hands, white background, simple background, flat lighting', neg: 'full body, feet, shoes, holding, ball, dynamic pose, head tilt, from side, hair over one eye, hair over eyes, one eye closed, open mouth, teeth, hands in pockets, arms behind back, crossed arms, shadow, close-up, portrait' },   // 拆層用的主圖（大腿以上，臉比較大）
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
// 2026-12-06：照遊戲現有 12 位角色（src/data/characters.js 的髮色、髮型、類型）補的五位女角色。寫法共用，只填不一樣的地方。
//   ch＝對應的場上角色　hair／eyes／face＝外觀標籤　acc＝強調色（英文）　jacket＝外套　hold＝怎麼拿球　not＝這個角色不要的髮型和顏色
const GIRL_NEG = 'pantyhose, leggings, tights, pants, bodysuit, skin tight, impossible clothes, covered navel, abs, navel, midriff, crop top, cleavage, large breasts, skirt, hat, glasses';
const girl = o => ({
  name: o.name, zh: o.zh,
  prompt: `1girl, solo, original, young woman, slender, tall, long legs, small face, medium breasts, ${o.hair}, ${o.eyes}, ${o.face}, sportswear, techwear, sleeveless shirt, two-tone shirt, (black and white shirt:1.3), color block, asymmetrical clothes, cropped jacket, ${o.jacket}, off shoulder, jacket partially removed, ${o.acc} trim, ${o.acc} lining, (${o.acc} stripes:1.1), (black shorts:1.3), short shorts, bare legs, ${o.acc} straps, belt, black knee pads, white sneakers, black and white color scheme, ${o.acc} accents`,
  pose: `full body, standing, contrapposto, (holding volleyball:1.2), (volleyball \\(object\\):1.1), ${o.hold}, looking at viewer, white background, simple background`,
  neg: `${GIRL_NEG}, ${o.not}`,
});
Object.assign(LOOKS, {
  sora: girl({ name: '空', zh: `【人設】空，9 號，左攻（高點型，對應外攻二）。跳得最高，喜歡從攔網手上面打下去，自信、愛挑戰。二十歲上下。
【臉】眼尾上揚的藍色眼睛，自信的笑。【髮型】深藍色短髮，髮尾往外翹。【服裝】黑白底、寶藍點綴的無袖拼接球衣、黑色短版外套（寶藍內裡）、黑短褲、護膝、白鞋。
【姿勢】站姿，一手把球夾在腰側，一手叉腰。【不要出現】長髮、文字和標誌、其他強調色。`,
    hair: '(dark blue hair:1.2), short hair, flipped hair, messy hair, hair between eyes', eyes: '(blue eyes:1.1), tsurime', face: 'grin, confident, v-shaped eyebrows',
    acc: 'blue', jacket: 'black jacket', hold: 'ball under arm, hand on own hip', not: 'long hair, ponytail, twintails, red, orange, green, pink, purple, yellow' }),
  nagi: girl({ name: '凪', zh: `【人設】凪，6 號，左攻（全能型，對應外攻三）。攻守都穩，隊上的大姊，總是笑笑地把爛球處理好。二十一歲上下。
【臉】溫和的綠色眼睛，微笑。【髮型】棕色中短髮，狼尾剪，瀏海側分。【服裝】黑白底、草綠點綴的無袖拼接球衣、白色短版外套、黑短褲、護膝、白鞋。
【姿勢】站姿，雙手把球抱在腰前。【不要出現】長髮、文字和標誌、其他強調色。`,
    hair: '(brown hair:1.2), medium hair, wolf cut, swept bangs', eyes: '(green eyes:1.1), gentle eyes', face: 'smile, closed mouth, calm',
    acc: 'lime green', jacket: 'white jacket', hold: 'holding ball with both hands, ball at waist', not: 'long hair, ponytail, twintails, red, orange, blue, pink, purple, yellow' }),
  hikari: girl({ name: '光', zh: `【人設】光，10 號，快攻手（速攻型，對應中柱二）。起跳最快，坐不住，什麼都搶第一。十九歲上下。
【臉】圓亮的金色眼睛，咧嘴笑。【髮型】金色短髮，亂翹，頭頂一撮呆毛。【服裝】黑白底、金黃點綴的無袖拼接球衣、黑色短版外套（金黃內裡）、黑短褲、護膝、白鞋。
【姿勢】站姿，單手把球舉在肩上，另一手握拳。【不要出現】長髮、文字和標誌、其他強調色。`,
    hair: '(blonde hair:1.2), short hair, spiked hair, messy hair, ahoge', eyes: '(yellow eyes:1.1), bright eyes', face: 'open mouth, grin, energetic, tomboy',
    acc: 'yellow', jacket: 'black jacket', hold: 'ball on shoulder, clenched hand', not: 'long hair, ponytail, twintails, red, orange, blue, green, pink, purple' }),
  akane: girl({ name: '茜', zh: `【人設】茜，4 號，右攻（速度型，對應對角一）。全隊跑最快，防守範圍大，嘴上不饒人。二十歲上下。
【臉】眼尾上揚的青綠色眼睛，挑釁的笑。【髮型】橘色高馬尾，長到背，瀏海往旁邊撥。【服裝】黑白底、青綠點綴的無袖拼接球衣、白色短版外套（青綠滾邊）、黑短褲、護膝、白鞋。
【姿勢】站姿，一手把球夾在腰側，一手撥頭髮。【不要出現】短髮、文字和標誌、其他強調色。`,
    hair: '(orange hair:1.2), long hair, high ponytail, swept bangs', eyes: '(aqua eyes:1.1), tsurime', face: 'smirk, closed mouth, confident',
    acc: 'teal', jacket: 'white jacket', hold: 'ball under arm, hand in own hair', not: 'short hair, twintails, red, blue, green, pink, purple, yellow' }),
  yuki: girl({ name: '雪', zh: `【人設】雪，3 號，舉球員（攻擊型，對應舉球二）。會自己二次吊球的舉球手，優雅、有點壞心眼。二十歲上下。
【臉】半瞇的紫色眼睛，得意的淺笑。【髮型】淡紫色長髮綁低馬尾，垂在一側肩上，齊眉瀏海。【服裝】黑白底、紫色點綴的無袖拼接球衣、黑色短版外套（紫色內裡）、黑短褲、護膝、白鞋。
【姿勢】站姿，單手手指托著球，另一手叉腰。【不要出現】短髮、文字和標誌、其他強調色。`,
    hair: '(light purple hair:1.2), lavender hair, long hair, low ponytail, hair over shoulder, blunt bangs', eyes: '(purple eyes:1.1), half-closed eyes', face: 'smug, light smile, closed mouth',
    acc: 'purple', jacket: 'black jacket', hold: 'ball in one hand, hand on own hip', not: 'short hair, twintails, red, orange, blue, green, pink, yellow' }),
});

// Q 版小人（2026-12-07，暫時版）：主選單、開場、各模式頁面的動畫用。只留髮、眼、衣服顏色，身材和細節詞都拿掉。
// 用法：gen2d-local.py <id> --pose chibi（提示詞＝CHIBI[id]＋CHIBI_POSE[姿勢]＋CHIBI_STYLE，負面＝CHIBI_NEG）
export const CHIBI_STYLE = '(chibi:1.4), super deformed, (2 heads tall:1.2), big head, small body, short limbs, cute, full body, looking at viewer, white background, simple background, clean lineart, flat color, cel shading, vivid colors, official art, sticker style';
export const CHIBI_NEG = 'lowres, bad anatomy, bad hands, extra fingers, extra limbs, text, letters, numbers, logo, signature, watermark, username, jpeg artifacts, blurry, worst quality, low quality, realistic, tall, long legs, mature, muscular, dark background, gradient background, shadow, multiple views, 2girls, 2boys, multiple girls, multiple boys, border, speech bubble, weapon';
export const CHIBI_POSE = {
  chibi: '(jumping:1.1), arm up, one fist raised, happy, (holding volleyball:1.1), dynamic pose',
  chibia: 'standing, straight-on, (a-pose:1.2), arms at sides, arms away from body, legs apart, feet apart, smile, closed mouth, empty hands, symmetrical, flat lighting',   // 轉 3D 用的正面站姿：手空著、手臂離身體
  chibirun: 'running, arms swinging, leaning forward, determined, motion',
  chibispike: '(jumping:1.2), (volleyball spike:1.1), arm raised overhead, swinging arm, open mouth, fierce, volleyball \(object\), midair',
};
const kitG = c => `sleeveless shirt, black and white shirt, ${c} trim, black shorts, black knee pads, white sneakers`;
export const CHIBI = {
  haru: '1girl, solo, white hair, short hair, bob cut, orange inner hair, ahoge, orange eyes, grin, white sleeveless shirt, orange trim, black shorts, black jacket, orange jacket lining, off shoulder jacket, black knee pads, white sneakers',
  mio: '1girl, solo, dark blue hair, very long hair, straight hair, blunt bangs, light blue inner hair, silver hairclip, ice blue eyes, light smile, white sleeveless shirt, white see-through jacket, black shorts, blue knee pads, white sneakers',
  ran: '1girl, solo, black hair, long hair, high ponytail, mint green hair tips, mint green headband, mint green eyes, serious, black sleeveless shirt, white arm sleeve, black shorts, black jacket around waist, black knee pads, white sneakers',
  momo: '1girl, solo, light pink hair, short twintails, white scrunchie, pink eyes, open mouth, grin, bandaid on cheek, white hooded jacket, short sleeves, pink trim, black shirt, black shorts, white knee pads, white sneakers',
  jin: '1boy, solo, black hair, short hair, messy hair, red streaked hair, red eyes, smirk, white sleeveless jacket, red high collar, black shirt, black arm sleeves, black pants, white sneakers, red trim',
  gaku: '1boy, solo, grey hair, short hair, undercut, slicked back hair, purple eyes, expressionless, white shirt, black short sleeves, purple trim, black shorts, purple jacket around waist, black knee pads, white sneakers, purple shoe soles',
  saku: '1boy, solo, light blonde hair, short hair, wavy hair, swept bangs, yellow eyes, smug, smile, white shirt, yellow trim, white jacket on shoulders, black shorts, black knee pads, white sneakers, yellow shoelaces',
  sora: '1girl, solo, dark blue hair, short hair, flipped hair, messy hair, blue eyes, grin, v-shaped eyebrows, ' + kitG('blue'),
  nagi: '1girl, solo, brown hair, medium hair, wolf cut, swept bangs, green eyes, gentle smile, ' + kitG('lime green'),
  hikari: '1girl, solo, blonde hair, short hair, spiked hair, ahoge, yellow eyes, open mouth, grin, energetic, ' + kitG('yellow'),
  akane: '1girl, solo, orange hair, long hair, high ponytail, swept bangs, aqua eyes, smirk, ' + kitG('teal'),
  yuki: '1girl, solo, light purple hair, long hair, low ponytail, hair over shoulder, blunt bangs, purple eyes, half-closed eyes, smug, ' + kitG('purple'),
};
for (const k in CHIBI_POSE) POSES[k] = { w: 832, h: 1216, prompt: '', neg: '' };

// 2026-12-09：全國大賽對手王牌的立繪（劇情對話用，暫時版）。代號＝rv_<學校><第幾位>，順序跟 src/data/tournament.js 的 stars 一樣。
//   第一版使用者說「好醜、不男不女、噁心」：共用畫風詞裡的肌肉、亮皮膚標籤把每個人都畫成緊身衣肌肉體型，男生長髮遮眼又偏中性。
//   第二版：不用共用畫風詞（style 自己帶）、寬鬆短袖球衣、只畫上半身；男生一律短髮、輪廓分明，女生不畫肌肉。
const RV_STYLE = 'official art, game cg, newest, clean lineart, detailed eyes, beautiful detailed face, soft shading, sharp focus';
const rival = (g, col, look, pose, not = '') => ({
  name: '對手', zh: '', style: RV_STYLE,
  prompt: `${g === 'f' ? '1girl, solo, original, adult, young woman, mature female, tall, pretty, slender, feminine' : '1boy, solo, original, adult, young man, handsome, masculine, male focus, short hair, sharp jawline'}, ${look}, volleyball player, volleyball uniform, short sleeves, loose shirt, (${col} shirt:1.3), black trim, (black shorts:1.1)`,
  pose: `(upper body:1.2), straight-on, standing, ${pose}, looking at viewer, (white background:1.3), (simple background:1.2)`,
  neg: `${g === 'f' ? '1boy, male, muscular, abs, biceps, cleavage, large breasts, navel, midriff' : '1girl, female, breasts, long hair, hair over one eye, long eyelashes, lipstick, feminine, androgynous, otoko no ko, bara, veins, bulge'}, sleeveless, skin tight, taut clothes, impossible clothes, shiny skin, shiny clothes, oiled, muscle definition, hat, jacket, multiple boys, multiple girls, close-up, cropped head, from above, from below, dutch angle, foreshortening, fisheye, motion blur, motion lines, speed lines, choker, collar, child, aged down, petite, blush, head out of frame, scenery, outdoors, building, ruins, monster, dragon, creature, animal, clothes writing, kanji${not ? ', ' + not : ''}`,
});
// 王者學園四位（使用者：「太有 AI 感，王者不能用這種風格」「好好做立繪」）：不走對手的簡單版，改用我方男角色（迅、岳、朔）定稿時的同一套寫法——
//   共用畫風詞、全身、機能風球衣、每件衣服都寫出來、放大 1.5 倍；配色用黑金，跟我方的黑白底分開。
const KING_NEG = '1girl, female, breasts, long hair, twintails, skirt, bodysuit, shirtless, bare chest, navel, midriff, bodybuilder, muscular, abs, pectorals, thick thighs, bare legs, short shorts, tight clothes, skin tight, shiny skin, oily skin, sleeveless, old, beard, facial hair, hat, crown, child, shota, chibi, round face, big eyes, long eyelashes, makeup, tactical vest, military, pouch, holster, harness, leggings, pantyhose, tights, long pants, gloves, cape, armor, boots, brand logo, orange, blue, green, pink, purple';
const king = o => ({
  name: o.name, zh: o.zh,
  prompt: `1boy, solo, original, (bishounen:1.1), handsome, adult, mature male, male focus, tall, slim, lean, broad shoulders, long legs, small head, sharp jawline, ${o.look}, sportswear, techwear, (loose shirt:1.1), short sleeves, high collar, two-tone shirt, (black shirt:1.2), (gold trim:1.2), gold stripes, asymmetrical clothes, ${o.wear}, (knee-length shorts:1.3), (baggy shorts:1.2), black shorts, gold side stripes, belt, gold straps, bandaged fingers, wristband, black knee pads, (black socks:1.1), calf socks, black high-top sneakers, gold soles, (black and gold color scheme:1.2), gold accents`,
  pose: `full body, standing, contrapposto, ${o.pose}, looking at viewer, white background, simple background`,
  neg: KING_NEG + (o.not ? ', ' + o.not : ''),
});
export const RIVALS = {
  rv_hedi0: ['石原 大吾', rival('m', 'green', 'broad shoulders, large build, spiked hair, brown hair, thick eyebrows, brown eyes, grin', 'clenched hand, arm up')],
  rv_nanmen0: ['左近 透', rival('m', 'pink', 'slender, dark purple hair, swept bangs, purple eyes, smirk, narrow eyes', 'left hand raised, open hand')],
  rv_qingshan0: ['守谷 結', rival('f', 'aqua', 'short hair, bob cut, black hair, green eyes, determined, closed mouth', 'clenched hands')],
  rv_qingshan1: ['早瀨 凜', rival('f', 'aqua', 'long hair, high ponytail, black hair, blue eyes, expressionless, tsurime', 'holding volleyball')],
  rv_gangdu0: ['鳶沢 翔', rival('m', 'sky blue', 'tall, messy hair, light brown hair, sharp eyes, yellow eyes, cocky grin', 'pointing up')],
  rv_gangdu1: ['巌 剛志', rival('m', 'sky blue', 'very tall, broad shoulders, large build, buzz cut, black hair, tan, stern, frown', 'crossed arms')],
  rv_beichen0: ['北斗 七海', rival('f', 'yellow', 'long hair, straight hair, dark blue hair, star hair ornament, yellow eyes, gentle smile', 'index finger raised')],
  rv_beichen1: ['疾風 隼', rival('m', 'yellow', 'slender, swept-back hair, blonde hair, blue eyes, energetic, grin', 'clenched hand')],
  rv_bailu0: ['白鳥 雅', rival('f', 'lavender', 'long hair, hime cut, blunt bangs, light purple hair, purple eyes, calm, expressionless, closed mouth', 'holding notebook', 'white hair')],
  rv_bailu1: ['鷺宮 千里', rival('f', 'lavender', 'short hair, asymmetrical hair, black hair, purple streaked hair, purple eyes, playful smile, one eye closed', 'v, hand up')],
  rv_tiebi0: ['鋼田 城', rival('m', 'navy blue', 'very tall, broad shoulders, undercut, grey hair, grey eyes, expressionless, stoic', 'crossed arms')],
  rv_tiebi1: ['鐵谷 剛', rival('m', 'navy blue', 'broad shoulders, large build, very short hair, black hair, tan, bandaid on nose, fierce, grin', 'fist in hand')],
  rv_tiebi2: ['護國 守', rival('m', 'navy blue', 'messy hair, brown hair, headband, brown eyes, determined', 'clenched hands')],
  rv_leiting0: ['雷電 豪', rival('m', 'orange', 'broad shoulders, spiked hair, blonde hair, orange eyes, wild grin, sharp teeth', 'left hand raised, clenched hand')],
  rv_leiting1: ['轟 烈', rival('m', 'orange', 'broad shoulders, spiked hair, red hair, red eyes, open mouth, shouting', 'clenched hands')],
  rv_leiting2: ['霹靂 光', rival('f', 'orange', 'short hair, blonde hair, hairclip, yellow eyes, smug, smirk', 'holding volleyball')],
  rv_cangqiong0: ['天野 蒼', rival('f', 'light blue', 'long hair, light blue hair, glasses, blue eyes, calm, slight smile', 'adjusting eyewear')],
  rv_cangqiong1: ['空閑 遥', rival('f', 'light blue', 'medium hair, wavy hair, light brown hair, half-closed eyes, sleepy, smile, head tilt', 'arms behind back')],
  rv_cangqiong2: ['翼 飛鳥', rival('m', 'light blue', 'very tall, slender, white hair, light blue eyes, serene, slight smile', 'hand on own hip')],
  rv_wangzhe0: ['皇 獅王', king({ name: '皇 獅王', zh: `【人設】皇獅王，王者學園的隊長、主攻手，外號「百獸之王」。連霸五年的王牌，不多話，站著就有壓迫感；對認真的對手很尊重。二十一歲上下。
【臉】輪廓深、眉毛濃，金色的眼睛，嘴角一點點笑。
【髮型】金色中短髮，往後抓、髮尾亂翹，像鬃毛。
【服裝】黑金球衣：黑色高領短袖上衣（金色滾邊和肩線），肩上披一件黑色隊長外套（金色內裡），黑色及膝短褲配金色織帶，黑色護膝，黑色高筒鞋配金色鞋底。
【姿勢】站姿，雙手抱胸，外套披在肩上。`,
    look: 'medium hair, messy hair, swept-back hair, (blonde hair:1.1), (yellow eyes:1.1), thick eyebrows, sharp eyes, slight smile, closed mouth, confident', wear: 'jacket on shoulders, black jacket, gold lining', pose: 'crossed arms', not: 'fang, glasses, red' })],
  rv_wangzhe1: ['左京 院', king({ name: '左京 院', zh: `【人設】左京院，王者學園的右攻，左撇子，外號「左手的魔王」。球到空中才決定打哪裡，喜歡看對手猜錯的表情。二十歲上下。
【臉】細長的臉，瞇起來的暗金色眼睛，嘴角上揚。
【髮型】黑色短髮全部往後梳，額前落下一小撮。
【服裝】黑金球衣：黑色高領短袖上衣（金色斜紋），左手一整條金色護臂套，黑色及膝短褲，黑色護膝，黑色高筒鞋。
【姿勢】站姿，左手用指尖頂著排球，右手插口袋。`,
    look: 'short hair, slicked back hair, black hair, (yellow eyes:1.1), narrow eyes, half-closed eyes, smirk, closed mouth', wear: 'single arm sleeve, gold arm sleeve', pose: '(holding volleyball:1.2), (volleyball \\(object\\):1.1), ball in one hand, left hand, hand in pocket', not: 'fang, glasses, jacket, blonde hair, red' })],
  rv_wangzhe2: ['城之內 塔', king({ name: '城之內 塔', zh: `【人設】城之內塔，王者學園的攔中手，外號「王座的城牆」。全隊最高，話很少，被打穿一球會記到比賽結束。二十一歲上下。
【臉】長臉，灰色細長的眼睛，沒有表情。
【髮型】銀白色短髮，兩側推短。
【服裝】黑金球衣：黑色高領短袖上衣（金色肩線），外套綁在腰上，雙手手指纏白色貼布，黑色及膝短褲，黑色護膝配金色線條，黑色高筒鞋。
【姿勢】站姿，雙手自然垂下，手指張開，像隨時要起跳攔網。`,
    look: 'very tall, short hair, undercut, (white hair:1.1), (grey eyes:1.1), narrow eyes, expressionless, closed mouth, cool', wear: 'jacket around waist, black jacket', pose: 'arms at sides, open hands', not: 'fang, glasses, blonde hair, smile, red' })],
  rv_wangzhe3: ['帝 司', king({ name: '帝 司', zh: `【人設】帝司，王者學園的舉球員，外號「王的指揮」。講話客氣、永遠在笑，整場比賽照他排好的順序走。二十歲上下。
【臉】柔和的臉，暗紅色的眼睛，溫和的笑。
【髮型】暗紅色短髮，整齊側分。
【服裝】黑金球衣：黑色高領短袖上衣（金色滾邊），外面一件白色無袖背心（金色內裡），黑色及膝短褲配金色織帶，黑色護膝，黑色高筒鞋。
【姿勢】站姿，一手把排球夾在腰側，另一手舉起食指，像在指揮。`,
    look: 'short hair, neat hair, parted bangs, (dark red hair:1.2), (red eyes:1.1), tareme, gentle smile, closed mouth', wear: 'open jacket, white jacket, sleeveless jacket, gold lining', pose: '(holding volleyball:1.2), (volleyball \\(object\\):1.1), ball under arm, index finger raised', not: 'fang, glasses, blonde hair' })],
};
for (const k in RIVALS) { LOOKS[k] = RIVALS[k][1]; LOOKS[k].name = RIVALS[k][0]; }
// 平塗畫風（2026-12-09）：使用者偏好晴的候選 1001 那種「平塗、線條乾淨、陰影少」，說厚塗加光澤的「太有 AI 感」。gen2d-comfy.mjs 加 --flat 1 就用這組取代畫風詞。
export const FLAT_STYLE = 'official art, (flat color:1.3), anime coloring, clean lineart, cel shading, minimal shading, newest';
export const FLAT_NEG = 'realistic, 3d, painterly, gradient shading, glossy, shiny skin, shiny clothes, detailed skin, muscle definition, rim light, sketch';
// 3D 貼臉用的正面臉（2026-12-09 試做）：只留頭部的標籤，衣服和體型的標籤會把鏡頭拉遠
LOOKS.haru_face = { name: '晴（臉）', zh: '', prompt: '1girl, solo, original, white hair, short hair, bob cut, parted bangs, colored inner hair, (orange inner hair:1.1), ahoge, (orange eyes:1.1), tsurime, smile, closed mouth, black turtleneck, bare shoulders', neg: 'full body, cowboy shot, upper body, legs, breasts, multiple views, open mouth, teeth, blush' };
