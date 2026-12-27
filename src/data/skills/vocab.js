// 角色技能的詞彙表（2026-12-27，暫時版）：每一招＝時機 ev × 條件 if × 效果 × 後續 th，全部是資料（docs/skills-design.md）
//   12 位角色各 49 招（主動 20＋被動 29）放在同一個資料夾的 <角色 id>.js；怎麼算在 sim/skills/kit.js；說明文字由 skDesc 照資料產生，不另外手寫數字
//
// 一招的寫法：
//   {n:'名字', s:'一句話（不寫數字）', br:'atk|def|blk|set|cnt', a:0 被動／1 留到用掉／2 到這一球結束／3 按了馬上生效, c:用幾格能量（主動，預設 1，最多 2）,
//    if:['條件',…]（全部成立才算；前面加 ! ＝相反）, ev:{時機:{效果:數字,…},…}, stk:{w:'後續的時機',max:疊幾層,rst:'什麼時候歸零'}（效果 × 層數，0 層＝沒有效果）,
//    th:[{w:'什麼時候', to:'給誰', sk:±能量, b:{on:'時機',m:{效果},n:用幾次,pt:幾分內有效}},…], vs:['特質',…]（剋哪種特殊對手）}

const P=v=>Math.round(Math.abs(v)*100)+'%',R1=v=>String(Math.round(Math.abs(v)*10)/10),R2=v=>String(Math.round(Math.abs(v)*100)/100),cm=v=>Math.round(Math.abs(v)*100)+' 公分';
const ud=(name,f,hi='+',lo='−')=>v=>name+' '+(v<0?lo:hi)+f(v);
// 時機：name 時機的名字（說明用）；next 主動技能「下一次⋯」的寫法；st 威力看哪一項能力
export const EV={
  spk:{n:'扣球',st:'pow'},tip:{n:'吊球',st:'pow'},fake:{n:'沒拿到球的起跳',st:'jmp'},
  rcv:{n:'接發球',st:'rcv'},dig:{n:'接扣球',st:'rcv'},any:{n:'接對方打過來的球',st:'rcv'},div:{n:'飛撲',st:'rcv'},
  set:{n:'舉球',st:'set'},blk:{n:'攔網',st:'blk'},srv:{n:'發球',st:'pow'},move:{n:'跑動和起跳',st:'spd'},
  team:{n:'全隊',st:'set'},info:{n:'看得到',st:'rcv'},sync:{n:'一傳到位（B 以上）',st:'set'}};
