// 球的飛行、依目標反推初速、預測落點
import { rnd } from '../../core/math.js';
import { G, NETH } from '../../data/court.js';
import { applySpin } from '../actions/spin.js';
import { pwPredHit } from '../modes/power.js';
import { WORLD } from '../world.js';

export function newBall(){return{x:0,y:1,z:0,vx:0,vy:0,vz:0,ox:0,oy:1,oz:0,held:null,toss:false,lastTeam:null,lastP:null,touches:0,cool:0,atk:false,heavy:false,float:0,fseed:rnd()*9,
  call:[null,null],setInfo:null,setter:null,passQ:1,serve:false,power:0,tip:false,trail:[],serial:++WORLD.SERIAL,blockTouch:false,drive:false,quickMB:null,letGo:null};}
// 球：真實重力、沒有滯空，看起來跟真的排球一樣快
export function stepB(b,dt){if(b.spS||b.spT)applySpin(b,dt);b.vy-=G*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;}
export function flight(y0,vy,ty){const b={x:0,z:0,vx:0,vz:0,y:y0,vy};let t=0,top=y0;const dt=1/120;while(t<10){stepB(b,dt);t+=dt;if(b.y>top)top=b.y;if(b.vy<0&&b.y<=ty)break;}return{t,top};}
export function lobTo(tx,ty,tz,apex){const y0=WORLD.ball.y;apex=Math.max(apex,y0+.2,ty+.2);const vy=Math.sqrt(2*G*(apex-y0)),t=flight(y0,vy,ty).t;
  WORLD.ball.vy=vy;WORLD.ball.vx=(tx-WORLD.ball.x)/t;WORLD.ball.vz=(tz-WORLD.ball.z)/t;WORLD.ball.drive=false;WORLD.PC={};}
export function driveTo(tx,tz,speed){const dx=tx-WORLD.ball.x,dz=tz-WORLD.ball.z,dist=Math.hypot(dx,dz);let t=Math.max(.2,dist/speed);
  for(let i=0;i<30;i++){const vy=(-WORLD.ball.y+.5*G*t*t)/t;WORLD.ball.vx=dx/t;WORLD.ball.vz=dz/t;WORLD.ball.vy=vy;
    if(Math.sign(WORLD.ball.x)!==Math.sign(tx)&&WORLD.ball.x!==0){const tn=-WORLD.ball.x/WORLD.ball.vx,yn=WORLD.ball.y+vy*tn-.5*G*tn*tn;if(yn<NETH+.15){t*=1.06;continue;}}break;}
  WORLD.ball.drive=true;WORLD.PC={};}
export function sendTo(tx,ty,tz,t){WORLD.ball.vx=(tx-WORLD.ball.x)/t;WORLD.ball.vz=(tz-WORLD.ball.z)/t;WORLD.ball.vy=(ty-WORLD.ball.y+.5*G*t*t)/t;WORLD.ball.drive=true;WORLD.PC={};}
export function predict(yT){if(!WORLD.ball)return null;const k=yT.toFixed(2);if(k in WORLD.PC)return WORLD.PC[k];
  const b={x:WORLD.ball.x,y:WORLD.ball.y,z:WORLD.ball.z,vx:WORLD.ball.vx,vy:WORLD.ball.vy,vz:WORLD.ball.vz,spS:WORLD.ball.spS||0,spT:WORLD.ball.spT||0,spX:WORLD.ball.spX||0},dt=1/60;let t=0,r=null;
  for(let i=0;i<600;i++){const py=b.y,pw=WORLD.pw?[b.x,b.z]:null;stepB(b,dt);t+=dt;if(pw)pwPredHit(b,pw[0],py,pw[1]); /* 超能力排球：會撞到冰牆的球，落點照彈回來算 */if(b.vy<0&&b.y<=yT){const f=Math.min(1,Math.max(0,(py-yT)/((py-b.y)||1))); /* 球一開始就已經比 yT 低、還在往下掉：f 會變成很大的負數，往回外插出離譜的位置（x 二十幾公尺、t 負的），限制在這一步之內 */r={x:b.x-b.vx*dt*(1-f),z:b.z-b.vz*dt*(1-f),t:t-dt*(1-f)};break;}}
  return WORLD.PC[k]=r;}
