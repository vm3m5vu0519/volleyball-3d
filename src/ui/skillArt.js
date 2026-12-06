// 技能卡的塔羅牌風格插圖（SVG，程式畫的原創圖，不用外部素材）
//   每張：放射光芒＋拱形畫框＋背後的象徵（火焰、眼睛、盾…）＋金色人物（照技能做排球動作）
//   cardArt(技能, 前綴) → SVG 字串；前綴讓同一張卡在畫面上出現兩次時，漸層 id 不會撞
import { TB, TSK } from '../data/skilltree.js';
import { artById, artFaceCss } from '../data/lobbyArt.js';
import { TRAITS } from '../data/traits.js';

// 人物動作：關節座標（100×130，y 往下；畫的時候整個人縮成 80% 留白）
//   h 頭、n 脖子根、p 腰；a 手兩隻（肩→肘→手，第 1 隻在前面）、l 腳兩隻（腰→膝→腳），b 球
//   air：騰空（腳下畫影子）；ground：地面線的 y；net：正面球網上緣的 y；hit：擊球的閃光
const POSE={
  // 扣球・拉弓：騰空、身體後仰、擊球手往後拉，另一手指向球
  spike:{h:[55,29],n:[51,38],p:[43,66],a:[[[49,40],[38,30],[46,17]],[[54,41],[64,33],[71,22]]],l:[[[43,66],[51,82],[39,93]],[[43,66],[36,80],[24,84]]],b:[76,11],air:1},
  // 扣殺・擊球瞬間：手臂伸直打在球上，身體往前折
  smash:{h:[56,31],n:[51,39],p:[41,66],a:[[[52,41],[63,28],[72,17]],[[48,42],[42,54],[50,62]]],l:[[[41,66],[52,78],[44,93]],[[41,66],[32,79],[21,86]]],b:[78,12],air:1,hit:1},
  // 低手接球：蹲低、雙手併攏往前伸
  dig:{h:[41,48],n:[46,57],p:[58,80],a:[[[47,61],[36,70],[26,76]],[[49,62],[38,73],[28,80]]],l:[[[58,80],[46,95],[38,112]],[[58,80],[73,93],[81,112]]],b:[19,62],ground:114},
  // 飛撲：身體斜斜撲出去，腳在後面翹高
  dive:{h:[24,73],n:[31,78],p:[58,90],a:[[[32,80],[20,86],[9,93]],[[34,83],[23,91],[13,98]]],l:[[[58,90],[75,85],[91,73]],[[58,90],[75,95],[92,93]]],b:[9,80],ground:106},
  // 攔網：正面起跳，雙手伸過網
  block:{h:[50,34],n:[50,43],p:[50,72],a:[[[44,45],[41,31],[42,18]],[[56,45],[59,31],[58,18]]],l:[[[50,72],[44,88],[46,102]],[[50,72],[56,88],[55,102]]],b:[50,9],net:50,air:1},
  // 攔網・移位：往旁邊伸手封球
  block2:{h:[45,36],n:[47,45],p:[42,74],a:[[[51,47],[60,35],[70,24]],[[44,46],[50,32],[60,20]]],l:[[[42,74],[48,89],[52,103]],[[42,74],[36,90],[33,104]]],b:[73,13],net:52,air:1},
  // 舉球：站穩、雙手在額頭上方、手肘往外張
  set:{h:[50,38],n:[50,47],p:[50,76],a:[[[44,49],[34,40],[43,27]],[[56,49],[66,40],[57,27]]],l:[[[50,76],[43,92],[42,110]],[[50,76],[57,92],[59,110]]],b:[50,15],ground:112},
  // 跳舉：騰空、小腿往後勾
  set2:{h:[48,35],n:[49,44],p:[52,70],a:[[[51,45],[58,33],[52,22]],[[47,45],[40,33],[46,22]]],l:[[[52,70],[46,86],[56,97]],[[52,70],[58,84],[69,91]]],b:[49,10],air:1},
  // 發球：一手把球拋高，另一手往後拉
  serve:{h:[44,36],n:[45,45],p:[50,74],a:[[[47,46],[58,38],[60,24]],[[43,47],[36,34],[32,22]]],l:[[[50,74],[42,90],[36,108]],[[50,74],[60,88],[68,107]]],b:[30,9],ground:110}};
