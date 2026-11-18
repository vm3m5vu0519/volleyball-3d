// 玩家設定（畫質、鏡頭、音量…，存在 fb-set）與這場比賽的模式設定 MATCH
import { load, store } from '../core/storage.js';
import { DIFF } from '../data/difficulty.js';
export let S;

// 難度只套在對手：MATCH.diff[隊伍]；自己隊友固定「普通」（關卡模式／對手強度設定會改 MATCH）
export let MATCH={mode:'free',stage:0,diff:['normal','normal'],bonus:[0,0]};
// 隊友和對手用同一套底層邏輯（同一組 AI 參數）；強弱只看屬性（難度加成、王牌、成長）
export const D=p=>DIFF.normal;
export function saveS(){store('fb-set',S);}

export function init_app_settings(){

S=Object.assign({pace:.85,diff:'normal',win:25,sound:1,shake:1,hint:1,traj:1,cam:0,gfx:1,sens:1,slow:0,setSlow:1},load('fb-set',{}));
if(!S.fbUI){S.traj=0;S.hint=0;S.fbUI=1;}if(S.tell===undefined)S.tell=1;
}
