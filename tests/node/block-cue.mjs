// 攔網時機提示測試（view/blockCue.js）：對方要扣球時提示會出現、照提示按攔網碰到球的比例明顯高於「攻手一起跳就按」、
//   離網 1.3 公尺時不畫攔網預覽而是顯示「再靠近網子」、結算表的攔網欄是「攔死／碰到／起跳」
// 用法：npm run build && cp dist/volleyball-3d.html out/play/index.html && node tests/node/block-cue.mjs   （要先開著 http://localhost:8787/；截圖 out/blockcue/）
// 做法：手動一格一格推進模擬（window.__manual）。平常玩家那位交給電腦；對方的球舉給攻手、離球過網還有一段時間時，
//       把玩家那位擺到網前、攻手擊球點的正前面，換回玩家操控，之後只用真的鍵盤事件按一次「攔網」（E），其他什麼都不按。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'blockcue');
const URL0 = process.argv[2] || 'http://localhost:8787/';
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const shot = n => p.screenshot({ path: path.join(OUT, n + '.png') });
await p.goto(URL0); await p.waitForFunction(() => typeof WORLD === 'object' && document.getElementById('mStart'), null, { timeout: 120000 }); await p.waitForTimeout(1500);
const jcue0 = await p.evaluate(() => S.jcue);
await p.click('#mStart'); await p.waitForTimeout(500); await p.click('#pGo'); await p.waitForFunction(() => inMatch() && WORLD.human, null, { timeout: 60000 });
await p.waitForFunction(() => !PRES.intro && (WORLD.state === 'serve' || WORLD.state === 'play'), null, { timeout: 90000 }); await p.waitForTimeout(500);

await p.evaluate(() => {
  window.__manual = 1; S.jcue = 1; S.win = 99;
  const key = (c, d) => dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c, bubbles: true }));
  const tick = () => { PRES.paused = false; snap(); update(STEP); PRES.ALPHA = 1; HOOKS.drawHUD(); };
  const T = window.__T = {};
  T.draw = () => { render(1 / 60); HOOKS.drawHUD(); };
  const bt = h => (h.ms && h.ms.bt) || 0;
  // 1) 等到對方的球舉給攻手、攻手還在地上、離球過網至少還有 lead 秒；把玩家那位擺到網前（離網 xNet 公尺、攻手擊球點正前面），換回玩家操控
  T.begin = (lead, xNet) => { const h = WORLD.human; h.human = false; T.atk = null; T.pressAt = null; T.takeoff = null; T.seen = {};
    for (let i = 0; i < 60 * 600; i++) { tick(); if (WORLD.state === 'over') return { over: true };
      const B = WORLD.ball, a = B && B.setInfo && B.setInfo.hitter, c = blockCross(h);
      if (c && !c.exact && c.t > lead && a && a.team !== h.team && a.y === 0 && h.y === 0 && !(h.dive > 0) && !(h.stun > 0) && !(h.rec > 0)) {
        h.x = sd(h.team) * xNet; h.z = Math.max(-4, Math.min(4, c.z)); h.vx = h.vz = 0; h.jumpAt = 0; h.loadT = 0; h.landT = 0; h.human = true; T.atk = a; T.bt0 = bt(h); T.bs0 = JSON.stringify(BSTAT); T.t0 = WORLD.time; T.jn0 = h.jumpN || 0;
        HOOKS.drawHUD(); return { t: +c.t.toFixed(3), label: BCUE.label, on: BCUE.on, far: BCUE.far, type: B.setInfo.type }; } }
    return { timeout: true }; };
  // 2) 推進到「該按」的那一格。mode：'cue'＝第一次看到「攔！」就按；'takeoff'＝攻手一離地就按；數字＝比提示早（負）／晚（正）幾秒
  T.press = mode => { const h = WORLD.human, a = T.atk;
    for (let i = 0; i < 240; i++) { if (a.y > 0 && T.takeoff === null) T.takeoff = WORLD.time;
      if (!BCUE.on) return { lost: true, state: WORLD.state };
      T.seen[BCUE.label] = (T.seen[BCUE.label] || 0) + 1;
      if (mode === 'cue' ? BCUE.label === '攔！' : mode === 'takeoff' ? a.y > 0 : BCUE.toPress <= -mode) { T.pressAt = WORLD.time; return { toPress: +BCUE.toPress.toFixed(3), label: BCUE.label, seen: T.seen, exact: BCUE.exact }; }
      tick(); }
    return { timeout: true }; };
  T.jump = () => { key('KeyE', 1); tick(); key('KeyE', 0); };
  T.toFb = () => { const h = WORLD.human; for (let i = 0; i < 20; i++) { if (BCUE.fbJump === h.jumpN && h.jumpN > T.jn0) return { fb: BCUE.fb, err: +BCUE.fbErr.toFixed(3) }; tick(); } return { fb: null }; };
  // 3) 推進到球過網（或這一分結束、被碰到），看玩家那位有沒有碰到球
  T.finish = () => { const h = WORLD.human, a = T.atk, side = sd(h.team); let cross = null, top = 0, yCross = null;
    for (let i = 0; i < 180; i++) { if (a.y > 0 && T.takeoff === null) T.takeoff = WORLD.time; top = Math.max(top, h.y);
      if (bt(h) > T.bt0 || Math.sign(WORLD.ball.x) === side || WORLD.state !== 'play') { cross = WORLD.time; yCross = h.y; break; } tick(); }
    const B1 = BSTAT, B0 = JSON.parse(T.bs0); let kind = ''; for (const k in B1) if ((B1[k] || 0) !== (B0[k] || 0)) kind = k;
    const tA = jumpProf(h, 0, 'blk').tApex, r = { touched: bt(h) > T.bt0, kind: bt(h) > T.bt0 ? kind : '', top: +top.toFixed(2), jumped: (h.jumpN || 0) > T.jn0,
      afterTakeoff: T.takeoff !== null && T.pressAt !== null ? +(T.pressAt - T.takeoff).toFixed(2) : null, crossAfterTakeoff: T.takeoff !== null && cross !== null ? +(cross - T.takeoff).toFixed(2) : null,
      realErr: cross !== null && T.pressAt !== null ? +(T.pressAt + tA - cross).toFixed(3) : null, dz: +Math.abs(h.z - WORLD.ball.z).toFixed(2) };
    for (let i = 0; i < 40; i++) tick(); h.human = false; return r; };
});