// 象徵（畫在人物背後，24×24 的圖形放大）
const EMB={
  flame:'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-7 0 2 1 3 2 3 0-3-1-5 1-8z',
  burst:'M12 1l2.5 6.5L21 5l-3.5 6 5.5 1-5.5 2 3.5 6-6.5-2.5L12 23l-2.5-5.5L3 20l3.5-6L1 12l5.5-1L3 5l6.5 2.5z',
  cross:'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18zm0 3a6 6 0 1 0 0 12a6 6 0 1 0 0-12zM11 0h2v8h-2zM11 16h2v8h-2zM0 11h8v2H0zM16 11h8v2h-8z',
  target:'M12 2a10 10 0 1 1 0 20a10 10 0 1 1 0-20zm0 4a6 6 0 1 0 0 12a6 6 0 1 0 0-12zm0 3a3 3 0 1 1 0 6a3 3 0 1 1 0-6z',
  shards:'M3 3l7 4-2 3zM21 3l-4 7-3-2zM3 21l4-7 3 2zM21 21l-7-4 2-3zM10 10h4v4h-4z',
  eye:'M1 12c4-7 18-7 22 0-4 7-18 7-22 0zm11-4a4 4 0 1 0 0 8a4 4 0 1 0 0-8zm0 2a2 2 0 1 1 0 4a2 2 0 1 1 0-4z',
  shield:'M12 1l10 4v6c0 6-4 10-10 12C6 21 2 17 2 11V5z',
  wings:'M12 14C9 8 4 6 0 7c3 1 4 3 4 5-2 0-3 1-3 2 3-1 6 0 8 2zM12 14c3-6 8-8 12-7-3 1-4 3-4 5 2 0 3 1 3 2-3-1-6 0-8 2z',
  wave:'M0 9c3-3 6-3 9 0s6 3 9 0 6-3 6 0v3c-3-3-3-3-6 0s-6 3-9 0-6-3-9 0zM0 16c3-3 6-3 9 0s6 3 9 0 6-3 6 0v3c-3-3-3-3-6 0s-6 3-9 0-6-3-9 0z',
  moon:'M15 2a10 10 0 1 0 7 15A8 8 0 1 1 15 2z',
  wall:'M1 3h10v5H1zM13 3h10v5H13zM1 10h4v5H1zM7 10h10v5H7zM19 10h4v5h-4zM1 17h10v5H1zM13 17h10v5H13z',
  peak:'M1 22L9 6l4 7 3-4 7 13zM9 6l2 4H7z',
  feather:'M20 2C10 3 5 10 4 20l2 2c2-4 4-6 8-7-3 0-5 0-6 1 2-4 5-6 9-7-3 0-5 0-6 1 3-3 6-5 9-8z',
  bolt:'M14 0L3 14h7l-3 10 12-15h-7z',
  star:'M12 1l3.2 7 7.6.8-5.7 5.1 1.6 7.5L12 17.6 5.3 21.4l1.6-7.5L1.2 8.8 8.8 8z',
  comet:'M21 3a4 4 0 1 1-8 8zM14 10L2 22l3-7-3 1 9-9z',
  hourglass:'M5 1h14v3c0 4-4 6-5 8 1 2 5 4 5 8v3H5v-3c0-4 4-6 5-8-1-2-5-4-5-8z',
  sun:'M12 6a6 6 0 1 1 0 12a6 6 0 1 1 0-12zM11 0h2v4h-2zM11 20h2v4h-2zM0 11h4v2H0zM20 11h4v2h-4zM3.5 2l2.8 2.8-1.4 1.4L2 3.5zM18.5 22l-2.8-2.8 1.4-1.4 2.9 2.8zM2 20.5l2.8-2.8 1.4 1.4L3.5 22zM22 3.5l-2.8 2.8-1.4-1.4L20.5 2z',
  swap:'M2 8h14V4l6 6-6 6v-4H2zM22 16H8v-4l-6 6 6 6v-4h14z',
  crown:'M2 20L1 6l6 5 5-8 5 8 6-5-1 14z',
  hands:'M4 22V9a2 2 0 0 1 4 0v5V5a2 2 0 0 1 4 0v9V4a2 2 0 0 1 4 0v10V7a2 2 0 0 1 4 0v11c0 3-2 4-4 4z',
  scales:'M11 2h2v3l7 2 3 8a4 4 0 0 1-8 0l3-7-5-1v13h4v2H7v-2h4V7L6 8l3 7a4 4 0 0 1-8 0l3-8 7-2z',
  // 2026-12-05 新卡用：骰子（搏命）、喇叭（喊話）、三層箭頭（連莊）
  dice:'M4 2h16a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM7.5 5.5a2 2 0 1 0 0 4a2 2 0 1 0 0-4zM16.5 5.5a2 2 0 1 0 0 4a2 2 0 1 0 0-4zM12 10a2 2 0 1 0 0 4a2 2 0 1 0 0-4zM7.5 14.5a2 2 0 1 0 0 4a2 2 0 1 0 0-4zM16.5 14.5a2 2 0 1 0 0 4a2 2 0 1 0 0-4z',
  horn:'M2 9h5l9-6v18l-9-6H2zM18 8c2 1.5 2 6.5 0 8l1.5 1.5c3-2.5 3-8.5 0-11z',
  chev:'M12 1l9 8h-5l-4-3.5L8 9H3zM12 8l9 8h-5l-4-3.5L8 16H3zM12 15l9 8h-5l-4-3.5L8 23H3z'};
