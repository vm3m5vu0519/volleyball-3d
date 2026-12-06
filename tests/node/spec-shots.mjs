// 專精：在「我的球隊」練細項（自己和隊友）→ 進比賽確認加成、稱號、招牌特效真的套上 → 結算拿到專精點。截圖存 out/ui/sp-*.png
//   node build.mjs && node tests/node/spec-shots.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from '@playwright/test'; import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'ui'); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]), browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errs = []; let bad = 0;
const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) bad++; };
for (const [tag, vp] of [['pc', { width: 1280, height: 800 }], ['ph', { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport: vp }); page.on('pageerror', e => errs.push(e.message)); const ev = s => page.evaluate(s);
  await page.goto(`http://127.0.0.1:${S.port}/test.html`); await page.waitForTimeout(3000);
  const shot = async n => { await page.waitForTimeout(400); const h = await ev('(()=>{const p=[...document.querySelectorAll(".page")].find(x=>!x.hidden);return p?Math.ceil(p.scrollHeight):0;})()');
    if (h > vp.height) { await page.setViewportSize({ width: vp.width, height: Math.min(h, 3600) }); await page.waitForTimeout(250); } await page.screenshot({ path: path.join(OUT, `sp-${tag}-${n}.png`) }); await page.setViewportSize(vp);
    const over = await ev('(()=>{const p=[...document.querySelectorAll(".page")].find(x=>!x.hidden);return p?[...p.querySelectorAll("*")].filter(e=>{const b=e.getBoundingClientRect();return b.width>0&&b.right>innerWidth+1&&getComputedStyle(e).position!=="fixed";}).length:0;})()'); ok(!over, `${tag} ${n}：沒有元素超出右邊` + (over ? `（${over} 個）` : '')); };
  ok(await ev('profCur().spp===8&&profCur().mates.mb.spp===8'), `${tag} 新角色：自己和隊友各有 8 點專精點`);
  await page.click('#mTree'); await page.click('#crTeam');   /* 2026-12-07：主選單「生涯」先到生涯頁，再從右上角進我的球隊 */ await page.click('#trTabs [data-pg=me]'); await shot('1-me-new');
  // 8 點：扣殺 0→5 要 5 點，5→6 要 2 點，剩 1 點；再按就不夠
  for (let i = 0; i < 6; i++) await page.click('[data-sp=me][data-k=spk][data-d="1"]');
  ok(await ev('profCur().sp.spk===6&&profCur().spp===1'), `${tag} 練扣殺到 6 級，剩 1 點`); ok(await page.isDisabled('[data-sp=me][data-k=spk][data-d="1"]'), `${tag} 點數不夠時不能按`);
  ok((await page.textContent('.spT b')).includes('重砲手'), `${tag} 稱號：${await page.textContent('.spT b')}`);
  await page.click('[data-sp=me][data-k=spk][data-d="-1"]'); ok(await ev('profCur().sp.spk===5&&profCur().spp===3'), `${tag} 退一級拿回 2 點`);
  await page.click('[data-spreset=me]'); ok(await ev('spSum(profCur().sp)===0&&profCur().spp===8'), `${tag} 全部重配拿回 8 點`);
  // 給多一點來看「練很高」的樣子：扣殺 12、彈跳 8、破牆 4
  await ev('(()=>{const pf=profCur();pf.spp=60;pf.mates.mb.spp=30;profSave();})()'); await page.click('#trTabs [data-pg=team]'); await page.click('#trTabs [data-pg=me]');
  for (const [k, n] of [['spk', 12], ['vert', 8], ['pen', 4]]) for (let i = 0; i < n; i++) await page.click(`[data-sp=me][data-k=${k}][data-d="1"]`);
  console.log('  我：' + await ev('JSON.stringify(profCur().sp)') + ' 稱號 ' + await page.textContent('.spT b') + ' 剩 ' + await ev('profCur().spp')); await shot('2-me-built');
  await page.click('#trTabs [data-pg=team]'); await page.click('.ctTk[data-mtsel=mb]'); await page.click('[data-mtab=sp]');
  for (const [k, n] of [['wall', 9], ['stuff', 5]]) for (let i = 0; i < n; i++) await page.click(`[data-sp=mb][data-k=${k}][data-d="1"]`);
  ok(await ev('profCur().mates.mb.sp.wall===9'), `${tag} 隊友練攔網面積到 9 級`); await shot('3-mate');
  // 進比賽
  await ev('toMenu("vMenu")'); await page.click('#mStart'); await page.waitForTimeout(3000); await page.click('#pGo'); await page.waitForFunction(() => inMatch() && WORLD.human, null, { timeout: 30000 }); await page.waitForTimeout(2500);
  const H = JSON.parse(await ev('(()=>{const h=WORLD.human,m=WORLD.players.find(p=>p.team===WORLD.ME&&p.role==="mb"&&p!==h),o=WORLD.players.find(p=>p.team!==WORLD.ME);const b=Object.assign({},h,{sp:null});return JSON.stringify({title:h.title,col:h.tcol,sig:h.sig,spd:[spikeSpeedBase(b),spikeSpeedBase(h)],jump:[jumpHeight(h.st),h.jumpH],mate:m&&{title:m.title,w:[blockHalfWidth(Object.assign({},m,{sp:null})),blockHalfWidth(m)]},opp:o.title||""})})()'));
  console.log('  場上：' + JSON.stringify(H));
  ok(H.title.includes('重砲手') && H.sig.spk === 1 && H.sig.vert === 1, `${tag} 場上的我：稱號「${H.title}」、扣殺和彈跳有招牌`);
  ok(H.spd[1] > H.spd[0] + 2 && H.jump[1] > H.jump[0] + .05, `${tag} 扣球球速基礎 ${H.spd[0].toFixed(1)} → ${H.spd[1].toFixed(1)}、起跳高度 ${H.jump[0].toFixed(2)} → ${H.jump[1].toFixed(2)}`);
  ok(H.mate && H.mate.title.includes('高牆') && H.mate.w[1] > H.mate.w[0], `${tag} 隊友：稱號「${H.mate && H.mate.title}」、攔網半寬 ${H.mate && H.mate.w.map(x => x.toFixed(2)).join(' → ')}`);
  ok(H.opp === '', `${tag} 對手沒有專精`);
  await page.screenshot({ path: path.join(OUT, `sp-${tag}-4-serve.png`) });
  ok(await ev('(()=>{const B={};const r=sigFx(WORLD.human,"spk",B);return r&&B.trailC==="#ff5a3c"&&!(WORLD.human.pop&&WORLD.human.pop.sig);})()'), `${tag} 招牌特效：尾跡變色、頭上不喊招`);
  await page.waitForTimeout(250); await page.screenshot({ path: path.join(OUT, `sp-${tag}-5-cry.png`) });
  const before = await ev('profCur().spp'); const R = JSON.parse(await ev('JSON.stringify(settleProf(true))'));
  ok(R.sp === 3 && await ev('profCur().spp') === before + 3 && await ev('profCur().mates.mb.spp>0'), `${tag} 贏球結算：專精點 +${R.sp}`);
  await page.close(); }
console.log(errs.length ? '頁面錯誤：' + [...new Set(errs)].slice(0, 5).join(' | ') : '沒有頁面錯誤'); await browser.close(); await S.close(); process.exit(bad || errs.length ? 1 : 0);
