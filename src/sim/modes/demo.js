// 主選單背景的展示比賽
import { CHARS } from '../../data/characters.js';
import { ROLES } from '../../data/roles.js';
import { mkP } from '../player/factory.js';
import { IO } from '../ports.js';
import { spot } from '../rules/rally.js';
import { WORLD, sd } from '../world.js';
import { pwEnd } from './power.js';
export function demo(){if(WORLD.pw)pwEnd();WORLD.players=[];WORLD.PID=0;
  for(const t of [0,1])ROLES.forEach((r,i)=>{const p=mkP(t,r,CHARS[r][(i+t)%3],false);const s=spot(p,'r');p.x=p.ox=sd(t)*s.d;p.z=p.oz=s.z;WORLD.players.push(p);});
  WORLD.human=null;WORLD.ball=null;WORLD.state='menu';IO.rebuildRigs();}