// 效果：t 說明、w 每單位大約值幾分（tools/skill-lint.mjs 估強度用）、max 單招的上限、sc:0 不受能力和等級影響、flag 開關型（寫 1）
//   正數對自己好；寫負數＝代價（掛在對手身上時負數才是壞事）
export const MOD={
 spk:{spd:{t:ud('球速',P),w:33,max:.2},pow:{t:ud('對上攔網的攻擊力',R1),w:1,max:6},aim:{t:ud('落點偏差',P,'−','+'),w:3,max:1},q:{t:ud('擊球品質',P),w:18,max:.3},
   floor:{t:v=>`品質至少 ${P(v)}`,w:1.5,max:.9,sc:0},late:{t:v=>`對方防守晚 ${R2(v)} 秒起步`,w:11,max:.35},spin:{t:()=>'帶強烈側旋，繞過攔網手',w:2.6,flag:1},drop:{t:()=>'帶上旋，過網後往下墜',w:1.4,flag:1},
   smash:{t:()=>'撞得開攔網的手',w:2.6,flag:1},heavy:{t:()=>'變成重球，接不穩會被打飛',w:1.8,flag:1},tool:{t:()=>'打在手邊緣更容易出界',w:1.1,flag:1},wild:{t:v=>`落點多偏 ${R1(v)} 公尺`,w:-1.6,max:1.6,sc:0}},
 tip:{late:{t:v=>`對方防守晚 ${R2(v)} 秒起步`,w:7,max:.55},aim:{t:ud('落點偏差',P,'−','+'),w:1.2,max:1},floor:{t:v=>`品質至少 ${P(v)}`,w:.8,max:1,sc:0},fast:{t:()=>'弧線壓低，很快就落地',w:1.6,flag:1}},
 fake:{bite:{t:ud('騙對方攔網跟著跳的機率',P),w:3,max:1}},
 rcv:{q:{t:ud('一傳品質',P),w:20,max:.4},floor:{t:v=>`一傳品質至少 ${P(v)}`,w:2.4,max:.75,sc:0},flt:{t:ud('飄球的影響',P,'−','+'),w:1.6,max:1},press:{t:ud('發球壓力',P,'−','+'),w:2.2,max:1},ult:{t:()=>'抵銷對方的發球大招',w:1.6,flag:1},
   reach:{t:ud('接球範圍',P),w:5,max:.5},safe:{t:()=>'不會被打飛、震開',w:1,flag:1},up:{t:v=>`一傳多傳高 ${cm(v)}，舉球員多一點時間`,w:.8,max:1.2,sc:0}},
 dig:{q:{t:ud('接球品質',P),w:18,max:.45},floor:{t:v=>`接球品質至少 ${P(v)}`,w:2.4,max:.75,sc:0},safe:{t:()=>'不會被打飛',w:1.2,flag:1},reach:{t:ud('接球範圍',P),w:5,max:.5},
   calm:{t:()=>'對方讓你們「慢半拍」的效果只剩三成',w:1.5,flag:1},up:{t:v=>`接起來的球多高 ${cm(v)}，反擊多一點時間`,w:.8,max:1.2,sc:0}},
 any:{q:{t:ud('接球品質',P),w:24,max:.4},floor:{t:v=>`接球品質至少 ${P(v)}`,w:3,max:.75,sc:0},reach:{t:ud('接球範圍',P),w:6,max:.5},safe:{t:()=>'不會被打飛',w:1.4,flag:1},up:{t:v=>`接起來的球多高 ${cm(v)}`,w:1,max:1.2,sc:0}},
 div:{range:{t:ud('飛撲範圍',P),w:4,max:.7},floor:{t:v=>`飛撲救起的球品質至少 ${P(v)}`,w:1.8,max:.75,sc:0},q:{t:ud('飛撲救球品質',P),w:9,max:.4},getup:{t:()=>'撲完馬上起身',w:1.4,flag:1}},
 set:{err:{t:ud('舉球偏差',P,'−','+'),w:3.2,max:1},quick:{t:()=>'一傳不好也舉得出快攻和平快',w:1.6,flag:1},boost:{t:ud('攻手的擊球品質',P),w:14,max:.25},hs:{t:ud('攻手的球速',P),w:26,max:.16},hp:{t:ud('攻手對上攔網的攻擊力',R1),w:.9,max:5},hl:{t:v=>`對方防守晚 ${R2(v)} 秒起步`,w:9,max:.3},guard:{t:()=>'不怕對方干擾你舉球',w:.8,flag:1}},
 blk:{wide:{t:v=>`攔網手${v<0?'窄':'寬'} ${cm(v)}`,w:16,max:.22},high:{t:v=>`攔網手${v<0?'低':'高'} ${cm(v)}`,w:9,max:.3},str:{t:ud('攔網力量',R1),w:1,max:6},keep:{t:()=>'不容易被打手出界',w:1.2,flag:1},soft:{t:()=>'不硬擋，把球撐高給隊友接',w:2.2,flag:1},
   solid:{t:()=>'不會被撞開',w:1.8,flag:1},hush:{t:()=>'對方這一球的技能加成對你沒有用',w:2,flag:1}},
 srv:{spd:{t:ud('發球球速',P),w:16,max:.2},aim:{t:ud('發球落點偏差',P,'−','+'),w:1.6,max:1},floor:{t:v=>`發球品質至少 ${P(v)}`,w:1.2,max:.95,sc:0},press:{t:ud('對方一傳品質',P,'−','+'),w:12,max:.3},flt:{t:ud('飄球晃動',P),w:5,max:.5},ult:{t:()=>'發球變成大招（跳發震開、飄球亂晃、平飄壓低、跳飄帶歪）',w:4.5,flag:1},bend:{t:()=>'過網後往旁邊彎',w:1.6,flag:1}},
 move:{run:{t:ud('移動速度',P),w:14,max:.35},jump:{t:v=>`跳${v<0?'低':'高'} ${cm(v)}`,w:22,max:.14}},
 team:{sk:{t:ud('全隊技能能量累積',P),w:9,max:.3},q:{t:ud('隊友碰球品質',P),w:45,max:.08}},
 info:{read:{t:()=>'對方攻手一起跳，就看得出要打哪裡（百變攻手、左撇子也一樣）',w:1.4,flag:1},set:{t:()=>'對方一舉球，就告訴你舉給誰、什麼球路',w:1.2,flag:1},weak:{t:()=>'輪到你發球時，告訴你對方誰接發最弱、站哪一邊',w:.6,flag:1},lefty:{t:()=>'全隊面對左撇子不會看錯邊',w:.9,flag:1},sk:{t:()=>'對方有人存滿一格能量，就告訴你是誰、帶什麼技能',w:.6,flag:1},hab:{t:()=>'對方攻手助跑時，告訴你他最常打哪一區',w:.8,flag:1}},
 sync:{all:{t:()=>'電腦隊友全部一起起跳，舉球員把球給面前攔網最少的人',w:4,flag:1}}};
