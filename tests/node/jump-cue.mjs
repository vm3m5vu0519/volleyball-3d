// 起跳時機提示測試（view/jumpCue.js）：球舉給玩家時提示會出現、照提示按跳扣得到球、故意早 0.5 秒跳會出現「太早」
// 用法：npm run build && cp dist/volleyball-3d.html out/play/index.html && node tests/node/jump-cue.mjs   （要先開著 http://localhost:8787/；截圖 out/jumpcue/）
// 做法：手動一格一格推進模擬（window.__manual）。平常玩家那位先交給電腦走位，球舉給他、離該按跳還有一段時間時換回玩家操控，
//       之後只用真的鍵盤事件按「跳」（空白鍵）和「扣球」（J），其他什麼都不按。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = path.join(ROOT, 'out', 'jumpcue');
const URL0 = process.argv[2] || 'http://localhost:8787/';
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const shot = n => p.screenshot({ path: path.join(OUT, n + '.png') });
await p.goto(URL0); await p.waitForFunction(() => typeof WORLD === 'object' && document.getElementById('mStart'), null, { timeout: 120000 }); await p.waitForTimeout(1500);
const hint0 = await p.evaluate(() => S.jcue);
console.log(`  新開的瀏覽器（沒有存檔）設定「起跳提示」S.jcue＝${hint0}`);
await p.click('#mStart'); await p.waitForTimeout(500); await p.click('#pGo'); await p.waitForFunction(() => inMatch() && WORLD.human, null, { timeout: 60000 });
await p.waitForFunction(() => !PRES.intro && (WORLD.state === 'serve' || WORLD.state === 'play'), null, { timeout: 90000 }); await p.waitForTimeout(500);

// 網頁裡的小工具：一格一格推進、按鍵、一次試驗的各個階段
await p.evaluate(() => {
  window.__manual = 1; S.jcue = 1; S.win = 99;
  const key = (c, d) => dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c, bubbles: true }));
  const tick = () => { PRES.paused = false; snap(); update(STEP); PRES.ALPHA = 1; HOOKS.drawHUD(); };
  const T = window.__T = { log: [], seen: {} };
  T.draw = () => { render(1 / 60); HOOKS.drawHUD(); };
  // 1) 等到球舉給玩家那位，而且離該按跳至少還有 lead 秒；這時候換回玩家操控
  T.begin = lead => { const h = WORLD.human; h.human = false; T.log = []; T.seen = {}; T.pressed = null; T.atk = false; T.res = null;
    for (let i = 0; i < 60 * 600; i++) { tick(); if (WORLD.state === 'over') return { over: true };
      const c = jumpCueInfo(h); if (c && !c.load && c.toPress > lead && h.y === 0) { h.human = true; T.serial = WORLD.ball.serial; T.type = WORLD.ball.setInfo.type; HOOKS.drawHUD(); return { type: T.type, toPress: +c.toPress.toFixed(3), dist: +c.dist.toFixed(2), label: JCUE.label, on: JCUE.on }; } }
    return { timeout: true }; };
  // 2) 推進到「該按」的那一格再按跳。off：比提示早（負）或晚（正）幾秒；'cue'＝第一次看到「跳！」就按
  T.press = off => { const h = WORLD.human;
    for (let i = 0; i < 600; i++) { if (!JCUE.on) return { lost: true, state: WORLD.state, y: h.y };
      T.seen[JCUE.label] = (T.seen[JCUE.label] || 0) + 1; T.log.push([+JCUE.toPress.toFixed(2), JCUE.label]);
      if (off === 'cue' ? JCUE.label === '跳！' : JCUE.toPress <= -off) { T.pressed = JCUE.toPress; return { toPress: +JCUE.toPress.toFixed(3), label: JCUE.label, seen: T.seen }; }
      tick(); }
    return { timeout: true }; };
  T.jump = () => { key('Space', 1); tick(); key('Space', 0); };
  // 3) 推進到回饋字出現
  T.toFb = () => { for (let i = 0; i < 40; i++) { if (JCUE.fbSerial === T.serial) return { fb: JCUE.fb, err: +JCUE.fbErr.toFixed(3) }; T.air(); } return { fb: null }; };
  // 空中：一離地就按扣球（按一下）
  T.air = () => { const h = WORLD.human; if (h.y > .15 && !T.atk) { T.atk = true; key('KeyJ', 1); tick(); key('KeyJ', 0); } else tick(); };
  // 4) 推進到這一球有結果（有人碰到、落地、或 3 秒）
  T.finish = () => { const h = WORLD.human; let top = 0, pre = null;
    for (let i = 0; i < 240; i++) { top = Math.max(top, h.y); if (WORLD.ball.serial !== T.serial || WORLD.state !== 'play') break; pre = { y: h.y, vy: h.vy, bx: WORLD.ball.x, by: WORLD.ball.y, bz: WORLD.ball.z }; T.air(); }
    const B = WORLD.ball, hit = WORLD.state === 'play' && B.serial !== T.serial && B.lastP === h, r = { hit, kind: hit ? (B.tip ? 'tip' : B.atk ? 'spike' : 'other') : WORLD.state !== 'play' ? '沒碰到（這一分結束）' : '別人碰到', pow: hit ? +(B.power || 0).toFixed(1) : 0, yHit: hit && pre ? +pre.y.toFixed(2) : 0, vyHit: hit && pre ? +pre.vy.toFixed(1) : 0, snap: hit && pre ? +Math.hypot(pre.bx - (h.x + Math.sin(h.yaw) * .3), pre.by - (pre.y + 2.25), pre.bz - (h.z + Math.cos(h.yaw) * .3)).toFixed(2) : 0, perfect: !!(hit && B.perfect), late: !!h.pressLate, top: +top.toFixed(2), fb: JCUE.fbSerial === T.serial ? JCUE.fb : null, err: JCUE.fbSerial === T.serial ? +JCUE.fbErr.toFixed(3) : null };
    for (let i = 0; i < 30; i++) tick(); h.human = false; return r; };
});

