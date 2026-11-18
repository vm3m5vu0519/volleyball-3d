// 可以被包裝替換的函式（特效、得分演出、HUD）：呼叫一律走 HOOKS.xxx()，其他模組可以把它換成包裝過的版本
import { burst$fn, cloud$fn } from '../sim/feedback.js';
import { point$fn } from '../sim/rules/rally.js';
import { blockFx$fn, fx2Frame$fn, hitFx$fn, landFx$fn } from '../view/fx/particles.js';
import { drawHUD$fn } from '../view/hud.js';

export const HOOKS={drawHUD:drawHUD$fn,fx2Frame:fx2Frame$fn,hitFx:hitFx$fn,blockFx:blockFx$fn,landFx:landFx$fn,burst:burst$fn,cloud:cloud$fn,point:point$fn};