// 條件：t 說明（接在「時」前面）；on 哪些時機能用（沒寫＝都可以）；f 大約多常成立（估強度用）
export const COND={
  // 比分
  behind:{t:'落後時',f:.45},behind3:{t:'落後 3 分以上時',f:.22},ahead:{t:'領先時',f:.45},ahead3:{t:'領先 3 分以上時',f:.22},tie:{t:'平手時',f:.14},late:{t:'比賽後段（過六成分數）',f:.42},early:{t:'開局（兩隊加起來不到 8 分）',f:.2},point:{t:'任何一隊拿到賽點、局點時',f:.12},
  lost1:{t:'上一分丟掉之後',f:.5},won1:{t:'上一分拿下之後',f:.5},run2:{t:'球隊連得 2 分以上時',f:.26},frun2:{t:'對方連得 2 分以上時',f:.26},ours:{t:'我方發球的這一分',f:.5},theirs:{t:'對方發球的這一分',f:.5},
  long:{t:'這一球來回已經碰了 8 下以上',f:.3},myserve:{t:'自己發球的這一分',f:.25},
  // 自己做過什麼
  first:{t:'這一球的第一下是你接的',f:.3},dove:{t:'這一球你撲過球',f:.12},blocked:{t:'這一球你攔網碰到過',f:.15},untouched:{t:'這一球你還沒碰過球',f:.5},hot:{t:'你連續兩次以上扣球得分之後',f:.25},cold:{t:'你上一次扣球沒得分之後',f:.55},stuffed:{t:'你上一次扣球被攔到之後',f:.15},dugup:{t:'你上一次扣球被接起之後',f:.35},
  tipped:{t:'你上一次進攻是吊球',f:.15},smashed:{t:'你上一次進攻是扣球',f:.8},full:{t:'你的能量存滿一格以上時',f:.6},empty:{t:'你的能量不到半格時',f:.35},ran:{t:'這一球你跑了 8 公尺以上',f:.4},
  // 起跳、扣球
  back:{t:'離網 2 公尺以上起跳',on:['spk','tip'],f:.25},tight:{t:'離網不到 1 公尺',on:['spk','tip','blk','set'],f:.35},app:{t:'助跑完整',on:['spk','tip'],f:.6},stand:{t:'沒有助跑',on:['spk','tip'],f:.25},quick:{t:'打快攻（A快、B快、背快）',on:['spk','tip'],f:.3},fast:{t:'打平快、半快',on:['spk','tip'],f:.25},high:{t:'打高球',on:['spk','tip'],f:.45},broken:{t:'一傳不到位（C、D）',on:['spk','tip','set'],f:.4},clean:{t:'一傳到位（A、B）',on:['spk','tip','set'],f:.6},
  nb0:{t:'面前沒人攔',on:['spk','tip'],f:.25},nb1:{t:'面前有人攔',on:['spk','tip'],f:.75},nb2:{t:'面前有兩人攔',on:['spk','tip'],f:.35},line:{t:'打直線',on:['spk'],f:.35},cross:{t:'打斜線',on:['spk'],f:.45},deep:{t:'打後場（離網 6 公尺以上）',on:['spk','srv'],f:.4},short:{t:'打前場（離網 4 公尺內）',on:['spk','srv'],f:.2},edge:{t:'瞄準邊線附近',on:['spk','srv'],f:.35},ovr:{t:'對方直接打過來的球',on:['spk','tip'],f:.05},
  same:{t:'打跟上次同一區',on:['spk'],f:.3},other:{t:'打跟上次不同區',on:['spk'],f:.6},
  // 接球、飛撲
  js:{t:'對方跳發',on:['rcv'],f:.35},fl:{t:'對方發飄球（站飄、平飄、跳飄）',on:['rcv'],f:.65},hard:{t:'來球很快（時速 72 公里以上）',on:['dig','any','rcv','div'],f:.55},soft:{t:'對方吊球、輕打',on:['any','div'],f:.2},offblk:{t:'球先碰到攔網的手',on:['any','dig'],f:.25},moving:{t:'你還在跑動中',on:['rcv','dig','any'],f:.4},still:{t:'你已經站定',on:['rcv','dig','any'],f:.5},diving:{t:'飛撲救球',on:['any','dig'],f:.2},deepD:{t:'你在後場（離網 6 公尺以上）',on:['rcv','dig','any','div'],f:.4},frontD:{t:'你在前場（離網 4 公尺內）',on:['dig','any','div'],f:.25},ace:{t:'對方王牌打過來的球',on:['rcv','dig','any','blk'],f:.3},
  // 舉球
  jset:{t:'跳起來舉',on:['set'],f:.35},tomb:{t:'舉給中間手',on:['set'],f:.3},towing:{t:'舉給左右攻手',on:['set'],f:.65},diff:{t:'跟上一球舉給不同人',on:['set'],f:.65},again:{t:'連續舉給同一人',on:['set'],f:.35},toback:{t:'舉到背後',on:['set'],f:.35},tempo:{t:'舉快攻、平快、半快',on:['set'],f:.45},bump:{t:'低手舉球',on:['set'],f:.2},tofoe:{t:'對方攔網已經先跳起來',on:['set'],f:.12},
  // 攔網
  solo:{t:'一個人攔',on:['blk'],f:.45},duo:{t:'兩個人一起攔',on:['blk'],f:.5},vsq:{t:'對方打快攻',on:['blk','dig'],f:.3},vsw:{t:'對方從兩邊進攻',on:['blk','dig'],f:.65},vst:{t:'對方吊球、輕打',on:['blk'],f:.15},apex:{t:'在最高點碰到球',on:['blk'],f:.4},again2:{t:'攔的是上次得分的那個人',on:['blk','dig'],f:.25},
  // 發球
  kj:{t:'用跳發',on:['srv'],f:.35},kf:{t:'用跳飄',on:['srv'],f:.3},ks:{t:'用站飄、平飄',on:['srv'],f:.4},streak:{t:'連續發球（上一分也是你發的）',on:['srv'],f:.45},fresh:{t:'這一輪第一次發球',on:['srv'],f:.55}};
