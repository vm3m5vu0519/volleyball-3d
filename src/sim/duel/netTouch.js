// 擦網、觸網
import { rnd } from '../../core/math.js';
import { BR, NETH } from '../../data/court.js';
import { say } from '../feedback.js';
import { HOOKS } from '../hooks.js';
import { IO } from '../ports.js';
import { blame } from '../modes/stats.js';
import { fault } from '../rules/rally.js';
import { WORLD } from '../world.js';

// 球貼著網頂（網帶）過去：減速、可能掉過去也可能彈回來
export function netCord(yc,zc){if(yc<NETH+BR-.035||yc>NETH+BR+.015||rnd()<.4)return null;
  NSTAT.cord=(NSTAT.cord||0)+1;WORLD.ball.atk=false;WORLD.ball.heavy=false;WORLD.ball.spS=WORLD.ball.spT=0;WORLD.PC={};HOOKS.burst(0,NETH,zc,'#ffffff',6,1.5);IO.SFX.net();
  if(rnd()<.55){WORLD.ball.vx*=.35;WORLD.ball.vy=Math.abs(WORLD.ball.vy)*.25+1.2;WORLD.ball.vz*=.5;say('擦網！','#ffe08a',true);return 'over';}
  return 'back';}
export let NSTAT={};export let RSTAT={};
// 攔網時橫移太快會碰到網（每次起跳只檢查一次）
export function netTouchCheck(){if(WORLD.state!=='play')return;for(const b of WORLD.players){if(b.y<.2||b.jk!=='blk'||b.ntChk===b.jumpN)continue;
  if(Math.abs(b.x)<.32&&Math.abs(b.vz)>1.7){b.ntChk=b.jumpN;if(rnd()<.12){NSTAT.touch=(NSTAT.touch||0)+1;blame(b);fault(1-b.team,'攔網觸網！');return;}}}}
