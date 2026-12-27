// 場上解鎖的畫面和各項效果：每種球員的條件組、開賽隨機抽、左上角進度、天花板發球、各種解鎖和剋制。截圖 out/ui/ft-*.png
//   node build.mjs && node tests/node/feats-shots.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from '@playwright/test'; import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'ui'); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]), browser = await chromium.launch({ args: process.env.GPU ? ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errs = []; let bad = 0;
const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) bad++; };
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }); page.on('pageerror', e => errs.push(e.message)); const ev = s => page.evaluate(s);
await page.goto(`http://127.0.0.1:${S.port}/test.html`); await page.waitForTimeout(3000);
await page.click('#mStart'); await page.waitForTimeout(3000); await page.click('#pGo'); await page.waitForFunction(() => inMatch() && WORLD.human, null, { timeout: 30000 }); await page.waitForTimeout(2500);
// 條件組：12 種球員，每組至少 10 個，內容都合法（記號類只能配攔網、舉球員專用的只給舉球員），每組都不一樣
const P = JSON.parse(await ev('(()=>{const ids=Object.keys(FEAT_POOL),bad=[];for(const t of ids){const role=Object.keys(CHARS).find(r=>CHARS[r].some(c=>c.id===t));for(const tier of [1,2,3]){const L=FEAT_POOL[t][tier]||[];if(L.length<4)bad.push(t+" 池子 "+tier+" 不到 4 張");for(const id of L){const c=FEAT_CARD[id],F=c&&FEAT[c.give];if(!c||!F||!FEAT_EV[c.ev]||!(c.need>0))bad.push(t+" "+id);else if(c.t!==tier)bad.push(t+" "+id+" 放錯池子");else if((F.mark||F.dmark)&&!["blk","blkT","stuff"].concat(FEAT_TG).includes(c.ev))bad.push(id+" 記號配錯條件");else if(F.dmark&&!FEAT_TG.includes(c.ev))bad.push(id+" 要配針對同一人的條件");else if(F.only&&F.only!==role)bad.push(t+" 用不到 "+id);else if(c.ev==="tipk"||c.ev==="perfk")bad.push(id+" 用了做不到的條件");}}}const all=t=>[1,2,3].flatMap(k=>FEAT_POOL[t][k]);const used=new Set(ids.flatMap(all));return JSON.stringify({n:ids.length,min:Math.min(...ids.map(t=>all(t).length)),bad,uniq:new Set(ids.map(t=>all(t).slice().sort().join("|"))).size,cards:FEAT_CARDS.length,names:new Set(FEAT_CARDS.map(c=>c.name)).size,unused:FEAT_CARDS.filter(c=>!used.has(c.id)).map(c=>c.id),aw:Object.keys(FEAT_AWAKE).filter(k=>k!=="etc"&&!EV[k]||FEAT_AWAKE[k].give.some(g=>!FEAT[g])),nact:TSK.filter(s=>s.act).length,noaw:TSK.filter(s=>{if(!s.act)return false;const A=featAwake({ft:{has:{awake:1}}},s.id);return!A||A.name!=="真・"+s.name||!A.give.length||!A.sh;}).map(s=>s.id)});})()'));
ok(P.n === 12 && P.min >= 12 && P.uniq === 12 && !P.bad.length, `12 種球員各有弱／中／強三個池子，每種至少 ${P.min} 張卡，內容合法${P.bad.length ? '：' + P.bad.join('、') : ''}`);
ok(P.cards === P.names && !P.unused.length, `${P.cards} 張卡名字都不一樣、都有人用${P.unused.length ? '：沒用到 ' + P.unused.join('、') : ''}`);
ok(!P.aw.length && !P.noaw.length, `${P.nact} 招主動技能都有覺醒版${P.aw.length || P.noaw.length ? '：' + P.aw.concat(P.noaw).join('、') : ''}`);
// 開賽隨機抽：三個池子各一張
const D = JSON.parse(await ev('(()=>{const a=WORLD.players.map(p=>({t:p.ft&&p.ft.type,role:p.role,n:p.ft?p.ft.list.length:0,ok:!!p.ft&&p.ft.list.every((e,i)=>e.tier===i+1&&FEAT_POOL[p.ft.type][e.tier].includes(e.card)&&e.name)&&new Set(p.ft.list.map(e=>e.ev)).size===p.ft.list.length,lock:p.lock||p.seen||p.grudge||p.tool||p.hunt}));const h=WORLD.human,seen=new Set();for(let i=0;i<30;i++)seen.add(featDeal(h).map(e=>e.card).sort().join());return JSON.stringify({a,vary:seen.size,type:featTypeName(h.ft.type)});})()'));
ok(D.a.every(x => x.n === 3 && x.ok && !x.lock), '開賽：每個人弱、中、強各抽到 1 張卡，條件不重複，沒有人被掛記號');
ok(D.vary >= 8, `隨機：同一個人抽 30 次有 ${D.vary} 種組合`);
await page.waitForTimeout(400); await page.screenshot({ path: path.join(OUT, 'ft-0-dealt.png') }); console.log('  玩家是：' + D.type);
// 指定條件來測（完美一傳 4 次→天花板發球、攔到球→看穿、扣球得分 4 次→破牆）
await ev('featSet(WORLD.human,[["pass",4,"sky"],["blk",1,"seen"],["kill",4,"brk"]])');
await ev('(()=>{const h=WORLD.human;for(let i=0;i<3;i++)featNote(h,"pass");})()'); ok(await ev('WORLD.human.ft.list[0].n===3&&!featHas(WORLD.human,"sky")&&srvOrder(WORLD.human).length===4'), '完美一傳 3 次：還沒解鎖，發球還是 4 種');
await page.waitForTimeout(500); await page.screenshot({ path: path.join(OUT, 'ft-1-progress.png') });
await ev('featNote(WORLD.human,"pass")'); ok(await ev('featHas(WORLD.human,"sky")&&srvOrder(WORLD.human).includes("sky")&&WORLD.human.srvType==="sky"&&WORLD.human.ft.list[0].done===1'), '第 4 次：解鎖天花板發球，發球多一種，自動選好');
ok(await ev('(()=>{const h=WORLD.human;featNote(h,"set");featNote(h,"dig");featNote(h,"ace");return h.ft.list.map(e=>e.n).join()==="0,0,0";})()'), '沒抽到的條件不會累積');
// 讓玩家發球，看選單
await ev('(()=>{const h=WORLD.human;WORLD.serveTeam=h.team;WORLD.server=h;WORLD.state="serve";WORLD.stT=0;WORLD.ball.toss=false;WORLD.ball.held=h;const o=WORLD.players.find(p=>p.team!==h.team&&p.role==="oh");o.lock={by:h.id,n:6};const s=WORLD.players.find(p=>p.team!==h.team&&p.role==="set");s.ft.has.link=1;})()');
await page.waitForTimeout(700); await page.screenshot({ path: path.join(OUT, 'ft-2-serve-menu.png') });
// 直接發一顆天花板發球：弧頂要超過 8 公尺；發完就用掉
const R = JSON.parse(await ev('(()=>{const h=WORLD.human;startToss(h,"sky");WORLD.ball.y=h.y+2.4;doServe(h,"sky",.9);const k=WORLD.ball.srvKind;let top=0;const b={x:WORLD.ball.x,y:WORLD.ball.y,z:WORLD.ball.z,vx:WORLD.ball.vx,vy:WORLD.ball.vy,vz:WORLD.ball.vz};for(let i=0;i<600&&b.y>.2;i++){stepB(b,1/60);top=Math.max(top,b.y);}return JSON.stringify({k,top,land:b.x,has:featHas(h,"sky"),n:srvOrder(h).length,st:h.srvType});})()'));
ok(R.k === 'sky' && R.top > 8 && R.top < 10.1, `天花板發球：弧頂 ${R.top.toFixed(1)} 公尺（不碰天花板）`); ok(Math.sign(R.land) !== Math.sign(await ev('WORLD.human.x')) && Math.abs(R.land) < 9, `落在對方場內（離網 ${Math.abs(R.land).toFixed(1)} 公尺）`);
ok(!R.has && R.n === 4 && R.st === 'stand', '發完就用掉：選項消失，切回飄球');
ok(await ev('skyKind(WORLD.human,"sky")==="stand"'), '沒解鎖時發不出天花板發球');
ok(await ev('(()=>{const a={st:{rcv:5}},b={st:{rcv:10},sp:{pass:2}};return skyGuard(a)===0&&skyGuard(b)>.85;})()'), '剋制：接球 10＋一傳專精幾乎不受影響，接球 5 完全吃到');
ok(await ev('(()=>{const p=WORLD.players.find(x=>x.lock);const o=featSpike(p);return o.spd<1&&o.pow<0&&!p.lock;})()'), '被鎖死的人扣球：變慢變輕，用掉就解開');
ok(await ev('(()=>{const p=WORLD.players.find(x=>!x.human&&x.role!=="set");p.lock={by:9,n:3};featTip(p);const a=!p.lock;p.seen={by:9,n:3};featTip(p);return a&&!p.seen;})()'), '吊球解開鎖死和看穿');
// 各種條件和解鎖
const X = JSON.parse(await ev(`(()=>{const h=WORLD.human,me=h.team,opp=WORLD.players.filter(p=>p.team!==me),mate=WORLD.players.filter(p=>p.team===me&&!p.human),a=mate[0],b=mate[1],st=WORLD.players.find(p=>p.team===me&&p.role==="set"&&!p.human)||mate[2],vo=opp[0],vs=opp.find(p=>p.role==="set"),R={};
  const B=WORLD.ball;B.serve=false;B.tip=false;B.heavy=false;B.perfect=false;B.setInfo=null;B.prevP=null;WORLD.score=[3,3];for(const p of WORLD.players){p.lock=p.seen=null;}
  featSet(a,[["blk",2,"lock"],["stuff",1,"fire"],["heavyk",1,"brk"]]);featSet(b,[["blk",1,"seen"],["perfk",1,"edge"],["behind",1,"press"]]);
  featNote(a,"blk",vo);R.a1=!vo.lock;featNote(a,"blk",vo);R.lock=!!vo.lock&&!vo.seen;featNote(b,"blk",vo);R.seen=!!vo.seen&&!vo.lock;
  const s=featSpike(vo);R.seenUse=s.react===-1&&!vo.seen&&B.seenT===WORLD.time;B.atk=true;B.blockTouch=false;R.seenDig=featRecv(opp[1],true);B.seenT=0;
  featWin(a,"stuff",vo);R.stuff=featHas(a,"fire");WORLD.score=[3,3];WORLD.score[me]=2;B.heavy=true;B.perfect=true;B.atk=true;B.attacker=a;featWin(a,"kill");featWin(b,"kill");R.kills=[featHas(a,"brk"),featHas(b,"edge"),featHas(b,"press")];B.heavy=B.perfect=false;
  const f=featSpike(a);R.fire=f.spd>1.05&&f.pow>0&&!featHas(a,"fire");R.brk=B.brkT===WORLD.time&&!featHas(a,"brk");R.brkBlk=featBlock(vo);B.atk=true;R.brkDig=featRecv(vo,true);B.blockTouch=true;R.brkDig2=featRecv(vo,true);B.blockTouch=false;B.brkT=0;
  const e=featSpike(b);R.edge=e.spd>1&&e.react>=0&&!featHas(b,"edge");R.press=pressSet(vs);R.press2=pressSet(vs);R.pg=pressGuard({st:{set:10},sp:{acc:2}});
  featSet(st,[["pass",2,"dump"],["ast",1,"link"],["dig",1,"iron"]]);st.role="set";featNote(st,"pass");featNote(st,"pass");R.dumpHas=featHas(st,"dump");B.reactT=0;featTip(st);R.dump=B.reactT>WORLD.time&&!featHas(st,"dump");
  B.atk=true;B.attacker=a;B.prevP=st;featWin(a,"kill");R.ast=featHas(st,"link");B.prevP=null;
  featTouch(st,"pass",.55,true,null,true);R.ironHas=st.ft.has.iron;B.atk=true;B.tip=false;B.serve=false;R.iron1=featRecv(st,true);B.tip=true;R.ironTip=featRecv(st,true);B.tip=false;R.iron2=featRecv(st,true);R.iron3=featRecv(st,true);
  featSet(a,[["srvp",1,"sky"],["recv",1,"iron"],["run",1,"fire"]]);featTouch(vo,"pass",.2,true,a,false);R.srvp=featHas(a,"sky");featTouch(a,"pass",.7,true,vo,false);R.recv=featHas(a,"iron");featPoint(me);featPoint(me);R.run2=!featHas(a,"fire");featPoint(me);R.run=featHas(a,"fire");
  featSet(a,[["tipk",1,"press"],["late",1,"edge"],["kill",1,"brk"]]);featWin(a,"kill",null,{tip:true});R.tipNotKill=featHas(a,"press")&&!featHas(a,"brk");WORLD.score=[20,18];featWin(a,"ace");R.late=featHas(a,"edge");
  featSet(a,[["quickk",1,"brk"]]);featWin(a,"kill",null,{setInfo:{type:QUICKS[0]}});R.quick=featHas(a,"brk");WORLD.score=[0,0];B.atk=false;B.setInfo=null;return JSON.stringify(R);})()`));
