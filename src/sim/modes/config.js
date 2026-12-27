// 這場比賽的模式設定 MATCH：模式（data/modes.js 的 MODE_RULE）、雙方難度與加成
import { MODE_RULE } from '../../data/modes.js';

// 難度只套在對手：MATCH.diff[隊伍]；自己隊友固定「普通」（關卡模式／對手強度設定會改 MATCH）
export let MATCH={mode:'free',diff:['normal','normal'],bonus:[0,0]};

// 問這場比賽的規則（欄位意思見 data/modes.js；沒列在表裡的模式當成快速比賽）
export const modeRule=k=>(MODE_RULE[MATCH.mode]||MODE_RULE.free)[k];
export const realMatch=()=>!!modeRule('real');      // 真的比賽（不是練習、教學）
export const ownProf=()=>!!modeRule('own');         // 用玩家自己的角色檔案和隊友編成（不是連線）
export const soloMatch=()=>realMatch()&&ownProf();  // 單機的比賽：隊友也會成長
