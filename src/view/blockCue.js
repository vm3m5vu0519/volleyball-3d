// 攔網時機提示（只畫畫面：不改模擬、不改玩家操作、不幫玩家跳；比照 view/jumpCue.js）
//   2026-12-07 獨立試玩：玩家攔網跳 72 次碰到 0 次。攔網跳從離地到落地只有約 0.6 秒，球大約在對方攻手離地後 0.7 秒才過網，
//   「攻手一起跳就按」一定落空。要等到「球過網的時刻 − 自己跳到最高點的時間」才按。
//   對方的球舉給攻手（或已經扣出來）、你在網前（離網 BLK.netX 公尺內，手才算數）站在地上 → 畫面下方中間一個往內縮的白圈，
//   縮到橘色圈上的那一刻按攔網，同時出現大字「攔！」；還太早顯示「等一下…」。放在畫面下方，不會擋到球和網子對面的攻手。
//   按了之後照實際早晚給一個短字：「太早」「剛好！」「太晚」。
//   球什麼時候過網：已經扣（吊）出來 → 照球的飛行往前算到過網；還沒扣 → 球掉到攻手最高點手的高度的時間＋打過網的飛行時間
//   （無畫面電腦對打 30 場量過：實際過網比「到擊球點」晚 0.05～0.14 秒，擊球點離網越遠越晚 → BC_FLY）。
//   攔網鍵按下去當格就離地（player/control.js），沒有蹲的時間。受設定「起跳提示」（S.jcue）控制。
import { clamp } from '../core/math.js';
import { HANDUP } from '../data/court.js';
import { S } from '../model/settings.js';
import { predict, stepB } from '../sim/ball/physics.js';
import { BLK } from '../sim/duel/attackBlock.js';
import { heightAfter, jumpProf, timeToApex } from '../sim/player/motion.js';
import { backRow } from '../sim/rules/rotation.js';
import { WORLD, sd } from '../sim/world.js';
import { tutCue, tutOn } from '../sim/modes/training.js';
import { MATCH } from '../sim/modes/config.js';
import { JC_ORANGE, jcText } from './jumpCue.js';

export const BC_FLY=x=>.02+.045*Math.abs(x);   // 擊球點離網 x 公尺：扣出來到過網大約幾秒
export const BC_NOW=.06;                        // 離最佳時機這麼近就顯示「攔！」
export const BC_EARLY=.13, BC_LATE=.13;         // 回饋字：早／晚超過這麼多才算「太早」「太晚」（tests/node/block-cue.mjs 量過碰到率）
export const BC_ZONE=1.6;                       // 離網這麼近按跳就會變成攔網跳（player/jump.js doJump）；手要在 BLK.netX 內才算數
// 給測試和除錯看的狀態（畫面每畫一次更新一次；模擬不讀它）
export const BCUE={on:false,show:0,fbDz:0,toPress:null,label:'',far:false,exact:false,fb:'',fbErr:0,fbAt:-9,fbJump:-1};

// 對方這一球什麼時候過網（從現在算起幾秒）、從哪裡過；不是對方的攻擊就回傳 null
export function blockCross(h){const b=WORLD.ball;if(!h||!b||WORLD.state!=='play'||b.serve||b.lastTeam===null||b.lastTeam===h.team||Math.sign(b.x)===sd(h.team))return null;
  if(b.atk||b.tip){const c={x:b.x,y:b.y,z:b.z,vx:b.vx,vy:b.vy,vz:b.vz,spS:b.spS||0,spT:b.spT||0,spX:b.spX||0};
    for(let i=1;i<=120;i++){stepB(c,1/60);if(Math.sign(c.x)===sd(h.team))return{t:i/60,z:c.z,exact:true};if(c.y<=0)return null;}return null;}
  const I=b.setInfo,a=I&&I.hitter;if(!a||b.touches!==2||a.team!==b.lastTeam||b.lastP===a)return null;
  const hA=a.y>0?(a.vy>0?heightAfter(a,timeToApex(a)):a.y):jumpProf(a,.7).hApex,L=predict(HANDUP+hA-.05);if(!L||Math.sign(L.x)===sd(h.team))return null;
  return{t:L.t+BC_FLY(L.x),z:L.z,exact:false};}

