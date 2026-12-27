// 「我的球隊」畫面，照玩家的操作順序走一遍（全部用真的點擊）：
//   主選單 → 我的球隊 → 點球場上的隊友 → 換角色、加點、選技能和特質 → 看自己 → 配點頁、技能卡頁
//   → 開始比賽 → 確認場上的隊友照設定 → 打完 → 結算有「隊友成長」→ 回球隊畫面看等級和多出來的點數 → 重新整理後還在
// 用法：node build.mjs && node tests/node/team-ui.mjs   （截圖存 out/ui/team-*.png；電腦版 1280×800、手機 390×844）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'ui'); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]), browser = await chromium.launch({ args: process.env.GPU ? ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errs = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }); page.on('pageerror', e => errs.push(e.message));
const ev = s => page.evaluate(s);
// 截圖：畫面是固定高度、內部捲動，所以先量內容多高，把視窗拉到那麼高再拍（才看得到整頁），拍完拉回來
const shot = async (n, full = true) => { await page.waitForTimeout(350); const vp = page.viewportSize();
  if (full) { const h = await ev('(()=>{const p=[...document.querySelectorAll(".page")].find(x=>!x.hidden);return p?Math.ceil(p.scrollHeight):0;})()'); if (h > vp.height) { await page.setViewportSize({ width: vp.width, height: Math.min(h, 4000) }); await page.waitForTimeout(250); } }
  await page.screenshot({ path: path.join(OUT, n + '.png') }); await page.setViewportSize(vp); console.log('截圖 ' + n); };
// 展開收起來的那一列（2026-12-25：隊友面板從 7 個分頁收成 3 個，次要的收在可展開的列裡）
const acc = async k => { const b = page.locator(`.mtP [data-acc=${k}]`); if (await b.count() && await b.getAttribute('aria-expanded') !== 'true') await b.click(); };
let bad = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad++; };
// 版面檢查：有沒有東西超出畫面右邊（橫向捲動）、球場上的球員卡有沒有互相蓋到
const layout = async tag => { const r = await ev(`(()=>{const p=[...document.querySelectorAll(".page")].find(x=>!x.hidden),W=innerWidth,over=[...p.querySelectorAll("*")].filter(e=>{if(e.closest(".mdBack"))return false;/* 模式主題的底紋和浮水印字是裝飾，本來就會超出再被裁掉 */const b=e.getBoundingClientRect();return b.width>0&&b.right>W+1;}).length;
    const T=[...p.querySelectorAll(".ctTk")].map(e=>e.getBoundingClientRect());let hit=0;for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length;j++)if(T[i].left<T[j].right&&T[j].left<T[i].right&&T[i].top<T[j].bottom&&T[j].top<T[i].bottom)hit++;
    return{over,hit,sw:p.scrollWidth>p.clientWidth+1};})()`); ok(!r.over && !r.sw, tag + '：沒有東西超出畫面右邊' + (r.over ? `（${r.over} 個元素超出）` : '')); ok(!r.hit, tag + '：球場上的球員卡沒有互相蓋到'); };

