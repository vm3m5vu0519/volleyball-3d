// 錄一段運鏡版的遊玩影片（AI 代打；鏡頭由下面的導演程式控制），存到 out/video/
// 用法：伺服器先開在 8787（deploy 或 out/play 裡 node server.js），再 node tests/node/record-video.mjs [秒數]
// 之後用 ffmpeg 從 out/video/start.txt 寫的秒數開始剪（前面是載入畫面）
import fs from 'node:fs';
import { chromium } from '@playwright/test';
const SEC = +process.argv[2] || 45;
const OUT = 'out/video'; fs.mkdirSync(OUT, { recursive: true }); for (const f of fs.readdirSync(OUT)) if (/\.webm$/.test(f)) fs.rmSync(OUT + '/' + f);
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11'] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: OUT, size: { width: 1280, height: 720 } } });
await ctx.addInitScript(() => { try { localStorage.setItem('fb-set', JSON.stringify({ gfx: 2, cutin: 1, fbUI: 1, pace: 1 })); } catch (e) {} });
const T0 = Date.now();
const p = await ctx.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://localhost:8787/', { waitUntil: 'domcontentloaded' });
for (let k = 0; k < 200; k++) { await p.waitForTimeout(1000); if (k > 5 && await p.evaluate(`Object.values(SKINS).filter(s=>s.remote).length===0&&Object.keys(SKINS).filter(i=>/^b-x-/.test(i)).length>0`)) break; }
await p.click('#mStart'); await p.waitForTimeout(600); await p.click('#pGo'); await p.waitForTimeout(400);
const DIRECTOR = () => {
  human.human = false; autoGfxFrame = () => {}; document.getElementById('hud').style.opacity = '0';
  const V = THREE.Vector3, pos = new V(0, 4, 12), look = new V(0, 2, 0), tp = new V(), tl = new V();
  let mode = '', hold = 0, orbit = 0, side = 1, dsx = 1, fov = 50, tf = 50, who = null, rallyT = 0, hitT = -1, spikes = 0;
  const sg = x => x < 0 ? -1 : 1;
  window.__spikes = () => spikes;
  const _u = updateCamera;
  updateCamera = function (dt) {
    _u(dt); const rd = Math.min(.05, dt || .016); hold -= rd; let m = mode, cut = false;
    const B = ball, st = state;
    // 扣球鏡頭：球一舉出去就切到攻手斜後方，整段不切鏡頭：助跑 → 起跳 → 擊球 → 球過網落地
    const hitter = st === 'play' && B.touches === 2 && B.setInfo && B.setInfo.hitter ? B.setInfo.hitter : null;
    if (mode === 'spike') {
      if (hitT < 0 && who && (sg(B.x) !== sg(who.x) || st !== 'play' || B.touches !== 2)) hitT = 0;   // 球離開攻手這一邊（或這一球結束）：再跟 1.3 秒看落點
      if (hitT >= 0) { hitT += rd; if (hitT > 1.3) { mode = m = ''; hold = 0; } }
    }
    if (mode !== 'spike' && hold <= 0) {
      if (hitter) { m = 'spike'; who = hitter; cut = true; hitT = -1; spikes++; side = sg(hitter.z || 1) * -1; if (Math.abs(hitter.z) < 1.2) side = Math.random() < .5 ? 1 : -1; }
      else if (st === 'serve') { m = 'serve'; if (mode !== 'serve') { cut = true; hold = .6; who = server; } }
      else if (st === 'point' || st === 'over') { m = 'point'; if (mode !== 'point') { cut = true; hold = .8; orbit = Math.atan2(pos.z, pos.x); } }
      else if (st === 'play') { m = 'rally'; if (mode !== 'rally') { cut = true; hold = .5; rallyT = 0; side = Math.random() < .5 ? 1 : -1; dsx = Math.random() < .5 ? 1 : -1; } }
    }
    mode = m; TUNE.speed = 1;
    if (m === 'spike' && who) { const q = who, s = sg(q.x);
      // 鏡頭在攻手斜後方、比人高一點，固定不動；看的地方在攻手和球之間，球打出去後跟著球
      if (cut) tp.set(s * Math.max(Math.abs(q.x) + 2.4, 4.8), 2.3, q.z + side * 2.5);
      const k = hitT >= 0 ? .8 : .3; tl.set(q.x + (B.x - q.x) * k, Math.min(q.y + 2.5, Math.max(1.3, (q.y + 1.5) + (B.y - q.y - 1.5) * k)), q.z + (B.z - q.z) * k); tf = 50;
      const d = Math.hypot(q.x - B.x, q.y + 2 - B.y, q.z - B.z); if (hitT < 0 && q.y > .25 && d < 1.9) TUNE.speed = .32; else if (hitT >= 0 && hitT < .35) TUNE.speed = .45; }   // 只有擊球前後慢動作
    else if (m === 'serve' && who) { const q = who, s = sg(q.x);
      tp.set(q.x + s * 3.0, 1.5, q.z + 2.4); tl.set(q.x - s * 2.5, 1.9, q.z - .4); tf = 46; }
    else if (m === 'point') { orbit += rd * .5; tp.set(Math.cos(orbit) * 10.5, 2.6, Math.sin(orbit) * 10.5); tl.set(0, 1.6, 0); tf = 44; }
    else { rallyT += rd;
      tp.set(dsx * (8.2 - rallyT * .25), 3.3 + Math.min(1.5, B.y * .15), side * (8.8 - rallyT * .2)); tl.set(B.x * .6, Math.max(1.4, B.y * .7), B.z * .5); tf = 46; }
    if (cut) { pos.copy(tp); look.copy(tl); fov = tf; } else { pos.lerp(tp, Math.min(1, rd * 3.5)); look.lerp(tl, Math.min(1, rd * (m === 'spike' ? 9 : 7))); fov += (tf - fov) * Math.min(1, rd * 4); }
    cam.position.copy(pos); cam.lookAt(look); if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  };
};
await p.evaluate(`(${DIRECTOR.toString()})()`);
const start = (Date.now() - T0) / 1000;
await p.waitForTimeout(SEC * 400);
await p.evaluate('human.sk=100;skActivate(human)');
await p.waitForTimeout(SEC * 600);
console.log('每格毫秒', await p.evaluate('Math.round(window.__ftEMA||0)'), '比分', await p.evaluate('JSON.stringify(score)'), '扣球鏡頭次數', await p.evaluate('__spikes()'));
const v = p.video(); await ctx.close(); const f = await v.path(); fs.writeFileSync(OUT + '/start.txt', String(start)); console.log('檔案', f, '起點', start.toFixed(1));
await b.close();