// 後續：什麼時候（w）、給誰（to）
export const WHEN={now:{t:'馬上',f:1},used:{t:'做完這一下之後',f:1},kill:{t:'扣球（吊球）得分後',f:.35},ace:{t:'發球得分後',f:.12},stuff:{t:'攔網得分後',f:.1},touch:{t:'攔網碰到球後',f:.3},dug:{t:'被對方接起來後',f:.4},blkd:{t:'被對方攔到後',f:.15},good:{t:'做得好（品質 60% 以上）之後',f:.55},bad:{t:'沒做好（品質 40% 以下）之後',f:.2},win:{t:'拿下這一分後',f:.5},lose:{t:'丟掉這一分後',f:.5},ast:{t:'隊友靠你的舉球得分後',f:.4}};
export const WHO={me:'你',mates:'每位隊友',setter:'舉球員',hitter:'接到這球的攻手',low:'能量最少的隊友',foe:'對上的那個對手',foes:'每個對手',fset:'對方舉球員',fsrv:'對方發球的人',next:'下一個碰球的隊友'};
export const RST={kill:'得分就歸零',lose:'丟分就歸零',win:'得分就歸零',dug:'被接起來就歸零',blkd:'被攔到就歸零',bad:'沒做好就歸零',used:'用掉就歸零',never:'整場都在'};

// 效果 × 倍率（能力、卡片等級、疊層）：開關型、下限、代價不放大
export const modVal=(ev,k,v,m)=>{const D=MOD[ev]&&MOD[ev][k];if(!D||D.flag||D.sc===0||v<0&&k!=='aim'&&k!=='err')return v;return v*m;};
export function modText(ev,m,k=1){const o=[];for(const x in m){const D=MOD[ev]&&MOD[ev][x];if(D)o.push(D.t(modVal(ev,x,m[x],k)));}return o.join('、');}
const condText=L=>(L||[]).map(c=>c[0]==='!'?'不是「'+COND[c.slice(1)].t+'」':COND[c].t).join('＋');
const END={kill:1,ace:1,stuff:1,win:1,lose:1,ast:1};   // 這些都發生在一分結束的時候，加成從下一分算起
// 說明文字：m＝能力倍率 × 卡片等級倍率。【】裡是條件
export function skDesc(s,m=1){const L=[],E=Object.keys(s.ev||{}),c=condText(s.if);
  if(E.length)L.push((s.a===1?'下一次':s.a===2?'到這一球結束'+(c?'':'：'):'')+(c&&s.a!==1?`【${c}】`:'')+E.map(e=>EV[e].n+'：'+modText(e,s.ev[e],m)).join('；')+(s.stk?`（每層；${WHEN[s.stk.w].t}疊 1 層，最多 ${s.stk.max} 層，${RST[s.stk.rst||'lose']}）`:''));
  if(c&&s.a===1)L.push(`【${c}】才會用掉，不然先留著`);else if(c&&!E.length)L.push(`【${c}】`);
  for(const t of s.th||[]){const who=WHO[t.to||'me'],b=t.b,o=[];
    if(t.sk)o.push(`能量 ${t.sk>0?'+':'−'}${Math.abs(t.sk)}`);
    if(b)o.push(`${END[t.w]?((b.pt||1)>1?'接下來 '+b.pt+' 分內':'下一分'):(b.pt||1)>1?b.pt+' 分內':'這一分內'}${b.on==='move'?'':(b.n||1)>1?'前 '+b.n+' 次':'第一次'}${EV[b.on].n}：${modText(b.on,b.m,1)}`);
    L.push((t.w==='now'?'':WHEN[t.w].t+'，')+who+(o[0].startsWith('能量')?'的':/^\d/.test(o[0])?' ':'')+o.join('，'));}
  return L.join('。').replace(/】。/g,'】')+'。';}