const R = [];
// 一次試驗。off：'cue'＝照提示；數字＝比提示早（負）／晚（正）幾秒。shots＝要不要截圖
async function trial(off, tag) {
  const lead = typeof off === 'number' ? Math.max(.45, -off + .12) : .45;
  let st; for (let k = 0; k < 6; k++) { st = await p.evaluate(l => __T.begin(l), lead); if (st.over) { console.log('  （這場打完了）'); return null; } if (!st.timeout) break; }
  if (!st || st.timeout) return null;
  if (tag) { await p.evaluate(() => __T.draw()); await shot(tag + '-1-等一下'); }
  const pr = await p.evaluate(o => __T.press(o), off); if (pr.lost || pr.timeout) { console.log('  （提示中途消失，略過）', JSON.stringify(pr)); await p.evaluate(() => __T.finish()); return null; }
  if (tag) { await p.evaluate(() => __T.draw()); await shot(tag + '-2-按跳的那一刻'); }
  await p.evaluate(() => __T.jump());
  const fb = await p.evaluate(() => __T.toFb());
  if (tag) { await p.evaluate(() => __T.draw()); await shot(tag + '-3-回饋字'); }
  const res = await p.evaluate(() => __T.finish());
  const r = { off, type: st.type, first: st.label, firstToPress: st.toPress, dist: st.dist, pressAt: pr.toPress, pressLabel: pr.label, seen: pr.seen, ...res, fb: fb.fb || res.fb, err: fb.err ?? res.err };
  R.push(r);
  console.log(`  ${String(off).padStart(5)}　${(r.type || '').padEnd(5)} 出現時「${r.first}」還有 ${r.firstToPress}s、離擊球點 ${r.dist}m　按的時候「${r.pressLabel}」(${r.pressAt}s)　回饋「${r.fb}」(${r.err}s)　${r.hit ? `扣到（${r.kind}）攻擊力 ${r.pow}、擊球時離地 ${r.yHit}m／最高 ${r.top}m、球被吸過來 ${r.snap}m${r.perfect ? '、完美' : ''}` : r.kind}`);
  return r;
}

console.log('── 照提示按（第一次看到「跳！」就按）──');
for (let i = 0; i < 6; i++) await trial('cue', i === 0 ? 'A照提示' : null);
console.log('── 故意早 0.5 秒 ──');
for (let i = 0; i < 4; i++) await trial(-.5, i === 0 ? 'B早0.5秒' : null);
console.log('── 其他時間（看提示的容許範圍）──');
for (const o of [-.7, -.7, -.35, -.35, -.2, -.2, -.1, -.1, 0, 0, .1, .1, .2, .2, .3, .3]) await trial(o, o === .3 && !R.some(r => r.off === .3) ? 'C晚0.3秒' : null);

