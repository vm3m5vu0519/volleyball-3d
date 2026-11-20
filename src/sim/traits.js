// 特殊敵人的特質、對策技能：sim 裡共用的查詢（資料在 data/traits.js、data/skilltree.js）
import { hasT as hasT0 } from '../data/traits.js';
import { pr } from '../model/loadout.js';
import { team } from './world.js';
export const hasT=hasT0;
// 這一隊有沒有人帶某個對策技能（攔網判斷、看穿這類「全隊受益」的效果）
export const teamPr=(t,id)=>team(t).some(p=>pr(p,id)>0);
// 對手是左撇子、而且這一隊沒有人會「左手習慣」→ 判斷會被騙
export const leftyFools=(h,defT)=>hasT(h,'lefty')&&!teamPr(defT,'c_lefty');