// 主動技能畫面上顯示什麼時候用掉
export function skWhen(s){if(s.a===3)return'馬上生效';if(s.a===2)return'到這一球結束';const E=Object.keys(s.ev||{});return'下一次'+E.map(e=>EV[e].n).join('或')+(s.if&&s.if.length?'（'+condText(s.if)+'）':'');}
// 怎麼剋它：看最值錢的那個效果
const CT={late:'帶「慢半拍只剩三成」的防守技能；或站定等球',spd:'後排先站好、站深一點',pow:'兩個人一起攔，或帶「不怕技能加成」的攔網',smash:'帶「不會被撞開」的攔網，或乾脆退後防守',spin:'不要跟著跳，留在地上接',heavy:'帶「不會被打飛」的接球技能',tool:'把攔網的手收進來，或帶「不容易被打手出界」',wide:'吊球，或打另一邊',high:'吊球，或打平快搶時間',str:'改打邊角、吊球',soft:'吊球越過手，或打快攻不讓他們反擊',q:'換別人當目標',floor:'換別人當目標',reach:'打離他遠的地方',range:'打離他遠的地方',err:'用發球破壞一傳',boost:'盯住被舉的攻手',hs:'提早起跳攔',hp:'兩個人一起攔',hl:'帶「慢半拍只剩三成」的防守技能',press:'讓接發最好的人去接',ult:'帶能抵銷發球大招的接發技能',flt:'帶不怕飄球的接發技能',run:'打他剛離開的地方',jump:'兩個人一起攔、手伸高',bite:'等舉球出手再跳',quick:'中間多留一個人',all:'留人在後排，不要全部跳起來',calm:'改用力量，不靠騙',hush:'不要把技能用在他面前',bend:'看準球的弧線再移動'};
// 這一招最值錢的效果：[時機, 效果]（剋法、卡片圖案、場上特效都看這個）；沒有直接效果的回傳 null
export function skMain(s,ok){let best=null,bv=0;for(const e in s.ev||{})for(const k in s.ev[e]){const D=MOD[e][k],v=D?Math.abs((D.flag?1:s.ev[e][k])*D.w):0;if(v>bv&&(!ok||ok(k))){bv=v;best=[e,k];}}return best;}
export function skCounter(s){const best=skMain(s,k=>CT[k]);if(best)return CT[best[1]];const t=(s.th||[])[0];return t&&t.sk&&t.sk<0?'能量一滿就用掉，不要存':t&&t.sk?'搶在他放技能之前結束這一分':'過了時效就沒了，先避開他';}
// 估強度：tools/skill-lint.mjs 檢查用
export function skWorth(s){const F=(s.if||[]).reduce((f,c)=>f*(c[0]==='!'?1-COND[c.slice(1)].f:COND[c].f),1),mw=(e,m)=>Object.keys(m).reduce((n,k)=>{const D=MOD[e][k];return n+(D.flag?m[k]?1:0:k==='floor'?m[k]*1.2:m[k])*D.w;},0);
  let v=0;for(const e in s.ev||{})v+=mw(e,s.ev[e]);v*=s.stk?(s.stk.max+1)/2*.7:1;let th=0;for(const t of s.th||[]){const many=/mates|foes/.test(t.to)?2.4:1,sg=/^f/.test(t.to||'me')?-1:1;th+=WHEN[t.w].f*many*sg*((t.sk||0)*.05+(t.b?mw(t.b.on,t.b.m)*(1+.5*((t.b.n||1)-1)):0));}
  return s.a?{v:v+th,f:F}:{v:(v+th)*Math.sqrt(F),f:F};}
