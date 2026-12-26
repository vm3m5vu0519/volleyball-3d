// 第一次進來的手機橫向流程（844×390 觸控）：開場動畫中點按鈕要直接進去、主要按鈕在第一眼、配點鍵 44×44、教學的操作鍵不會太淡、開場的對手陣容不壓搖桿
// 用法：node tests/node/ui-first.mjs [截圖資料夾=out/ui-first]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from '@playwright/test'; import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, process.argv[2] || 'out/ui-first'); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]), b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? '✓' : '✗', t); };
const errs = [], open = async () => { const c = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }), p = await c.newPage(); p.setDefaultTimeout(30000); p.on('pageerror', e => errs.push(e.message)); await p.goto(`http://127.0.0.1:${S.port}/test.html`); return { c, p, shot: n => p.screenshot({ path: path.join(OUT, n + '.png') }) }; };
// 1. 開場動畫播到一半點「生涯」的位置
{ const { c, p, shot } = await open(); const on = await p.waitForFunction(() => document.querySelector('#vMenu.lbIntroOn'), null, { timeout: 25000 }).then(() => true, () => false); ok(on, '開場動畫有播');
  if (on) { await p.waitForTimeout(500); await shot('1-開場動畫'); const r = await p.evaluate(() => { const r = document.getElementById('mTree').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await p.touchscreen.tap(...r); await p.waitForTimeout(1500);
    ok(await p.evaluate(() => !document.getElementById('vCareer').hidden), '動畫中點「生涯」的位置：一下就進去'); await shot('1-點了之後'); }
  // 2. 自己的頭像、配點頁
  await p.evaluate(() => { show('vMenu'); openProfile({ tab: 'me' }); }); await p.waitForTimeout(1200); await shot('2-能力');
  const m = sel => p.evaluate(s => [...document.querySelectorAll(s)].map(x => { const r = x.getBoundingClientRect(); return [r.width, r.height, r.bottom, r.right].map(v => Math.round(v)); }), sel);
  let L = await m('.pfA button'); ok(L.length === 12 && L.every(x => x[0] >= 44 && x[1] >= 44 && x[2] <= 390 && x[3] <= 844), `自己的加減鍵 12 顆都 44×44 以上、都在第一眼（最低 ${Math.max(...L.map(x => x[2]))}）`);
  await p.evaluate(() => { document.querySelector('#trTabs [data-pg=team]').click(); document.querySelector('.ctTk[data-mtsel=set]').click(); }); await p.waitForTimeout(500); await shot('2-隊友能力');
  L = await m('.mtR button'); ok(L.length === 12 && L.every(x => x[0] >= 44 && x[1] >= 44 && x[2] <= 390), `隊友的加減鍵都 44×44 以上、都在第一眼（最低 ${Math.max(...L.map(x => x[2]))}）`);
  console.log('  點數寫法：', await p.evaluate(() => [...document.querySelectorAll('.ctPt,.mtSt h4 small,.mtTabs em,.acH em')].map(x => x.textContent.trim().replace(/\s+/g, ' ')).join('｜')));
  await p.evaluate(() => { openSettings(); setTab('show'); document.querySelector('[data-k=sfxVol]').scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(400); await shot('2-設定音量'); L = await m('[data-k=musVol] .opt,[data-k=sfxVol] .opt'); ok(L.length === 8 && L.every(x => x[0] > 30), '設定有「音樂音量」「音效音量」兩列'); await p.evaluate(() => { closeSettings(); TU.sel = tourNext(profCur()) || SCHOOL_ORDER[0]; TU.view = 'map'; show('vTour'); }); await p.waitForTimeout(500); await shot('2-大賽'); await p.evaluate(() => document.getElementById('tuScout').click()); await p.waitForTimeout(400); await shot('2-球探'); await p.evaluate(() => show('vMenu'));
  // 3. 出賽頁主按鈕、頭像
  await p.evaluate(() => document.getElementById('mStart').click()); await p.waitForTimeout(5000); await shot('3-出賽'); const go = (await m('#pGo'))[0]; ok(go[2] <= 390 && go[1] >= 44, `「開始比賽」第一眼看得到（下緣 ${go[2]}）`);
  L = await m('#pTeam button'); ok(L.length === 2 && L.every(x => x[2] <= go[2] - go[1] && x[1] >= 40), '「4 人制／6 人制」第一眼就看得到，沒被主按鈕蓋住 ' + JSON.stringify(L));
  await p.evaluate(() => document.querySelector('#pTeam [data-v="6"]').click()); await p.waitForTimeout(200); await shot('3-出賽-六人制'); ok(await p.evaluate(() => +S.team === 6), '按一下就換成 6 人制'); await p.evaluate(() => document.querySelector('#pTeam [data-v="4"]').click());
  ok(await p.evaluate(() => { const s = document.querySelector('#pRole .slot[aria-pressed=true] .sw'), i = document.querySelector('#pRole .slot[aria-pressed=true] .th'); return (!s.hidden && /url/.test(s.style.backgroundImage)) || i.naturalWidth >= 256; }), '自己的頭像是立繪或高解析圖');
  // 4. 進比賽：對手陣容不壓搖桿、發球種類
  await p.evaluate(() => document.getElementById('pGo').click()); await p.waitForFunction(() => inMatch() && WORLD.human, null, { timeout: 40000 }); await p.waitForFunction(() => document.querySelector('#oppIntro.on'), null, { timeout: 40000 }).catch(() => ok(false, '對手陣容沒出現'));
  await p.waitForTimeout(700); await shot('4-對手陣容'); const q = await p.evaluate(() => { const a = document.getElementById('oppIntro').getBoundingClientRect(), s = document.getElementById('tcBase'), t = s && s.getBoundingClientRect(); return { a: [a.left, a.top, a.right, a.bottom].map(Math.round), t: t && [t.left, t.top, t.right, t.bottom].map(Math.round) }; });
  ok(q.a[0] >= 0 && q.a[2] <= 844 && q.a[3] <= 390 && (!q.t || q.a[3] < q.t[1]), '對手陣容整排在畫面裡、不壓搖桿 ' + JSON.stringify(q));
  await p.evaluate(() => { WORLD.state = 'serve'; WORLD.server = WORLD.human; }); await p.waitForTimeout(900); await shot('4-發球種類'); await c.close(); }
// 5. 教學：操作鍵不調暗
{ const { c, p, shot } = await open(); await p.waitForTimeout(4000); await p.evaluate(() => { if (typeof STP !== 'undefined') STP.off = true; tutOpen(); }); await p.waitForTimeout(2500); await p.evaluate(() => document.querySelector('.tuCard').click()); await p.waitForTimeout(2500); await shot('5-教學扣球');
  const o = await p.evaluate(() => ['.tcM', '.tcSub'].map(s => +getComputedStyle(document.querySelector('#tc ' + s)).opacity)); ok(o.every(x => x > .9), '教學時主鍵、副鍵的不透明度 ' + o.join('、')); await c.close(); }
ok(!errs.length, '沒有網頁錯誤 ' + [...new Set(errs)].join(' / ')); await b.close(); S.close && S.close(); console.log(bad ? `${bad} 項失敗` : '全部通過'); process.exit(bad ? 1 : 0);
