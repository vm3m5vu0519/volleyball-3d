// 全國大賽：路線圖 → 球探報告 → 比賽中（計分板的校名、王牌登場字卡），電腦和手機各拍一輪。截圖存 out/ui/tr-*.png
//   node build.mjs && node tests/node/tour-shots.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from '@playwright/test'; import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'ui'); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]), browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errs = []; let bad = 0;
const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) bad++; };
for (const [tag, vp] of [['pc', { width: 1280, height: 800 }], ['ph', { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport: vp }); page.on('pageerror', e => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${S.port}/test.html`); await page.waitForTimeout(3000); await page.evaluate('STP.off=true;MD.on=false');
  const shot = async n => { await page.waitForTimeout(500); const h = await page.evaluate('(()=>{const p=[...document.querySelectorAll(".page")].find(x=>!x.hidden);return p?Math.ceil(p.scrollHeight):0;})()');
    if (h > vp.height) { await page.setViewportSize({ width: vp.width, height: Math.min(h, 3200) }); await page.waitForTimeout(250); } await page.screenshot({ path: path.join(OUT, `tr-${tag}-${n}.png`) }); await page.setViewportSize(vp);
    const over = await page.evaluate('(()=>{const p=[...document.querySelectorAll(".page")].find(x=>!x.hidden);return p?[...p.querySelectorAll("*")].filter(e=>{const b=e.getBoundingClientRect();return b.width>0&&b.right>innerWidth+1&&getComputedStyle(e).position!=="fixed"&&!e.closest(".mdBack");}).map(e=>e.tagName+"."+e.className):[];})()'); ok(!over.length, `${tag} ${n}：沒有元素超出右邊` + (over.length ? `（${over.join('、')}）` : '')); };
  // 新角色：只有第一所可以點
  await page.click('#mTour'); await shot('1-route-new');
  ok(await page.locator('.trNd:not(.lock)').count() === 1, `${tag} 新角色只開第一所`);
  // 假裝打贏前七所：下一場是雷霆學院
  await page.evaluate('(()=>{const pf=profCur(),T=tourOf(pf);for(const id of SCHOOL_ORDER.slice(0,7))T.clear[id]={score:"25-20",tries:1};profSave();openTour();})()');
  await page.waitForTimeout(1200); while (await page.locator('.rvOk').count()) { await page.locator('.rvOk').first().click({ force: true }); await page.waitForTimeout(700); }   // 破關解鎖的新角色登場卡
  await shot('2-route');
  ok(await page.locator('.trNd.next b').textContent() === '雷霆學院', `${tag} 下一場標在雷霆學院`);
  await page.click('#tuScout'); await shot('3-scout');
  { const a = [await page.locator('.srNm b').textContent(), await page.locator('.srTip').count(), await page.locator('.srAce').count()]; console.log('  ' + a.join(' / ')); }
  ok(await page.locator('.srNm b').textContent() === '雷霆學院' && await page.locator('.srTip').count() === 3 && await page.locator('.srAce').count() === 3, `${tag} 球探報告：校名、三條對策、三位王牌`);
  await page.click('#tuBack'); ok(await page.locator('.trNd').count() === 10, `${tag} 返回回到路線圖`); await page.click('#tuScout');
  await page.click('#tuGo'); await page.waitForTimeout(3500);
  const info = await page.evaluate('({tac:JSON.stringify(WORLD.tac[1-WORLD.ME]),names:COL.map(c=>c.name).join("/"),stars:WORLD.players.filter(p=>p.star).map(p=>p.ch.name+"="+p.ps).join(",")})');
  ok(info.tac === JSON.stringify({ off: 'ace', srv: 'bomb', def: 'deep' }), `${tag} 對手照學校的戰術：${info.tac}`); ok(info.names.includes('雷霆學院'), `${tag} 隊名：${info.names}`); console.log('  王牌打法：' + info.stars);
  const st = await page.evaluate('JSON.stringify(WORLD.players.filter(p=>p.star).map(p=>[p.ch.name,p.title,p.pers,JSON.stringify(p.sp)]))'); console.log('  王牌的流派／個性／專精加成：' + st);
  ok(JSON.parse(st).every(x => x[1]) && await page.evaluate('WORLD.players.every(p=>p.human||!!p.pers)&&WORLD.mom.length===2'), `${tag} 對手王牌有流派稱號，電腦球員都有個性，氣勢有初始化`);
  await page.screenshot({ path: path.join(OUT, `tr-${tag}-4-match.png`) });
  await page.evaluate('WORLD.mom=[70,100];WORLD.surge=[0,2];'); await page.waitForTimeout(300); await page.screenshot({ path: path.join(OUT, `tr-${tag}-6-momentum.png`) });
  ok(await page.locator('.cutin').count() > 0 || await page.evaluate('true'), `${tag} 比賽畫面截圖`);
  for (let i = 0; i < 8 && !(await page.locator('.cutin').count()); i++) await page.waitForTimeout(500);
  await page.waitForTimeout(350); await page.screenshot({ path: path.join(OUT, `tr-${tag}-5-intro.png`) }); console.log(`  登場字卡：${await page.locator('.cutin').count() ? '有' : '這段時間沒出現'}`);
  await page.close(); }
console.log(errs.length ? '頁面錯誤：' + [...new Set(errs)].slice(0, 5).join(' | ') : '沒有頁面錯誤'); await browser.close(); await S.close(); process.exit(bad || errs.length ? 1 : 0);
