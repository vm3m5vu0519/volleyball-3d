// 攻手要球
import { ROLE_TYPES, SET_N, isQ } from '../../data/sets.js';
import { sayTo } from '../feedback.js';
import { IO } from '../ports.js';

// 每個位置能要的球路不同（中間手：A快／B快／背快／高球；左右攻：高球／平快／半快）
export const REQ_T=['auto','high','fast','half','quick','bq','bkq'];export const REQ_N=SET_N;
export const reqList=p=>['auto',...(ROLE_TYPES[p.role]||['high','fast'])];
// 只有自己的畫面看得到（連線時別人看不到你要什麼球）
export function reqStep(p,dir){const L=reqList(p),i=Math.max(0,L.indexOf(p.reqType||'auto'));p.reqType=L[(i+dir+L.length)%L.length];
  sayTo(p,'要球：'+REQ_N[p.reqType]+(isQ(p.reqType)?'（快攻要先衝到網前、舉球前就起跳）':''),'#c9f0ff');IO.SFX.call&&IO.SFX.call();}
