// 會動的立繪：每個近看的畫面拍一張，並檢查真的有在動、會眨眼、沒有頁面錯誤
// 用法：npm run build && node tests/node/live-art.mjs [pc|ph]　輸出 out/live/
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from '@playwright/test'; import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out/live'); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([ROOT]), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }), only = process.argv[2]; let bad = 0; const errs = [];
const ok = (c, t) => { if (!c) bad++; console.log(c ? '✓' : '✗', t); };
for (const [tag, vp] of [['pc', { width: 1280, height: 720 }], ['ph', { width: 844, height: 390 }]]) { if (only && only !== tag) continue;
  const c = await b.newContext({ viewport: vp, hasTouch: tag === 'ph', isMobile: tag === 'ph' }), p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', e => { errs.push(e.message); console.log('頁面錯誤', e.message); }); p.on('console', m => { if (m.type() === 'error') console.log('  console', m.text().slice(0, 160)); });
  const ev = (f, a) => p.evaluate(f, a), shot = async (n, w = 900) => { await p.waitForTimeout(w); await p.screenshot({ path: path.join(OUT, `${tag}-${n}.png`) }); };
  // 兩格之間差多少（0＝沒動），還有是不是空白
  const moves = sel => ev(async sel => { const e = document.querySelector(sel); if (!e) return null; const g = () => { const q = document.createElement('canvas'); q.width = 64; q.height = 160; const x = q.getContext('2d'); x.drawImage(e, 0, 0, 64, 160); return x.getImageData(0, 0, 64, 160).data; }; const a = g(); let m = 0; for (let k = 0; k < 6; k++) { await new Promise(r => setTimeout(r, 220)); const z = g(); let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - z[i]); m = Math.max(m, d / a.length); } let al = 0; for (let i = 3; i < a.length; i += 4) al += a[i] > 100; return { d: +m.toFixed(2), al: +(al / 10240).toFixed(2), h: e.clientHeight, w: e.clientWidth }; }, sel);
  const chk = async (sel, t) => { const r = await moves(sel); ok(r && r.d > .15 && r.al > .1, `${tag} ${t} ${JSON.stringify(r)}`); };
  await p.goto(`http://127.0.0.1:${S.port}/test.html`); await p.waitForTimeout(3500); await ev(() => { if (typeof STP !== 'undefined') STP.off = true; if (typeof MD !== 'undefined') MD.on = false; });
  await ev(() => { show('vMenu'); }); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(2500); await shot('01-大廳'); await chk('#lbArt .lbFig canvas', '大廳');
  await ev(() => { document.getElementById('mStart').click(); }); await p.waitForTimeout(3600); await shot('02-選角'); await chk('#pvLive canvas', '選角');
  await ev(() => show('vStage')); await shot('03-展示台'); await chk('#pvLive canvas', '展示台');
  await ev(() => document.getElementById('s3d').click()); await p.waitForTimeout(4500); await shot('03-展示台-3D'); ok(await ev(() => document.getElementById('pvLive').hidden), tag + ' 展示台可以切到 3D'); await ev(() => document.getElementById('s3d').click());
  for (const id of ['mio', 'sora', 'yuki']) { await ev(id => { show('vRoster'); document.querySelector(`#rsList [data-v=${id}]`).click(); }, id); await shot('04-圖鑑-' + id, 1200); } await chk('canvas.rsFig', '圖鑑');
  // 比賽：得分、贏球、大招
  await ev(() => { show('vPrep'); document.getElementById('pGo').click(); }); await p.waitForTimeout(5000);
  await ev(() => { const q = WORLD.players.find(x => x.team === WORLD.ME && !x.human); q.ms = q.ms || {}; WORLD.state = 'play'; }); await p.waitForTimeout(250);
  await ev(() => { const q = WORLD.players.find(x => x.team === WORLD.ME && !x.human); q.ms.kill = (q.ms.kill || 0) + 1; WORLD.score[WORLD.ME]++; WORLD.state = 'point'; WORLD.stT = 0; }); await shot('05-得分', 800); ok(await ev(() => !!document.querySelector('.ptArt canvas')), tag + ' 得分有立繪');
  await p.waitForTimeout(1800); ok(await ev(() => !document.querySelector('.ptArt')), tag + ' 得分的立繪有收掉');
  for (const mini of [false, true]) { await ev(m => { const h = WORLD.human; playCutin({ name: h.ch.name, skill: '烈焰重砲', tag: 'SKILL', dur: 3, col: '#ff7a1a', art: artOfChar(h.ch.id), mini: m }); }, mini); await shot(mini ? '06-大招-精簡' : '06-大招', 900); await p.waitForTimeout(2300); }
  await ev(() => { WORLD.state = 'play'; WORLD.score[0] = WORLD.ME ? 10 : 24; WORLD.score[1] = WORLD.ME ? 24 : 10; }); await p.waitForTimeout(250);
  await ev(() => { const h = WORLD.human; h.ms = h.ms || {}; h.ms.kill = (h.ms.kill || 0) + 1; WORLD.score[WORLD.ME]++; WORLD.state = 'point'; WORLD.stT = 0; }); await shot('07-贏球', 1500); ok(await ev(() => !!document.querySelector('.ptArt.win canvas')), tag + ' 贏球有立繪');
  await p.waitForFunction(() => !document.getElementById('vOver').hidden, null, { timeout: 15000 }).catch(() => 0); await shot('08-結算', 1200); await chk('.rhA canvas', '結算'); ok(await ev(() => !document.querySelector('.ptArt')), tag + ' 結算時贏球的立繪收掉了');
  await c.close(); }
ok(!errs.length, '頁面錯誤 ' + errs.length); await b.close(); S.close && S.close(); console.log(bad ? `有 ${bad} 項沒過` : '全部通過'); process.exit(bad ? 1 : 0);
