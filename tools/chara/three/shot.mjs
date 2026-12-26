// three.js 模型直接截圖，做的時候一直拿來跟影片比
// 用法：node tools/chara/three/shot.mjs <art/three/角色> <輸出.png> [角度,角度…] [看第幾列,距離]   環境變數 EXPR='{"smile":1}' 指定表情、BG=#ff00ff 指定底色、EL=30 從上面幾度看（負的是從下面）、BALD=1 不畫頭髮
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { chromium } from '@playwright/test';
const R = path.resolve(process.argv[2]), OUT = process.argv[3], ANG = (process.argv[4] || '0,45,90,135,180,225,270,315').split(',').map(Number), V = (process.argv[5] || '352,1900').split(',').map(Number), T = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg' };
const s = http.createServer((q, r) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); if (!f.startsWith(R) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0, '127.0.0.1'); await new Promise(r => s.on('listening', r));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] }), W = 440, H = 600, p = await b.newPage({ viewport: { width: W, height: H } });
p.on('pageerror', e => console.log('頁面錯誤', e.stack.slice(0, 600))); p.on('console', m => { if (m.type() === 'error') console.log('主控台', m.text().slice(0, 600)); });
await p.goto(`http://127.0.0.1:${s.address().port}/?still`); await p.waitForFunction('window.lab', { timeout: 60000 }).catch(() => { console.log('模型沒有建立成功'); process.exit(1); }); await p.addStyleTag({ content: 'header,aside,nav,#keys,#msg{display:none!important}' });
const I = [];
for (const a of ANG) {
  await p.evaluate(async ([a, y, d, e, bg, el, bald]) => {
    const T = await import('three'), l = lab, r = l.ch.rig, g = l.ch.group;
    g.parent.children.forEach(o => { if (o !== g && !o.isLight) o.visible = false; }); g.traverse(o => { if (o.isMesh && o.material.name === 'shadow') o.visible = false; }); l.ch.ball.visible = false; l.ch.layers.jacket.visible = true;
    if (!window.__p) { window.__p = 1; for (const q of r.bones) q.quaternion.identity(); r.root.position.set(...r.rest.hips); l.ch.springs.reset(); }
    l.ch.express(e); r.root.updateWorldMatrix(true, true); g.parent.background = new T.Color(bg); l.ctl.minDistance = 10; l.ctl.maxPolarAngle = 3;
    l.ctl.target.set(0, 746 - y, 0); l.ctl.minPolarAngle = 0; l.ch.layers.hair.visible = !bald; l.cam.position.set(Math.sin(a) * d * Math.cos(el), 746 - y + d * Math.sin(el), Math.cos(a) * d * Math.cos(el)); l.draw();
  }, [a * Math.PI / 180, V[0], V[1], JSON.parse(process.env.EXPR || '{}'), process.env.BG || '#dededd', (+process.env.EL || 1.7) * Math.PI / 180, !!process.env.BALD]);
  I.push((await p.screenshot()).toString('base64'));
}
const c = Math.min(4, I.length), q = await b.newPage({ viewport: { width: W * c, height: H * Math.ceil(I.length / c) } });
await q.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${c},${W}px)">` + I.map(x => `<img src="data:image/png;base64,${x}">`).join('')); await q.waitForTimeout(400); await q.screenshot({ path: OUT }); await b.close(); s.close();
