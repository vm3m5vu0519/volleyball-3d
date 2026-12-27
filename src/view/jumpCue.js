// 起跳時機提示（只畫畫面：不改模擬、不改玩家操作、不幫玩家跳）
//   2026-12-07 獨立試玩：新手不知道什麼時候跳，球舉給自己之後早 0.3～0.6 秒就跳，整場揮空。
//   球舉給你、你還在地上 → 擊球點外面一個往內縮的白圈，縮到橘色圈上的那一刻按跳，同時出現大字「跳！」；還太早顯示「等一下…」。
//   按了跳之後，照實際早晚給一個短字：「太早」「剛好！」「太晚」。
//   時機的算法跟電腦隊友一樣（sim/ai/brain.js 的攻手）：J=jumpProf(助跑)，球掉到「手在最高點」的高度還要 L.t 秒，
//   離地到最高點要 J.tApex 秒 → 還有 L.t−J.tApex 秒該離地（電腦在剩 0.04 秒以內離地）。玩家按跳之後先蹲 0.12 秒才離地（player/control.js 的 loadT），所以要再早 0.12 秒按。
//   受設定「起跳提示」（S.jcue，預設關，比賽裡要玩家自己打開才有；教學另外看 tutCue；跟「落點光圈」分開，因為落點光圈對新存檔預設是關的）控制，關掉就不畫。單機、訓練、多人連線（房主和成員）都一樣：只讀自己操控的角色和球。
import { clamp } from '../core/math.js';
import { HANDUP, PG } from '../data/court.js';
import { S } from '../model/settings.js';
import { hitCue } from '../sim/actions/set.js';
import { predict } from '../sim/ball/physics.js';
import { QB_H, quickBoost } from '../sim/player/jump.js';
import { heightAfter, jumpProf, pGravK, timeToApex } from '../sim/player/motion.js';
import { WORLD, sd } from '../sim/world.js';
import { MATCH } from '../sim/modes/config.js';
import { tutCue, tutOn } from '../sim/modes/training.js';
import { proj } from './hud/draw.js';

export const JC_LOAD=.12;   // 按跳到離地（control.js：p.loadT=.12）
export const JC_LEAD=.03;   // 電腦隊友在 lead<=.04 的那一格離地，平均約 .03
export const JC_NOW=.07;    // 離最佳時機這麼近就顯示「跳！」
export const JC_EARLY=.25, JC_LATE=.25;   // 回饋字：早／晚超過這麼多才算「太早」「太晚」。tests/node/jump-cue.mjs 量過：早 0.2 秒還在最高點附近打到（人會在空中等球一下），早 0.35 秒已經掉到七八成高度；晚 0.2 秒照樣打得到，晚 0.3 秒是還在往上升就碰球
export const JC_ORANGE='#ff7a1a';
// 太遠：按跳那一刻離擊球點的水平距離超過這個數就碰不到球。tp＝離最佳時機還有幾秒（負＝已經晚了）。
//   2026-12-07 實測（教學的扣球情境，站著不助跑，按跳後一離地就按扣球；高球、平快、半快都一樣）：準時按 4.2 公尺內都扣得到、4.8 揮空；晚 0.15 秒 3.6～4.2；晚 0.3 秒 3.0～3.6；晚 0.45 秒 2.4～3.0。
//   （起跳會自動往擊球點飄，最快 5.5 m/s，加上吸球 2.4 公尺；越晚跳能飄的時間越短。）取保守一點：4 公尺、每晚 1 秒少 4 公尺。助跑只會更遠，所以不另外算。
export const JC_REACH=tp=>Math.max(1.5,4+4*Math.min(0,tp));
// 給測試和除錯看的狀態（畫面每畫一次更新一次；模擬不讀它）
export const JCUE={on:false,show:0,toPress:null,label:'',fb:'',fbErr:0,fbAt:-9,fbSerial:-1,ax:0,ay:0,far:false,farS:-1};   // far／farS：最後一次在地上看到的「太遠」和那一球的序號

