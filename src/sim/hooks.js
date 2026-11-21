// 可以被包裝替換的函式：呼叫一律走 HOOKS.xxx()，其他模組可以把它換成包裝過的版本。
// 這裡只放模擬自己的（burst、cloud、point）；畫面的特效與 HUD（hitFx、blockFx、landFx、fx2Frame、drawHUD）由 app/wire.js 在模組載入時掛上。
import { burst$fn, cloud$fn } from './feedback.js';
import { point$fn } from './rules/rally.js';

// skillUse(p,技能 id)：技能用掉那一刻（畫面特效由 view/fx/skillFx.js 掛上；Node 測試沒有畫面時什麼都不做）
export const HOOKS={burst:burst$fn,cloud:cloud$fn,point:point$fn,skillUse:()=>{}};