// 每個技能：動作、象徵、要不要左右相反（左撇子）
const ART={feint:['spike','feather'],p_clutch:['smash','crown'],kipup:['dive','wings'],focus:['dig','eye'],p_comeback:['dig','flame'],timeout:['block2','hands'],p_hot:['spike','flame'],power:['smash','flame'],a_pow:['spike','burst'],a_aim:['spike','cross'],a_tool:['smash','shards'],precise:['smash','target'],pierce:['smash','shards'],curve:['spike','swap'],step:['dive','bolt'],allout:['spike','crown'],
  eye:['dig','eye'],d_pass:['dig','moon'],d_dive:['dive','wings'],d_float:['dig','wave'],guard:['dive','shield'],
  wall:['block','wall'],b_reach:['block2','hands'],b_str:['block','peak'],b_soft:['block2','feather'],kill:['block','bolt'],
  toss:['set2','star'],s_toss:['set','moon'],s_serve:['serve','comet'],s_quick:['set2','hourglass'],ace:['serve','sun'],
  c_read:['block2','eye'],c_setread:['set','eye'],c_absorb:['dig','scales'],c_high:['block','peak'],c_seam:['serve','cross'],c_tip:['dive','feather'],c_lefty:['spike','swap',1],c_lead:['set','crown'],
  pipe:['smash','comet'],gamble:['smash','dice'],softblk:['block','wave'],cheer:['set','horn'],a_trans:['dig','swap'],p_streak:['spike','chev'],d_charge:['dive','sun'],b_venge:['block2','flame'],s_fix:['set2','scales'],s_scout:['serve','eye']};
