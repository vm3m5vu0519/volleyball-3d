// 特殊敵人的特質、對策技能：sim 裡共用的查詢（特質在 data/traits.js、技能在 data/skills/）
import { hasT as hasT0 } from '../data/traits.js';
import { kInfo } from './skills/kit.js';
import { team } from './world.js';
export const hasT=hasT0;
// 對手是左撇子、而且這一隊沒有人帶「看左撇子不會看錯邊」的技能→ 判斷會被騙
export const leftyFools=(h,defT)=>hasT(h,'lefty')&&!team(defT).some(p=>kInfo(p,'lefty'));
