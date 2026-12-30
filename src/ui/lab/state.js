// 「模型與動作」頁（#vLab）的共用狀態和小工具。整頁是一個 3D 場地，其他檔案各管一塊：
//   moves 動作和版本清單｜stage 場地和鏡頭｜actor 人和球怎麼擺｜drive 自己操控時怎麼跑｜keys 按鍵面板｜hit 擊球特效
//   player 選動作、版本、時間軸｜look 檢視、圖層、表情｜models 模型抽屜｜acc 配件｜video 從影片做動作｜page 開關和每一格
import { $ } from '../../core/dom.js';

export const LB={rend:null,sc:null,cam:null,rig:null,p:null,
  K:1/408,                    // 片段的一個像素是幾公尺（每個模型不一樣，換模型時重算）
  sel:'',auto:true,           // 現在站在場上的模型；auto＝還沒自己選過，跟著我的角色
  near:false,slow:false,mode:0,hide:{},face:null,shade:true,
  act:null,                   // 場上這個人的展示動作（view/showcase.js）
  ball:null,q:null,sp:0};     // ball、q、sp：這一格的球、姿勢、往前走多快
// 檔案之間要回頭叫的事放這裡（誰做的誰登記），免得兩個檔互相 import
export const LBH={};
export function lbMsg(t,bad){const m=$('lbMsg');m.textContent=t;m.classList.toggle('bad',!!bad);}
export const lbOn=()=>!$('vLab').hidden;
export const lbSet=(id,on)=>$(id).setAttribute('aria-pressed',String(!!on));
export function lbBtn(text,on,cls){const b=document.createElement('button');b.type='button';b.textContent=text;if(cls)b.className=cls;b.onclick=on;return b;}
export const lbSm=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);};
