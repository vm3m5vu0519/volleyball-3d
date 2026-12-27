// 首次遊玩教學的測試＋截圖（暫時版，2026-12-07；src/ui/tutorial.js、src/sim/modes/training.js 的 tut*、src/data/drills.js 的 TUT）
//   1. 全新瀏覽器：主選單看得到大按鈕「第一次玩？兩分鐘學會」，沒有「重看教學」。
//   2. 進教學：每一關用真的鍵盤、滑鼠事件（Playwright 的 keyboard／mouse）把動作做對 → 會過關、會進下一關；
//      扣球關故意早跳一次看提示；玩家設定「起跳提示」關著也照樣有提示、而且設定值不會被改。
//   3. 打完迷你賽 → 完成畫面、記為做過、回主選單後大按鈕不見、換成「重看教學」；重新整理也記得。
//   4. 另一個全新瀏覽器：中途按「跳過教學」→ 回主選單、沒有記為做過、接著開一場快速比賽正常。
//   5. 手機橫向 844×390（觸控）：入口、卡片、比賽中、完成畫面都沒有超出畫面。
//   印出「從點入口到第一次扣到球」花幾秒遊戲時間。截圖在 out/tutorial/。
// 用法：npm run build && node tests/node/tutorial.mjs
// 做法：模擬手動一格一格推進（window.__manual），要按鍵的那一格才回到 Node 這邊送真的按鍵，所以時機跟電腦快慢無關。沒有顯示卡，用軟體繪圖。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'tutorial');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const SV = await serve([ROOT]), URL0 = `http://127.0.0.1:${SV.port}/test.html`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const PART = process.argv.slice(2).map(Number).filter(Boolean), part = n => !PART.length || PART.includes(n);   // 只跑其中幾段：node tests/node/tutorial.mjs 1 4 5
const T0 = Date.now(); let fail = 0; const errs = [];
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + '[' + ((Date.now() - T0) / 1000).toFixed(0) + 's] ' + m); if (!c) fail++; return c; };

async function open(ctxOpt) {
  const ctx = await browser.newContext(ctxOpt), p = await ctx.newPage(); p.setDefaultTimeout(30000);
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL0); await p.waitForFunction(() => typeof WORLD === 'object' && document.getElementById('mTut') && !document.getElementById('boot'), null, { timeout: 120000 });
  await p.waitForTimeout(2000); await p.keyboard.press('Shift');   // 主選單的開場動畫（封面）：按任何鍵跳過
  await p.waitForFunction(() => LBA.intro !== 1 && !document.querySelector('.lbIntro:not(.bye)'), null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(1800);
  // 網頁裡的小工具：一格一格推進（卡片開著＝暫停時不推進，跟真的主迴圈一樣）
  await p.evaluate(() => {
    const tick = () => { snap(); update(STEP); PRES.ALPHA = 1; updateCamera(STEP); HOOKS.drawHUD(); };   // 鏡頭每格照常跟（不畫 3D，截圖時才畫）
    window.__U = {
      tick(n = 1) { for (let i = 0; i < n; i++) { if (PRES.paused || WORLD.state === 'over' || WORLD.state === 'menu') { HOOKS.drawHUD(); break; } tick(); } },
      // 推進到 pred() 成立；回傳 推了幾格／-1 逾時／-2 暫停了（卡片）／-3 比賽結束
      run(pred, max) { for (let i = 0; i < max; i++) { if (pred()) return i; if (PRES.paused) { HOOKS.drawHUD(); return -2; } if (WORLD.state === 'over' || WORLD.state === 'menu') { HOOKS.drawHUD(); return -3; } tick(); } return -1; },
      draw() { render(1 / 60); HOOKS.drawHUD(); },
      // 一個元素有沒有整個在畫面裡
      inView(sel) { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { ok: r.width > 0 && r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }; },
    };
  });
  const ev = (f, a) => p.evaluate(f, a);
  const shot = async n => { await ev(() => __U.draw()); await p.screenshot({ path: path.join(OUT, n + '.png') }); };
  const tut = () => ev(() => MATCH.tut ? { i: MATCH.tut.i, k: MATCH.tut.k, n: MATCH.tut.n, need: MATCH.tut.need, rep: MATCH.tut.rep, okN: MATCH.tut.okN, whyN: MATCH.tut.whyN, why: MATCH.tut.why, first: MATCH.tut.first, over: MATCH.tut.over, card: TUU.card, paused: PRES.paused, state: WORLD.state } : null);
  return { ctx, p, ev, shot, tut };
}
const vis = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return !!e && !e.hidden && e.getClientRects().length > 0; }, sel);
// 關掉開頭的講話卡片（真的按鍵；卡片剛出現的半秒不收按鍵）
async function closeCard(P, how) { await P.p.waitForTimeout(650); if (how === 'click') await P.p.mouse.click(640, 360); else if (how === 'tap') await P.p.touchscreen.tap(422, 195); else await P.p.keyboard.press('Enter'); await P.ev(() => __U.tick(1)); }

