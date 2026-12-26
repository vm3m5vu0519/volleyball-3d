// 比賽畫面的固定截圖：固定種子、手動步進，抓發球、接球、舉球、扣球、攔網、落地、得分、結束等時刻各拍幾格，改動前後可以逐張對照
//   npm run build && node tests/node/fx-scene.mjs [輸出資料夾＝shots/now] [--gfx 0～3] [--phone 手機橫式 844×390] [--brief 只拍扣球、攔死、得分、贏球]
import fs from 'node:fs'; import path from 'node:path'; import { chromium } from '@playwright/test'; import { serve } from './serve.mjs'; import { INIT } from './trace.mjs';
const A = process.argv.slice(2), OUT = path.resolve(A[0] && !A[0].startsWith('--') ? A[0] : 'shots/now'), gi = A.indexOf('--gfx'), GFX = gi >= 0 ? +A[gi + 1] : 2, PHONE = A.includes('--phone'), BRIEF = A.includes('--brief'); fs.mkdirSync(OUT, { recursive: true });
const S = await serve([process.cwd()]), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] }), errs = [];
const p = await b.newPage(PHONE ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 720 } }); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (/錯誤|error/i.test(m.text()) && !/404/.test(m.text())) errs.push(m.text()); });
await p.addInitScript(INIT); await p.goto(`http://127.0.0.1:${S.port}/${process.env.PAGE || "test.html"}`);
await p.waitForFunction(() => typeof SKINS !== 'undefined' && document.getElementById('mStart'), null, { timeout: 60000 });
await p.evaluate(g => { try { STP.off = true; } catch {} try { MD.on = false; } catch {} S.gfx = g; applyGfx(); prep.role = 'oh'; pickChar('oh', 'oh1'); }, GFX);
await p.evaluate(() => document.getElementById('mStart').click()); await p.waitForTimeout(400); await p.evaluate(() => document.getElementById('pGo').click()); await p.waitForTimeout(6000); await p.waitForFunction(() => WORLD.players.every(q => skinOf(q)), null, { timeout: 90000, polling: 500 }).catch(() => console.log('有人的外觀沒載入'));
await p.evaluate(() => { __seed(7); HOOKS.__ev = []; for (const k of ['hitFx', 'blockFx', 'landFx', 'point']) { const f = HOOKS[k]; HOOKS[k] = function (...a) { const st = WORLD.state, r = f.apply(this, a); HOOKS.__ev.push(k === 'hitFx' ? a[1] + (a[0].human || a[0] === WORLD.human ? '-me' : '') : k === 'blockFx' ? 'block-' + a[3] : k === 'landFx' ? (a[3] ? 'land-heavy' : 'land') : st === 'play' ? 'point' : ''); return r; }; }
  // 一格：頓點照主迴圈的規則（停模擬、照樣畫）
  //   skip＝找事件時少畫（每 6 格畫一次），有事件就停下來
  window.__f = (n, skip) => { HOOKS.__ev.length = 0; for (let i = 0; i < n; i++) { __vt(1000 / 60); if (PRES.hitstop > 0) PRES.hitstop -= 1 / 60; else { snap(); update(1 / 60); } PRES.ALPHA = 1; const e = HOOKS.__ev.some(Boolean); HOOKS.__mr = Math.max(HOOKS.__mr || 0, FX2.live.filter(q => q.tex === 'ring').length); for (const q of FX2.live) if (q.tex !== 'sigil' && !(q.gnd && !q.flat) && q.tex !== 'crack') HOOKS.__ml = Math.max(HOOKS.__ml || 0, q.life); if (!skip || e || i % 6 === 5) { render(skip && !e ? 1 / 10 : 1 / 60); HOOKS.drawHUD(); } if (skip && e) { HOOKS.__n = i + 1; break; } HOOKS.__n = i + 1; } return HOOKS.__ev.filter(Boolean); }; });