const _jc={};
// 起跳速度 v 的跳躍曲線（跟 motion.js jumpProf 同一個積分；另外寫是因為快攻加成改的是起跳速度）
function jcProf(v){const k=v.toFixed(3);if(_jc[k])return _jc[k];let vy=v,y=0,t=0,top=0,tt=0;const dt=1/120;while(t<3){vy-=PG*pGravK(vy,0,'')*dt;y+=vy*dt;t+=dt;if(y>top){top=y;tt=t;}if(y<=0)break;}return _jc[k]={tApex:tt,hApex:top};}

// 這一球是不是舉給玩家的（跟 hitCue 同一個條件）
function jcMine(h){const b=WORLD.ball,I=b&&b.setInfo;return!!(h&&WORLD.state==='play'&&I&&I.hitter===h&&b.touches===2&&b.lastTeam===h.team&&b.lastP!==h);}

// 還在地上：現在按跳的話，早或晚幾秒。toPress>0＝還要等這麼久再按；<0＝已經晚了
export function jumpCueInfo(h){if(!jcMine(h)||h.y>0||h.dive>0||h.rec>0||h.stun>0)return null;
  const load=h.loadT>0,app=load?h.loadApp||0:h.run||0;let v=jumpProf(h,app).v;const qb=quickBoost(h);if(qb)v=Math.sqrt(v*v+2*PG*QB_H*qb);
  const J=jcProf(v),hy=HANDUP+J.hApex-.05,L=predict(hy);if(!L||Math.sign(L.x)!==sd(h.team))return null;
  const lead=L.t-J.tApex-JC_LEAD; // 還有幾秒該離地
  const dist=Math.hypot(h.x-L.x,h.z-L.z),toPress=lead-JC_LOAD;return{load,lead,toPress,x:L.x,y:hy,z:L.z,dist,far:dist>JC_REACH(load?lead-h.loadT:toPress)};}

// 已經按了跳（蹲著或在空中）：實際比最佳時機早（負）或晚（正）幾秒
function jcJudge(h){if(!jcMine(h))return null;
  if(h.y<=0){if(!(h.loadT>0))return null;const c=jumpCueInfo(h);return c?h.loadT-c.lead:null;}
  if(h.jk==='blk')return null;const tA=h.vy>0?timeToApex(h):0,L=predict(heightAfter(h,tA)+HANDUP-.05);
  return L?tA-L.t+JC_LEAD:.5;} // 球已經比手低＝晚了

export function jcText(g,s,x,y,size,fill,edge){g.font=`900 ${size}px "Noto Sans TC",sans-serif`;g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
  g.lineWidth=Math.max(5,size/3.2);g.strokeStyle='rgba(20,12,6,.75)';g.strokeText(s,x,y);g.lineWidth=Math.max(3,size/5.5);g.strokeStyle=edge;g.strokeText(s,x,y);g.fillStyle=fill;g.fillText(s,x,y);}

