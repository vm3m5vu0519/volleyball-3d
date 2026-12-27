// HUD：每一格照順序畫。每一塊怎麼畫在 view/hud/（比分 board、球 ball、選擇列 pick、場上標記 court、攔網牆 block、文字 msg、右下角 actions，共用的畫法 draw）
import { clamp } from '../core/math.js';
import { MATCH } from '../sim/modes/config.js';
import { PRES } from '../sim/pres.js';
import { WORLD } from '../sim/world.js';
import { drawBlockCue } from './blockCue.js';
import { drawActions } from './hud/actions.js';
import { drawAim, drawBallPin, drawHitRing } from './hud/ball.js';
import { drawBlockWall } from './hud/block.js';
import { drawBoard, drawFinale, finale } from './hud/board.js';
import { drawAtkMark, drawNetTags, drawRings, drawSkillMark, drawSrvMark, drawTutAim } from './hud/court.js';
import { drawLockHint, drawMsgs, drawTrain } from './hud/msg.js';
import { drawSetCue, drawSetHelp, drawSrvPick } from './hud/pick.js';
import { hctx, hudC } from './hudCanvas.js';
import { drawJumpCue } from './jumpCue.js';
export { _v, proj, T2, rr, icon, keyGlyph, init_view_hud } from './hud/draw.js';
export { drawBlockWall } from './hud/block.js';
export { drawSrvMark, drawSkillMark, drawAtkMark, drawTutAim, drawRings, drawNetTags, pinMark } from './hud/court.js';
export { drawReq, drawActions } from './hud/actions.js';
export { drawTrain, drawMsgs, drawLockHint } from './hud/msg.js';
export { matchTag, finale, drawBoard } from './hud/board.js';
export { drawHitRing, drawAim, drawBallPin, ballScreen, mineToHit, hitWindow, drawBallGlyph, ballPin } from './hud/ball.js';
export { drawSetHelp, drawSetCue, drawSrvPick } from './hud/pick.js';

export function drawHUD$fn(){
  const dpr=Math.min(devicePixelRatio||1,1.5),cw=innerWidth,ch=innerHeight;
  if(hudC.width!==Math.round(cw*dpr)||hudC.height!==Math.round(ch*dpr)){hudC.width=Math.round(cw*dpr);hudC.height=Math.round(ch*dpr);}
  const g=hctx;g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,cw,ch);const F=finale(),fk=F?'1':'0';if(document.body.dataset.fin!==fk)document.body.dataset.fin=fk;   // 慶祝的時候：手機按鍵、對手陣容用樣式收掉（shell.html 的 body[data-fin]）
  if(PRES.intro)return;   // 王牌登場特寫時畫面上的提示、廣播都不畫
  if(PRES.flash>0){g.fillStyle=`rgba(255,255,255,${PRES.flash*.45})`;g.fillRect(0,0,cw,ch);}
  if(WORLD.state==='menu'||WORLD.state==='over'||!WORLD.ball)return;
  const sc=clamp(cw/1280,.7,1.3);
  const tutH=MATCH.mode==='train'&&!!MATCH.tut&&MATCH.tut.k!=='mini';   // 首次遊玩教學（迷你賽以外）：一關只教一個動作，其他按鍵提示（右下角動作圖示、技能量表、要球、暗號、發球種類）都不畫
  drawBlockWall(g,cw,ch,sc);drawSrvMark(g,cw,ch,sc);drawSkillMark(g,cw,ch,sc);   /* 2026-12-07 使用者：比賽中不要再用頭上的星星標王牌 */drawTrain(g,cw,ch,sc);
  drawHitRing(g,cw,ch,sc);
  drawAim(g,cw,ch,sc);
  drawAtkMark(g,cw,ch,sc);
  drawSetHelp(g,cw,ch,sc);
  drawTutAim(g,cw,ch,sc);
  drawBlockCue(g,cw,ch,sc); // 攔網時機提示：畫面下方的縮圈＋「攔！」、起跳後的早晚回饋（view/blockCue.js）
  drawJumpCue(g,cw,ch,sc); // 起跳時機提示：往內縮的圈＋「跳！」、起跳後的早晚回饋（view/jumpCue.js；設定「起跳提示」關掉就不畫）
  drawSetCue(g,cw,ch,sc,tutH);
  drawSrvPick(g,cw,ch,sc,tutH);
  drawBoard(g,cw,ch,sc,F,tutH);
  drawMsgs(g,cw,ch,sc,F,tutH);
  drawBallPin(g,cw,ch,sc);
  drawLockHint(g,cw,ch,sc);
  drawActions(g,cw,ch,sc,F,tutH);
  if(F)drawFinale(g,cw,ch,sc,F);
  drawRings(g,cw,ch,sc);
  drawNetTags(g,cw,ch,sc);
}
