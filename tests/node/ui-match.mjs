// 比賽開場和比賽中的字（手機橫向 844×390，觸控）：開場動畫 4 秒內看到選單、開賽三種字卡一次只出現一種、點一下換下一種、
//   訊息固定在比分牌下面不疊、自己的先發頭像是立繪
// 用法：node build.mjs && node tests/node/ui-match.mjs [輸出資料夾=out/ui-match]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from '@playwright/test'; import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, process.argv[2] || 'out/ui-match'); fs.mkdirSync(OUT, { recursive: true });
const S0 = await serve([ROOT]), b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let bad = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad++; };
const c = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }), p = await c.newPage(), errs = []; p.setDefaultTimeout(30000); p.on('pageerror', e => errs.push(e.message)); const ev = (f, a) => p.evaluate(f, a), shot = n => p.screenshot({ path: path.join(OUT, n + '.png') });
// 1. 開場動畫：從第一張圖到，到看得到選單
await p.addInitScript(() => { window.__iv = { on: 0, off: 0 }; const t = setInterval(() => { const m = document.getElementById('vMenu'); if (!m) return; const on = m.classList.contains('lbIntroOn'), T = performance.now(); if (on && !__iv.on) __iv.on = T; if (!on && __iv.on && !__iv.off) { __iv.off = T; clearInterval(t); } }, 50); });
await p.goto(`http://127.0.0.1:${S0.port}/${process.env.UI_PAGE || 'test.html'}`); await p.waitForFunction(() => typeof LBA !== 'undefined' && LBA.t0, null).catch(() => {}); await p.waitForTimeout(2300); await shot('1-開場標題');
await p.waitForFunction(() => window.__iv.off, null, { timeout: 12000 }).catch(() => {}); const iv = await ev(() => window.__iv); ok(iv.on > 0 && iv.off - iv.on < 4000, `開場動畫蓋住選單 ${((iv.off - iv.on) / 1000).toFixed(1)} 秒（開頁後 ${(iv.on / 1000).toFixed(1)} 秒開始）`);
// 2. 大賽：王牌 → 我方先發 → 對手，一次一種
await p.touchscreen.tap(700, 60); await ev(() => { if (typeof STP !== 'undefined') STP.off = true; if (!profCur()) profNew(0, '測試員', '', 'oh'); S.ent = 2; MATCH.mode = 'tour'; MATCH.school = SCHOOL_ORDER[0]; show('vPrep');
  window.__tx = []; const o = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, x, y) { if (this === hctx) { const m = this.getTransform(); __tx.push([Math.round(performance.now()), String(t), Math.round(y + (m.f / (m.d || 1))), parseFloat((this.font.match(/(\d+(\.\d+)?)px/) || [0, 0])[1])]); if (__tx.length > 4000) __tx.splice(0, 2000); } return o.apply(this, arguments); };
  window.__seq = []; window.__sq = setInterval(() => { const v = []; const e = document.querySelector('#entr:not(.out)'); if (e) v.push('王牌'); if (document.getElementById('teamIntro')) v.push('先發'); if (document.querySelector('#oppIntro.on')) v.push('對手'); __seq.push([performance.now(), v.join('＋')]); }, 60);
  document.getElementById('pGo').click(); });
await p.waitForTimeout(900); await shot('2-王牌登場'); await p.waitForFunction(() => document.getElementById('teamIntro'), null, { timeout: 15000 }); 
ok(await ev(() => { const i = [...document.querySelectorAll('#teamIntro .tiC')].find(x => x.querySelector('em')); return !!i && /url/.test(i.querySelector('i').getAttribute('style') || ''); }), '先發字卡上自己的頭像是立繪'); await shot('2-我方先發');   // 先檢查再拍：拍一張要一兩秒，拍完字卡可能已經收了
await p.waitForFunction(() => document.querySelector('#oppIntro.on'), null, { timeout: 15000 }); await p.waitForTimeout(500); await shot('2-對手陣容'); await p.waitForFunction(() => !document.querySelector('#oppIntro.on'), null, { timeout: 15000 }); await shot('2-開打');
{ const q = await ev(() => { clearInterval(__sq); const L = __seq, r = {}, o = []; for (let i = 1; i < L.length; i++) { r[L[i][1]] = (r[L[i][1]] || 0) + L[i][0] - L[i - 1][0]; if (L[i][1] !== o[o.length - 1]) o.push(L[i][1]); } return { r, o }; }); ok(!q.o.some(x => x.includes('＋')), '一次只出現一種：' + q.o.filter(Boolean).join(' → ') + '　' + Object.entries(q.r).filter(x => x[0]).map(x => x[0] + ' ' + (x[1] / 1000).toFixed(1) + ' 秒').join('、')); }
ok(!(await ev(() => __tx.some(x => /^對手(打法|戰術)/.test(x[1])))), '「對手戰術」「對手打法」那兩行沒有再疊上來');
// 3. 得分訊息：固定位置、在比分牌下面、字夠大
await ev(() => { __tx.length = 0; PRES.msgs.push({ text: '紅隊得分！', col: '#fff', t: 1.6 }); }); await p.waitForTimeout(700); await shot('3-訊息'); { const y = await ev(() => [...new Map(__tx.filter(x => /得分！/.test(x[1])).map(x => [x[1], x.slice(2)]))]); ok(y.length && y.every(x => x[1][0] > 60 && x[1][1] >= 15), '訊息的高度和字級 ' + JSON.stringify(y)); }
// 4. 點一下就換下一種
await ev(() => toMenu('vMenu')); await p.waitForTimeout(600); await ev(() => { MATCH.mode = 'free'; show('vPrep'); document.getElementById('pGo').click(); }); await p.waitForFunction(() => document.getElementById('teamIntro'), null, { timeout: 15000 }); await p.waitForTimeout(400); await p.touchscreen.tap(422, 330); await p.waitForTimeout(250);
ok(await ev(() => !document.getElementById('teamIntro') && !!document.querySelector('#oppIntro.on')), '點一下：先發收掉、換對手'); await p.touchscreen.tap(422, 330); await p.waitForTimeout(250); ok(await ev(() => !document.querySelector('#oppIntro.on')), '再點一下：對手也收掉');
await ev(() => { PRES.msgs = []; }); ok(await ev(() => !PRES.paused && document.getElementById('vPause').hidden), '點掉字卡不會跳出暫停'); await p.waitForTimeout(500); await shot('4-開始');
ok(!errs.length, '沒有網頁錯誤 ' + [...new Set(errs)].join(' / ')); await b.close(); S0.close && S0.close(); console.log(bad ? `${bad} 項失敗` : '全部通過'); process.exit(bad ? 1 : 0);
