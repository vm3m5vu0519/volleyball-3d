// 全部點一次：每個頁面、每顆看得到的按鈕都用真的滑鼠點，記錄「點了會怎樣」：到哪一頁、畫面有沒有變、有沒有錯誤、點不點得到（被蓋住）
// 用法：node tests/node/click-all.mjs [pc|ph] ；結果 out/click-all/<tag>.json 和文字摘要
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from '@playwright/test'; import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out/click-all'); fs.mkdirSync(OUT, { recursive: true });
const tag = process.argv[2] || 'pc', vp = tag === 'ph' ? { width: 844, height: 390 } : { width: 1280, height: 720 };
const S = await serve([ROOT]), b = await chromium.launch({ args: [...(process.env.GPU ? ['--use-gl=angle', '--use-angle=d3d11'] : ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: vp, hasTouch: tag === 'ph', isMobile: tag === 'ph', acceptDownloads: true }), p = await ctx.newPage(); let errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.dismiss()); p.on('filechooser', () => {});
const boot = async () => { await p.goto(`http://127.0.0.1:${S.port}/test.html`); await p.waitForTimeout(2200); await p.evaluate(() => { STP.off = true; MD.on = false; }); };
await boot();
// 進到每個畫面的方法（跟玩家走的入口相同，用程式按）
const VIEWS = {
  主選單: `show('vMenu')`, 出賽: `MATCH.mode='free';show('vPrep')`, 展示台: `show('vStage')`, 展示台隊友: `show('vStage');document.querySelector('#sWho .slot:not([aria-pressed=true])').click()`,
  訓練: `document.getElementById('mTrain').click()`, 連線: `document.getElementById('mNet').click()`, 大賽: `openTour()`, 圖鑑: `show('vRoster')`, 說明: `show('vHelp')`, 設定: `show('vMenu');document.getElementById('mSettings').click()`, 上傳: `document.getElementById('mSkin').click()`,
  生涯開始: `CAR.cur=null;show('vCareer')`, 生涯第一週: `CAR.cur=carNew('oh',7);show('vCareer')`, 生涯選練習: `CAR.cur=carNew('oh',7);show('vCareer');document.querySelector('[data-act=train]').click()`, 生涯比賽週: `CAR.cur=carNew('oh',7);CAR.cur.week=4;show('vCareer')`, 生涯畢業: `CAR.cur=carNew('oh',7);CAR.cur.week=13;CAR.cur.done=true;show('vCareer')`,
};
for (const t of await p.evaluate(() => { openProfile(); return [...document.querySelectorAll('#trTabs [data-pg]')].map(x => x.dataset.pg); })) VIEWS['球隊・' + t] = `show('vMenu');openProfile();document.querySelector('#trTabs [data-pg=${t}]').click()`;
for (const t of await p.evaluate(() => { document.querySelector('#trTabs [data-pg=team]').click(); return [...document.querySelectorAll('.mtTabs [data-mtab]')].map(x => x.dataset.mtab); })) VIEWS['隊友・' + t] = `show('vMenu');openProfile();document.querySelector('#trTabs [data-pg=team]').click();document.querySelector('.mtTabs [data-mtab=${t}]').click()`;
const SKIP = /刪除|下載|備份|還原|選擇模型|全螢幕/, R = [];
const state = () => p.evaluate(() => { const v = [...document.querySelectorAll('.page')].filter(x => !x.hidden).map(x => x.id).join('+'); let h = 0; for (const el of document.querySelectorAll('.page:not([hidden]),.mdBack,#story,dialog')) for (const c of el.innerHTML + el.scrollTop) h = (h * 31 + c.charCodeAt(0)) | 0; return { v, h, w: WORLD.state, k: JSON.stringify([prep, localStorage.length, CAR.cur && CAR.cur.week]).length }; });
for (const [name, go] of Object.entries(VIEWS)) {
  const enter = async () => { await p.evaluate(g => { document.getElementById('vSet').hidden = true; if (STY.on) storyStop(); PRES.paused = false; const rv = document.querySelector('.rvOk'); if (typeof RV !== 'undefined' && RV.on && rv) rv.click(); try { new Function(g)(); } catch (e) { return (0, eval)(g); } }, go).catch(e => errs.push('進不去：' + e.message.split('\n')[0])); await p.waitForTimeout(200); };
  await enter(); const list = await p.evaluate(() => { const vis = e => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(e).visibility !== 'hidden'; }; const pg = [...document.querySelectorAll('.page')].filter(x => !x.hidden).pop(); return [...pg.querySelectorAll('button,summary,select,input')].filter(vis).map((e, i) => { const r = e.getBoundingClientRect(); return { t: (e.innerText || e.getAttribute('aria-label') || e.id || e.type).replace(/\s+/g, ' ').slice(0, 40), tag: e.tagName, dis: e.disabled, w: Math.round(r.width), h: Math.round(r.height), key: e.id ? '#' + e.id : null }; }); });
  // 同一種重複的按鈕（卡片、圖示）最多點 8 顆，避免跑太久
  const seen = {}; let n = 0;
  for (let i = 0; i < list.length; i++) { const L = list[i], kind = L.tag + (L.key || L.t.replace(/[0-9一-龥]/g, 'x').slice(0, 14)); seen[kind] = (seen[kind] || 0) + 1; if (L.dis || seen[kind] > 8 || SKIP.test(L.t) || L.tag === 'INPUT' || L.tag === 'SELECT') continue; if (n > 60) break; n++;
    await enter(); errs = []; const a = await state(); const h = (await p.evaluateHandle(i => { const vis = e => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(e).visibility !== 'hidden'; }; const pg = [...document.querySelectorAll('.page')].filter(x => !x.hidden).pop(); return [...pg.querySelectorAll('button,summary,select,input')].filter(vis)[i]; }, i)).asElement();
    let hit = true; // 滑鼠位置上是不是這顆按鈕（被別的東西蓋住就記下來，再用程式按，後面的流程還是走得完）
    if (h) { const q = await h.evaluate(async e => { e.scrollIntoView({ block: 'center', inline: 'center' }); await new Promise(r => setTimeout(r, 250)); const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, t = document.elementFromPoint(x, y); const ok = !!t && (t === e || e.contains(t)); if (!ok) window.__cov = t ? t.tagName + '#' + t.id + '.' + t.className : '畫面外'; return { x, y, ok, cov: window.__cov }; }).catch(() => null); if (q && q.ok) await p.mouse.click(q.x, q.y); else { hit = false; if (q) L.cov = q.cov; await h.evaluate(e => e.click()).catch(() => {}); } } let z = null; for (let t = 0; t < 8; t++) { await p.waitForTimeout(200 + t * 100); z = await state().catch(() => null); if (!z || z.h !== a.h || z.v !== a.v || z.w !== a.w || z.k !== a.k) break; }
    R.push({ view: name, btn: L.t, w: L.w, h: L.h, hit, cov: L.cov, to: z && z.v !== a.v ? z.v || '（比賽）' : '', change: !z || z.h !== a.h || z.v !== a.v || z.w !== a.w || z.k !== a.k, err: errs.slice(0, 2) });
    if (!z || z.w !== 'menu' && z.v === '') { await p.evaluate(() => { PRES.paused = false; toMenu('vMenu'); }).catch(boot); await p.waitForTimeout(200); }
    if (errs.length > 3) await boot(); }
  console.log(name, '按鈕', list.length, '點了', n); }
fs.writeFileSync(path.join(OUT, tag + '.json'), JSON.stringify(R, null, 1));
const P = (t, L) => { console.log(`\n${t}（${L.length}）`); for (const r of L.slice(0, 60)) console.log(`  ${r.view}｜${r.btn}｜${r.w}×${r.h}${r.to ? ' → ' + r.to : ''}${r.cov ? '　蓋住它的：' + r.cov : ''}${r.err.length ? '　' + r.err[0].slice(0, 110) : ''}`); };
P('有錯誤', R.filter(r => r.err.length)); P('點不到（被蓋住）', R.filter(r => !r.hit)); P('點了沒反應', R.filter(r => r.hit && !r.change && !r.err.length)); if (tag === 'ph') P('手機上太小（高不到 36）', R.filter(r => r.h < 36));
await b.close(); process.exit(0);