const g = f => R.filter(f), cue = g(r => r.off === 'cue'), early = g(r => r.off === -.5);
const rate = a => `${a.filter(r => r.hit && r.kind === 'spike').length}／${a.length}`;
ok(hint0 === 0 || hint0 === 1, `設定值讀得到（新存檔預設 ${hint0}；測試裡打開成 1）`);
ok(cue.length >= 4, `球舉給玩家的情境有佈置出來：${cue.length} 次`);
ok(cue.every(r => r.first === '等一下…' || r.first === '往圈圈跑'), `提示會出現，一開始是「等一下…」（或「往圈圈跑」）：${cue.map(r => r.first).join('、')}`);
ok(cue.every(r => r.pressLabel === '跳！'), '時間到出現「跳！」');
ok(cue.length && cue.every(r => r.hit && r.kind === 'spike'), `照提示按跳：扣到球 ${rate(cue)}（攻擊力 ${cue.map(r => r.pow).join('、')}；擊球時離地 ${cue.map(r => r.yHit).join('、')} 公尺）`);
ok(cue.every(r => r.fb === '剛好！'), `照提示按跳的回饋是「剛好！」：${cue.map(r => `${r.fb}(${r.err})`).join('、')}`);
ok(cue.every(r => r.yHit > r.top * .8), '照提示按跳：都在接近最高點的地方打到（離地高度超過最高點的八成）');
ok(early.length >= 2 && early.every(r => r.fb === '太早'), `早 0.5 秒跳出現「太早」：${early.map(r => `${r.fb}(${r.err})`).join('、')}　扣到球 ${rate(early)}`);
console.log('── 各個時間的結果（早晚秒數 → 扣到幾次／回饋字）──');
for (const o of ['cue', -.7, -.5, -.35, -.2, -.1, 0, .1, .2, .3]) { const a = g(r => r.off === o); if (a.length) console.log(`  ${String(o).padStart(5)}：扣到 ${rate(a)}　攻擊力 ${a.filter(r => r.hit).map(r => r.pow).join('、') || '-'}　擊球時離地 ${a.filter(r => r.hit).map(r => r.yHit).join('、') || '-'}　回饋 ${a.map(r => r.fb).join('、')}`); }
// 關掉設定就不畫
// ── 站太遠：按跳那一刻離擊球點太遠（JC_REACH）就不叫玩家跳、跳了回饋「太遠」──
// 做法：提示出現、玩家拿回操控時，把他搬到擊球點後面 d 公尺站著（不助跑），等到該按的那一格按跳、一離地就按扣球
console.log('── 站太遠（搬到離擊球點 d 公尺，站著，準時按）──');
async function farTrial(d) {
  let st; for (let k = 0; k < 6; k++) { st = await p.evaluate(l => __T.begin(l), .45); if (st.over) return null; if (!st.timeout) break; } if (!st || st.timeout) return null;
  await p.evaluate(dd => { const h = WORLD.human, c = jumpCueInfo(h), s = Math.sign(h.x) || -1; h.x = h.ox = c.x + s * dd; h.z = h.oz = c.z; h.vx = h.vz = 0; h.run = 0; HOOKS.drawHUD(); }, d);
  const pr = await p.evaluate(() => __T.press(0)); if (pr.lost || pr.timeout) { await p.evaluate(() => __T.finish()); return null; }
  const at = await p.evaluate(() => { const c = jumpCueInfo(WORLD.human); return c ? { far: c.far, dist: +c.dist.toFixed(2), reach: +JC_REACH(c.toPress).toFixed(2) } : null; });
  await p.evaluate(() => __T.jump()); const fb = await p.evaluate(() => __T.toFb()), res = await p.evaluate(() => __T.finish());
  const r = { d, label: pr.label, ...at, fb: fb.fb || res.fb, hit: res.hit }; console.log(`  ${String(d).padStart(4)} 公尺：按的時候提示「${r.label}」（離擊球點 ${r.dist}m，搆得到的範圍 ${r.reach}m）　回饋「${r.fb}」　${r.hit ? '扣到' : '揮空'}`); return r; }
const FR = []; for (const d of [2, 3, 3.6, 5, 5, 5.6]) { const r = await farTrial(d); if (r) FR.push(r); }
{ const near = FR.filter(r => r.d <= 3.6), far = FR.filter(r => r.d >= 5);
  ok(near.length >= 2 && near.every(r => r.label === '跳！' && r.hit && r.fb !== '太遠'), `離擊球點 2～3.6 公尺：照樣顯示「跳！」而且扣得到（${near.filter(r => r.hit).length}／${near.length}）`);
  ok(far.length >= 2 && far.every(r => r.label === '往圈圈跑' && r.fb === '太遠' && !r.hit), `離擊球點 5 公尺以上：提示是「往圈圈跑」不是「跳！」，硬跳回饋「太遠」、揮空（${far.filter(r => !r.hit).length}／${far.length}）`); }
const off = await p.evaluate(() => { S.jcue = 0; const st = __T.begin(.3); if (st.over || st.timeout) return null; HOOKS.drawHUD(); const r = { on: JCUE.on, label: JCUE.label }; S.jcue = 1; return r; });
ok(off && !off.on, '設定「落點光圈」關掉：球舉給玩家時不顯示提示');
ok(!errs.length, '沒有頁面錯誤' + (errs.length ? '：' + errs.join(' / ') : ''));
fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify(R, null, 1));
await b.close(); console.log(fail ? `${fail} 項失敗` : '全部通過'); process.exit(fail ? 1 : 0);
