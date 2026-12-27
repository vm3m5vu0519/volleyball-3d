// 自訂角色：慣用手、配點、卡片熟練度、隊友編成、存檔（重新整理後還在）
// 用法：node build.mjs && node tests/node/custom-char.mjs   （截圖存 out/ui/cc-*.png）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'ui'); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]), browser = await chromium.launch({ args: process.env.GPU ? ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errs = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }); page.on('pageerror', e => errs.push(e.message));
const acc = async k => { const b = page.locator(`.mtP [data-acc=${k}]`); if (await b.count() && await b.getAttribute('aria-expanded') !== 'true') await b.click(); };   // 展開收起來的那一列
const ev = s => page.evaluate(s), shot = async n => { await page.waitForTimeout(350); await page.screenshot({ path: path.join(OUT, n + '.png'), fullPage: true }); console.log('截圖 ' + n); };
let bad = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad++; };
await page.goto(`http://127.0.0.1:${S.port}/test.html`); await page.waitForTimeout(2500); await ev('window.__manual=true');   // 選單裡不用畫背景 3D（畫一格要很久），要上場再打開
await page.click('#mTree'); await page.click('#crTeam');   /* 2026-12-07：主選單「生涯」先到生涯頁，再從右上角進我的球隊 */ await page.click('#trTabs [data-pg=me]');
ok(await ev('profCur().alloc.pow===3&&allocLeft(profCur())===0'), '新角色：每項配 3 點、剩 0 點');
// 配點：舉球 −3、攔網 −2 → 力量 +3、彈跳 +2
for (let i = 0; i < 3; i++) await page.click('[data-al=set][data-d="-1"]'); for (let i = 0; i < 2; i++) await page.click('[data-al=blk][data-d="-1"]');
for (let i = 0; i < 3; i++) await page.click('[data-al=pow][data-d="1"]'); for (let i = 0; i < 2; i++) await page.click('[data-al=jmp][data-d="1"]');
ok(await ev('JSON.stringify(profStats(profCur()))') === JSON.stringify({ pow: 9, jmp: 8, spd: 6, rcv: 6, set: 3, blk: 4 }), '配點後的能力：' + await ev('JSON.stringify(profStats(profCur()))'));
ok(await page.isDisabled('[data-al=pow][data-d="1"]'), '加到上限（+6）或沒點數時「＋」不能按');
await page.click('#trTabs [data-pg=look]'); await page.click('[data-hand=L]'); ok(await ev('profCur().hand') === 'L', '慣用手改成左手');
// 第 2 張主動卡：從這位角色自己的 49 招挑一招還沒帶、一格能量、會留在身上的（a 是 1 或 2），換掉第 2 格
const lo0 = JSON.parse(await ev('JSON.stringify(profLo(profCur()))')), A2 = JSON.parse(await ev('(()=>{const l=profLo(profCur()),s=SKC[profCh(profCur())].find(s=>s.act&&s.a!==3&&!s.c&&s.id!==l.act&&s.id!==l.act2);return JSON.stringify({id:s.id,name:s.name});})()'));
ok(!!lo0.act2 && lo0.pas.length === 4, '新角色一開始就帶滿 2 張主動、4 張被動（自己的預設組合）');
await page.click('#trTabs [data-pg=cards]'); await page.click('#trTree [data-lotab=act]'); await page.click(`#trTree [data-sk="${A2.id}"]`); await page.click(`#trInfo [data-loswap="${lo0.act2}"]`);
ok(await ev('profCur().sets[profCur().set].act2') === A2.id, `第 2 張主動卡換成「${A2.name}」（${A2.id}）`);
// 隊友：舉球員 速度 +3、接球 +1；左攻帶他自己的第 2 張主動＋狙擊手
await page.click('#trTabs [data-pg=team]'); await page.click('.ctTk[data-mtsel=set]');
await page.click('[data-mtab=st]'); for (let i = 0; i < 3; i++) await page.click('[data-mt=set][data-k=spd][data-d="1"]'); await page.click('[data-mtab=st]'); await page.click('[data-mt=set][data-k=rcv][data-d="1"]');
ok((await page.click('[data-mtab=st]'), true) && await page.isDisabled(`[data-mt=set][data-k=pow][data-d="1"]`), `隊友 4 點用完不能再加`);
await page.click('.ctTk[data-mtsel=op]'); await page.click('[data-mtab=ch]'); await page.click('[data-mtrole=op]'); await page.click('.ctTk[data-mtsel=oh]'); await page.click('[data-mtab=sk]'); await acc('act');
const MA = JSON.parse(await ev('(()=>{const s=SKC[mateId("oh")].filter(s=>s.act&&!s.noAI)[1];return JSON.stringify({id:s.id,name:s.name});})()'));
ok(await page.getAttribute('[data-mtact=oh][data-v=""]', 'aria-pressed') === 'true', '隊友的主動技能預設是「每場自己挑」');
await page.click(`[data-mtact=oh][data-v="${MA.id}"]`); await acc('tr'); await page.click('[data-mttr=oh][data-v=sniper]');
await shot('cc-1-profile');
// 重新整理：資料還在
await page.reload(); await page.waitForTimeout(2500);
ok(await ev(`profCur().hand==="L"&&profCur().alloc.pow===6&&profCur().mates.set.al.spd===3&&profCur().mates.oh.act==="${MA.id}"&&profCur().mates.oh.tr==="sniper"&&profLo(profCur()).act2==="${A2.id}"&&!PROF.saveErr`), '重新整理後配點、慣用手、隊友編成都還在');
// 備份 → 清掉 → 還原
const bk = await ev('profExport()'); await ev('profCur().alloc={pow:0,jmp:0,spd:0,rcv:0,set:0,blk:0};profSave()');
ok(await page.evaluate(t => profImport(t) && profCur().alloc.pow === 6, bk), '備份檔可以還原');
ok(await ev('profImport("{}")') === false, '不是備份的檔案不會蓋掉資料');
// 上場（玩家打左攻以外的位置，才看得到左攻隊友的設定）
await ev('prep.role="op";savePrep()'); await page.click('#mStart'); await page.waitForTimeout(3000); await page.click('#pGo'); await page.waitForFunction(() => inMatch() && WORLD.human, null, { timeout: 30000 }); await page.waitForTimeout(1500);
const H = await ev('JSON.stringify({st:human.st,tr:human.traits,eq:human.eq,eq2:human.eq2,lefty:human.lefty,ace:human.ace})'); console.log('  場上的我：' + H);
ok(await ev(`human.st.pow===9+(human.ace?2:0)&&human.lefty&&human.traits.includes("lefty")&&human.eq==="${lo0.act}"&&human.eq2==="${A2.id}"`), '場上：能力照配點、左撇子、帶兩張主動卡');
const M = await ev('JSON.stringify(WORLD.players.filter(p=>p.team===ME&&!p.human).map(p=>({r:p.role,st:p.st,eq:p.eq,ace:!!p.ace,tr:p.traits||[]})))'); console.log('  隊友：' + M);
ok(await ev(`(()=>{const s=WORLD.players.find(p=>p.team===ME&&p.role==="set"),o=WORLD.players.find(p=>p.team===ME&&p.role==="oh");return s.mateAct===""&&s.eq.startsWith(s.ch.id+"-")&&o.eq==="${MA.id}"&&o.mateTr==="sniper"&&(!o.ace||o.traits.includes("sniper"));})()`), `隊友：左攻帶「${MA.name}」，當上王牌才帶狙擊手；舉球員自己從自己的招裡挑`);
// 技能能量存三格、連開兩張
await ev('human.sk=300'); await page.waitForTimeout(400); await shot('cc-2-hud');
ok(await ev(`(()=>{const a=TS[human.eq],b=TS[human.eq2],n=300-skCost(a)-skCost(b);return skActivate(human)===true&&skActivate(human,1)===true&&(a.a===3||human.sk===n&&skHas(human,a.id)&&skActivate(human)==="on")&&skHas(human,"${A2.id}")&&skActivate(human,1)==="on";})()`), '量表存 3 格，兩張主動卡可以同時發動，重複按會說已經發動');
// 打完一場：卡片熟練度
await ev('human.human=false;score[ME]=winPts()-1;score[1-ME]=0;TUNE.speed=1');
await ev('window.__manual=true'); for (let k = 0; k < 400; k++) { if (await ev('(()=>{for(let i=0;i<300&&state!=="over";i++){snap();update(STEP);}return state==="over";})()')) break; } await ev('window.__manual=false');   // 直接一格一格推進，不等真實時間
await shot('cc-3-result'); console.log('  結算：' + await ev('document.getElementById("resG").textContent'));
const C = await ev('JSON.stringify(profCur().cards)'); console.log('  卡片使用點數：' + C);
ok(await ev('(()=>{const c=profCur().cards,lo=profLo(profCur());return c[lo.act]>=3&&c[lo.act2]>=3&&lo.pas.every(id=>c[id]>=1);})()'), '賽後：帶上場的卡都有累積，發動過的主動卡多加');
await page.reload(); await page.waitForTimeout(2000); ok(await page.evaluate(c => { const a = JSON.parse(c), b = profCur().cards; return Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => a[k] === b[k]); }, C), '卡片熟練度重新整理後還在');
await page.click('#mTree'); await page.click('#crTeam');   /* 2026-12-07：主選單「生涯」先到生涯頁，再從右上角進我的球隊 */ await shot('cc-4-after');
console.log(errs.length ? '頁面錯誤：\n  ' + [...new Set(errs)].slice(0, 8).join('\n  ') : '沒有頁面錯誤'); console.log(bad ? `有 ${bad} 項沒過` : '全部通過');
await browser.close(); await S.close(); process.exit(bad || errs.length ? 1 : 0);
