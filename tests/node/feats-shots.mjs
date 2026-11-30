// 場上解鎖的畫面：左上角進度、解鎖後發球選單多一個「天花板」、天花板發球真的飛很高、用掉之後選項消失。截圖 out/ui/ft-*.png
//   node build.mjs && node tests/node/feats-shots.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from '@playwright/test'; import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'ui'); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]), browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errs = []; let bad = 0;
const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) bad++; };
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }); page.on('pageerror', e => errs.push(e.message)); const ev = s => page.evaluate(s);
await page.goto(`http://127.0.0.1:${S.port}/test.html`); await page.waitForTimeout(3000);
await page.click('#mStart'); await page.waitForTimeout(3000); await page.click('#pGo'); await page.waitForFunction(() => inMatch() && WORLD.human, null, { timeout: 30000 }); await page.waitForTimeout(2500);
ok(await ev('WORLD.players.every(p=>p.ft&&!p.lock&&!p.seen)'), '開賽：每個人都有解鎖狀態、沒有人被鎖');
await ev('WORLD.human.role="oh"'); // 固定用主攻測（主攻：完美一傳→天花板發球、攔到球→看穿、扣球得分→破牆）
ok(await ev('["oh","op","mb","set"].map(r=>featsOf(r).map(f=>f.id).join("+")).join(" ")') === 'sky+seen+brk sky+seen+edge sky+lock+press dump+link+seen', '四個位置拿到的東西不一樣');
// 三次完美一傳：還沒解鎖；第四次解鎖
await ev('(()=>{const h=WORLD.human;for(let i=0;i<3;i++)featNote(h,"pass");})()'); ok(await ev('WORLD.human.ft.c.sky===3&&!featHas(WORLD.human,"sky")&&srvOrder(WORLD.human).length===4'), '完美一傳 3 次：還沒解鎖，發球還是 4 種');
await page.waitForTimeout(500); await page.screenshot({ path: path.join(OUT, 'ft-1-progress.png') });
await ev('featNote(WORLD.human,"pass")'); ok(await ev('featHas(WORLD.human,"sky")&&srvOrder(WORLD.human).includes("sky")&&WORLD.human.srvType==="sky"'), '第 4 次：解鎖天花板發球，發球多一種，自動選好');
// 讓玩家發球，看選單
await ev('(()=>{const h=WORLD.human;WORLD.serveTeam=h.team;WORLD.server=h;WORLD.state="serve";WORLD.stT=0;WORLD.ball.toss=false;WORLD.ball.held=h;const o=WORLD.players.find(p=>p.team!==h.team&&p.role==="oh");o.lock={by:h.id,n:6};const s=WORLD.players.find(p=>p.team!==h.team&&p.role==="set");s.ft.has.link=1;})()');
await page.waitForTimeout(700); await page.screenshot({ path: path.join(OUT, 'ft-2-serve-menu.png') });
// 直接發一顆天花板發球：弧頂要超過 8 公尺；發完就用掉
const R = JSON.parse(await ev('(()=>{const h=WORLD.human;startToss(h,"sky");WORLD.ball.y=h.y+2.4;doServe(h,"sky",.9);const k=WORLD.ball.srvKind;let top=0;const b={x:WORLD.ball.x,y:WORLD.ball.y,z:WORLD.ball.z,vx:WORLD.ball.vx,vy:WORLD.ball.vy,vz:WORLD.ball.vz};for(let i=0;i<600&&b.y>.2;i++){stepB(b,1/60);top=Math.max(top,b.y);}return JSON.stringify({k,top,land:b.x,has:featHas(h,"sky"),n:srvOrder(h).length,st:h.srvType});})()'));
ok(R.k === 'sky' && R.top > 8 && R.top < 10.1, `天花板發球：弧頂 ${R.top.toFixed(1)} 公尺（不碰天花板）`); ok(Math.sign(R.land) !== Math.sign(await ev('WORLD.human.x')) && Math.abs(R.land) < 9, `落在對方場內（離網 ${Math.abs(R.land).toFixed(1)} 公尺）`);
ok(!R.has && R.n === 4 && R.st === 'stand', '發完就用掉：選項消失，切回飄球');
await page.waitForTimeout(900); await page.screenshot({ path: path.join(OUT, 'ft-3-sky-flying.png') });
// 沒解鎖硬要發：變成一般飄球
ok(await ev('(()=>{const h=WORLD.human;return skyKind(h,"sky")==="stand";})()'), '沒解鎖時發不出天花板發球');
// 接球：接球能力高的人被扣得少
ok(await ev('(()=>{const a={st:{rcv:5}},b={st:{rcv:10},sp:{pass:2}};return skyGuard(a)===0&&skyGuard(b)>.85;})()'), '剋制：接球 10＋一傳專精幾乎不受影響，接球 5 完全吃到');
// 鎖死：扣球被削弱一次就解開；吊球直接解開
ok(await ev('(()=>{const p=WORLD.players.find(x=>x.lock);const o=featSpike(p);return o.spd<1&&o.pow<0&&!p.lock;})()'), '被鎖死的人扣球：變慢變輕，用掉就解開');
ok(await ev('(()=>{const p=WORLD.players.find(x=>!x.human&&x.role!=="set");p.lock={by:9,n:3};featTip(p);const a=!p.lock;p.seen={by:9,n:3};featTip(p);return a&&!p.seen;})()'), '吊球解開鎖死和看穿');
// 位置不同，同一個條件拿到不同的東西
const X = JSON.parse(await ev('(()=>{const me=WORLD.human.team,f=r=>WORLD.players.find(p=>p.team===me&&p.role===r&&!p.human)||WORLD.players.find(p=>p.team!==me&&p.role===r),o=WORLD.players.filter(p=>p.team!==me),mb=f("mb"),op=f("op"),st=f("set"),h=WORLD.human,R={};WORLD.ball.serve=false;R.rcv=[0,1].map(t=>Math.max(...WORLD.players.filter(p=>p.team===t).map(p=>p.st.rcv)));for(const p of WORLD.players){p.ft={c:{},has:{}};p.lock=p.seen=null;}const vm=WORLD.players.find(p=>p.team!==mb.team),vo=WORLD.players.find(p=>p.team!==op.team);featNote(mb,"blk",vm);R.mb1=!vm.lock;featNote(mb,"blk",vm);R.mbLock=!!vm.lock&&!vm.seen;vm.lock=null;featNote(op,"blk",vo);R.opSeen=!!vo.seen&&!vo.lock;const s=featSpike(vo);R.seenUse=s.react===-1&&!vo.seen&&WORLD.ball.seenT===WORLD.time;WORLD.ball.atk=true;WORLD.ball.blockTouch=false;R.seenDig=featRecv(h,true);for(let i=0;i<4;i++){featNote(h,"kill");featNote(op,"kill");featNote(mb,"kill");featNote(st,"kill");}R.kill=[featHas(h,"brk"),featHas(op,"edge"),featHas(mb,"press"),Object.keys(st.ft.c).length===0&&!Object.values(st.ft.has).some(Boolean)];const b=featSpike(h);R.brk=WORLD.ball.brkT===WORLD.time&&!featHas(h,"brk");R.brkBlk=featBlock(o[0]);WORLD.ball.atk=true;R.brkDig=featRecv(o[0],true);WORLD.ball.blockTouch=true;R.brkDig2=featRecv(o[0],true);WORLD.ball.blockTouch=false;const e=featSpike(op);R.edge=e.spd>1&&e.react>=0&&!featHas(op,"edge");R.eg=[edgeGuard(0),edgeGuard(1)];const vs=WORLD.players.find(p=>p.team!==mb.team&&p.role==="set");R.press=pressSet(vs);R.press2=pressSet(vs);R.pg=pressGuard({st:{set:10},sp:{acc:2}});featNote(st,"pass");R.d1=!featHas(st,"dump");featNote(st,"pass");R.d2=featHas(st,"dump")&&!featHas(st,"sky");WORLD.ball.reactT=0;featTip(st);R.dump=WORLD.ball.reactT>WORLD.time&&!featHas(st,"dump");WORLD.ball.atk=false;WORLD.ball.brkT=0;return JSON.stringify(R);})()'));
ok(X.mb1 && X.mbLock, '中間攔到球 2 次：鎖死（不是看穿）'); ok(X.opSeen, '對角攔到球 1 次：看穿（不是鎖死）'); ok(X.seenUse && X.seenDig > .15, `被看穿的人扣球：對方不用反應時間、接球品質 +${X.seenDig.toFixed(2)}`);
ok(X.kill.every(Boolean), '扣球得分：主攻→破牆、對角→死角、中間→壓迫、舉球沒有');
ok(X.brk && X.brkBlk <= -5 && X.brkDig > .15 && X.brkDig2 === 0, `破牆：攔網強度 ${X.brkBlk}；沒被攔到時接球 +${X.brkDig.toFixed(2)}，被攔網碰過就沒有`);
ok(X.edge, `死角：球速加快、對方晚起步（兩隊接球最高 ${X.rcv.join('／')}，抵銷程度 ${X.eg.map(v => v.toFixed(2)).join('／')}）`);
ok(X.press < 0 && X.press2 === 0 && X.pg > .85, `壓迫：對方舉球品質 ${X.press.toFixed(2)}，只有一次；舉球 10＋精準專精幾乎不受影響`);
ok(X.d1 && X.d2 && X.dump, '舉球員完美一傳 2 次：二次進攻（不是天花板發球），吊球時對方晚反應，用掉');
await ev('(()=>{const h=WORLD.human;h.ft.c.sky=2;h.ft.c.brk=3;h.ft.has.brk=0;h.seen={by:1,n:4};})()'); await page.waitForTimeout(600); await page.screenshot({ path: path.join(OUT, 'ft-4-role-panel.png') });
console.log(errs.length ? '頁面錯誤：\n' + [...new Set(errs)].join('\n') : '沒有頁面錯誤'); await browser.close(); S.close(); process.exit(bad || errs.length ? 1 : 0);
