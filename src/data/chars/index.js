// 角色資料：一位角色一個檔（data/chars/<代號>.js），以前散在六七張表裡的東西都在那裡。
//   其他檔照舊從各自的表拿（CHARS、LOBBY_ART、CHAR_PSTYLE、STORY_VOICE、CAR_INVITE…），那些表現在由這裡的資料組出來，名字和內容沒有變。
//
// 欄位
//   id 立繪代號（劇情、生涯、圖檔都用它）　ch 場上代號（存檔記的是這個，定了就不能改；同位置照順序編號 oh4、mb4…）　role 位置　no 背號　color 強調色
//   type／st／note 類型、六項能力（滿分 10）、一句說明　ps 平常的打法（data/playstyles.js）　feats 場上解鎖的弱、中、強三個池子（卡片 id 見 data/feats.js）
//   hair／style 素色人偶的頭髮　waitHair 模型載好之前的髮色（照立繪）　skin 載不到自己的模型時用哪一個（data/skins.js）
//   art 立繪：url 圖檔、w h 寬高、face [臉中心 x, y, 頭肩特寫的邊長]（佔圖的比例）、expr 表情圖集、credit 怎麼來的和授權（同一段也要寫在 shell.html 的授權說明）
//   mini Q 版小人的坐、站姿勢（怎麼畫見 ui/aceArt.js）
//   quote 大廳和圖鑑的一句話　poke 主選單點他時說的話　voice 大賽劇情 17 句，順序見 data/storyVoice.js 的 VOICE_KEY
//   rar 登場星數　career 生涯：join 第幾年加入（沒寫＝第一年）、teach 教你哪一項、train／bond 邀約時說的話、tale 說自己的故事前的開場白（兩段）
//
// 加新角色
//   1. 複製一個檔改內容，在下面 import 並放進 CHAR_LIST。
//   2. 技能 49 招：data/skills/<ch>.js，並加進 data/skills/index.js。
//   3. 圖：skins/_temp/art/<id>.webp、expr/<id>.webp、chibi/<id>.webp、live/<id>.png（工具在 tools/chara/）。
//   4. 3D 模型：data/skins.js 的 TEMP_SKINS 加一筆（ch 填這位的場上代號）；授權寫進 shell.html。
//   5. 劇情文字：data/story.js（誰在哪一場加入 STORY_JOIN、那一段的劇本）；data/careerStory.js（bond.<id>.2、bond.<id>.4、career.pal.<id>）；data/career.js 的 CAR_MATES 排進順序。
//   6. 名字只有一個字、會跟一般的詞撞到的，或是男生：model/storyCast.js 的 SC_NM、SC_BOY。
//   7. 跑 node tools/check-data.mjs，漏了哪一張表會直接列出來。
import { ROLES } from '../roles.js';
import haru from './haru.js';
import mio from './mio.js';
import ran from './ran.js';
import momo from './momo.js';
import jin from './jin.js';
import sora from './sora.js';
import nagi from './nagi.js';
import hikari from './hikari.js';
import akane from './akane.js';
import yuki from './yuki.js';
import gaku from './gaku.js';
import saku from './saku.js';

// 大廳、圖鑑照這個順序
export const CHAR_LIST=[haru,mio,ran,momo,jin,sora,nagi,hikari,akane,yuki,gaku,saku];
// 照位置和編號排（oh1、oh2…s3）。電腦挑人會用到這個順序，不要調換
export const CHAR_SLOT=ROLES.flatMap(r=>CHAR_LIST.filter(c=>c.role===r).sort((a,b)=>a.ch<b.ch?-1:1));
// 某個欄位的對照表：mapCh 用場上代號查、mapId 用立繪代號查
export const mapCh=k=>Object.fromEntries(CHAR_SLOT.map(c=>[c.ch,c[k]]));
export const mapId=k=>Object.fromEntries(CHAR_LIST.map(c=>[c.id,c[k]]));
