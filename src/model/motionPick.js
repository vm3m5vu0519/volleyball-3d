// 比賽用哪一個動作版本：在「模型與動作」頁按「比賽用這個」選的。只管自己操控的那位球員，隊友和對手照舊每人固定一種。
//   只決定身體演哪一段片段；擊球時間、跳多高、判定都在 sim，不看這裡
import { load, store } from '../core/storage.js';

let mpAll=null;const mpGet=()=>mpAll||(mpAll=load('v3d-mopick',{})||{});
// k＝動作種類（spike、serve、set、bump、jump）。沒選過＝undefined，選過又取消＝''
export const motionPick=k=>mpGet()[k];
export function setMotionPick(k,v){mpGet()[k]=v;store('v3d-mopick',mpAll);}