ok(X.a1 && X.lock, '攔到球 2 次→鎖死'); ok(X.seen, '攔到球 1 次→看穿（蓋掉同一個人身上的鎖死）'); ok(X.seenUse && X.seenDig > .15, `被看穿的人扣球：對方不用反應時間、接球品質 +${X.seenDig.toFixed(2)}`);
ok(X.stuff && X.kills.every(Boolean), '攔網得分、重扣得分、完美扣球得分、落後時扣球得分：各自解鎖');
ok(X.fire, '火力全開：球速和攻擊力增加，用掉');
ok(X.brk && X.brkBlk <= -5 && X.brkDig > .15 && X.brkDig2 === 0, `破牆：攔網強度 ${X.brkBlk}；沒被攔到時接球 +${X.brkDig.toFixed(2)}，被攔網碰過就沒有`);
ok(X.edge, '死角：球速加快、對方晚起步'); ok(X.press < 0 && X.press2 === 0 && X.pg > .85, `壓迫：對方舉球品質 ${X.press.toFixed(2)}，只有一次；舉球 10＋精準專精幾乎不受影響`);
ok(X.dumpHas && X.dump, '舉球員：二次進攻，吊球時對方晚反應，用掉'); ok(X.ast, '隊友扣球得分：舉球的人算一次助攻');
ok(X.ironHas === 2 && X.iron1 > .2 && X.ironTip === 0 && X.iron2 > .2 && X.iron3 === 0, '接起扣球→鐵壁：兩次接球有加成，吊球沒有加成也不消耗，第三次沒有');
ok(X.srvp && X.recv && X.run2 && X.run, '發球破壞一傳、接發球到位、球隊連得 3 分：各自算到');
ok(X.tipNotKill && X.late && X.quick, '吊球得分（不算扣球得分）、20 分後拿分、快攻得分：各自算到');
await ev('(()=>{const h=WORLD.human;featSet(h,[["dig",2,"iron"],["kill",3,"fire"],["blk",1,"seen"]]);h.ft.list[0].n=1;h.ft.has.fire=1;h.seen={by:1,n:4};WORLD.state="play";})()'); await page.waitForTimeout(600); await page.screenshot({ path: path.join(OUT, 'ft-4-role-panel.png') });
// 針對同一個對手：被同一人接起 3 次→他下次接你的球彈開；被同一人攔到→破手；發球打亂同一人 2 次→盯上；連續型中斷歸零
const TG = JSON.parse(await ev('(()=>{const h=WORLD.human,B=WORLD.ball,o=WORLD.players.filter(p=>p.team!==h.team),a=o[0],b=o[1],R={};for(const p of WORLD.players)p.grudge=p.tool=p.hunt=null;featSet(h,[["dugBy",3,"grudge"],["blkBy",1,"tool"],["srvSame",2,"hunt"]]);featNote(h,"dugBy",a);featNote(h,"dugBy",b);featNote(h,"dugBy",a);R.n2=h.ft.list[0].n===2&&!a.grudge&&!b.grudge;featNote(h,"dugBy",a);R.g=!!a.grudge&&a.grudge.by===h.id&&!b.grudge&&h.ft.list[0].n===1;B.atk=true;B.tip=false;B.serve=false;B.blockTouch=false;B.attacker=o[2]||b;const q0=featRecv(a,true);R.other=q0===0&&!!a.grudge;B.attacker=h;const q1=featRecv(a,true);R.hit=q1<-.3&&!a.grudge;R.once=featRecv(a,true)===0;featBlkd(a,h);R.tool=!!a.tool;B.attacker=h;B.linkT=B.brkT=0;const d=featBlock(a);R.toolUse=d<=-6&&!a.tool;featNote(h,"srvSame",b);featNote(h,"srvSame",b);R.hunt=!!b.hunt;B.atk=false;B.serve=true;B.srvKind="stand";B.lastP=h;const q2=featRecv(b,true);R.huntUse=q2<=-.29&&!b.hunt;B.serve=false;featSet(h,[["killRow",3,"fire"],["recvRow",2,"iron"],["srvRun",2,"sky"]]);featNote(h,"killRow");featNote(h,"killRow");featBreak(h,"killRow");R.brk=h.ft.list[0].n===0;return JSON.stringify(R);})()'));
ok(TG.n2 && TG.g, '被同一個人接起 3 次才觸發（每個對手各算各的），「彈開」掛在那個人身上'); ok(TG.other && TG.hit && TG.once, '彈開：只對你打過去的球有效（接球 −38%），別人打的不算，用一次就沒了');
ok(TG.tool && TG.toolUse, '被攔到 → 破手：那個人下次攔你，攔網 −6，用掉'); ok(TG.hunt && TG.huntUse, '發球打亂同一人 2 次 → 盯上：他下次接你的發球 −30%'); ok(TG.brk, '連續型的條件中斷就歸零');
// 覺醒用的招從資料挑：玩家這位角色第一招「下一次扣球」、沒有條件的（沒有就從全部找）
const SPK = JSON.parse(await ev('(()=>{const g=s=>s.a===1&&!s.c&&!s.if&&Object.keys(s.ev||{}).join()==="spk",s=(SKC[WORLD.human.ch.id]||[]).find(g)||TSK.find(g);return JSON.stringify({id:s.id,name:s.name});})()'));
// 強池子：能量灌滿（馬上多一格）、大絕覺醒（整場都在，發動時是升級版、多拿解鎖）
const AW = JSON.parse(await ev('(()=>{const h=WORLD.human,R={},id="' + SPK.id + '";h.eq=id;h.tree={[id]:1};h.skS={};h.skOn=null;h.sk=20;featSet(h,[["dig",1,"iron"],["kill",1,"charge"],["pass",1,"awake"]]);featNote(h,"kill");R.charge=h.sk===120&&!h.ft.has.charge;R.n0=skName(h,TS[id]);featNote(h,"pass");R.has=featHas(h,"awake");R.n1=skName(h,TS[id]);featNote(h,"pass");R.keep=h.ft.has.awake===1;const r=skActivate(h,0);R.act=r===true;R.give=featHas(h,"fire")&&featHas(h,"brk");const s=featSpike(h);R.spk=s.spd>1&&s.pow>0&&WORLD.ball.brkT===WORLD.time;R.still=featHas(h,"awake");return JSON.stringify(R);})()'));
ok(AW.charge, '能量灌滿：技能能量馬上 +100，不用留著'); ok(AW.has && AW.keep && AW.still, '大絕覺醒：拿到之後整場都在'); ok(AW.n0 === SPK.name && AW.n1 === '真・' + SPK.name, `大絕改名：${AW.n0} → ${AW.n1}`);
ok(AW.act && AW.give && AW.spk, '覺醒後發動：多拿火力全開＋破牆，下一次扣球真的帶著');
await page.waitForTimeout(600); await page.screenshot({ path: path.join(OUT, 'ft-5-awake.png') });
console.log(errs.length ? '頁面錯誤：\n' + [...new Set(errs)].join('\n') : '沒有頁面錯誤'); await browser.close(); S.close(); process.exit(bad || errs.length ? 1 : 0);
