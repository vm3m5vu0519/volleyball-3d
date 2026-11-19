// 錄一段運鏡版的遊玩影片（AI 代打；鏡頭由下面的導演程式控制），存到 out/video/
import fs from 'node:fs';
import { chromium } from '@playwright/test';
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
  let mode = '', hold = 0, orbit = 0, side = 1, fov = 50, tf = 50, who = null, rallyT = 0, dsx = 1;
  const sg = x => x < 0 ? -1 : 1;
  const _u = updateCamera;
  updateCamera = function (dt) {
    _u(dt); const rd = Math.min(.05, dt || .016); hold -= rd; let m = mode, cut = false;
    const B = ball, st = state;
    // 誰在空中、離球近：扣球／攔網特寫
    let sp = null, bd = 9; for (const q of players) { if (q.y < .3) continue; const d = Math.hypot(q.x - B.x, q.y + 1.9 - B.y, q.z - B.z); if (d < bd && Math.abs(q.x) < 3.6) { bd = d; sp = q; } }
    if (hold <= 0) {
      if (st === 'play' && sp && bd < 2.6 && B.y > 2.1) { m = 'spike'; if (who !== sp || mode !== 'spike') { who = sp; cut = true; hold = 1.15; side = sg(sp.z || 1) * (Math.random() < .5 ? 1 : -1); } }
      else if (st === 'serve') { m = 'serve'; if (mode !== 'serve') { cut = true; hold = .6; who = server; } }
      else if (st === 'point' || st === 'over') { m = 'point'; if (mode !== 'point') { cut = true; hold = .8; orbit = Math.atan2(pos.z, pos.x); } }
      else if (st === 'play') { m = 'rally'; if (mode !== 'rally') { cut = true; hold = .7; rallyT = 0; side = Math.random() < .5 ? 1 : -1; dsx = Math.random() < .5 ? 1 : -1; } }
    }
    mode = m; TUNE.speed = 1;
    if (m === 'spike' && who) { const q = who, s = sg(q.x);   // 從網子對面低角度往上拍，慢動作
      tp.set(s * .55, .85, q.z + side * 2.1); tl.set(q.x, q.y + 1.75, q.z); tf = 40; TUNE.speed = .28; }
    else if (m === 'serve' && who) { const q = who, s = sg(q.x);   // 發球員身後斜低角度，看得到整個球場
      tp.set(q.x + s * 3.0, 1.5, q.z + 2.4); tl.set(q.x - s * 2.5, 1.9, q.z - .4); tf = 46; }
    else if (m === 'point') { orbit += rd * .5; tp.set(Math.cos(orbit) * 10.5, 2.6, Math.sin(orbit) * 10.5); tl.set(0, 1.6, 0); tf = 44; }
    else { rallyT += rd;   // 來回球：場邊低角度跟球，慢慢橫移
      tp.set(dsx * (8.2 - rallyT * .25), 3.3 + Math.min(1.5, B.y * .15), side * (8.8 - rallyT * .2)); tl.set(B.x * .6, Math.max(1.4, B.y * .7), B.z * .5); tf = 46; }
    if (cut) { pos.copy(tp); look.copy(tl); fov = tf; } else { const k = Math.min(1, rd * (m === 'spike' ? 2.2 : 3.5)); pos.lerp(tp, k); look.lerp(tl, Math.min(1, rd * 7)); fov += (tf - fov) * Math.min(1, rd * 4); }
    cam.position.copy(pos); cam.lookAt(look); if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  };
};
await p.evaluate(`(${DIRECTOR.toString()})()`);
const start = (Date.now() - T0) / 1000;
await p.waitForTimeout(11000);
await p.evaluate('human.sk=100;skActivate(human)');
await p.waitForTimeout(14000);
await p.evaluate('{const o=players.find(q=>q.team!==ME&&skOf(q)&&!q.skOn);if(o){o.sk=100;skActivate(o);}}');
await p.waitForTimeout(15000);
console.log('每格毫秒', await p.evaluate('Math.round(window.__ftEMA||0)'), '比分', await p.evaluate('JSON.stringify(score)'));
const v = p.video(); await ctx.close(); const f = await v.path(); fs.writeFileSync(OUT + '/start.txt', String(start)); console.log('檔案', f, '起點', start.toFixed(1));
await b.close();