await page.goto(`http://127.0.0.1:${S.port}/test.html`); await page.waitForTimeout(2500); await ev('window.__manual=true');   // 選單裡不用畫背景 3D（畫一格要很久），要上場再打開
await shot('team-0-menu', false);
await page.click('#mTree'); await page.click('#crTeam');   /* 2026-12-07：主選單「生涯」先到生涯頁，再從右上角進我的球隊 */
ok(await page.isVisible('#pgMe') && !(await page.isVisible('#pgTeam')), '進來先看到「能力」分頁');
await page.click('#trTabs [data-pg=team]'); ok(await page.isVisible('#pgTeam .ct') && !(await page.isVisible('#pgMe')), '點「隊友」看到球場');
ok(await page.locator('.ctTk').count() === 4, '球場上有四個位置');
ok(await page.locator('.ctTk .ctMe').count() === 1, '其中一個標「你」');
await shot('team-1-first'); await layout('電腦版隊伍頁');
// 點舉球手：換角色、加點
await page.click('.ctTk[data-mtsel=set]');
ok((await page.textContent('.mtP .pcH')).includes('舉球員'), '點舉球員，右邊換成舉球員的面板');
await page.click('[data-mtab=ch]'); await page.click('[data-mtch=set][data-v=s3]'); ok(await ev('prep.chars.set') === 's3', '換角色：舉球三');
await page.click('[data-mtab=st]'); for (let i = 0; i < 3; i++) await page.click('[data-mt=set][data-k=rcv][data-d="1"]'); await page.click('[data-mtab=st]'); await page.click('[data-mt=set][data-k=blk][data-d="1"]');
ok(await ev('profCur().mates.set.al.rcv===3&&profCur().mates.set.al.blk===1') && (await page.click('[data-mtab=st]'), true) && await page.isDisabled('[data-mt=set][data-k=pow][data-d="1"]'), '加 4 點（接球 +3、攔網 +1），用完不能再加');
ok((await page.click('[data-mtab=st]'), true) && await page.isDisabled('[data-mt=set][data-k=rcv][data-d="1"]'), '單項加到 +3 就不能再加');
// 點左攻以外的攻手（玩家預設打左攻）：選主動技能、王牌特質
await page.click('.ctTk[data-mtsel=op]'); await page.click('[data-mtab=sk]'); await acc('act');
const MA = JSON.parse(await ev('(()=>{const s=SKC[mateId("op")].filter(s=>s.act&&!s.noAI)[0];return JSON.stringify({id:s.id,name:s.name,n:SKC[mateId("op")].filter(s=>s.act&&!s.noAI).length});})()'));   // 右攻自己的第 1 招主動
ok(await page.getAttribute('[data-mtact=op][data-v=""]', 'aria-pressed') === 'true' && await page.locator('[data-mtact=op]').count() === MA.n + 1, `隊友主動技能：預設「每場自己挑」，另外只列他自己的 ${MA.n} 招`);
await page.click(`[data-mtact=op][data-v="${MA.id}"]`); await acc('tr'); await page.click('[data-mttr=op][data-v=sniper]');
ok(await ev(`profCur().mates.op.act==="${MA.id}"&&profCur().mates.op.tr==="sniper"`), `右攻：帶「${MA.name}」、王牌特質狙擊手`);
ok((await page.textContent('.mtP [data-acc=act]')).includes(MA.name), '選了技能，收起來的那一列也寫得出現在帶什麼');
await shot('team-2-mate');
// 點自己
await page.click('.ctTk[data-mtsel=oh]'); ok((await page.textContent('.mtP')).includes('你自己操控'), '點自己：面板說明這是自己');
await shot('team-3-self', false);
await page.click('.mtP [data-pg=me]'); ok(await page.isVisible('#pgMe') && !(await page.isVisible('#pgTeam')), '按「改配點」跳到「我的角色」分頁');
await page.click('[data-al=set][data-d="-1"]'); await page.click('[data-al=pow][data-d="1"]'); ok(await ev('profCur().alloc.pow===4&&profCur().alloc.set===2'), '配點：舉球 −1、力量 +1');
await shot('team-4-me'); await layout('電腦版我的角色頁');
await page.click('#trTabs [data-pg=cards]'); ok(await page.isVisible('#pgCards .loCards'), '技能卡分頁');
await shot('team-5-cards'); await layout('電腦版技能卡頁');
// 換位置：改成我打中間，再換回來
await page.click('#trTabs [data-pg=team]'); await page.click('.ctTk[data-mtsel=mb]'); await page.click('[data-mtab=ch]'); await page.click('[data-mtrole=mb]');
ok(await ev('prep.role') === 'mb' && (await page.textContent('.ctTk[data-mtsel=mb]')).includes('你'), '改成我來打中間：球場上的「你」跟著換');
await page.click('.ctTk[data-mtsel=oh]'); await page.click('[data-mtab=ch]'); await page.click('[data-mtrole=oh]'); ok(await ev('prep.role') === 'oh', '換回左攻');
// 重新整理：都還在
await page.reload(); await page.waitForTimeout(2500);
ok(await ev(`prep.chars.set==="s3"&&profCur().mates.set.al.rcv===3&&profCur().mates.op.act==="${MA.id}"&&profCur().mates.op.tr==="sniper"&&!PROF.saveErr`), '重新整理後隊友設定都還在');
// 上場
await page.click('#mStart'); await page.waitForTimeout(3000); await shot('team-6-prep', false);
await page.click('#pGo'); await page.waitForFunction(() => inMatch() && WORLD.human, null, { timeout: 30000 }); await page.waitForTimeout(1500);
const M = await ev('JSON.stringify(WORLD.players.filter(p=>p.team===ME&&!p.human).map(p=>({r:p.role,n:p.name,st:p.st,eq:p.eq,lv:p.mateLv})))'); console.log('  場上的隊友：' + M);
ok(await ev(`(()=>{const s=WORLD.players.find(p=>p.team===ME&&p.role==="set"),o=WORLD.players.find(p=>p.team===ME&&p.role==="op");return s.ch.id==="s3"&&s.st.rcv===8&&s.st.blk===5&&o.eq==="${MA.id}"&&o.mateTr==="sniper";})()`), `場上：舉球手是舉球三、接球 5+3、攔網 4+1；右攻帶「${MA.name}」`);
// 打完一場（讓電腦代打，把比數推到賽末點）
await ev('human.human=false;score[ME]=winPts()-2;score[1-ME]=0;TUNE.speed=1');
// 直接一格一格推進模擬（不畫 3D）：機器忙的時候照真實時間打要好幾分鐘
await ev('window.__manual=true'); for (let k = 0; k < 400; k++) { if (await ev('(()=>{for(let i=0;i<300&&state!=="over";i++){snap();update(STEP);}return state==="over";})()')) break; } await ev('window.__manual=false');
ok(await ev('state==="over"'), '比賽打完');
await shot('team-7-result', false); const RG = await ev('document.getElementById("resG").textContent'); console.log('  結算：' + RG);
ok(RG.includes('隊友成長'), '結算畫面有「隊友成長」');
const MT = await ev('JSON.stringify(profCur().mates)'); console.log('  隊友資料：' + MT);
ok(await ev('["mb","op","set"].every(r=>profCur().mates[r].xp>0||profCur().mates[r].lv>0)&&!profCur().mates.oh.xp&&!profCur().mates.oh.lv'), '三位隊友都拿到經驗；自己打的位置（左攻）沒有');
// 直接給經驗到升級，看畫面有沒有提示多出來的點數
await ev('profMates(profCur(),[{r:"set",ms:{ast:30}},{r:"set",ms:{}}],true);profMates(profCur(),[{r:"set",ms:{ast:30}}],true)');
ok(await ev('profCur().mates.set.lv>=2&&mateLeft(profCur(),"set")===profCur().mates.set.lv'), '隊友升級：等級 ' + await ev('profCur().mates.set.lv') + '，多出同樣數量的點可以配');
await page.reload(); await page.waitForTimeout(2500); await ev('window.__manual=true'); await page.click('#mTree'); await page.click('#crTeam'); await page.click('#trTabs [data-pg=team]');
ok((await page.textContent('#trTabs')).includes('可加點') && /剩 \d+ 點/.test(await page.textContent('.ctTk[data-mtsel=set]')), '回到球隊畫面：分頁和球員卡都提示有點數沒配');
await page.click('.ctTk[data-mtsel=set]'); await page.click('[data-mtab=st]'); await page.click('[data-mt=set][data-k=spd][data-d="1"]'); ok(await ev('profCur().mates.set.al.spd===1'), '多出來的點可以加');
await shot('team-8-leveled');
// 手機直向
await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(400);
await shot('team-9-phone'); await layout('手機隊伍頁');
await page.click('#trTabs [data-pg=me]'); await shot('team-10-phone-me'); await layout('手機我的角色頁');
console.log(errs.length ? '頁面錯誤：\n  ' + [...new Set(errs)].slice(0, 8).join('\n  ') : '沒有頁面錯誤'); console.log(bad ? `有 ${bad} 項沒過` : '全部通過');
await browser.close(); await S.close(); process.exit(bad || errs.length ? 1 : 0);
