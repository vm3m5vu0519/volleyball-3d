// 八角度設定圖（暫時版，2026-12-12）：一張去背立繪 → 手張開的正面標準站姿 → 再轉出一圈，共 8 個角度。給建模對照、貼圖投影、多角度展示用。
//   node tools/chara/turn8.mjs <角色代號> [--src 去背立繪] [--seed 正面的種子=92] [--aseed 其他角度的種子=95] [--only 045,180] [--front 1（只做正面）] [--note "補充指示"]
//   輸出 art/originals/<代號>/turn/：src.png（輸入）、a000.png…（原始）、n000.png…（大小位置對齊後）、sheet.png（總覽：原立繪＋八張）
//   在區網那台顯示卡電腦上跑（edit2d-comfy.mjs，每張約 50 秒，顯示卡會滿載），一個角色 7 張約 6 分鐘。
// 流程裡已經定下來的做法（每一條都是試過的結果，改之前先看 docs/studio-design.md 的實作紀錄）：
//   1. 先做「站直、手張開」的正面，其他角度都從這張轉。直接拿有姿勢的立繪轉，每張的姿勢和衣服都會不一樣。
//   2. 指示要寫明臉朝畫面哪一邊；只寫角度，方向會亂。
//   3. 正側面（90、270）手會被畫成往前舉，所以明講「手垂在身體兩側」；90 度不另外畫，用 270 度左右鏡像。
//   5. 只寫「手張開 45 度」，斜角度那幾張會被畫成手平舉；要寫「手斜向下、手掌在腰的高度、不是平舉」（澪第一輪的結果）。
//   4. 回來的圖人物大小不一，一律在本機重新對齊（turn8.py norm）。
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const ID = argv[0]; if (!ID) { console.error('用法：node tools/chara/turn8.mjs <角色代號>'); process.exit(1); }
const SRC = opt('--src', `skins/_temp/art/${ID}.webp`), SEED = opt('--seed', '92'), ASEED = opt('--aseed', '95'), NOTE = opt('--note', ''), ONLY = (opt('--only', '') || '').split(',').filter(Boolean);
const D = `art/originals/${ID}/turn`; fs.mkdirSync(D, { recursive: true });
const PY = path.join(process.env.LOCALAPPDATA, 'chara-local', 'venv-cut', 'Scripts', 'python.exe');
const py = (...a) => execFileSync(PY, ['tools/chara/turn8.py', ...a], { stdio: 'inherit' });
const edit = (inp, out, prompt, seed) => { const t = Date.now(); execFileSync('node', ['tools/chara/edit2d-comfy.mjs', inp, out, prompt, '--steps', '20', '--seed', seed], { stdio: ['ignore', 'ignore', 'inherit'] }); console.log('  ' + path.basename(out) + ' ' + ((Date.now() - t) / 1000).toFixed(0) + ' 秒'); };
const KEEP = 'Keep exactly the same character and design as in the image: the same face, the same hairstyle and hair colors, the same outfit with the same colors, patterns and accessories, the same body proportions, the same flat anime art style and line thickness. Full body from head to shoes at the same size, plain light grey background, no shadow on the floor. ' + NOTE;
const APOSE = 'A-pose: both arms straight and pointing diagonally DOWN, 45 degrees away from the body, hands at hip height and well below the shoulders (the arms are NOT horizontal, this is not a T-pose), open hands with fingers apart, legs straight and slightly apart so the legs do not touch.';
const FRONT = `Change only the pose: the character stands straight facing the camera directly (exact front view), head upright and level, calm neutral expression with closed mouth, looking at the camera. ${APOSE} Nothing in the hands: remove any ball or held item. Any jacket or coat is worn properly on both shoulders, not hanging off. ${KEEP}`;
const SIDE = 'The arms are NOT raised forward: both arms hang down and slightly outward at the sides exactly like in the front view, so from this side we see the near arm hanging down in front of the torso, hand near the hip, pointing at the floor. Legs straight, feet side by side.';
const VIEWS = {
  '045': `Turn the whole body 45 degrees: three-quarter front view, the body and face are turned halfway toward the right side of the image, both eyes still visible. ${APOSE}`,
  '135': `Turn the whole body 135 degrees: three-quarter back view, we see mostly the back, the body is turned toward the right side of the image and the face is mostly hidden. ${APOSE} Feet side by side, not walking.`,
  '180': `Turn the whole body 180 degrees: exact back view seen directly from behind, we see the back of the head and the back of the outfit, the face is not visible. ${APOSE}`,
  '225': `Turn the whole body: three-quarter back view, we see mostly the back, the body is turned toward the left side of the image and the face is mostly hidden. ${APOSE} Feet side by side, not walking.`,
  '270': `Turn the whole body: exact side profile view, the character faces the left edge of the image. ${SIDE}`,
  '315': `Turn the whole body: three-quarter front view, the body and face are turned halfway toward the left side of the image, both eyes still visible. ${APOSE}`,
};
if (!fs.existsSync(SRC)) { console.error('找不到立繪 ' + SRC); process.exit(1); }
console.log(ID + '：' + SRC);
if (!ONLY.length || ONLY.includes('000')) { py('prep', SRC, D + '/src.png'); edit(D + '/src.png', D + '/a000.png', FRONT, SEED); py('norm', D); }
if (opt('--front', '') !== '1') for (const a of Object.keys(VIEWS)) if (!ONLY.length || ONLY.includes(a)) edit(D + '/n000.png', D + '/a' + a + '.png', VIEWS[a] + ' ' + KEEP, ASEED);
py('norm', D); py('sheet', D, D + '/sheet.png', D + '/src.png'); console.log('完成 ' + D + '/sheet.png');