// 還在地上、在網前：現在按攔網的話早或晚幾秒。toPress>0＝還要等這麼久再按；<0＝已經晚了
export function blockCueInfo(h){if(!h||h.y>0||h.dive>0||h.rec>0||h.stun>0||Math.abs(h.x)>BC_ZONE||backRow(h))return null;
  const c=blockCross(h);if(!c)return null;return{toPress:c.t-jumpProf(h,0,'blk').tApex,z:c.z,dz:Math.abs(h.z-c.z),exact:c.exact,far:Math.abs(h.x)>BLK.netX};}

export function drawBlockCue(g,cw,ch,sc){const h=WORLD.human,b=WORLD.ball;BCUE.on=false;BCUE.show=0;BCUE.toPress=null;BCUE.label='';
  if(+S.jcue===0&&!tutOn()||!h||!h.human||!b||WORLD.state==='menu'||WORLD.state==='over')return;   // 首次遊玩教學裡一定會算
  const lv=+S.jcue?2:tutCue();   // 2＝大字和圈　1＝只有圈　0＝都不畫（跟比賽一樣）
  // 1) 回饋：每一次攔網跳第一次被看到的時候判一次（自己跳到最高點的時刻 − 球過網的時刻）
  if(h.y>0&&h.jk==='blk'&&BCUE.fbJump!==h.jumpN){BCUE.fbJump=h.jumpN;const c=blockCross(h);
    if(c){const e=(h.vy>0?timeToApex(h):0)-c.t;BCUE.fbErr=e;BCUE.fbDz=Math.abs(h.z-c.z);BCUE.fb=e<-BC_EARLY?'太早':e>BC_LATE?'太晚':'剛好！';BCUE.fbAt=WORLD.time;}}
  const ax=cw/2,ay=ch*.74,R=24*sc;
  // 2) 時機圈：離網太遠（手不算數）時不畫圈，網上會寫「再靠近網子」（view/hud.js drawMyBlock）
  const c=blockCueInfo(h);
  if(c&&!c.far){const now=Math.abs(c.toPress)<=BC_NOW,late=c.toPress<-BC_NOW,k=clamp(c.toPress/.9,0,1),off=c.dz>1.2&&c.toPress>BC_NOW;
    BCUE.on=true;BCUE.show=lv;BCUE.toPress=c.toPress;BCUE.exact=c.exact;BCUE.label=now?'攔！':late?'快攔！':off?'對準攻手':'等一下…';
    if(lv){g.save();g.globalAlpha=now||late?1:.9;g.strokeStyle=JC_ORANGE;g.lineWidth=(now?7:4)*sc;g.beginPath();g.arc(ax,ay,R,0,Math.PI*2);g.stroke();
    if(now){g.strokeStyle='#fff';g.lineWidth=2.5*sc;g.beginPath();g.arc(ax,ay,R+6*sc,0,Math.PI*2);g.stroke();}
    else if(!late){const r2=R*(1+1.7*k);g.strokeStyle='rgba(20,12,6,.55)';g.lineWidth=6*sc;g.beginPath();g.arc(ax,ay,r2,0,Math.PI*2);g.stroke();g.strokeStyle='#fff';g.lineWidth=3.5*sc;g.beginPath();g.arc(ax,ay,r2,0,Math.PI*2);g.stroke();}
    g.globalAlpha=1;const ty=ay-(now?R+40*sc:late?R+28*sc:R*(1+1.7*k)+20*sc); // 字在圈的上面（下面是畫面邊緣）
    if(lv<2);else if(now)jcText(g,'攔！',ax,ty,48*sc,JC_ORANGE,'#fff');else if(late)jcText(g,'快攔！',ax,ty,30*sc,JC_ORANGE,'#fff');else jcText(g,BCUE.label,ax,ty,24*sc,'#fff',JC_ORANGE);
    g.restore();}}
  // 3) 畫回饋字（約 1 秒，往上飄、淡出）
  const ft=WORLD.time-BCUE.fbAt;
  if(BCUE.fb&&ft>=0&&ft<1&&!(tutOn()&&BCUE.fb!=='剛好！')&&(+S.jcue||tutOn()&&MATCH.tut.k==='block')){const ok=BCUE.fb==='剛好！',y=ay-50*sc-ft*26*sc;g.save();g.globalAlpha=ft>.7?(1-ft)/.3:1;
    jcText(g,BCUE.fb,ax,y,(ok?36:32)*sc,ok?JC_ORANGE:'#fff',ok?'#fff':JC_ORANGE);
    if(!ok)jcText(g,`${BCUE.fbErr<0?'早':'晚'}了 ${Math.abs(BCUE.fbErr).toFixed(1)} 秒`,ax,y+30*sc,15*sc,'#fff',JC_ORANGE);
    g.restore();}}
