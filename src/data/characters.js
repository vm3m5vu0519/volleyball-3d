// 12 名角色的身分與基礎屬性（每位角色自己的資料在 data/chars/<代號>.js，這裡組成照位置分的表）
import { CHAR_SLOT } from './chars/index.js';
import { ROLES } from './roles.js';

export const STAT={pow:'力量',jmp:'彈跳',spd:'速度',rcv:'接球',set:'舉球',blk:'攔網'};
// CHARS[位置]＝那個位置的角色：{id 場上代號, name, hair, style, type, st, note}
export const CHARS=Object.fromEntries(ROLES.map(r=>[r,CHAR_SLOT.filter(c=>c.role===r).map(c=>({id:c.ch,name:c.name,hair:c.hair,style:c.style,type:c.type,st:c.st,note:c.note}))]));
