// 個人特效（2026-11-30，暫時版）：每個人（自己和每位隊友）可以自己選扣球擊中、球的尾跡、落地三段的特效風格、兩個顏色、強度
//   使用者：要有每個人的特效編輯器，扣球特效之類的可以自己選，風格要像動漫動作遊戲那種銳利、幾何、亮芯加彩邊的特效
//   這裡只有資料；畫法在 view/fx/custom.js（遊戲和編輯器的預覽用同一份產生器）
//   欄位：name 名字、desc 一句話、c1／c2 這個風格預設的主色、副色
export const FXS=[
  {id:'slash',name:'斬擊',desc:'交叉的刀光和飛散的碎片',c1:'#ff3d6e',c2:'#ffd1dc'},
  {id:'flame',name:'烈焰',desc:'往上竄的火舌和火星',c1:'#ff7a1a',c2:'#ffe066'},
  {id:'frost',name:'冰晶',desc:'六角冰花和冰刺',c1:'#57c8ff',c2:'#e4f8ff'},
  {id:'bolt',name:'雷電',desc:'一閃一閃的閃電',c1:'#b06bff',c2:'#fff27a'},
  {id:'wind',name:'疾風',desc:'旋轉的氣流和風刃',c1:'#3ee6a8',c2:'#d8fff0'},
  {id:'star',name:'星辰',desc:'旋轉的星陣和星光',c1:'#ffd23f',c2:'#8fb4ff'},
  {id:'void',name:'幻影',desc:'旋轉的方框和碎裂的方塊',c1:'#7d5cff',c2:'#ff5ad1'}];
export const FXSM={};for(const s of FXS)FXSM[s.id]=s;
export const FX_PARTS=[['spk','扣球擊中'],['trail','球的尾跡'],['land','落地']];
export const FX_AMT=[.6,1.4];
const hex=(v,d)=>/^#[0-9a-f]{6}$/i.test(v||'')?v.toLowerCase():d;
// 整理成完整的設定；每一段 ''＝用遊戲原本的特效
export function normFx(x){x=x&&typeof x==='object'?x:{};const o={};for(const [k] of FX_PARTS)o[k]=FXSM[x[k]]?x[k]:'';const b=FXSM[o.spk||o.trail||o.land]||FXS[0];
  o.c1=hex(x.c1,b.c1);o.c2=hex(x.c2,b.c2);const a=+x.amt;o.amt=Number.isFinite(a)?Math.max(FX_AMT[0],Math.min(FX_AMT[1],Math.round(a*10)/10)):1;return o;}
// 有沒有選任何一段（都沒選就不用帶上場）
export const fxOn=f=>!!(f&&(f.spk||f.trail||f.land));