// ───────────── 1～3：完整走一遍（桌機 1280×720）─────────────
if (part(1)) {
  const P = await open({ viewport: { width: 1280, height: 720 } }), { p, ev, shot, tut } = P;
  ok(await vis(p, '#mTut'), '全新瀏覽器：主選單看得到「第一次玩？兩分鐘學會」');
  ok(!(await vis(p, '#mTutMini')), '全新瀏覽器：沒有「重看教學」');
  ok(await ev(() => { const a = document.getElementById('mTut').getBoundingClientRect(), b = document.getElementById('mStart').getBoundingClientRect(); return a.bottom <= b.top + 1; }), '大按鈕排在「快速比賽」上面');
  ok(await ev(() => { const hit = id => { const r = document.getElementById(id).getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width * .3, r.top + r.height / 2); return !!e && !!e.closest('#' + id); }; return ['mTut', 'mStart', 'mTour', 'mTrain'].every(hit); }), '大按鈕和其他模式按鈕都點得到（不強迫）');
  await p.screenshot({ path: path.join(OUT, '0-主選單-入口.png') });
  // 玩家把「起跳提示」關掉：教學裡照樣要有提示，而且不能改到存的設定
  await ev(() => { S.jcue = 0; saveS(); window.__manual = 1; });
  await p.click('#mTut');
  let t = await tut();
  ok(t && t.i === 0 && t.k === 'spike' && t.card && t.paused, '點入口 → 進教學第 1 關（扣球），先出現角色講話的卡片、比賽停住');
  ok(await ev(() => WORLD.human && WORLD.human.role === 'oh' && MATCH.mode === 'train'), '教學裡玩家固定打左攻');
  await p.waitForTimeout(3000);   // 等角色模型載完再截圖
  await shot('1-扣球-0-卡片');
  await closeCard(P, 'key');
  t = await tut(); ok(!t.card && !t.paused, '按 Enter → 卡片收掉、比賽開始');
  ok(await ev(() => { const L = [...document.querySelectorAll('.tuKeysBox .tuKey')].map(e => e.textContent); return L.length === 2 && /空白鍵/.test(L[0]) && /左鍵/.test(L[1]); }), '畫面上只有這一關的兩顆鍵：空白鍵（跳）、滑鼠左鍵（扣）');
  await p.mouse.move(640, 380);

  const nums = [];   // 按跳那一刻，畫面上球旁邊倒數的數字
  // 扣球一次。byNum＝不看大字，照畫面上的數字倒數到這個數就按。bad＝故意做錯：照提示跳，但在空中不按扣球（早跳不一定會揮空：早 0.9 秒也常常還碰得到球，所以不拿它當做錯的例子）
  async function spike(tag, bad, byNum) {
    let r = await ev(() => __U.run(() => JCUE.on && JCUE.toPress > .2, 1500)); if (r < 0) return { fail: 'cue ' + r };
    const { rep, whyN } = await tut();   // 提示出現之後才記是第幾球（前面可能有一球隊友沒托好就重來了）
    if (tag) await shot(tag + '-等一下');
    const early = false, noSwing = !!bad;
    const cueLv0 = await ev(() => JCUE.show);
    if (!early) { r = byNum ? await ev(n => __U.run(() => { const c = hitCue(WORLD.human); return !c || c.t <= n; }, 400), byNum) : await ev(() => __U.run(() => JCUE.label === '跳！' || !JCUE.on, 400)); if (r < 0 || !(await ev(() => JCUE.on))) return { fail: 'now ' + r }; if (tag) await shot(tag + '-跳'); }
    const at = await ev(() => +JCUE.toPress.toFixed(2)), num = await ev(() => { const c = hitCue(WORLD.human); return c ? +c.t.toFixed(2) : null; }); nums.push(num);
    await p.keyboard.down('Space'); await ev(() => __U.tick(1)); await p.keyboard.up('Space');
    await ev(() => __U.run(() => WORLD.human.y > .15, 60));
    if (!noSwing) { await p.mouse.down(); await ev(() => __U.tick(1)); await p.mouse.up(); }
    await ev(() => __U.run(() => JCUE.fb && WORLD.time - JCUE.fbAt < .5, 30)); if (tag) await shot(tag + '-起跳後');
    await ev(r0 => __U.run(() => MATCH.tut.cred || MATCH.tut.rep !== r0 || MATCH.tut.k !== 'spike', 500), rep);
    const cred = await ev(() => !!MATCH.tut.cred); if (!cred) await ev(w => __U.run(() => MATCH.tut.whyN !== w, 400), whyN);
    const a = await tut(), ui = await ev(() => ({ hint: (h => h && !h.hidden ? h.textContent : '')(document.querySelector('.tuHint')), okShown: !document.querySelector('.tuOk').hidden }));
    return { at, num, lv: cueLv0, early, noSwing, whyN, cred, why: cred ? '' : a.why, hint: ui.hint, okShown: ui.okShown, fb: await ev(() => JCUE.fb), n: a.n };
  }
  ok(await ev(() => +S.jcue === 0 && __U.run(() => JCUE.on, 1500) >= 0), '設定「起跳提示」關著，教學裡照樣出現起跳提示');
  ok(await ev(() => { const g = document.getElementById('hud').getContext('2d'), d = Math.min(devicePixelRatio || 1, 1.5); return g.getImageData(600 * d, 20 * d, 1, 1).data[3] === 0 && g.getImageData(680 * d, 20 * d, 1, 1).data[3] === 0; }), '前幾關不畫計分板（比分牌的位置是空的）');
  // 扣球要看結果：對方碰到或落在場內才算。沒成功的球（掛網、出界、被攔）要有對應的提示，而且不能同時寫「做對了」
  let s, spTry = 0; const spLog = [];
  for (; spTry < 12;) { spTry++; s = await spike(spTry === 1 ? '1-扣球-1' : null, false); if (s.fail) { spLog.push('沒托好'); continue; } spLog.push(s.cred ? '成功' : s.why); if (s.cred) break;
    ok(['net', 'out', 'blocked', 'miss', 'noset'].includes(s.why) && s.hint.length > 4 && !s.okShown, `扣到但沒成功（${s.why}）→ 不算做對，提示「${s.hint}」`); await ev(() => __U.run(() => MATCH.tut.repT < .2 && !MATCH.tut.cred, 400)); }
  t = await tut();
  ok(s.cred && t.n === 1, `照提示按跳、空中按左鍵 → 球打進對方場內（或對方碰到）才算做對 1 次：第 ${spTry} 球成功（${spLog.join('、')}；按的時候離最佳時機 ${s.at}s，回饋「${s.fb}」）`);
  const first = t.first;
  ok(first > 0 && first < 30, `★ 從點入口到第一次扣到球：${first === null ? '沒量到' : first.toFixed(1)} 秒遊戲時間（目標 30 秒內）`);
  await ev(() => __U.run(() => !MATCH.tut.cred, 300));   // 等下一球開始
  // 故意跳起來不按扣球 → 這一球結束時要有具體提示
  s = await spike(null, true);
  await ev(w => __U.run(() => MATCH.tut.whyN !== w, 600), s.whyN);
  const hintTx = await ev(() => { const e = document.querySelector('.tuHint'); return e && !e.hidden ? e.textContent : ''; });
  if (s.early) ok(/太早/.test(hintTx) && /空白/.test(hintTx), `故意早跳（早 ${s.at}s）→ 提示「${hintTx}」`);
  else ok(/在空中按/.test(hintTx) && /左鍵/.test(hintTx), `故意跳起來不按扣球 → 提示「${hintTx}」`);
  await shot('1-扣球-2-做錯提示');
  ok(s.lv === 1 && await ev(() => tutCue() === 1), `第二球：大字收起來，只剩縮圈（畫的程度 ${s.lv}）`);
  let spTry2 = 0, sawTip = '', lvs = [], last = 0; const N = await ev(() => +/剩 ([\d.]+)/.exec(TUT[0].lv[0].tip)[1]);
  for (let k = 0; k < 20 && (await tut()).k === 'spike' && (await tut()).n < 3; k++) { spTry2++; await ev(() => __U.run(() => !MATCH.tut.cred && MATCH.tut.repT < .2, 400));
    if ((await tut()).n === 2 && !sawTip) { await ev(() => __U.run(() => !!hitCue(WORLD.human), 600)); sawTip = await ev(() => { const e = document.querySelector('.tuHint'); return e && !e.hidden ? e.textContent : ''; }); await shot('1-扣球-3-最後一球沒有大字'); }
    s = await spike(null, false, N); lvs.push(s.lv); if (s.cred && s.lv === 0) last++; }
  ok(/跟比賽一樣/.test(sawTip) && /數字/.test(sawTip), `最後一球開始時說明要看什麼：「${sawTip}」`);
  ok(lvs.includes(0), `最後一球：大字、縮圈都不畫（後面每一球畫的程度：${lvs.join('、')}）；照畫面上的數字倒數到 ${N} 就按 → ${last ? '沒有大字也過關' : '退回有圈的提示才過'}（按的時候數字 ${nums.join('、')}）`);
  await ev(() => __U.run(() => MATCH.tut.k !== 'spike', 300)); await ev(() => __U.tick(1));
  t = await tut(); ok(t.i === 1 && t.k === 'move' && t.card, `扣進 3 次 → 過關（後兩次成功又試了 ${spTry2} 球），自動進第 2 關（移動和瞄準），出現卡片`);
  ok(/扣球學會了/.test(await ev(() => document.querySelector('.tuCard').textContent)), '卡片上寫上一關學會了');
  await shot('2-移動-0-卡片');
  await closeCard(P, 'key'); await p.mouse.move(640, 380);
  ok(await ev(() => { const L = [...document.querySelectorAll('.tuKeysBox .tuKey')].map(e => e.textContent); return L.length === 2 && /W/.test(L[0]) && /A/.test(L[0]) && /轉滑鼠/.test(L[1]); }), '移動關顯示 WASD 四顆鍵和「轉滑鼠」');
  // 第一球先站著不動 → 球落地、提示要跑過去
  { const w = (await tut()).whyN; await ev(x => __U.run(() => MATCH.tut.whyN !== x || MATCH.tut.k !== 'move', 900), w); const h2 = await ev(() => { const e = document.querySelector('.tuHint'); return e && !e.hidden ? e.textContent : ''; }); ok(/地上的圈/.test(h2) && /W/.test(h2), `站著不動讓球落地 → 提示「${h2}」`); }
  // 用 WASD 跑到落點（照鏡頭方向換算要按哪幾顆）
  let mvShot = 0, mvTry = 0;
  for (; mvTry < 8 && (await ev(() => MATCH.tut.k === 'move' && MATCH.tut.n < 2)); mvTry++) {
    await ev(() => __U.run(() => WORLD.state === 'play' && MATCH.tut.repT < .3 && !MATCH.tut.cred, 400)); const down = new Set(); let d0 = null;
    for (let i = 0; i < 150; i++) {
      const st = await ev(() => { const T = MATCH.tut, h = WORLD.human; if (T.k !== 'move' || T.n >= 2 || T.cred || WORLD.state !== 'play') return null; const L = predict(0); if (!L) return null;
        const dx = L.x - h.x, dz = L.z - h.z, d = Math.hypot(dx, dz), bf = CAMC.camFwd, f = dx * bf.x + dz * bf.z, r = dx * -bf.z + dz * bf.x;
        return { d, keys: d < .3 ? [] : [Math.abs(f) > .2 ? (f > 0 ? 'KeyW' : 'KeyS') : null, Math.abs(r) > .2 ? (r > 0 ? 'KeyD' : 'KeyA') : null].filter(Boolean) }; });
      if (!st) break; if (d0 === null) d0 = st.d;
      for (const k of [...down]) if (!st.keys.includes(k)) { await p.keyboard.up(k); down.delete(k); }
      for (const k of st.keys) if (!down.has(k)) { await p.keyboard.down(k); down.add(k); }
      if (!mvShot && i === 8) { await shot('2-移動-1-跑向落點'); mvShot = 1; }
      await ev(() => __U.tick(3)); }
    for (const k of down) await p.keyboard.up(k);
    const n0 = (await tut()).n; await ev(() => __U.run(() => WORLD.state !== 'play' || MATCH.tut.cred, 300)); await ev(() => __U.tick(2));
    if (mvTry === 0) ok((await tut()).n >= 1, `用 WASD 跑到落點圈（一開始離 ${d0 === null ? '?' : d0.toFixed(1)} 公尺）→ 算做對 1 次`); }
  ok(await ev(() => MATCH.tut.k === 'move' && MATCH.tut.n === 2), `跑到落點 2 次（試了 ${mvTry} 球）→ 換成瞄準`);
  // 瞄準：轉滑鼠把準星移到發亮的那半邊（滑鼠鎖定時用真的滑鼠移動；無頭瀏覽器沒有相對位移的話改送帶 movementX 的滑鼠事件）
  await ev(() => __U.run(() => WORLD.state === 'serve' && WORLD.server === WORLD.human, 400));
  const aimInfo = async () => ev(() => { __U.draw(); __U.tick(2); const T = MATCH.tut; return { z: cursorG.z * (T.aimSide || 1), x: +cursorG.x.toFixed(1), st: WORLD.state, ok: cursorG.ok, n: T.n, k: T.k, side: tutAim(), lock: document.pointerLockElement === g3, yaw: CAMC.camYaw }; });
  // 滑鼠鎖定時瀏覽器給的是相對位移（movementX）；Playwright 的 mouse.move 給不出穩定的相對位移，所以直接送帶 movementX 的滑鼠事件給畫布（走的是遊戲同一個事件處理）
  const synth = true; let aimMoves = 0; const mm = async dx => { await ev(d => { g3.dispatchEvent(new MouseEvent('mousemove', { movementX: d, movementY: 0, bubbles: true })); }, dx); };
  ok((await aimInfo()).side !== 0, '瞄準：對方半邊場地發亮（tutAim 有值）'); await shot('2-移動-2-瞄準');
  for (let rep = 0; rep < 2; rep++) { let a = await aimInfo(); const n0 = a.n, dir = 40 * a.side * (await ev(() => WORLD.ME ? -1 : 1));   // 鏡頭往目標那一邊轉（紅隊：往右轉＝準星的 z 變大）
    for (let i = 0; i < 40 && a.k === 'move' && a.n === n0; i++) { if (a.z > 1) { await ev(() => __U.tick(40)); a = await aimInfo(); continue; } await mm(dir); aimMoves++; await ev(() => __U.tick(6)); a = await aimInfo(); }
    if (a.n === n0 && a.k === 'move') console.log('  （瞄準沒過）', JSON.stringify(a));
    if (rep === 0) { ok(a.n === n0 + 1 || a.k !== 'move', `準星移到發亮的那半邊停半秒 → 算做對（${synth ? '用帶位移的滑鼠事件' : '用真的滑鼠移動'}，滑鼠${a.lock ? '有' : '沒有'}鎖定）`); await ev(() => __U.run(() => !MATCH.tut.cred || MATCH.tut.k !== 'move', 200)); } }
  await ev(() => __U.run(() => MATCH.tut.k !== 'move', 300)); await ev(() => __U.tick(1));
  t = await tut(); ok(t.i === 2 && t.k === 'recv' && t.card, `瞄準 2 次（滑鼠動了 ${aimMoves} 下）→ 過關，進第 3 關（接球）`);
  await shot('3-接球-0-卡片');

  // 接球：按住滑鼠右鍵等球
  await closeCard(P, 'click'); t = await tut(); ok(!t.card && !t.paused, '點一下 → 卡片收掉');
  { const ft = await ev(() => { const L = predict(0); return L ? L.t : 0; }); ok(ft > 2.1, `接球關第一球：開始後 ${ft.toFixed(1)} 秒才落地（以前約 1.6 秒）`); }
  await p.mouse.move(640, 380); await p.mouse.down({ button: 'right' });
  await ev(() => __U.run(() => WORLD.ball.vy < 0 && WORLD.ball.y < 3.4, 300)); await shot('3-接球-1-按住等球');
  await ev(() => __U.run(() => MATCH.tut.n >= 1 || MATCH.tut.k !== 'recv', 600)); t = await tut();
  ok(t.k === 'recv' && t.n === 1, '按住右鍵站著 → 接到球，算做對 1 次'); await shot('3-接球-2-接到');
  await p.mouse.up({ button: 'right' });
  // 第二球先不按：球落地 → 提示；再按住接起來
  const why1 = t.whyN; await ev(w => __U.run(() => MATCH.tut.whyN !== w || MATCH.tut.k !== 'recv', 900), why1);
  const hint2 = await ev(() => { const e = document.querySelector('.tuHint'); return e && !e.hidden ? e.textContent : ''; });
  ok(/按住/.test(hint2) && /右鍵/.test(hint2), `沒按接球鍵讓球落地 → 提示「${hint2}」`);
  await p.mouse.down({ button: 'right' });
  await ev(() => __U.run(() => MATCH.tut.k !== 'recv', 1500)); await p.mouse.up({ button: 'right' }); await ev(() => __U.tick(1));
  t = await tut(); ok(t.i === 3 && t.k === 'serve' && t.card, '接到 2 次 → 過關，進第 4 關（發球）');
  await shot('4-發球-0-卡片');

  // 發球：左鍵拋球，球掉回手的高度再按左鍵
  async function serveOnce(tag) {
    const r = await ev(() => __U.run(() => WORLD.state === 'serve' && WORLD.server === WORLD.human && !WORLD.ball.toss && WORLD.stT > .4, 600)); if (r < 0) return false;
    if (tag) await shot(tag + '-準備');
    await p.mouse.down(); await ev(() => __U.tick(1)); await p.mouse.up();
    await ev(() => __U.run(() => WORLD.ball.toss && WORLD.ball.vy < 0 && WORLD.ball.y < WORLD.human.y + HANDUP + .45, 200)); if (tag) await shot(tag + '-拋起來');
    await p.mouse.down(); await ev(() => __U.tick(1)); await p.mouse.up();
    return true;
  }
  await closeCard(P, 'key'); await p.mouse.move(640, 380);
  ok(await ev(() => document.querySelectorAll('.tuKeysBox .tuKey').length === 2), '發球關顯示兩步（按一下拋球、再按一下打出去）');
  for (let k = 0; k < 6 && (await tut()).k === 'serve'; k++) { const n0 = (await tut()).n; await serveOnce(k === 0 ? '4-發球-1' : null); await ev(n => __U.run(() => MATCH.tut.n !== n || MATCH.tut.k !== 'serve' || WORLD.state === 'point', 700), n0);
    if (k === 0) { ok((await tut()).n === 1, '拋球＋擊球 → 發進對方場內，算做對 1 次'); await shot('4-發球-2-發出去'); }
    await ev(() => __U.run(() => MATCH.tut.k !== 'serve' || (WORLD.state === 'serve' && !MATCH.tut.cred), 400)); }
  await ev(() => __U.tick(1)); t = await tut(); ok(t.i === 4 && t.k === 'block' && t.card, '發進 2 次 → 過關，進第 5 關（攔網）');
  await shot('5-攔網-0-卡片');

  // 攔網：看到「攔！」按 E
  await closeCard(P, 'key');
  ok(await ev(() => { const L = [...document.querySelectorAll('.tuKeysBox .tuKey')].map(e => e.textContent); return L.length === 2 && /正前方/.test(L[0]) && /E/.test(L[1]); }), '攔網關顯示兩步：先走到正前方、再按 E');
  let walked = 0, blkBig = 0, blkClash = 0; let blkTry = 0, blkShot = 0, blkJump = 0, sideHint = ''; const blkT0 = await ev(() => WORLD.time);
  for (; blkTry < 40 && (await tut()).k === 'block'; blkTry++) {
    const rep = (await tut()).rep; let r = await ev(r0 => __U.run(() => BCUE.on || MATCH.tut.rep !== r0 || MATCH.tut.k !== 'block', 900), rep); if (r < 0 || !(await ev(() => BCUE.on))) continue;
    if (!blkShot) await shot('5-攔網-1-等一下');
    // 自己走的那一球：照鏡頭方向按 A／D 走到頭上有箭頭的人面前
    if (await ev(() => MATCH.tut.walk)) { walked++; let dn = null; for (let i = 0; i < 40; i++) { const k = await ev(() => { const h = WORLD.human, I = WORLD.ball.setInfo, a = I && I.hitter; if (!a || a.team === WORLD.ME || h.y > 0 || BCUE.label === '攔！' || BCUE.label === '快攔！') return null; const dz = a.z - h.z; if (Math.abs(dz) < .35) return null; return dz * CAMC.camFwd.x > 0 ? 'KeyD' : 'KeyA'; }); if (k !== dn) { if (dn) await p.keyboard.up(dn); if (k) await p.keyboard.down(k); dn = k; } if (!k) break; await ev(() => __U.tick(2)); } if (dn) await p.keyboard.up(dn); if (walked === 1) await shot('5-攔網-4-自己走過去'); }
    r = await ev(r0 => __U.run(() => BCUE.label === '攔！' || BCUE.label === '快攔！' || MATCH.tut.rep !== r0, 300), rep); if (!(await ev(() => BCUE.on))) continue;
    if (!blkShot) await shot('5-攔網-2-攔');
    await p.keyboard.down('KeyE'); await ev(() => __U.tick(1)); await p.keyboard.up('KeyE'); blkJump++;
    await ev(() => __U.tick(12)); if (!blkShot) { await shot('5-攔網-3-起跳後'); blkShot = 1; }
    await ev(r0 => __U.run(() => MATCH.tut.rep !== r0 || MATCH.tut.k !== 'block', 400), rep);
    { const c = await ev(() => { const o = document.querySelector('.tuOk'), h = document.querySelector('.tuHint'); return !!o && !!h && !o.hidden && !h.hidden; }); if (c) blkClash++; }
    if (await ev(() => MATCH.tut.k === 'block' && MATCH.tut.why === 'side')) sideHint = await ev(() => { const e = document.querySelector('.tuHint'); return e && !e.hidden ? e.textContent : ''; }) || sideHint;
  }
  const blk = await ev(() => ({ good: MATCH.tut.goodLast, t: WORLD.time, sk: WORLD.players.every(p => !(p.sk > 0)) }));
  await ev(() => __U.tick(1)); t = await tut();
  ok(t.i === 5 && t.k === 'mini' && t.card, `照攔網提示按 → 過關：${blkTry} 球裡跳了 ${blkJump} 次，（其中 ${blk.good} 次是時機剛好但沒碰到球，一樣算過；自己走過去 ${walked} 球），花了 ${(blk.t - blkT0).toFixed(0)} 秒遊戲時間；進第 6 關（迷你賽）`);
  ok(walked > 0, '第二球換自己走到攻擊的人面前'); ok(!blkClash, '攔網：「過關」和失敗提示沒有同時出現');
  if (sideHint) ok(/時機對了/.test(sideHint), `時機對但沒碰到球 → 不算做對，提示「${sideHint}」`);
  ok(blk.sk, '前五關沒有人集氣（不會自動發動技能、不跳技能演出）');
  ok(/Q/.test(await ev(() => document.querySelector('.tuCard').textContent)), '迷你賽的卡片有寫技能怎麼放（量表滿了按 Q）');
  ok(await ev(() => +S.jcue === 0 && JSON.parse(localStorage.getItem('fb-set')).jcue === 0), '教學中沒有改到玩家存的「起跳提示」設定（還是關）');
  await shot('6-迷你賽-0-卡片');

  // 迷你賽：輪到自己發球就發、球舉給自己就照提示扣，其他交給隊友。打到有一隊 3 分
  await closeCard(P, 'key'); await p.mouse.move(640, 380);
  let miniShot = 0, guard = 0, simT0 = await ev(() => WORLD.time);
  for (; guard < 400; guard++) {
    const r = await ev(() => __U.run(() => MATCH.tut.over || (WORLD.state === 'serve' && WORLD.server === WORLD.human && !WORLD.ball.toss && WORLD.stT > .4) || JCUE.label === '跳！', 1800));
    if (r === -3 || await ev(() => !MATCH.tut || MATCH.tut.over)) break;
    if (await ev(() => WORLD.state === 'serve' && WORLD.server === WORLD.human && !WORLD.ball.toss)) { await serveOnce(null); await ev(() => __U.tick(30)); if (!miniShot) { await shot('6-迷你賽-1-比賽中'); miniShot = 1; } }
    else if (await ev(() => JCUE.label === '跳！')) { await p.keyboard.down('Space'); await ev(() => __U.tick(1)); await p.keyboard.up('Space'); await ev(() => __U.run(() => WORLD.human.y > .15, 60)); await p.keyboard.down('KeyJ'); await ev(() => __U.tick(1)); await p.keyboard.up('KeyJ'); await ev(() => __U.tick(40)); }
  }
  await ev(() => __U.tick(1));
  const fin = await ev(() => ({ over: !!(MATCH.tut && MATCH.tut.over), fin: TUU.fin, sc: WORLD.score.slice(), me: WORLD.ME, t: WORLD.time, done: JSON.parse(localStorage.getItem('vb-tut') || 'null'), tx: (document.querySelector('.tuFin') || {}).textContent || '' }));
  ok(fin.over && fin.fin && Math.max(...fin.sc) === 3, `迷你賽打到 3 分結束（${fin.sc[fin.me]}：${fin.sc[1 - fin.me]}，花了 ${(fin.t - simT0).toFixed(0)} 秒遊戲時間）→ 完成畫面`);
  ok(fin.done && fin.done.done === 1, '記下「教學做過」（存檔鍵 vb-tut）');
  ok(['扣球', '移動和瞄準', '接球', '發球', '攔網', '快速比賽', '全國大賽'].every(w => fin.tx.includes(w)), '完成畫面列出學會的招式，有「快速比賽」「全國大賽」按鈕');
  await p.waitForTimeout(400); await p.screenshot({ path: path.join(OUT, '7-完成畫面.png') });
  const total = await ev(() => WORLD.time - MATCH.tut.t0);
  console.log(`  整段教學（腳本玩家，含故意做錯兩次）：${total.toFixed(0)} 秒遊戲時間`);
  await p.click('.tuFin [data-to=menu]'); await p.waitForTimeout(300);
  ok(await ev(() => !document.getElementById('vMenu').hidden && WORLD.state === 'menu' && !MATCH.tut && !document.getElementById('tut') && !PRES.paused), '按「回主選單」→ 回到主選單，教學畫面收掉');
  await p.click('#mMore'); await p.waitForTimeout(300); ok(!(await vis(p, '#mTut')) && await vis(p, '#mTutMini'), '主選單的大按鈕不見了，「更多」裡多了「重看教學」');
  await p.screenshot({ path: path.join(OUT, '8-主選單-做過之後.png') });
  await p.reload(); await p.waitForFunction(() => typeof WORLD === 'object' && document.getElementById('mTutMini'), null, { timeout: 120000 }); await p.waitForTimeout(800);
  await p.click('#mMore'); await p.waitForTimeout(300); ok(!(await vis(p, '#mTut')) && await vis(p, '#mTutMini'), '重新整理之後還是記得做過');
  await p.evaluate(() => { window.__manual = 1; }); await p.click('#mTutMini');
  ok(await p.evaluate(() => !!MATCH.tut && TUU.card && MATCH.tut.i === 0), '「重看教學」可以再進一次'); await p.evaluate(() => tutSkip());
  await P.ctx.close();
}

