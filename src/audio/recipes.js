// 每個音效的配方（用 dsp.js 的工具一層一層疊）。改音色只要改這裡
//   n＝做幾種版本（每次播不重複上一個）、sec＝長度、lv＝音量（分貝，量過響度後配的）、rev＝送多少到場館殘響、st＝左右聲道分開做（比較寬）
//   排球的數字：球徑 21 公分，裡面空氣的共鳴大約在 1080、1740、2340 Hz；球殼拍下去的悶響在 150～200 Hz
const BALL=[[1082,1,.022],[1738,.55,.016],[2336,.3,.011]];
const WOOD=[[118,1,.085],[212,.7,.06],[338,.42,.045],[523,.22,.03],[790,.1,.02]];   // 木地板（底下是空的）
const nt=m=>440*Math.pow(2,(m-69)/12);   // 音符編號 → 頻率。所有有音高的聲音都用 D 大調五聲（D E F# A B），不管誰先誰後都合得起來
const nD3=50,nA3=57,nD4=62,nE4=64,nFS4=66,nA4=69,nB4=71,nD5=74,nE5=76,nFS5=78,nA5=81,nB5=83,nD6=86,nFS6=90,nA6=93;

// 手掌拍球「啪」：br＝多亮。低音那層先推飽和（drive），手掌聲最後才疊上去，才不會被低音吃掉
const slap=(c,t,g,br,d)=>{c.noise({t,type:'highpass',f:c.v(1500*br),q:.7,g:1.1*g,att:.0004,dec:d*.5}).noise({t,f:c.v(1250*br),q:.7,g:5*g,att:.0004,dec:d}).noise({t:t+c.v(.0035,.3),f:c.v(2700*br),q:.9,g:2.4*g,att:.0004,dec:d*.7});};
const mallet=(c,t,m,g,d=.09)=>{c.modes({t,f:nt(m),g,jit:.0012,L:[[1,1,d],[2.0,.16,d*.5],[3.93,.14,d*.22]]}).noise({t,type:'lowpass',f:2600,g:.07*g,att:.001,dec:.004});};
const brass=(c,t,m,g,hold,dec,br=1)=>{for(const x of[-.0035,.004])c.tone({t,f:nt(m)*(1+x*c.v(1,.3)),wave:'saw',g:g*.5,att:.012,hold,dec,lp:[260,2300*br,520,.05]});};
const boom=(c,t,f0,f1,g,d)=>c.tone({t,f:c.v(f0,.04),f1:c.v(f1,.04),ft:.028,g,att:.0012,dec:d});
const spark=(c,t,g,n=6)=>{for(let i=0;i<n;i++)c.modes({t:t+i*.055*c.v(1,.2),f:nt([nD6,nFS6,nA6,nD6+12,nFS6+12,nA6][i%6]),g:g*(1-i/(n+2)),jit:.001,L:[[1,1,.16],[2,.2,.06]]});};
// 哨子：裡面有顆小珠子在滾，所以音高和音量一直抖；吹氣聲很小
const blow=(c,t,hold,g=1)=>{const r=c.v(37,.08),f=c.v(2790,.012);c.tone({t,f:f*.93,f1:f,ft:.012,g:.62*g,att:.014,hold,dec:.022,vib:[r,.02]}).tone({t,f:f*1.004,f1:f*1.078,ft:.012,g:.36*g,att:.016,hold,dec:.02,vib:[r*1.01,.024]}).noise({t,f:2900,q:2.5,g:.16*g,att:.012,hold,dec:.02,trem:[r,.6]});};

