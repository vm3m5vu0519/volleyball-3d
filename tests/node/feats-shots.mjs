// 場上解鎖的畫面：左上角進度、解鎖後發球選單多一個「天花板」、天花板發球真的飛很高、用掉之後選項消失。截圖 out/ui/ft-*.png
//   node build.mjs && node tests/node/feats-shots.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from '@playwright/test'; import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'ui'); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]), browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errs = []; let bad = 0;
const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) bad++; };
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }); page.on('pageerror', e => errs.push(e.message)); const ev = s => page.evaluate(s);
await page.goto(`http://127.0.0.1:${S.port}/test.html`); await page.waitForTimeout(3000);
await page.click('#mStart'); await page.waitForTimeout(3000); await page.click('#pGo'); await page.waitForFunction(() => inMatch() && WORLD.human, null, { timeout: 30000 }); await page.waitForTimeout(2500);
ok(await ev('WORLD.players.every(p=>p.ft&&!p.lock)'), '開賽：每個人都有解鎖狀態、沒有人被鎖');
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
ok(await ev('(()=>{const p=WORLD.players[0];p.lock={by:9,n:3};lockTip(p);return !p.lock;})()'), '吊球解開鎖死');
console.log(errs.length ? '頁面錯誤：\n' + [...new Set(errs)].join('\n') : '沒有頁面錯誤'); await browser.close(); S.close(); process.exit(bad || errs.length ? 1 : 0);