const f = (n, skip) => p.evaluate(([n, s]) => __f(n, s), [n, skip]), cnt = () => p.evaluate(() => HOOKS.__n), shot = n => p.screenshot({ path: path.join(OUT, n + '.png') });
await f(40); await shot('00-發球前'); console.log('畫質', await p.evaluate(() => S.gfx), '場上外觀', await p.evaluate(() => WORLD.players.map(p => { const s = skinOf(p); return s ? s.name || s.id || '?' : '內建'; }).join(',')));
// 輪到自己發球：拿著球的時候球要看得到
await p.evaluate(() => { WORLD.serveTeam = WORLD.ME; WORLD.server = WORLD.human; WORLD.ball.held = WORLD.human; WORLD.ball.toss = false; WORLD.human.x = WORLD.human.ox = WORLD.human.tx = sd(WORLD.ME) * (M.half + 1.4); WORLD.human.z = WORLD.human.oz = WORLD.human.tz = 0; }); await f(40); await shot('00-自己發球前');
await p.evaluate(() => { WORLD.human.human = false; });
// 鏡頭固定朝向對方場地（跟玩家平常一樣）
const LIM = { 'spike-me': 2, spike: 2, 'pass-me': 1, pass: 1, set: 1, 'block-stuff': 2, 'block-tool': 1, 'land-heavy': 2, point: 2 }, B0 = { 'spike-me': 1, spike: 1, 'pass-me': 1, 'block-stuff': 1, point: 1 }, got = {}; let over = false, fr = 0;
while (fr < (BRIEF ? 4500 : 7000) && Object.entries(BRIEF ? B0 : LIM).some(([k, v]) => (got[k] || 0) < v)) { const ev = await f(60, 1); fr += await cnt(); for (const e of ev) { if ((got[e] || 0) >= ((BRIEF ? B0 : LIM)[e] || 0)) continue; got[e] = (got[e] || 0) + 1; const id = `${e}-${got[e]}`;
    await shot(id + '-a'); let t = 0; for (const [n, s] of e === 'point' ? [[20, 'b'], [50, 'c'], [80, 'd']] : [[3, 'b'], [5, 'c'], [8, 'd']]) { await f(n - t); fr += n - t; t = n; await shot(id + '-' + s); } } }
