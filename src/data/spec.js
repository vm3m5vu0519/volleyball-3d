// 專精（細項能力）：六項能力再切成十四個細項，每個細項只管一件事，可以一直練下去（沒有等級上限，越高越貴、效果遞減）
//   2026-11-30 使用者：隊員跟自身屬性切細一點、要能一直練下去、可以走出多種方向，培養出來的角色要很特別、在球場上顯而易見（暫時版）
//   專精點：打完一場拿 SP_GAME 點，贏球多 SP_WIN 點；自己和每位上場的隊友各拿各的。點數自己決定加在哪個細項（可以免費重配）
//   效果：細項等級換算成「等同幾點能力」（spEff），只加在那個細項管的公式上（model/mechanics.js），可以超過能力上限 10
//   場上看得出來：最高的細項決定流派稱號和代表色（名牌、腳下光環）；SP_SIG 級以上的細項做那個動作時有招牌特效（球的尾跡變色、頭上喊招）
//   欄位：st 屬於哪項能力、name 名字、fx 管什麼、noun／adj 組成稱號（第二高的 adj＋最高的 noun）、col 代表色、cry 招牌特效喊的字
export const SPEC=[
  {id:'spk',st:'pow',name:'扣殺',fx:'扣球的球速',noun:'重砲手',adj:'重砲',col:'#ff5a3c',cry:'重砲！'},
  {id:'pen',st:'pow',name:'破牆',fx:'扣球撞開攔網的力量、打手出界',noun:'破牆者',adj:'破牆',col:'#ff4f8a',cry:'破牆！'},
  {id:'srv',st:'pow',name:'發球',fx:'發球的球速、球威、飄度',noun:'發球機器',adj:'強發',col:'#ffb020',cry:'強襲發球！'},
  {id:'vert',st:'jmp',name:'彈跳',fx:'起跳高度（打點、攔網高度）',noun:'飛人',adj:'高空',col:'#7ad7ff',cry:'高空！'},
  {id:'air',st:'jmp',name:'空中控球',fx:'在空中碰得到球的範圍',noun:'空中技師',adj:'滯空',col:'#b0c8ff',cry:''},
  {id:'run',st:'spd',name:'腳程',fx:'跑動速度',noun:'疾風',adj:'神速',col:'#5affc8',cry:''},
  {id:'dive',st:'spd',name:'飛撲',fx:'飛撲的距離和速度',noun:'魚躍手',adj:'魚躍',col:'#3ee0a0',cry:'魚躍！'},
  {id:'dig',st:'rcv',name:'防重扣',fx:'接扣球時化解球速',noun:'鐵壁',adj:'鐵壁',col:'#3ddc97',cry:'接住了！'},
  {id:'pass',st:'rcv',name:'一傳',fx:'接球不失誤、接飄球',noun:'一傳機器',adj:'穩定',col:'#9fe8b0',cry:''},
  {id:'reach',st:'rcv',name:'守備範圍',fx:'接球碰得到球的範圍',noun:'守護神',adj:'守護',col:'#6ac46a',cry:''},
  {id:'acc',st:'set',name:'舉球精準',fx:'舉球的誤差',noun:'指揮家',adj:'精密',col:'#ffd23f',cry:'完美舉球！'},
  {id:'wall',st:'blk',name:'攔網面積',fx:'攔網手的寬度和伸手距離',noun:'高牆',adj:'高牆',col:'#9ab0ff',cry:'高牆！'},
  {id:'stuff',st:'blk',name:'攔網力量',fx:'把扣球攔回去的力量',noun:'封殺者',adj:'封殺',col:'#c89bff',cry:'封殺！'},
  {id:'read',st:'blk',name:'攔網判讀',fx:'電腦隊友讀攻擊方向、起跳時機（自己操控時沒有效果）',noun:'讀心者',adj:'讀心',col:'#d0b0ff',cry:'',ai:1}];
export const SP={};for(const s of SPEC)SP[s.id]=s;
export const SP_IDS=SPEC.map(s=>s.id);
export const SP_GAME=2,SP_WIN=1,SP_START=8,SP_SIG=8,SP_TITLE=5,SP_NETMAX=6;
// 升下一級要幾點：0～4 級 1 點、5～9 級 2 點、10～14 級 3 點……
export const spNeed=L=>1+Math.floor((L|0)/5);
// 等級 → 等同幾點能力：前面漲得快（5 級約 +1.5、10 級約 +2.5、20 級約 +3.4），後面每級只多一點點但不會停
export const spEff=L=>L>0?Math.round((3.4*(1-Math.exp(-L/9))+L*.02)*100)/100:0;
export const spSum=sp=>SP_IDS.reduce((n,k)=>n+((sp&&sp[k])|0),0);
// 整理：只留認得的細項、非負整數
export function normSp(sp){const o={};if(sp&&typeof sp==='object')for(const k of SP_IDS){const v=Math.max(0,Math.min(999,Math.round(+sp[k]||0)));if(v)o[k]=v;}return o;}
// 場上用的加成 {id: 等同能力點}
export function spBonus(sp){const o={};for(const k of SP_IDS){const e=spEff(sp&&sp[k]);if(e)o[k]=e;}return o;}
// 流派：最高的細項（同級照表上的順序）決定名詞和代表色，第二高的當形容詞；加總不到 SP_TITLE 級還沒有稱號
export function spTitle(sp){const L=SP_IDS.map(k=>[k,(sp&&sp[k])|0]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);if(!L.length||spSum(sp)<SP_TITLE)return null;
  const a=SP[L[0][0]],b=L[1]&&L[1][1]*2>=L[0][1]?SP[L[1][0]]:null;return{name:(b&&b.adj!==a.adj?b.adj+'的':'')+a.noun,col:a.col,top:a.id,lv:L[0][1]};}
// 招牌：到 SP_SIG 級的細項 {id:1}
export function spSigs(sp){const o={};for(const k of SP_IDS)if(((sp&&sp[k])|0)>=SP_SIG)o[k]=1;return o;}