export function drawJumpCue(g,cw,ch,sc){const h=WORLD.human,b=WORLD.ball;JCUE.on=false;JCUE.show=0;JCUE.toPress=null;JCUE.label='';
  if(+S.jcue===0&&!tutOn()||!h||!h.human||!b||WORLD.state==='menu'||WORLD.state==='over')return;   // 首次遊玩教學裡一定會算（不改玩家存的設定，離開教學就照設定）
  const lv=+S.jcue?2:tutCue();   // 畫多少：2＝大字和圈　1＝只有圈　0＝都不畫（跟比賽一樣）
  // 1) 回饋：這一球第一次看到玩家已經按跳，就判一次早晚
  if(JCUE.fbSerial!==b.serial){const e=jcJudge(h);if(e!==null){JCUE.fbSerial=b.serial;JCUE.fbErr=e;const c0=h.y<=0?jumpCueInfo(h):null,far=c0?c0.far:JCUE.farS===b.serial&&JCUE.far;JCUE.fb=far?'太遠':e<-JC_EARLY?'太早':e>JC_LATE?'太晚':'剛好！';JCUE.fbAt=WORLD.time;}}   // 太遠優先：時機再準也碰不到
  // 2) 時機圈：球舉給你、還在地上、還沒按跳
  const c=jumpCueInfo(h);
  if(c&&!c.load&&JCUE.fbSerial!==b.serial){const hc=hitCue(h),P=hc||c,q=proj(P.x,P.y,P.z,cw,ch),q2=proj(P.x,P.y+.35,P.z,cw,ch);
    // 圈套在擊球點的圈外面（球這時候還在上面飛，不會被擋到）；擊球點不在畫面裡就放在畫面上方中間
    const R=(q.ok?clamp(Math.abs(q2.y-q.y),8,40):26*sc)+7*sc,ax=q.ok?clamp(q.x,90*sc,cw-90*sc):cw/2,ay=q.ok?clamp(q.y,70*sc,ch*.62):ch*.3;JCUE.ax=ax;JCUE.ay=ay;
    JCUE.far=c.far;JCUE.farS=b.serial;
    const now=!c.far&&Math.abs(c.toPress)<=JC_NOW,late=!c.far&&c.toPress<-JC_NOW,k=clamp(c.toPress/.9,0,1),far=c.far||c.dist>3.2&&c.toPress>JC_NOW;   // 太遠（跳了也碰不到）就不叫他跳，改叫他跑
    JCUE.on=true;JCUE.show=lv;JCUE.toPress=c.toPress;JCUE.label=now?'跳！':late?'快跳！':far?'往圈圈跑':'等一下…';
    if(lv){g.save();
    // 定位圈（橘）
    g.globalAlpha=now||late?1:.9;g.strokeStyle=JC_ORANGE;g.lineWidth=(now?7:4)*sc;g.beginPath();g.arc(ax,ay,R,0,Math.PI*2);g.stroke();
    if(now){g.strokeStyle='#fff';g.lineWidth=2.5*sc;g.beginPath();g.arc(ax,ay,R+6*sc,0,Math.PI*2);g.stroke();}
    // 往內縮的圈（白）：縮到橘圈上＝按跳
    else if(!late){const r2=R*(1+1.7*k);g.strokeStyle='rgba(20,12,6,.55)';g.lineWidth=6*sc;g.beginPath();g.arc(ax,ay,r2,0,Math.PI*2);g.stroke();g.strokeStyle='#fff';g.lineWidth=3.5*sc;g.beginPath();g.arc(ax,ay,r2,0,Math.PI*2);g.stroke();}
    g.globalAlpha=1;const ty=ay+(now?R+40*sc:late?R+28*sc:R*(1+1.7*k)+18*sc); // 小字跟著白圈往內收，不壓在圈上
    if(lv<2);else if(now)jcText(g,'跳！',ax,ty,48*sc,JC_ORANGE,'#fff');else if(late)jcText(g,'快跳！',ax,ty,30*sc,JC_ORANGE,'#fff');else jcText(g,JCUE.label,ax,ty,24*sc,'#fff',JC_ORANGE);
    g.restore();}}
  // 3) 畫回饋字（約 1 秒，往上飄、淡出）
  const ft=WORLD.time-JCUE.fbAt;
  if(JCUE.fb&&ft>=0&&ft<1&&!(tutOn()&&JCUE.fb!=='剛好！')&&(+S.jcue||tutOn()&&MATCH.tut.k==='spike')){   /* 教學裡「太早／太晚」等這一球有結果才說（ui/tutorial.js 的提示），不會跟「做對了」打架 */const ok=JCUE.fb==='剛好！',y=JCUE.ay+70*sc-ft*26*sc,x=JCUE.ax||cw/2;g.save();g.globalAlpha=ft>.7?(1-ft)/.3:1;
    jcText(g,JCUE.fb,x,y,(ok?36:32)*sc,ok?JC_ORANGE:'#fff',ok?'#fff':JC_ORANGE);
    if(!ok)jcText(g,JCUE.fb==='太遠'?'先跑到圈圈下面再跳':`${JCUE.fbErr<0?'早':'晚'}了 ${Math.abs(JCUE.fbErr).toFixed(1)} 秒`,x,y+30*sc,15*sc,'#fff',JC_ORANGE);
    g.restore();}}
