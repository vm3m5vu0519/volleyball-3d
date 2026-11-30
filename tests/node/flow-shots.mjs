// 選擇流程的畫面：主選單、出賽頁、展示台（自己／隊友／換外觀）、開賽的對手陣容。截圖 out/ui/fl-*.png（pc＝桌機、ph＝手機）
//   node build.mjs && node tests/node/flow-shots.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from '@playwright/test'; import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'ui'); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]), browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errs = []; let bad = 0;
const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) bad++; };
for (const [tag, vp] of [['pc', { width: 1280, height: 800 }], ['ph', { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport: vp, hasTouch: tag === 'ph', isMobile: tag === 'ph' }); page.on('pageerror', e => errs.push(e.message)); const ev = s => page.evaluate(s);
  const shot = async n => { await page.waitForTimeout(700); await page.screenshot({ path: path.join(OUT, `fl-${tag}-${n}.png`) }); };
  await page.goto(`http://127.0.0.1:${S.port}/test.html`); await page.waitForTimeout(3000);
  await page.waitForFunction(() => Object.values(SKINS).filter(s => s.gltf).length >= 8, null, { timeout: 60000 }).catch(() => {});
  await shot('1-menu');
  await page.click('#mStage'); await page.waitForTimeout(2500); await shot('2-stage-me');
  ok(await ev('!$("vStage").hidden&&$("sHold").contains($("pView"))&&$("sWho").children.length===4'), tag + ' 展示台：舞台和四個人');
  const before = await ev('profCur().skin||""'); await page.click('#sNext'); await page.waitForTimeout(1800);
  const after = await ev('profCur().skin||""'); ok(before !== after && after, `${tag} 換外觀：自己的外觀存進角色檔案（${after}）`); await shot('3-stage-skin');
  await page.click('#sWho .slot[data-v=mb]'); await page.waitForTimeout(1500);
  const c0 = await ev('prep.chars.mb'); await page.click('#sType .stTy:not([aria-pressed=true])'); await page.waitForTimeout(600); ok(c0 !== await ev('prep.chars.mb'), tag + ' 隊友：換類型');
  await page.click('#sNext'); await page.waitForTimeout(1800); ok(await ev('!!prep.skinPin.mb&&!!SKINS[prep.skins.mb]'), tag + ' 隊友：換外觀存進隊伍設定'); await shot('4-stage-mate');
  await page.click('#sActs .tb[data-k=st]'); await page.waitForTimeout(600); ok(await ev('!$("vTree").hidden&&TV.mate==="mb"'), tag + ' 展示台 → 培養這位隊友'); await page.click('#trBack'); await page.waitForTimeout(400);
  ok(await ev('!$("vStage").hidden'), tag + ' 返回展示台');
  await page.click('#sPlay'); await page.waitForTimeout(1500); ok(await ev('!$("vPrep").hidden&&$("pHold").contains($("pView"))'), tag + ' 出賽頁：舞台搬過來'); await shot('5-prep');
  await page.click('#pGo'); await page.waitForFunction(() => inMatch() && WORLD.human, null, { timeout: 30000 }); await page.waitForTimeout(1200);
  const O = JSON.parse(await ev('JSON.stringify({on:$("oppIntro").classList.contains("on"),n:$("oppIntro").querySelectorAll(".oiC").length,look:WORLD.look,sk:WORLD.players.filter(p=>p.team!==WORLD.ME).map(p=>(skinOf(p)||{}).id),mine:WORLD.players.filter(p=>p.team===WORLD.ME).map(p=>(skinOf(p)||{}).id),sum:WORLD.players.filter(p=>p.team!==WORLD.ME&&!p.ace).map(p=>Object.values(p.st).reduce((a,b)=>a+b,0)-Object.values(p.ch.st).reduce((a,b)=>a+b,0))})'));
  ok(O.on && O.n === 4, tag + ' 開賽：顯示對手陣容'); ok(new Set(O.sk).size === 4 && !O.sk.some(x => O.mine.includes(x)), `${tag} 對手外觀隨機、四個人不重複、不跟我方撞（${O.sk.join('、')}）`);
  await shot('6-match');
  // 再開一場：外觀和能力要換
  const st1 = await ev('JSON.stringify(WORLD.players.filter(p=>p.team!==WORLD.ME).map(p=>[p.ch.id,p.st]))'); await ev('newGame()'); await page.waitForTimeout(500);
  const O2 = JSON.parse(await ev('JSON.stringify({sk:WORLD.players.filter(p=>p.team!==WORLD.ME).map(p=>(skinOf(p)||{}).id),st:JSON.stringify(WORLD.players.filter(p=>p.team!==WORLD.ME).map(p=>[p.ch.id,p.st]))})'));
  ok(O2.sk.join() !== O.sk.join() || O2.st !== st1, tag + ' 下一場對手換了'); ok(await ev('WORLD.players.filter(p=>p.team!==WORLD.ME).every(p=>Object.values(p.st).every(v=>v>=2&&v<=12))'), tag + ' 對手能力在合理範圍');
  await page.close(); }
console.log(errs.length ? '頁面錯誤：\n' + [...new Set(errs)].join('\n') : '沒有頁面錯誤'); await browser.close(); S.close && S.close(); process.exit(bad || errs.length ? 1 : 0);