const ROMAN=n=>{const R=[[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];let s='';for(const[v,c]of R)while(n>=v){s+=c;n-=v;}return s;};
export const cardNo=sid=>ROMAN(TSK.findIndex(s=>s.id===sid)+1);
// 卡片的代表色：主動技能自己的顏色；對策卡用它剋的第一個特質的顏色（不然全部都是紫色）；其他用分類的顏色
export function cardCol(s){if(s.col)return s.col;if(s.br==='cnt'){const t=Object.keys(TRAITS).find(k=>TRAITS[k].counter.includes(s.id));if(t)return TRAITS[t].col;}return(TB.find(b=>b.id===s.br)||{}).col||'#ffd23f';}

const INK='#0b0a16',BACK='#a17a2b';
// 人物：先畫一層深色粗邊（跟背景分開），再畫後面的手腳（暗金）、身體、前面的手腳（亮金）
function figure(F,front){
  const ln=(A,B,w,st)=>`<line x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" stroke="${st}" stroke-width="${w}"/>`;
  const dot=(C,r,fl)=>`<circle cx="${C[0]}" cy="${C[1]}" r="${r}" fill="${fl}"/>`;
  const arm=(a,st,g)=>ln(a[0],a[1],6.6+g,st)+ln(a[1],a[2],5+g,st)+dot(a[2],3.5+g/2,st);
  const leg=(l,st,g)=>{const dx=l[2][0]-l[1][0],dy=l[2][1]-l[1][1],d=Math.hypot(dx,dy)||1,toe=[l[2][0]+(dy/d)*-4.5+(dx/d)*1.5,l[2][1]+(dx/d)*4.5+(dy/d)*1.5];
    return ln(l[0],l[1],8.6+g,st)+ln(l[1],l[2],6.4+g,st)+ln(l[2],toe,5+g,st);};
  const ux=F.p[1]-F.n[1],uy=-(F.p[0]-F.n[0]),ud=Math.hypot(ux,uy)||1,u=[ux/ud,uy/ud];
  const torso=(st,g)=>`<polygon points="${[[F.n[0]+u[0]*7.5,F.n[1]+u[1]*7.5],[F.n[0]-u[0]*7.5,F.n[1]-u[1]*7.5],[F.p[0]-u[0]*5,F.p[1]-u[1]*5],[F.p[0]+u[0]*5,F.p[1]+u[1]*5]].map(q=>q.map(v=>v.toFixed(1)).join(',')).join(' ')}" fill="${st}" stroke="${st}" stroke-width="${3.4+g}" stroke-linejoin="round"/>`;
  const head=(st,g)=>ln(F.n,F.h,4.6+g,st)+dot(F.h,7.2+g/2,st);
  const pass=(a,b,g)=>leg(F.l[1],b,g)+arm(F.a[1],b,g)+torso(a,g)+head(a,g)+leg(F.l[0],a,g)+arm(F.a[0],a,g);
  return`<g stroke-linecap="round" fill="none">${pass(INK,INK,3.6)}${pass(front,BACK,0)}</g>`;}

// 技能卡圖案 v2（2026-12-07，暫時版）：使用者要技能卡配合新風格。原本是金框塔羅牌＋金色小人（下面的 cardArtSvg，留著沒用），
// 改成：分類色的斜切色塊＋半色調網點＋代表角色的立繪半身＋分類的大字。每張卡固定對一位角色（照分類和在分類裡的順序），圖載不到時只剩色塊和大字。
const CARD_WHO={atk:['haru','jin','sora','akane','hikari','nagi'],def:['momo','nagi','akane','yuki'],blk:['gaku','ran','hikari'],set:['mio','saku','yuki'],cnt:['yuki','ran','mio','jin','saku','gaku','sora','momo']},CARD_CH={atk:'扣',def:'守',blk:'攔',set:'舉',cnt:'策'};
export function cardWho(s){const L=CARD_WHO[s.br]||CARD_WHO.atk,i=Math.max(0,TSK.filter(x=>x.br===s.br).findIndex(x=>x.id===s.id));return artById(L[i%L.length]);}
export function cardArt(s,pre){const a=cardWho(s),col=cardCol(s);
  return `<span class="tcN" style="--bc:${col}"><i class="tcNb"></i><b class="tcNk">${CARD_CH[s.br]||'技'}</b>${a?`<i class="tcNf" style="${artFaceCss(a,1.18,.62)}"></i>`:''}<i class="tcNs"></i></span>`;}
export function cardArtSvg(s,pre){const [pose,emb,flip]=ART[s.id]||['spike','star'],F=POSE[pose],col=cardCol(s),id=(pre||'c')+'-'+s.id;
  const B=F.b,ball=B?`<circle cx="${B[0]}" cy="${B[1]}" r="7.4" fill="${INK}"/><circle cx="${B[0]}" cy="${B[1]}" r="6.2" fill="#fffdf2"/><path d="M${B[0]-6} ${B[1]+1}q6 -4 12 0M${B[0]-1} ${B[1]-6}q-4 6 1 12M${B[0]+3} ${B[1]-5}q3 5 0 10" stroke="${col}" stroke-width="1.1" fill="none"/>`:'';
  const hit=F.hit&&B?`<g transform="translate(${B[0]} ${B[1]})" fill="#fff6c8" opacity=".95">${[...Array(8)].map((_,i)=>`<path d="M0 -9L1.6 -17L-1.6 -17z" transform="rotate(${i*45+22})"/>`).join('')}</g>`:'';
  const speed=F.air&&!F.net?`<g stroke="#fff3c4" stroke-opacity=".5" stroke-width="1.4" stroke-linecap="round"><path d="M22 98l-9 13M31 104l-7 11M15 86l-7 10"/></g>`:'';
  const net=F.net?`<g stroke="#f4ecd0" stroke-opacity=".5" stroke-width=".8">${[...Array(9)].map((_,i)=>`<line x1="${2+i*12}" y1="${F.net}" x2="${2+i*12}" y2="${F.net+24}"/>`).join('')}${[8,16,24].map(d=>`<line x1="0" y1="${F.net+d}" x2="100" y2="${F.net+d}"/>`).join('')}</g><rect x="-2" y="${F.net-1.5}" width="104" height="3.4" fill="#fff8dc" opacity=".9"/>`:'';
  const ground=F.ground?`<path d="M-5 ${F.ground}h110" stroke="#f4ecd0" stroke-opacity=".55" stroke-width="1.3"/><ellipse cx="${F.p[0]}" cy="${F.ground+2}" rx="26" ry="3" fill="#000" opacity=".4"/>`:F.air?`<ellipse cx="${F.p[0]}" cy="121" rx="17" ry="3" fill="#000" opacity=".45"/>`:'';
  const rays=[...Array(16)].map((_,i)=>{const a=i*Math.PI/8;return`<path d="M50 60L${(50+Math.cos(a-.09)*95).toFixed(1)} ${(60+Math.sin(a-.09)*95).toFixed(1)}L${(50+Math.cos(a+.09)*95).toFixed(1)} ${(60+Math.sin(a+.09)*95).toFixed(1)}z"/>`;}).join('');
  const stars=[[17,30],[84,34],[14,70],[88,78],[26,16],[75,18]].map(([x,y],i)=>`<path d="M${x} ${y-2.2}l.7 1.5 1.5.7-1.5.7-.7 1.5-.7-1.5-1.5-.7 1.5-.7z" opacity="${.5+(i%3)*.2}"/>`).join('');
  const ARCH='M6 128V38a44 34 0 0 1 88 0v90z';
  return`<svg viewBox="0 0 100 130" class="tcSvg" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
  <defs><radialGradient id="${id}r" cx="50%" cy="46%" r="72%"><stop offset="0" stop-color="${col}" stop-opacity=".5"/><stop offset=".5" stop-color="${col}" stop-opacity=".14"/><stop offset="1" stop-color="#05050c" stop-opacity="0"/></radialGradient>
    <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe6"/><stop offset=".45" stop-color="#ffd86a"/><stop offset="1" stop-color="#d79a2e"/></linearGradient>
    <clipPath id="${id}c"><path d="${ARCH}"/></clipPath></defs>
  <rect width="100" height="130" fill="${INK}"/>
  <g clip-path="url(#${id}c)"><rect width="100" height="130" fill="#131126"/><rect width="100" height="130" fill="url(#${id}r)"/><g fill="${col}" opacity=".12">${rays}</g><g fill="#fff3c4">${stars}</g>
    <g transform="translate(50 58) scale(3.3) translate(-12 -12)" opacity=".38"><path d="${EMB[emb]||EMB.star}" fill="${col}"/></g>
    <g transform="translate(50 70) scale(.8) translate(-50 -65)${flip?' translate(100 0) scale(-1 1)':''}">${net}${ground}${speed}${figure(F,`url(#${id}g)`)}${hit}${ball}</g></g>
  <path d="${ARCH}" fill="none" stroke="#e2bd62" stroke-width="1.7"/><path d="M10 126V39a40 31 0 0 1 80 0v87" fill="none" stroke="#e2bd62" stroke-opacity=".45" stroke-width=".7"/>
  <g fill="#e2bd62"><path d="M2 2l9 1-6 2-2 6zM98 2l-9 1 6 2 2 6z"/><circle cx="50" cy="2.6" r="1.6"/></g>
  <g transform="translate(50 119)"><circle r="8.5" fill="${INK}" stroke="#e2bd62" stroke-width="1.2"/><path d="${EMB[emb]||EMB.star}" fill="${col}" transform="translate(-6 -6) scale(.5)"/></g>
</svg>`;}