const R = [];
async function trial(mode, tag) {
  let st; for (let k = 0; k < 6; k++) { st = await p.evaluate(() => __T.begin(.7, .6)); if (st.over) return null; if (!st.timeout) break; }
  if (!st || st.timeout) return null;
  if (tag) { await p.evaluate(() => __T.draw()); await shot(tag + '-1-等一下'); }
  const pr = await p.evaluate(m => __T.press(m), mode);
  if (pr.lost || pr.timeout) { await p.evaluate(() => __T.finish()); return null; }   // 對方沒有扣（改吊球、失誤）或攻手一直沒跳
  if (tag) { await p.evaluate(() => __T.draw()); await shot(tag + '-2-按攔網的那一刻'); }
  await p.evaluate(() => __T.jump());
  const fb = await p.evaluate(() => __T.toFb());
  if (tag) { await p.evaluate(() => __T.draw()); await shot(tag + '-3-回饋字'); }
  const res = await p.evaluate(() => __T.finish());
  const r = { mode, type: st.type, first: st.label, firstT: st.t, pressToPress: pr.toPress, pressLabel: pr.label, seen: pr.seen, ...fb, ...res }; R.push(r);
  console.log(`  ${String(mode).padStart(7)}　出現時「${r.first}」離過網 ${r.firstT}s　按的時候「${r.pressLabel}」(${r.pressToPress}s，攻手離地後 ${r.afterTakeoff ?? '—'}s)　回饋「${r.fb}」(${r.err}s，實際 ${r.realErr}s)　${r.touched ? '碰到（' + r.kind + '）' : '沒碰到'}　球在攻手離地後 ${r.crossAfterTakeoff ?? '—'}s 過網、左右差 ${r.dz}m`);
  return r;
}
async function many(mode, n, tag) { let got = 0; for (let i = 0; i < n * 3 && got < n; i++) { const r = await trial(mode, got === 0 ? tag : null); if (r) got++; } }

console.log(`  新開的瀏覽器（沒有存檔）設定「起跳提示」S.jcue＝${jcue0}`);
console.log('── 照提示按（第一次看到「攔！」就按）──'); await many('cue', 14, 'A照提示');
console.log('── 攻手一起跳就按（舊說明的做法）──'); await many('takeoff', 14, 'B攻手一起跳就按');
console.log('── 其他時間（看回饋字的門檻）──'); for (const o of [-.3, -.2, -.1, .1, .2]) await many(o, 5, null);

// 離網 1.3 公尺：不畫預覽、不畫時機圈，網上寫「再靠近網子」；回到 0.6 公尺就有時機圈
const far = await p.evaluate(() => { const st = __T.begin(.6, 1.3); if (st.over || st.timeout) return null; __T.draw(); return { far: BCUE.far, on: BCUE.on, x: Math.abs(WORLD.human.x), netX: BLK.netX }; });
if (far) await shot('C離網1.3公尺-再靠近網子');
const near = far && await p.evaluate(() => { const h = WORLD.human; h.x = sd(h.team) * .6; __T.draw(); return { far: BCUE.far, on: BCUE.on, label: BCUE.label }; });
if (near) await shot('C離網0.6公尺-有預覽和時機圈');
await p.evaluate(() => __T.finish());
const off = await p.evaluate(() => { S.jcue = 0; const st = __T.begin(.6, .6); if (st.over || st.timeout) return null; HOOKS.drawHUD(); const r = { on: BCUE.on }; S.jcue = 1; __T.finish(); return r; });

