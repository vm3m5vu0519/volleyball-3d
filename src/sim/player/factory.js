// 建立場上球員（屬性 → 跳躍高度等）
import { rnd } from '../../core/math.js';
import { jumpHeight } from '../../model/mechanics.js';
import { WORLD } from '../world.js';

export function mkP(t,role,ch,isH){const st=ch.st;
  return{id:WORLD.PID++,team:t,role,ch,st,name:ch.name,human:!!isH,x:0,z:0,y:0,vx:0,vz:0,vy:0,yaw:t?-Math.PI/2:Math.PI/2,
  jumpH:jumpHeight(st),run:0,app:0,hangT:0,ox:0,oy:0,oz:0,arm:null,armT:0,swing:0,pose:'',dive:0,diveT:.5,rec:0,stun:0,pop:null,talk:'',talkT:0,jumpAt:0,tx:0,tz:0,
  blockTried:-1,rolls:{},num:0,touchFx:0,touchN:'',skill:.92+rnd()*.16,ready:false,readyT:0,charging:false,chargeT:0,power:0,loadT:0,landT:0,
  swingReq:null,hitDone:false,prevD:9,calledAt:-9,callOn:false,approach:false,act:null,sk:0,skOn:null,skT:0};}
