// 個人特效：編輯器選風格、顏色、強度會存檔 → 預覽每種風格的連續畫格拼成一張 out/ui/fx-sheet.png → 進比賽確認套到球員身上、在場上放出來（out/ui/fx-*.png）
//   node build.mjs && node tests/node/fx-shots.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from '@playwright/test'; import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'ui'); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]), browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errs = []; let bad = 0;
const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) bad++; };
const IDS = ['slash', 'flame', 'frost', 'bolt', 'wind', 'star', 'void'];
for (const [tag, vp] of [['pc', { width: 1280, height: 800 }], ['ph', { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport: vp }); page.on('pageerror', e => errs.push(e.message)); const ev = s => page.evaluate(s);
  await page.goto(`http://127.0.0.1:${S.port}/test.html`); await page.waitForTimeout(3000);
  await page.click('#mTree'); await page.click('#crTeam');   /* 2026-12-07：主選單「生涯」先到生涯頁，再從右上角進我的球隊 */ await page.click('#trTabs [data-pg=look]'); await page.waitForSelector('#pfFx canvas[data-fxlive]');
  ok(await ev('!fxOn(profCur().fx)'), `${tag} 新角色：沒選特效（用原本的）`);
  await page.click('#pfFx [data-fxall][data-v=star]'); ok(await ev('(f=>f.spk==="star"&&f.trail==="star"&&f.land==="star"&&f.c1==="#ffd23f")(profCur().fx)'), `${tag} 整套風格「星辰」：三段和顏色一起換`);
  await page.click('#pfFx [data-acc=part]'); await page.click('#pfFx [data-fx][data-part=land][data-v=frost]'); ok(await ev('profCur().fx.land==="frost"&&profCur().fx.spk==="star"'), `${tag} 只換落地成「冰晶」`);
  await ev('(()=>{const c=document.querySelector("#pfFx [data-k=c1]");c.value="#00ffaa";c.dispatchEvent(new Event("input",{bubbles:true}));const a=document.querySelector("#pfFx [data-k=amt]");a.value="140";a.dispatchEvent(new Event("input",{bubbles:true}));})()');
  ok(await ev('profCur().fx.c1==="#00ffaa"&&profCur().fx.amt===1.4'), `${tag} 主色和強度：改了就存`);
  await page.evaluate(() => document.querySelector('#pfFx').scrollIntoView()); await page.waitForTimeout(900); await page.screenshot({ path: path.join(OUT, `fx-${tag}-1-editor.png`) });
  const over = await ev('(()=>{const p=[...document.querySelectorAll(".page")].find(x=>!x.hidden);return[...p.querySelectorAll("*")].filter(e=>{if(e.closest(".mdBack"))return false;const b=e.getBoundingClientRect();return b.width>0&&b.right>innerWidth+1&&getComputedStyle(e).position!=="fixed";}).length;})()'); ok(!over, `${tag} 編輯器：沒有元素超出右邊`);
  if (tag === 'pc') { // 每種風格 8 格（擊中、飛行、落地各幾格）拼成一張
    const url = await page.evaluate(async IDS => { const W = 280, H = 150, N = 8, sh = document.createElement('canvas'); sh.width = W * N; sh.height = H * IDS.length; const g = sh.getContext('2d');
      for (let r = 0; r < IDS.length; r++) { document.querySelector(`#pfFx [data-fxall][data-v=${IDS[r]}]`).click(); await new Promise(f => setTimeout(f, 2300)); const cv = document.querySelector('#pfFx canvas');
        let c = 0, last = -1; await new Promise(done => { const t0 = performance.now(); const tick = () => { const t = (performance.now() - t0) / 1000, i = Math.floor(t / .13); if (i !== last && c < N) { last = i; g.drawImage(cv, c * W, r * H, W, H); c++; } if (c >= N) done(); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); }); }
      return sh.toDataURL('image/png'); }, IDS);
    fs.writeFileSync(path.join(OUT, 'fx-sheet.png'), Buffer.from(url.split(',')[1], 'base64')); }
  // 隊友的特效分頁
  await page.click('#trTabs [data-pg=team]'); await page.click('.ctTk[data-mtsel=mb]'); await page.click('[data-mtab=ch]'); await page.click('.mtP [data-acc=fx]'); await page.click('.mtSec [data-fxall][data-v=bolt]');
  ok(await ev('profCur().mates.mb.fx.spk==="bolt"'), `${tag} 隊友（攔中）選「雷電」`); await page.waitForTimeout(700); await page.screenshot({ path: path.join(OUT, `fx-${tag}-2-mate.png`) });
  // 進比賽：套到球員身上，在場上放出來
  await ev('toMenu("vMenu")'); await page.click('#mStart'); await page.waitForTimeout(3000); await page.click('#pGo'); await page.waitForFunction(() => inMatch() && WORLD.human, null, { timeout: 30000 }); await page.waitForTimeout(2500);
  ok(await ev('WORLD.human.fx&&WORLD.human.fx.land===profCur().fx.land&&WORLD.human.fx.c1===profCur().fx.c1'), `${tag} 場上的我：帶著自己選的特效`);
  ok(await ev('(m=>m&&m.fx&&m.fx.spk==="bolt")(WORLD.players.find(p=>p.team===WORLD.ME&&p.role==="mb"&&!p.human))'), `${tag} 場上的隊友：帶著「雷電」`);
  if (tag === 'pc') for (const id of IDS) { const n0 = await ev('FX2.live.length');
    await ev(`(()=>{const h=WORLD.human,s=FXSM.${id};h.fx=normFx({spk:"${id}",trail:"${id}",land:"${id}",c1:s.c1,c2:s.c2});const b=WORLD.ball;b.x=h.x+.4*Math.sign(-h.x||1);b.y=2.9;b.z=h.z;HOOKS.hitFx(h,"spike",.9);b.atk=true;b.attacker=h;HOOKS.landFx(h.x*.4,h.z+1.5,18,true);})()`);
    const n1 = await ev('FX2.live.length'); ok(n1 > n0 + 8, `場上放出「${id}」：多了 ${n1 - n0} 片`); await page.waitForTimeout(120); await page.screenshot({ path: path.join(OUT, `fx-game-${id}.png`) }); await page.waitForTimeout(1300); }
  await page.close(); }
console.log(errs.length ? '頁面錯誤：\n' + [...new Set(errs)].join('\n') : '沒有頁面錯誤'); await browser.close(); S.close(); process.exit(bad || errs.length ? 1 : 0);
