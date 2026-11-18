// 本機玩家的意圖（介面見 sim/intent.js）：直接看鍵盤滑鼠狀態、鏡頭角度、畫面中央準星的落點
import { CAMC } from './camera.js';
import { INP, clearHits, cursorG } from './devices.js';

export const localIntent = {
  A: a => INP.A(a),
  T: a => INP.T(a),
  get yaw() { return CAMC.camYaw; },
  get pitch() { return CAMC.camPitch; },
  get fwd() { return CAMC.camFwd; },
  get aim() { return cursorG; },
  spinNow: () => INP.spinNow(),
  spinBtn: () => INP.spinBtn(),
  consume: () => clearHits(),
};
