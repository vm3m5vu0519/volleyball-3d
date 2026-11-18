// 一次性：把放在 app/ 的共用狀態搬到正確的層（行為不變，只是換檔案）
//   PRES  app/pres.js     → sim/pres.js（模擬寫、畫面讀）
//   HOOKS app/hooks.js    → sim/hooks.js（模擬自己的 burst／cloud／point）；畫面的 hitFx 等由 app/wire.js 在模組載入時掛上
//   S、saveS app/settings.js → model/settings.js（玩家設定，存在 fb-set）
//   MATCH                 → sim/modes/config.js（這場比賽的模式設定）
//   D                     → data/difficulty.js
import fs from 'node:fs';
import path from 'node:path';
import { SRC, listModules, read, write, imports, rewriteImports } from './relink.mjs';

const moved = { PRES: 'sim/pres.js', HOOKS: 'sim/hooks.js', S: 'model/settings.js', saveS: 'model/settings.js', MATCH: 'sim/modes/config.js', D: 'data/difficulty.js', init_app_settings: 'model/settings.js' };

const pres = read('app/pres.js');
write('sim/pres.js', pres.replace(/^\/\/ 表現／主迴圈狀態：/, '// 表現狀態 PRES（模擬寫、畫面讀；不影響判定）：'));

write('sim/hooks.js', [
  '// 可以被包裝替換的函式：呼叫一律走 HOOKS.xxx()，其他模組可以把它換成包裝過的版本。',
  '// 這裡只放模擬自己的（burst、cloud、point）；畫面的特效與 HUD（hitFx、blockFx、landFx、fx2Frame、drawHUD）由 app/wire.js 在模組載入時掛上。',
  "import { burst$fn, cloud$fn } from './feedback.js';",
  "import { point$fn } from './rules/rally.js';",
  '',
  'export const HOOKS={burst:burst$fn,cloud:cloud$fn,point:point$fn};',
  '',
].join('\n'));

const st = read('app/settings.js');
const grab = re => { const m = st.match(re); if (!m) throw new Error('找不到 ' + re); return m[0]; };
const matchDecl = grab(/\/\/ 難度只套在對手[^\n]*\nexport let MATCH=[^\n]*\n/);
const dDecl = grab(/\/\/ 隊友和對手用同一套[^\n]*\nexport const D=[^\n]*\n/);
write('sim/modes/config.js', '// 這場比賽的模式設定 MATCH：模式（自由／關卡／訓練／連線）、關卡、雙方難度與加成\n\n' + matchDecl);
write('data/difficulty.js', read('data/difficulty.js').replace(/\s*$/, '\n') + dDecl);
write('model/settings.js', st.replace(matchDecl, '').replace(dDecl, '')
  .replace(/^\/\/ 玩家設定[^\n]*/, '// 玩家設定（畫質、鏡頭、音量、節奏…，存在 fb-set）')
  .replace(/import \{ DIFF \} from '\.\.\/data\/difficulty\.js';\r?\n/, '')
  .replace('init_app_settings', 'init_model_settings'));
fs.rmSync(path.join(SRC, 'app/pres.js')); fs.rmSync(path.join(SRC, 'app/hooks.js')); fs.rmSync(path.join(SRC, 'app/settings.js'));

// 畫面的 hooks 改在 app/wire.js 掛
write('app/wire.js', [
  '// 把各層接起來（模組載入時執行，早於所有 init）',
  "import { HOOKS } from '../sim/hooks.js';",
  "import { blockFx$fn, fx2Frame$fn, hitFx$fn, landFx$fn } from '../view/fx/particles.js';",
  "import { drawHUD$fn } from '../view/hud.js';",
  '',
  '// 畫面的特效與 HUD 也走 HOOKS（其他模組會包裝它們：特效錯誤保護、連線事件記錄、技能光環、HUD 特效層）',
  'Object.assign(HOOKS,{drawHUD:drawHUD$fn,fx2Frame:fx2Frame$fn,hitFx:hitFx$fn,blockFx:blockFx$fn,landFx:landFx$fn});',
  '',
].join('\n'));

// 全部模組的 import 改指向新位置
for (const m of listModules()) {
  const s = read(m);
  const s2 = rewriteImports(m, s, (n, t) => moved[n] || t);
  if (s2 !== s) write(m, s2);
}
// main.js：wire 要第一個 import（在任何 init 之前）
let main = read('main.js');
main = main.replace(/^(\/\/[^\n]*\n)/, `$1import './app/wire.js';\n`).replaceAll('init_app_settings', 'init_model_settings');
write('main.js', main);
console.log('完成');