// ───────────── 4：中途跳過 ─────────────
if (part(4)) {
  const P = await open({ viewport: { width: 1280, height: 720 } }), { p, ev, shot, tut } = P;
  await ev(() => { window.__manual = 1; }); await p.click('#mTut'); await closeCard(P, 'key'); await ev(() => __U.tick(90));
  ok(await ev(() => inMatch() && !!MATCH.tut), '第二個全新瀏覽器：進教學、開始第一關');
  { const r = await ev(() => { hint(fillHint(TUT[0].lv[0].tip, 'spike')); const h = document.querySelector('.tuHint'), a = h.querySelector('i').getBoundingClientRect(), b = h.querySelector('span').getBoundingClientRect(), c = getComputedStyle(h); return { d: c.display, w: c.flexWrap, dir: c.flexDirection, a: [a.left, a.top, a.width, a.height].map(Math.round), b: [b.left, b.top, b.width, b.height].map(Math.round) }; }); await shot('9-兩行提示'); ok(r.a[0] + r.a[2] <= r.b[0] + 1 && r.a[1] < r.b[1] + r.b[3], `兩行的提示：頭像在左、字在右（${JSON.stringify(r)}）`); }
  await p.keyboard.press('Escape'); await ev(() => __U.tick(1));
  ok(await ev(() => PRES.paused && !document.getElementById('vPause').hidden) && await vis(p, '.tuSkip'), '按 Esc → 暫停選單，「跳過教學」還在');
  await shot('9-暫停時的跳過按鈕');
  await p.click('.tuSkip'); await p.waitForTimeout(300);
  ok(await ev(() => !document.getElementById('vMenu').hidden && document.getElementById('vPause').hidden && WORLD.state === 'menu' && !MATCH.tut && !document.getElementById('tut') && !PRES.paused && MATCH.mode === 'free'), '按「跳過教學」→ 回主選單，教學畫面收掉、沒有停在暫停');
  ok(await vis(p, '#mTut') && await ev(() => localStorage.getItem('vb-tut') === null), '跳過不算做過：大按鈕還在');
  // 第 3 關中途關掉網頁 → 大按鈕還在、從第 3 關接著學
  await p.click('#mTut'); await closeCard(P, 'key'); await ev(() => { tutGo(2); HOOKS.drawHUD(); }); await closeCard(P, 'key'); await ev(() => __U.tick(30)); await p.keyboard.press('Escape'); await ev(() => __U.tick(1));   // 比賽中滑鼠鎖著，先按 Esc 才點得到
  await p.click('.tuSkip'); await p.waitForTimeout(300);
  ok(await vis(p, '#mTut') && /接著學：接球/.test(await p.textContent('#mTut')), `第 3 關離開 → 大按鈕還在：「${(await p.textContent('#mTut')).trim()}」`); await p.screenshot({ path: path.join(OUT, '9-主選單-接著學.png') });
  await p.click('#mTut'); await ev(() => HOOKS.drawHUD()); ok((await tut()).k === 'recv' && (await tut()).card, '再按一次 → 從第 3 關接著學，不用重來'); await p.click('.tuSkip'); await p.waitForTimeout(300);
  // 大招橫幅的暖身（先把技能名的字排版好）：畫面上不能看得到
  { const op = await ev(async () => { cutinWarm('強力扣球精準扣球破牆扣球'); const L = [...document.querySelectorAll('.cutin')]; let m = 0, n = 0; const t0 = performance.now(); while (performance.now() - t0 < 520) { for (const e of L) if (e.isConnected) { m = Math.max(m, +getComputedStyle(e).opacity); n++; } await new Promise(r => setTimeout(r, 15)); } return { m, n, k: L.length }; });
    ok(op.k === 2 && op.n > 4 && op.m <= .02, `大招橫幅暖身時看不見（兩條、量了 ${op.n} 次，最不透明 ${op.m}）`); }
  // 接著打一場快速比賽
  await p.click('#mStart'); await p.waitForTimeout(400); await p.click('#pGo'); await p.waitForTimeout(600);
  await ev(() => { PRES.paused = false; for (let i = 0; i < 240; i++) { snap(); update(STEP); } HOOKS.drawHUD(); });
  ok(await ev(() => inMatch() && !!WORLD.human && MATCH.mode === 'free' && !MATCH.tut && !document.getElementById('tut') && WORLD.players.length >= 8), '跳過之後開快速比賽正常（推進 240 格沒有出錯）');
  ok(await ev(() => firstGame()), '還沒打完過一場 → 任務和要球說明先不顯示'); await shot('10-第一場比賽'); { const T0b = await ev(() => { const a = document.createElement('div'); a.id = 'tut'; a.innerHTML = '<div class="tuSide"><div class="tuKeysBox">' + keysHTML(TUT[5], false) + '</div></div>'; document.body.appendChild(a); const r = a.querySelector('.tuKeys').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }); await p.screenshot({ path: path.join(OUT, '6-迷你賽-按鍵縮小.png') }); await ev(() => document.getElementById('tut').remove()); ok(T0b[1] <= 170, `迷你賽的按鍵說明縮小：${T0b.join('×')}`); }
  { // 每一種得分原因都寫得出一句話，而且分得出是哪一邊
    const L = await ev(() => { const me = WORLD.ME, h = WORLD.human, m = WORLD.players.find(p => p.team === me && p !== h), o = WORLD.players.find(p => p.team !== me), R = [], W = ['', '掛網！', '出界！', '連擊犯規', '四次擊球', '攻擊發球犯規', '後排攻擊犯規', '發球打到隊友', '後排球員攔網犯規', '攔網觸網！', '從標竿外過網', '紅隊站位重疊犯規'];
      for (const w of [me, 1 - me]) for (const y of W) for (const k of ['srv', 'atk', 'blk', 'oth']) for (const by of [h, m, o]) { const F = { w, why: y, k, tip: false, by: by.id, bt: by.team, tch: 1, pk: 'kill', pp: (w === me ? h : o).id, pt: w }, r = pointLine(F, me, h); R.push([r.tx, r.res]); }
      R.push(['*' + pointLine({ w: 1 - me, why: '', k: 'oth', by: m.id, bt: me, tch: 2, hit: h.id, hj: false }, me, h).tx, '對手得分']); return R; });
    const U = [...new Set(L.map(x => x[0] + '｜' + x[1]))]; ok(U.every(x => x.length > 6 && !/undefined|null|NaN|！｜/.test(x)), `得分原因 ${U.length} 種句子都有字`); for (const x of U) console.log('    ' + x); }
  { // 實際讓對手扣球落在場內、讓隊友出界，各拍一張
    for (const [n, f] of [['11-失分-落在旁邊', () => { const h = WORLD.human, o = WORLD.players.find(p => p.team !== WORLD.ME); WORLD.state = 'play'; Object.assign(WORLD.ball, { hitK: 'atk', lastTeam: o.team, lastP: o, touches: 0, prevHit: null, tip: false }); WORLD.lastLand = { x: h.x + .6, z: h.z + .5 }; HOOKS.point(1 - WORLD.ME); }], ['12-得分-對手出界', () => { const o = WORLD.players.find(p => p.team !== WORLD.ME); WORLD.state = 'play'; Object.assign(WORLD.ball, { hitK: 'atk', lastTeam: o.team, lastP: o, touches: 0, prevHit: null, tip: false }); HOOKS.point(WORLD.ME, '出界！'); }]]) { await ev(f); await ev(() => __U.tick(6)); await shot(n); } }
  ok(await ev(() => { endMatch(); return !firstGame(); }), '打完一場 → 任務和要球說明出現'); await ev(() => { toMenu('vMenu'); document.getElementById('mStart').click(); }); await p.waitForTimeout(300); await p.click('#pGo'); await p.waitForTimeout(500); await ev(() => { PRES.paused = false; for (let i = 0; i < 240; i++) { snap(); update(STEP); } HOOKS.drawHUD(); }); await shot('13-第二場比賽');
  // 結算頁的「去配點」：沒有沒配的點就不出現；有的話顯示點數，按了到「我的球隊」的那一頁
  { const r = await ev(() => { if (document.pointerLockElement) document.exitPointerLock(); PRES.paused = false; toMenu('vMenu'); const pf = profCur(), b = document.getElementById('bPts'); pf.spp = 0; for (const k in pf.mates) pf.mates[k].spp = 0; const base = ptsLeft(pf).n, me0 = ptsLeft(pf).me; ptsBtn(); const h0 = b.hidden; pf.spp = 3; pf.alloc[Object.keys(pf.alloc).find(k => pf.alloc[k] > 0)]--; ptsBtn(); show('vOver'); /* 專精點不算在內 */ return { base, h0, h1: b.hidden, tx: b.textContent, n: ptsLeft(pf).me, me0 }; });
    ok(r.h0 === !(r.base > 0) && !r.h1 && r.tx.includes('+' + r.n) && r.n === r.me0 + 1, `結算頁：沒配的點 ${r.base} 點時按鈕${r.h0 ? '不出現' : '出現'}；拿回 1 點能力點（專精點不算） → 出現「${r.tx}」`);
    await p.waitForTimeout(300); await p.click('#bPts'); await p.waitForTimeout(300);
    ok(await ev(() => !document.getElementById('vTree').hidden && TV.page === 'me'), '按「去配點」→ 到「我的球隊」的「我的角色」分頁（配點、專精在這頁）'); await p.screenshot({ path: path.join(OUT, '9-去配點之後.png') }); await ev(() => { profCur().spp = 0; profSave(); }); }
  // 主選單的「我的球隊」
  await ev(() => toMenu('vMenu')); await p.waitForTimeout(300); await p.click('#mTeam'); await p.waitForTimeout(300); ok(await ev(() => !document.getElementById('vTree').hidden), '主選單次要按鈕「我的球隊」→ 進得去');
  ok(await ev(() => { renderHelp(); return !/主選單「我的角色」/.test(document.getElementById('vHelp').textContent) && /我的球隊/.test(document.getElementById('vHelp').textContent); }), '操作說明不再寫不存在的「主選單『我的角色』」，改寫「我的球隊」');
  // 卡片開著的時候直接跳過
  await ev(() => { PRES.paused = false; if (document.pointerLockElement) document.exitPointerLock(); toMenu('vMenu'); }); await p.waitForTimeout(300); await p.click('#mTut'); await p.waitForTimeout(200); await p.click('.tuSkip'); await p.waitForTimeout(200);
  ok(await ev(() => !document.getElementById('vMenu').hidden && !MATCH.tut && !PRES.paused && WORLD.state === 'menu'), '卡片開著時按「跳過教學」也能離開');
  await P.ctx.close();
}

