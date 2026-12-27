// 「我的球隊」各分頁共用：現在看哪一頁、選了什麼、展開哪幾列、對手學校的推薦
import { SCHOOLS } from '../../data/tournament.js';
import { TRAITS } from '../../data/traits.js';
import { profCh, profCur } from '../../model/profile.js';
import { tourReco } from '../../model/tournament.js';
import { MATCH } from '../../sim/modes/config.js';

// 專精點：剛開始的人先不提（分頁上的數字、進階那一列都不顯示），打過幾場或已經練過才出現
export const specOpen=(pf,o)=>(pf.games|0)>=SPEC_AT||Object.keys((o||pf).sp||{}).length>0;
const SPEC_AT=3;
export const TV={infoAt:0,det:false,sel:null,hov:null,from:'vMenu',tab:'act',msg:'',school:null,undo:null,page:'me',mate:null,mtab:'st',acc:{spec:false,part:false,ps:true,act:false,tr:false,ch:true,fx:false,file:false},all:false,f:{q:'',sort:'reco',kind:'all',brs:[],fit:false,opp:false,eqd:false}};
// 隊友面板的三個分頁；以前是七個，舊代號（從別頁帶進來的）對到新的分頁，並展開那一列
export const MTG={st:'st',sp:'st',ps:'sk',sk:'sk',tr:'sk',ch:'ch',fx:'ch'},MTA={sp:['spec'],ps:['ps'],sk:['act'],tr:['tr'],ch:['ch'],fx:['fx']};
export const setMtab=k=>{TV.mtab=MTG[k]||'st';const o=MTA[k];if(o)for(const x of k==='sp'?[]:TV.mtab==='sk'?['ps','act','tr']:['ch','fx'])TV.acc[x]=o.includes(x);if(k==='sp')TV.acc.spec=true;};
// 可以展開的一列：左邊名稱、中間現在選了什麼、點了才攤開（狀態記在 TV.acc，重畫不會收起來）
export const acc=(k,name,now,body,badge)=>`<div class="acR${TV.acc[k]?' on':''}"><button class="acH" data-acc="${k}" aria-expanded="${!!TV.acc[k]}"><b>${name}</b><span>${now}</span>${badge?`<em>${badge}</em>`:''}<i>${TV.acc[k]?'收起':['how','spec','file','part'].includes(k)?'打開':'更換'}</i></button>${TV.acc[k]?`<div class="acB">${body}</div>`:''}</div>`;
export const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// 這張卡剋哪些特質（從特質的建議對策反查）
export const counters=sid=>Object.keys(TRAITS).filter(t=>TRAITS[t].counter.includes(sid));
// 推薦：從大賽畫面打開，或賽前準備是大賽模式時，對手學校的推薦對策
const recoId=()=>{const id=TV.school||(MATCH.mode==='tour'?MATCH.school:null);return id&&SCHOOLS[id]?id:null;};
export const recoSchool=()=>{const id=recoId();return id?SCHOOLS[id]:null;};
export const recoList=()=>{const id=recoId(),pf=profCur();return id&&pf?tourReco(id,profCh(pf)):[];};
