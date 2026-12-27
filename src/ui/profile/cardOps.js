// 「我的球隊」技能卡的動作：帶上、拿下、換掉、整套換上、復原
import { k1 } from '../../input/keys.js';
import { kitsOf } from '../../model/cardReco.js';
import { TS } from '../../model/loadout.js';
import { defLoadout, findChar, normLo, profCh, profCur, profLo, profSave, slotsOf } from '../../model/profile.js';
import { TV, recoList } from './state.js';

// 目前這套組合（照這個角色開了幾格整理）
export const loOf=profLo;
export const isOn=(lo,id)=>lo.act===id||lo.act2===id||lo.pas.includes(id);
// 點卡片：沒帶就帶上，帶了就拿下來（一步）。格子滿了 → 不報錯，回傳 full，說明欄改成列出要換掉哪一張
//   主動：第 2 格空著就放進去；拿下第 1 張時第 2 張補上來（至少要帶 1 張）。被動：放進空格
export function toggle(sid){const pf=profCur(),s=TS[sid];if(!pf||!s)return{ok:false};const C=slotsOf(pf),lo=loOf(pf);let msg='';
  if(s.act){
    if(lo.act===sid){if(!lo.act2)return{ok:false,msg:'至少要帶 1 張主動卡：點別張主動卡帶上之後，才能拿下這張'};lo.act=lo.act2;delete lo.act2;msg=`拿下「${s.name}」，「${TS[lo.act].name}」移到第 1 格（按 ${k1('skill')}）`;}
    else if(lo.act2===sid){delete lo.act2;msg=`拿下「${s.name}」`;}
    else if(C.act>1&&!lo.act2){lo.act2=sid;msg=`第 2 張主動卡帶上「${s.name}」（按 ${k1('skill2')}）`;}
    else return{ok:false,full:1,msg:''};}
  else if(lo.pas.includes(sid)){lo.pas=lo.pas.filter(x=>x!==sid);msg=`拿下「${s.name}」`;}
  else{if(lo.pas.length>=C.pas)return{ok:false,full:1,msg:''};lo.pas.push(sid);msg=`帶上「${s.name}」`;}
  pf.sets[pf.set]=lo;profSave();return{ok:true,msg};}
export function unequip(sid){const pf=profCur();if(!pf)return;const lo=loOf(pf);if(lo.act2===sid)delete lo.act2;lo.pas=lo.pas.filter(x=>x!==sid);pf.sets[pf.set]=lo;profSave();}
// 換卡：把 oldId 那一格換成 newId（同一種才能換）
export function swapIn(newId,oldId){const pf=profCur(),a=TS[newId],b=TS[oldId];if(!pf||!a||!b||!!a.act!==!!b.act)return'';const lo=loOf(pf);if(isOn(lo,newId)||!isOn(lo,oldId))return'';
  if(lo.act===oldId)lo.act=newId;else if(lo.act2===oldId)lo.act2=newId;else lo.pas=lo.pas.map(x=>x===oldId?newId:x);
  pf.sets[pf.set]=lo;profSave();return`「${b.name}」換成「${a.name}」`;}
export const snapUndo=()=>{const pf=profCur();TV.undo=pf?{set:pf.set,lo:JSON.parse(JSON.stringify(pf.sets[pf.set]))}:null;};
// 換回這位角色的預設組合；可以按「復原」
export function takeRole(){const pf=profCur();if(!pf)return'';pf.sets[pf.set]=defLoadout(profCh(pf));profSave();return`換回${findChar(pf.look).name}的預設組合了`;}
// 換上一整套（model/cardReco.js 的 kitsOf）；可以按「復原」
export function takeKit(id){const pf=profCur();if(!pf)return'';const ch=profCh(pf),k=kitsOf(ch).find(x=>x.id===id);if(!k)return'';pf.sets[pf.set]=normLo(k.lo,ch,slotsOf(pf));TV.sel=null;profSave();return`換上「${k.name}」了`;}
// 一鍵帶推薦：被動格放推薦的被動（已經帶的推薦卡留著），推薦裡有主動卡就換成它；可以按「復原」
export function takeReco(){const pf=profCur(),R=recoList();if(!pf||!R.length)return'';const C=slotsOf(pf),lo=loOf(pf);
  const ra=R.find(id=>TS[id]&&TS[id].act);if(ra&&lo.act2!==ra)lo.act=ra;
  const rp=R.filter(id=>TS[id]&&!TS[id].act),keep=lo.pas.filter(id=>rp.includes(id)),add=rp.filter(id=>!keep.includes(id));
  const pas=keep.concat(add).slice(0,C.pas);for(const id of lo.pas)if(pas.length<C.pas&&!pas.includes(id))pas.push(id);
  const left=rp.filter(id=>!pas.includes(id)).map(id=>TS[id].name);
  lo.pas=pas;pf.sets[pf.set]=lo;profSave();return'帶上推薦的技能卡了'+(left.length?`（格子不夠，沒帶：${left.join('、')}）`:'');}
