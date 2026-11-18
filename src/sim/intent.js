// 意圖（Intent）：模擬讀「玩家輸入」只透過這裡，不管輸入來自本機鍵盤滑鼠還是遠端玩家。
//
// 每位真人玩家的意圖物件介面都一樣：
//   A(動作)     按住中（'fwd' 'atk' 'rcv' 'jump' …，見 input/keys.js 的 ACTS）
//   T(動作)     這一格剛按下
//   yaw、pitch  鏡頭角度
//   fwd         鏡頭前方（場地座標 {x,z}，移動方向用）
//   aim         準星落點 {x,z,ok}（扣球、發球瞄準）
//   spinNow()   最近的滑鼠移動量 [dx,dy]（旋球）
//   spinBtn()   用哪個鍵扣：1 右鍵（右旋）、-1 左鍵（左旋）、0 其他
//   consume()   這一格的「剛按下」用完了
//
// INTENT.cur 是「目前正在處理的那位玩家」的意圖。平常是本機玩家（INTENT.local）；
// 房主處理遠端玩家時用 withIntent 暫時換成那位的意圖（同時 WORLD.human 也換成那位，原本的單人程式碼直接套用）。
// local、eachRemote、remoteOf、remoteConsume 由 app/wire.js 接上（input/local.js、net/host.js）。
import { WORLD } from './world.js';

export const INTENT = { cur: null, local: null, eachRemote: null, remoteOf: null, remoteConsume: null };

// 用某位玩家的意圖執行 fn（處理完換回來）
export function withIntent(p, it, fn) {
  const sh = WORLD.human, sc = INTENT.cur;
  WORLD.human = p; INTENT.cur = it;
  try { return fn(); } finally { WORLD.human = sh; INTENT.cur = sc; }
}

// 移動方向：WASD 依鏡頭前方換算成場地座標，斜走不會比較快
export function moveOf(it) {const f=(it.A('fwd')?1:0)-(it.A('back')?1:0),r=(it.A('right')?1:0)-(it.A('left')?1:0),bf=it.fwd,rx=-bf.z,rz=bf.x;
  let x=bf.x*f+rx*r,z=bf.z*f+rz*r;const l=Math.hypot(x,z);if(l>1){x/=l;z/=l;}return{x,z,mag:Math.min(1,l)};}