console.log('抓到', JSON.stringify(got), '跑了', fr, '格');
// 直接放出來的特效（比賽中不一定剛好遇到）
for (const [n, code] of [['攔死', 'WORLD.ball.x=0;WORLD.ball.y=2.7;HOOKS.blockFx(0,2.7,WORLD.ball.z,"stuff")'], ['重扣落地', 'HOOKS.landFx(-WORLD.human.x*.6,0,22,true)']]) { await p.waitForTimeout(50); await f(60); await p.evaluate(code); await p.evaluate(() => { render(1 / 60); HOOKS.drawHUD(); }); await shot('x-' + n + '-a'); await f(5); await shot('x-' + n + '-b'); }
// 力道三級、防守動作三種、對方扣球、球在網後：把球擺在固定位置直接放出來（不推進模擬），並排看得出差別
const fire = async (n, pos, code, ks = [2, 6]) => { await f(30); for (let i = 0; i < 40 && !await p.evaluate(() => WORLD.state === 'play' && WORLD.human.y <= .05 && !WORLD.human.dive); i++) await f(20, 0); await p.evaluate(([pos, code]) => { const h = WORLD.human, b = WORLD.ball, s = h.x < 0 ? 1 : -1; FX2.live.length = 0; HOOKS.__at = new Function('h', 's', 'return ' + pos)(h, s); const q = HOOKS.__at; if (q[0] === 'cam') { const d = new THREE.Vector3(); cam.getWorldDirection(d); const L = Math.hypot(d.x, d.z); HOOKS.__at = [cam.position.x + d.x / L * q[1], q[2], cam.position.z + d.z / L * q[1]]; } HOOKS.__put = () => { const q = HOOKS.__at; b.x = b.ox = q[0]; b.y = b.oy = q[1]; b.z = b.oz = q[2]; b.trail.length = 0; }; HOOKS.__put(); b.vx = s * 16; b.vy = -7; b.vz = 0; new Function('h', 's', 'b', code)(h, s, b); }, [pos, code]); let t = 0; for (const k of ks) { await p.evaluate(m => { for (let i = 0; i < m; i++) { HOOKS.__put(); render(1 / 60); HOOKS.drawHUD(); } }, k - t); t = k; await shot(`w-${n}-${k}`); } };
await p.evaluate(([y, q]) => { CAMC.camYaw = CAMC.camYawT = y; CAMC.camPitch = CAMC.camPitchT = q; }, await p.evaluate(() => [CAMC.camYaw, CAMC.camPitch]));
for (const [n, t] of [['1輕吊', 0], ['2一般扣', 1], ['3重扣', 2]]) await fire(n, '["cam",6,2.6]', t ? `b.heavy=false;b.skPower=false;h.human=true;spikeFx(h,.6,${t});h.human=false;` : 'h.human=true;tipFx(h);h.human=false;');
for (const [n, c] of [['4接球', "touchFx(h,'pass',.6,'bump',false)"], ['5托球', "touchFx(h,'set',.6,'over',false)"], ['6飛撲', "HOOKS.hitFx(h,'pass',.6,'dig',18,true)"], ['7接重球完美', "touchFx(h,'pass',.95,'bump',true)"]]) await fire(n, '["cam",5,1.5]', c + ';');
await fire('8對方一般扣', '[s*.9,3,0]', "spikeFx(WORLD.players.find(q=>q.team!==h.team),.6,1);"); await fire('9對方重扣', '[s*.9,3,0]', "spikeFx(WORLD.players.find(q=>q.team!==h.team),.9,2);");
await fire('a球在網後', '[s*1.2,NETH-.25,0]', '', [1]); await fire('b球在網前', '[-s*1.2,NETH-.25,0]', '', [1]);
// 四個方向、轉播視角、第一人稱
const yaw0 = await p.evaluate(() => [CAMC.camYaw, CAMC.camPitch]);
await p.evaluate(() => { WORLD.human.human = true; }); for (const y of BRIEF ? [] : [0, 90, 180, 270]) { await p.evaluate(y => { CAMC.camYaw = CAMC.camYawT = y / 57.2958; CAMC.camPitch = CAMC.camPitchT = .02; }, y); await f(25); await shot(`y-方向-${y}`); }
await p.evaluate(() => { S.cam = 2; }); await f(60); await shot('y-轉播'); await p.evaluate(() => { S.cam = 0; });
// 比賽點、贏球、輸球的那一球
await p.evaluate(([y, q]) => { CAMC.camYaw = CAMC.camYawT = y; CAMC.camPitch = CAMC.camPitchT = q; }, yaw0);
await p.evaluate(() => { WORLD.score[WORLD.ME] = 24; WORLD.score[1 - WORLD.ME] = 20; WORLD.human.human = false; }); let g = 0, res = '';
await f(100); await shot('z-賽點'); for (; g < 200; g++) { const ev = await f(60, 1); if (ev.includes('point')) { const won = await p.evaluate(() => gameOver()); if (won) { res = '結束'; await shot('z-勝利-a'); for (const [n, s] of [[25, 'b'], [45, 'c'], [60, 'd']]) { await f(n); await shot('z-勝利-' + s); } break; } } }
await f(80); await shot('z-結算'); console.log(res, g, '格'); console.log('場上同時最多幾個圈、碰球特效最長幾秒：', await p.evaluate(() => [HOOKS.__mr, HOOKS.__ml].join('、')));
console.log(errs.length ? '頁面錯誤：' + [...new Set(errs)].slice(0, 5).join(' | ') : '沒有頁面錯誤'); await b.close(); S.close(); process.exit(errs.length ? 1 : 0);