// ───────────── 5：手機橫向 844×390（觸控）─────────────
if (part(5)) {
  const P = await open({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), { p, ev, shot, tut } = P;
  ok(await ev(() => document.documentElement.scrollWidth <= innerWidth + 1), '手機橫向：主選單沒有水平捲動');
  await ev(() => document.getElementById('mTut').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300);
  const mb = await ev(() => __U.inView('#mTut')); ok(mb && mb.ok, `手機橫向：入口按鈕整顆在畫面裡（${JSON.stringify(mb)}）`);
  await p.screenshot({ path: path.join(OUT, 'm-0-主選單-入口.png') });
  await ev(() => { window.__manual = 1; }); await p.tap('#mTut'); await p.waitForTimeout(2500);
  let b = await ev(() => __U.inView('.tuCardIn')); ok(b && b.ok, `手機橫向：講話卡片整張在畫面裡（${JSON.stringify(b)}）`);
  ok(await ev(() => /跳/.test(document.querySelector('.tuCard .tuKeys').textContent) && !!document.querySelector('.tuCard .tuK.tch')), '觸控：按鍵圖示換成畫面上的按鈕名字（跳、扣球）');
  await shot('m-1-扣球-卡片');
  await closeCard(P, 'tap'); ok(!(await tut()).card, '手機：點一下卡片 → 開始');
  await ev(() => __U.run(() => JCUE.on, 1500)); await shot('m-2-扣球-比賽中');
  const hs = await ev(() => ({ h: __U.inView('.tuHead'), s: __U.inView('.tuSide'), k: __U.inView('.tuSkip'), sw: document.documentElement.scrollWidth <= innerWidth + 1,
    joy: (() => { const s = document.querySelector('.tuSide').getBoundingClientRect(); return s.bottom <= innerHeight * .62; })() }));
  ok(hs.h.ok && hs.s.ok && hs.k.ok && hs.sw, `手機橫向：標題列、按鍵說明、跳過按鈕都在畫面裡（${JSON.stringify(hs.s)}）`);
  ok(hs.joy, '手機橫向：按鍵說明在左上，不壓到左下的搖桿');
  for (const i of [1, 2, 3, 4]) { await ev(k => { tutGo(k); HOOKS.drawHUD(); }, i); await p.waitForTimeout(300); b = await ev(() => __U.inView('.tuCardIn')); ok(b && b.ok, `手機橫向：第 ${i + 1} 關卡片在畫面裡`); await shot(`m-3-第${i + 1}關-卡片`); await closeCard(P, 'tap'); await ev(() => __U.tick(50)); await shot(`m-4-第${i + 1}關-比賽中`); }
  await ev(() => { tutGo(5); HOOKS.drawHUD(); }); await closeCard(P, 'tap'); await ev(() => { WORLD.score[WORLD.ME] = 3; WORLD.score[1 - WORLD.ME] = 1; WORLD.state = 'point'; WORLD.stT = 2.5; __U.tick(2); }); await p.waitForTimeout(500);
  const f = await ev(() => { const el = document.querySelector('.tuFin'), bs = [...el.querySelectorAll('button')].map(x => { x.scrollIntoView({ block: 'nearest' }); const r = x.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1; }); el.scrollTop = 0; return { fin: TUU.fin, bs, sw: el.scrollWidth <= el.clientWidth + 1 }; });
  ok(f.fin && f.bs.length === 3 && f.bs.every(Boolean) && f.sw, '手機橫向：完成畫面三顆按鈕都按得到（需要時可以上下捲）、沒有水平捲動');
  await p.screenshot({ path: path.join(OUT, 'm-5-完成畫面.png') });
  await P.ctx.close();
}

ok(!errs.length, '沒有頁面錯誤' + (errs.length ? '：' + errs.slice(0, 5).join(' ｜ ') : ''));
await browser.close(); SV.close && SV.close();
console.log(fail ? `\n✗ ${fail} 項沒過` : '\n全部通過'); process.exit(fail ? 1 : 0);