export const SND={
// ── 擊球 ──
  tip:{n:4,sec:.16,lv:-15,rev:.12,mk:c=>{c.noise({type:'lowpass',f:c.v(1000),q:.6,g:.8,att:.002,dec:.014});boom(c,0,300,190,.55,.026);c.modes({L:BALL,g:.1});}},
  set:{n:5,sec:.2,lv:-10.5,rev:.14,mk:c=>{for(let i=0,t=0;i<3;i++){c.noise({t,f:c.v(2500,.12),q:1.5,g:.75-.2*i,att:.0006,dec:.0065}).modes({t,L:BALL,g:.3-.07*i,jit:.03});t+=c.v(.0085,.4);}boom(c,.002,430,300,.34,.03);}},
  hit0:{n:4,sec:.26,lv:-10,rev:.16,mk:c=>{c.noise({type:'lowpass',f:c.v(720),q:.7,g:1.1,att:.001,dec:.02}).noise({t:c.v(.003,.4),type:'lowpass',f:c.v(950),q:.7,g:.6,att:.001,dec:.014}).modes({L:BALL,g:.09});boom(c,0,205,118,.8,.05);}},
  hit1:{n:4,sec:.4,lv:-6,rev:.22,mk:c=>{boom(c,0,220,84,1.1,.08);c.noise({type:'lowpass',f:c.v(1150),q:.7,g:1.7,att:.0006,dec:.024}).drive(1.6).noise({t:c.v(.003,.4),f:c.v(1500),q:.9,g:2.4,att:.0005,dec:.015}).modes({L:BALL,g:.16});c.drive(.9);}},
  // 被打飛：打在手臂邊邊，皮膚「啪」一聲、球歪著飛走
  knock:{n:3,sec:.5,lv:-5.5,rev:.3,mk:c=>{boom(c,0,250,72,1.1,.09);c.noise({t:.004,type:'lowpass',f:900,g:1.4,att:.0006,dec:.03}).tone({t:.012,f:c.v(330),f1:c.v(170),ft:.05,g:.3,att:.004,dec:.07,vib:[23,.05]}).drive(1.9).noise({f:c.v(1900),q:.8,g:5,att:.0004,dec:.021}).modes({L:BALL,g:.4}).noise({t:.02,f:1500,f1:500,ft:.1,q:.8,g:.5,att:.03,dec:.09});c.drive(.9);}},
  // 平飄發球：掌根頂一下，短、平
  palm:{n:3,sec:.3,lv:-8,rev:.26,mk:c=>{boom(c,0,215,120,.7,.045);c.drive(1.2);slap(c,0,.62,.85,.015);c.modes({L:BALL,g:.3});c.drive(.9);}},
  // 扣球三級：輕＝手掌聲為主；一般＝加上球體的低音；重＝前面有一下很快的爆裂、低音更沉更長、後面有球劃破空氣的聲音
  spike0:{n:4,sec:.34,lv:-6.5,rev:.26,mk:c=>{boom(c,0,190,98,.75,.048);c.drive(1.3);slap(c,0,.8,.95,.017);c.modes({L:BALL,g:.32});c.drive(.9);}},
  spike1:{n:5,sec:.5,lv:-3.4,rev:.32,mk:c=>{boom(c,0,185,64,1.1,.08);c.drive(1.8);slap(c,0,1.25,1.05,.022);c.modes({L:BALL,g:.36}).noise({t:.015,f:1500,f1:420,ft:.09,q:.7,g:.6,att:.02,dec:.07});c.drive(.9);}},
  spike2:{n:5,sec:.75,lv:-1.2,rev:.42,mk:c=>{boom(c,0,200,52,1.5,.11);c.tone({t:.002,f:c.v(330),f1:120,ft:.02,g:.6,att:.001,dec:.045}).drive(2.4).noise({type:'highpass',f:3200,g:1.1,att:.0002,dec:.0024});slap(c,.0008,1.7,1.12,.026);c.modes({L:BALL,g:.4}).noise({t:.02,f:1900,f1:360,ft:.12,q:.6,g:.85,att:.025,dec:.11});c.drive(.9);}},
  // 完美扣球：重扣再加一層更低的「嘭」和場館被震到的尾音
  sup:{n:4,sec:1.15,lv:0,rev:.55,mk:c=>{boom(c,0,215,45,1.8,.155);c.tone({t:.002,f:c.v(350),f1:105,ft:.022,g:.8,att:.001,dec:.06}).noise({t:.05,type:'lowpass',f:210,g:.8,att:.05,dec:.17}).drive(2.8).noise({type:'highpass',f:2900,g:1.3,att:.0002,dec:.003});slap(c,.0006,1.9,1.15,.03);slap(c,c.v(.012,.2),.8,.85,.024);c.modes({L:BALL,g:.42}).noise({t:.02,f:2200,f1:320,ft:.13,q:.6,g:1,att:.02,dec:.14});c.drive(.9);}},
  // 攔網：兩隻手前後差幾毫秒，厚、硬
  block0:{n:4,sec:.26,lv:-8.5,rev:.22,mk:c=>{const d=c.v(.007,.4);for(const[t,g]of[[0,1],[d,.75]])c.noise({t,f:c.v(1100),q:1,g:2.4*g,att:.0005,dec:.015}).noise({t,type:'lowpass',f:700,g:.8*g,att:.0008,dec:.02});c.modes({L:BALL,g:.24});boom(c,0,300,165,.6,.04);}},
  block1:{n:4,sec:.42,lv:-5,rev:.3,mk:c=>{const d=c.v(.007,.4);boom(c,0,300,120,.9,.055);for(const[t,g]of[[0,1],[d,.8]])c.noise({t,type:'lowpass',f:800,g:1.1*g,att:.0006,dec:.028});c.drive(1.8);for(const[t,g]of[[0,1],[d,.8]])c.noise({t,f:c.v(1250),q:.85,g:4.4*g,att:.0004,dec:.021});c.modes({L:BALL,g:.3});c.drive(.9);}},
  // 攔死：雙手一擋，接著整顆球被壓下去
  stuff:{n:3,sec:.85,lv:-2.8,rev:.45,mk:c=>{const d=c.v(.006,.3);boom(c,0,310,110,1.1,.06);boom(c,.014,170,48,1.6,.14);for(const[t,g]of[[0,1],[d,.85]])c.noise({t,type:'lowpass',f:850,g:1.3*g,att:.0005,dec:.035});c.noise({t:.03,type:'lowpass',f:320,g:.9,att:.03,dec:.13}).drive(2.4);for(const[t,g]of[[0,1],[d,.85]])c.noise({t,f:c.v(1350),q:.8,g:7*g,att:.0003,dec:.026});c.modes({L:BALL,g:.32});c.drive(.9);}},
// ── 球和場地 ──
  net:{n:4,sec:.62,lv:-12.5,rev:.16,mk:c=>{c.noise({f:c.v(1500),q:.8,g:1.3,att:.002,dec:.03});for(let i=0,t=.012;i<7;i++){c.noise({t,f:c.v(1000+i*170,.2),q:1.3,g:1.2*Math.exp(-i*.28),att:.007,dec:.022});t+=c.v(.042,.3);}c.tone({f:c.v(104),g:.3,att:.004,dec:.09,vib:[11,.09]});c.modes({t:.02,L:[[2650,.05,.05],[3480,.035,.04]],jit:.06});}},
  // 網柱、標竿：空心的桿子
  pole:{n:3,sec:.75,lv:-9,rev:.32,mk:c=>{c.modes({L:[[412,.8,.16],[1128,.75,.11],[2210,.45,.07],[3640,.2,.035]],jit:.02}).noise({f:2100,q:.8,g:.9,att:.0004,dec:.007}).modes({L:BALL,g:.35});boom(c,0,190,110,.7,.06);c.drive(1.3);}},
  // 牆（下段軟墊、上段硬牆）
  wall:{n:3,sec:.45,lv:-10,rev:.42,mk:c=>{c.noise({type:'lowpass',f:c.v(620),g:1.2,att:.001,dec:.03}).modes({L:BALL,g:.16});boom(c,0,150,62,1.1,.09);}},
  body:{n:3,sec:.22,lv:-13,rev:.14,mk:c=>{c.noise({type:'lowpass',f:c.v(1000),g:1,att:.001,dec:.017});boom(c,0,200,118,.8,.045);}},
  floor0:{n:4,sec:.36,lv:-9,rev:.38,mk:c=>{c.noise({type:'lowpass',f:c.v(850),g:.8,att:.0006,dec:.014}).modes({L:WOOD,g:.35,jit:.03}).modes({L:BALL,g:.2});boom(c,0,165,78,.75,.055);}},
  floor1:{n:4,sec:.7,lv:-4,rev:.5,mk:c=>{boom(c,0,180,54,1.2,.1);c.noise({type:'lowpass',f:c.v(900),g:1.3,att:.0005,dec:.03}).drive(1.9).noise({f:c.v(1500),q:.7,g:4.2,att:.0004,dec:.014}).modes({L:WOOD,g:.8,jit:.03}).modes({L:BALL,g:.3});c.drive(.9);}},
  // 界外：打在場外那圈比較硬的地板，乾一點、高一點，沒有木板下面空空的共鳴
  out:{n:3,sec:.42,lv:-7,rev:.46,mk:c=>{boom(c,0,205,104,.9,.055);c.drive(1.3).noise({f:c.v(1900),q:.8,g:2.4,att:.0004,dec:.012}).modes({L:[[286,.8,.045],[462,.55,.035],[905,.3,.02]],jit:.03}).modes({L:BALL,g:.4});c.drive(.9);}},
// ── 鞋子 ──
  // 鞋底「吱」：一黏一滑，所以是一串音高往上跑又掉下來的窄頻聲音
  squeak:{n:9,sec:.2,lv:-28,rev:.2,mk:c=>{const f=1700+c.R()*1500,up=c.R()<.6,d=.02+c.R()*.03,n=c.R()<.35?2:1;for(let i=0,t=0;i<n;i++){const a=f*c.v(1,.08);c.tone({t,f:up?a*.8:a*1.15,f1:up?a*1.12:a*.82,ft:.03,wave:'tri',g:.6,att:.008,hold:d*.6,dec:d*.45,vib:[c.v(95,.3),.03]}).noise({t,f:a*1.05,q:7,g:1.6,att:.008,hold:d*.6,dec:d*.45}).noise({t,type:'lowpass',f:900,g:.18,att:.004,dec:.03});t+=d+.035;}}},
  jump:{n:4,sec:.24,lv:-26,rev:.2,mk:c=>{for(const[t,g]of[[0,1],[c.v(.028,.4),.7]])c.noise({t,type:'lowpass',f:c.v(520),g:.8*g,att:.002,dec:.022}).tone({t,f:c.v(125),f1:80,ft:.02,g:.6*g,att:.002,dec:.035});c.noise({t:.01,f:c.v(2100,.2),q:3,g:1.1,att:.012,dec:.018});}},
  land:{n:4,sec:.34,lv:-22,rev:.3,mk:c=>{for(const[t,g]of[[0,1],[c.v(.022,.6),.8]])c.noise({t,type:'lowpass',f:c.v(950),g:1.5*g,att:.001,dec:.018}).modes({t,L:WOOD,g:.4*g,jit:.05}).tone({t,f:c.v(120),f1:64,ft:.02,g:.8*g,att:.0015,dec:.05});}},
  // 撲地：身體落地一聲悶響，接著衣服和手在地板上滑
  dive:{n:3,sec:.8,lv:-16,rev:.26,mk:c=>{boom(c,.02,135,58,.8,.06);c.modes({t:.02,L:WOOD,g:.35,jit:.05}).noise({t:.02,type:'lowpass',f:600,g:1,att:.002,dec:.03}).noise({t:.05,f:c.v(1500),f1:c.v(620),ft:.2,q:.7,g:1.5,att:.05,hold:.1,dec:.11,trem:[c.v(27,.2),.4]}).noise({t:c.v(.14,.3),f:c.v(2300),q:8,g:.9,att:.02,dec:.03});}},
// ── 哨音 ──
  whServe:{n:3,sec:.5,lv:-15,rev:.4,mk:c=>blow(c,0,.2)},
  whPoint:{n:3,sec:.6,lv:-14,rev:.42,mk:c=>blow(c,0,.3)},
  whSet:{n:2,sec:1.75,lv:-13,rev:.45,mk:c=>{blow(c,0,.24,.9);blow(c,.42,1);}},
  whGame:{n:2,sec:2.5,lv:-12.5,rev:.45,mk:c=>{blow(c,0,.22,.9);blow(c,.42,.22,.9);blow(c,.84,1.25);}},
// ── 大招：on 發動、use 用掉、awk 覺醒。沒有旋律，只有風聲和撞擊（2026-12-28 使用者：背景音樂很吵、音效不好；以前每個分支一種樂器，八個人輪流放就像一直有配樂）
  // 扣球：風往上收，一下低沉的「嘭」
  atk_on:{n:2,sec:.6,st:1,lv:-12,rev:.3,mk:c=>{c.noise({f:420,f1:2400,ft:.1,q:.8,g:.9,att:.11,dec:.04});boom(c,.13,150,48,1.1,.1);c.noise({t:.13,type:'lowpass',f:700,g:.8,att:.001,dec:.03}).drive(1.5);}},
  atk_use:{n:3,sec:.3,st:1,lv:-15,rev:.25,mk:c=>{boom(c,0,170,60,.8,.06);c.noise({f:2200,f1:500,ft:.07,q:.7,g:1,att:.004,dec:.05});}},
  atk_awk:{n:2,sec:1.1,st:1,lv:-9,rev:.42,mk:c=>{c.noise({f:300,f1:3000,ft:.2,q:.8,g:1,att:.26,dec:.05});boom(c,.28,150,40,1.5,.18);c.noise({t:.28,type:'lowpass',f:900,g:1.3,att:.001,dec:.06}).noise({t:.3,f:1800,f1:300,ft:.16,q:.6,g:.8,att:.03,dec:.16}).drive(1.9);}},
  // 防守：一陣往外散開的氣流
  def_on:{n:2,sec:.6,st:1,lv:-14,rev:.32,mk:c=>{c.noise({f:2200,f1:700,ft:.14,q:.7,g:1,att:.03,dec:.11});boom(c,0,130,80,.5,.07);}},
  def_use:{n:3,sec:.3,st:1,lv:-17,rev:.24,mk:c=>c.noise({f:1700,f1:900,ft:.06,q:.8,g:1,att:.01,dec:.05})},
  def_awk:{n:2,sec:1.1,st:1,lv:-10.5,rev:.42,mk:c=>{c.noise({f:700,f1:2600,ft:.2,q:.7,g:1,att:.22,dec:.06});c.noise({t:.25,f:2600,f1:600,ft:.22,q:.6,g:1.1,att:.02,dec:.2});boom(c,.25,130,58,1,.15);}},
  // 攔網：兩下厚的悶響
  blk_on:{n:2,sec:.6,st:1,lv:-12,rev:.32,mk:c=>{for(const[t,g]of[[0,.7],[.12,1.2]]){boom(c,t,160,56,g,.09);c.noise({t,type:'lowpass',f:620,g:.9*g,att:.001,dec:.03});}c.drive(1.7);}},
  blk_use:{n:3,sec:.32,st:1,lv:-15,rev:.26,mk:c=>{boom(c,0,170,62,1,.07);c.noise({type:'lowpass',f:900,g:.9,att:.001,dec:.025}).drive(1.5);}},
  blk_awk:{n:2,sec:1.1,st:1,lv:-9,rev:.44,mk:c=>{for(const[t,g]of[[0,.7],[.14,.9],[.34,1.6]]){boom(c,t,160,46,g,.13);c.noise({t,type:'lowpass',f:700,g:.9*g,att:.001,dec:.045});}c.drive(1.9);}},
  // 舉球・發球：輕快的一撇
  set_on:{n:2,sec:.5,st:1,lv:-14.5,rev:.28,mk:c=>{c.noise({f:900,f1:3000,ft:.09,q:.9,g:1,att:.07,dec:.05});c.noise({t:.1,f:1500,f1:3600,ft:.07,q:1,g:.6,att:.03,dec:.05});}},
  set_use:{n:3,sec:.28,st:1,lv:-17,rev:.22,mk:c=>c.noise({f:1200,f1:3000,ft:.05,q:.9,g:1,att:.02,dec:.035})},
  set_awk:{n:2,sec:1,st:1,lv:-10.5,rev:.4,mk:c=>{c.noise({f:500,f1:3400,ft:.18,q:.8,g:1,att:.24,dec:.07});boom(c,.26,170,64,.9,.12);c.noise({t:.26,f:3200,f1:900,ft:.18,q:.7,g:.8,att:.01,dec:.15});}},
  // 對策：往回收的一撇
  cnt_on:{n:2,sec:.5,st:1,lv:-14.5,rev:.28,mk:c=>{c.noise({f:3000,f1:700,ft:.08,q:1,g:.8,att:.13,dec:.02});boom(c,.15,190,90,.6,.05);}},
  cnt_use:{n:3,sec:.28,st:1,lv:-17,rev:.22,mk:c=>c.noise({f:2600,f1:800,ft:.05,q:1,g:1,att:.05,dec:.02})},
  cnt_awk:{n:2,sec:1,st:1,lv:-10.5,rev:.4,mk:c=>{c.noise({f:3200,f1:500,ft:.2,q:.8,g:1,att:.26,dec:.03});boom(c,.28,190,52,1.2,.14);c.noise({t:.28,f:700,f1:2000,ft:.15,q:.7,g:.7,att:.02,dec:.12});}},
// ── 比賽的短句（一次性，不循環）──
  // 換局、賽點：只有低鼓，沒有旋律。每一分的得分小旋律拿掉了（一場幾十次，聽起來就是很吵的配樂）
  setNew:{n:1,sec:.8,st:1,lv:-13,rev:.34,mk:c=>{boom(c,0,140,62,.7,.09);boom(c,.17,150,50,1.1,.15);c.drive(1.3);}},
  matchPt:{n:1,sec:.9,st:1,lv:-12.5,rev:.36,mk:c=>{boom(c,0,112,48,.9,.12);boom(c,.24,112,46,.7,.14);c.drive(1.3);}},
  win:{n:1,sec:3,st:1,lv:-10,rev:.42,mk:c=>{for(const[t,L,h,d]of[[0,[nD4,nA4],.05,.06],[.17,[nD4,nA4],.05,.06],[.34,[nE4,nB4],.1,.08],[.58,[nFS4,nA4,nD5],.12,.1],[.86,[nD3,nD4,nA4,nD5,nFS5],.75,.36]])for(const m of L)brass(c,t,m,.26,h,d,1.2);boom(c,0,150,60,0.32,.1);boom(c,.34,150,60,0.32,.1);boom(c,.86,150,44,0.63,.24);[nD5,nFS5,nA5,nD6,nFS6].forEach((m,i)=>mallet(c,.9+i*.075,m,.32,.36));spark(c,1.25,.1);c.drive(1.15);}},
  lose:{n:1,sec:2.6,st:1,lv:-14,rev:.4,mk:c=>{for(const[t,m]of[[0,nA4],[.26,nFS4],[.52,nE4],[.86,nD4]]){mallet(c,t,m,.6,.32);c.tone({t,f:nt(m-12),g:.3,att:.02,hold:.1,dec:.16+(t>.8?.25:0)});}c.tone({t:.86,f:nt(nD3),g:.4,att:.04,hold:.2,dec:.32});}},
// ── 介面：同一組木琴音，短、軟 ──
  uClick:{n:3,sec:.16,lv:-20,rev:0,mk:c=>mallet(c,0,nFS5,.7,.03)},
  uTab:{n:3,sec:.2,lv:-21,rev:0,mk:c=>{mallet(c,0,nA5,.6,.03);mallet(c,.03,nD6,.35,.03);}},
  uPage:{n:3,sec:.36,lv:-19,rev:.05,mk:c=>{c.noise({f:900,f1:2600,ft:.06,q:.8,g:.16,att:.035,dec:.035});mallet(c,.035,nD5,.5,.05);mallet(c,.075,nA5,.55,.06);}},
  uBack:{n:3,sec:.32,lv:-19.5,rev:.05,mk:c=>{mallet(c,0,nA5,.5,.04);mallet(c,.055,nD5,.65,.055);}},
  uGo:{n:3,sec:.65,lv:-15.5,rev:.12,mk:c=>{mallet(c,0,nD5,.55,.07);mallet(c,.06,nA5,.55,.08);mallet(c,.12,nD6,.6,.12);c.tone({t:.12,f:nt(nD4),g:.2,att:.008,dec:.09});}},
  uErr:{n:3,sec:.32,lv:-19,rev:0,mk:c=>{for(const t of[0,.095])c.tone({t,f:nt(nD4),f1:nt(nD4-1),ft:.05,g:.7,att:.004,dec:.03}).noise({t,type:'lowpass',f:500,g:.3,att:.002,dec:.012});}},
  uEquip:{n:3,sec:.5,lv:-17.5,rev:.1,mk:c=>{c.noise({f:3000,q:2,g:.3,att:.0006,dec:.005});mallet(c,.012,nA5,.55,.06);mallet(c,.07,nD6,.6,.09);c.modes({t:.07,f:nt(nA6),L:[[1,.12,.07]]});}},
  uLevel:{n:1,sec:1.1,st:1,lv:-12.5,rev:.25,mk:c=>[nD5,nFS5,nA5,nD6].forEach((m,i)=>mallet(c,i*.075,m,.55,i===3?.24:.12))},
  uUnlock:{n:1,sec:1.6,st:1,lv:-12,rev:.3,mk:c=>{[nD5,nA5,nB5,nD6,nFS6].forEach((m,i)=>mallet(c,i*.08,m,.5,i>2?.26:.12));for(const m of[nD4,nA4])c.tone({t:.24,f:nt(m),g:.2,att:.03,hold:.1,dec:.2});spark(c,.4,.1);}},
};
// 比賽中最常用的先做好，長的放最後
export const SND_ORDER=['uClick','uTab','uPage','uBack','uGo','uErr','uEquip','hit0','hit1','set','spike0','spike1','spike2','sup','floor0','floor1','out','block0','block1','stuff','palm','tip','knock','net','body','wall','pole','land','jump','squeak','dive','whServe','whPoint','matchPt','whSet','setNew','whGame'];
