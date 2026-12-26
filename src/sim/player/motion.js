// 球員移動速度、跳躍曲線（屬性怎麼影響動作）
import { skM } from '../../model/loadout.js';
import { PG, PHANGK, PHANGV } from '../../data/court.js';
import { D } from '../../data/difficulty.js';
import { runSpeedBase } from '../../model/mechanics.js';
import { tg } from '../../model/tune.js';
import { TIPR } from '../../data/balance.js';
import { tipDrag } from '../ai/tipRead.js';
import { ncRun } from '../skills/cards.js';

export const spd=p=>runSpeedBase(p)*tg('move')*(p.human?1.05:D(p).spd*p.skill)*(p.approach?1.25:1)*(p.skS&&p.skS.step?1+.28*skM(p,'step'):1)*ncRun(p)*tipDrag(p,TIPR.run); /* 新卡：攻守轉換（沒帶＝×1） */
// 攔網跳：低、快、幾乎不滯空（真實攔網起跳到落地約 0.6–0.7 秒）；扣球跳才有明顯滯空
export const pGravK=(vy,hang,jk)=>jk==='blk'?(vy<0?1.35:Math.abs(vy)<PHANGV?.9:1.05):hang>0?.1:Math.abs(vy)<PHANGV?(vy<0?.7:PHANGK):1;
export const _jp={};
export function jumpProf(p,app=0,jk=''){const v=jk==='blk'?Math.sqrt(2*PG*p.jumpH*.78):Math.sqrt(2*PG*p.jumpH)*(1+.12*app),k=jk+v.toFixed(3);if(_jp[k])return _jp[k];let vy=v,y=0,t=0,top=0,tt=0;const dt=1/120;
  while(t<3){vy-=PG*pGravK(vy,0,jk)*dt;y+=vy*dt;t+=dt;if(y>top){top=y;tt=t;}if(y<=0)break;}return _jp[k]={v,tApex:tt,hApex:top,air:t};}
export function timeToApex(p){let vy=p.vy,t=0;const dt=1/120;while(vy>0&&t<2){vy-=PG*pGravK(vy,0,p.jk)*dt;t+=dt;}return t;}
export function heightAfter(p,tt){let vy=p.vy,y=p.y,t=0;const dt=1/120;while(t<tt){vy-=PG*pGravK(vy,0,p.jk)*dt;y+=vy*dt;t+=dt;}return Math.max(0,y);}
