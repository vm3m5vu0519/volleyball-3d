// 玩家設定（畫質、鏡頭、音量、節奏…，存在 fb-set）
import { load, store } from '../core/storage.js';
export let S;

export function saveS(){store('fb-set',S);}

export function init_model_settings(){

S=Object.assign({learnAI:0,pace:.85,diff:'normal',win:25,sound:1,shake:1,hint:1,jcue:0,traj:1,cam:0,gfx:1,sens:1,slow:0,setSlow:1,cutin:1,roster:1,fpTrack:1},load('fb-set',{}));delete S.team;delete S.musVol; // 舊存檔留下的人數設定（六人制 2026-12-26 拿掉）、音樂音量（背景音樂 2026-12-27 拿掉）
if(!S.fbUI){S.traj=0;S.hint=1;S.fbUI=1;}   /* 2026-12-07：兩次獨立試玩都指出新手最需要的落點光圈預設是關的，新存檔改成開（軌跡線照舊關） */if(S.tell===undefined)S.tell=1;
}