const g = m => R.filter(r => r.mode === m), cue = g('cue'), tk = g('takeoff'), rate = a => a.length ? a.filter(r => r.touched).length / a.length : 0, pc = x => Math.round(x * 100) + '%';
const med = a => { const v = a.filter(x => x !== null).sort((x, y) => x - y); return v.length ? v[v.length >> 1] : null; };
console.log('── 各種按法的結果 ──');
for (const m of ['cue', 'takeoff', -.3, -.2, -.1, .1, .2]) { const a = g(m); if (a.length) console.log(`  ${String(m).padStart(7)}：碰到 ${a.filter(r => r.touched).length}／${a.length}（${pc(rate(a))}）　按的時間＝攻手離地後 ${med(a.map(r => r.afterTakeoff))}s（中位）　回饋 ${Object.entries(a.reduce((o, r) => (o[r.fb] = (o[r.fb] || 0) + 1, o), {})).map(([k, v]) => k + '×' + v).join('、')}　提示估的早晚 vs 實際（中位）${med(a.map(r => r.err))} vs ${med(a.map(r => r.realErr))}　碰到的結果 ${a.filter(r => r.touched).map(r => r.kind).join('、') || '-'}`); }
ok(jcue0 === 1, `新存檔「起跳提示」預設是開的（S.jcue＝${jcue0}）`);
ok(cue.length >= 10 && tk.length >= 10, `情境有佈置出來：照提示 ${cue.length} 次、攻手一起跳就按 ${tk.length} 次`);
ok(cue.every(r => r.first === '等一下…' || r.first === '對準攻手'), `提示會出現，一開始是「等一下…」：${[...new Set(cue.map(r => r.first))].join('、')}`);
ok(cue.every(r => r.pressLabel === '攔！'), '時間到出現「攔！」');
ok(rate(cue) >= rate(tk) + .1,   /* 14 次的樣本起伏大（量過 14%、29%、36%），門檻放到 10 個百分點 */ `照提示按的碰到率 ${pc(rate(cue))}（${cue.filter(r => r.touched).length}／${cue.length}）明顯高於攻手一起跳就按 ${pc(rate(tk))}（${tk.filter(r => r.touched).length}／${tk.length}）`);
ok(cue.filter(r => r.fb === '剛好！').length >= cue.length * .7, `照提示按的回饋多半是「剛好！」：${cue.map(r => r.fb).join('、')}`);
ok(tk.filter(r => r.fb === '太早').length >= tk.length * .7, `攻手一起跳就按的回饋多半是「太早」：${tk.map(r => r.fb).join('、')}`);
ok(far && far.far && !far.on, far ? `離網 ${far.x.toFixed(2)} 公尺（判定範圍 ${far.netX}）：不畫時機圈、網上寫「再靠近網子」` : '離網 1.3 公尺的情境沒有佈置出來');
ok(near && !near.far && near.on, near ? `走到離網 0.6 公尺：「再靠近網子」消失、時機圈出現（${near.label}）` : '（略過）');
ok(off && !off.on, '設定「起跳提示」關掉：不顯示攔網時機圈');

// 結算表：攔網欄是「攔死／碰到／起跳」
const stat = await p.evaluate(() => { const h = WORLD.human, o = h.ms || {}; h.human = true; const html = statsHTML(); h.human = false; const me = (html.match(/<tr class="me">[\s\S]*?<\/tr>/) || [''])[0], tds = me.match(/<td[^>]*>[\s\S]*?<\/td>/g) || []; return { blk: o.blk || 0, bt: o.bt || 0, bj: o.bj || 0, cell: tds[3] || '', head: (html.match(/<th>攔網[\s\S]*?<\/th>/) || [''])[0], old: html.includes('攔網得分率') }; });
console.log(`  玩家那位這場：攔死 ${stat.blk}、碰到 ${stat.bt}、起跳 ${stat.bj}　表格那一格：${stat.cell}　表頭：${stat.head}`);
ok(!stat.old && stat.head.includes('攔死 / 碰到 / 起跳') && stat.cell.includes(`<b>${stat.blk}</b>`) && stat.cell.includes(`${stat.bt}/${stat.bj}`) && stat.bt > 0 && stat.bt <= stat.bj, '結算表攔網欄＝攔死（大字）＋碰到/起跳（小字），數字跟球員身上的計數一致');
// 真的打到結束，拍結算畫面
await p.evaluate(() => { S.win = 1; WORLD.human.human = false; for (let i = 0; i < 60 * 240 && WORLD.state !== 'over'; i++) { PRES.paused = false; snap(); update(STEP); } window.__manual = 0; });
await p.waitForTimeout(2500); await shot('D結算畫面');
try { const el = p.locator('#resStat'); await el.scrollIntoViewIfNeeded({ timeout: 5000 }); await el.screenshot({ path: path.join(OUT, 'D結算表.png') }); } catch (e) { console.log('  （結算表截圖失敗）'); }
ok(!errs.length, '沒有頁面錯誤' + (errs.length ? '：' + errs.join(' / ') : ''));
fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify(R, null, 1));
await b.close(); console.log(fail ? `${fail} 項失敗` : '全部通過'); process.exit(fail ? 1 : 0);
