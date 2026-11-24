// 發球輔助線檢查：玩家拋球後逐格推進模擬，看輔助線（srvPreview）的起點和落點會不會在拋球過程中跑掉，
// 以及輔助線的起點跟「球實際被打到的位置」差多少。四種發球各測一次。
// 用法：npm run build && node tests/node/serve-probe.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const S = await serve([ROOT]);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
await p.goto(`http://127.0.0.1:${S.port}/test.html`); await p.waitForFunction(() => typeof WORLD === 'object' && document.getElementById('mStart'), null, { timeout: 60000 }); await p.waitForTimeout(1200);
await p.click('#mStart'); await p.waitForTimeout(500); await p.click('#pGo'); await p.waitForFunction(() => inMatch() && WORLD.human, null, { timeout: 30000 }); await p.waitForTimeout(1500);
await p.evaluate(() => { PRES.paused = true; });   // 停掉平常的迴圈，下面自己一格一格推
for (const kind of ['stand', 'jfloat', 'jf', 'jump']) {
  const r = await p.evaluate(kind => { const h = WORLD.human; h.human = true;
    for (let i = 0; i < 12; i++) { WORLD.serveTeam = h.team; setupServe(h.team); if (WORLD.server === h) break; }
    if (WORLD.server !== h) return { skip: 1 };
    for (let i = 0; i < 30; i++) { snap(); update(1 / 60); render(1 / 60); }   // 站定、手的位置算好
    const pre = srvPreview(h, kind), rows = []; startToss(h, kind); let hit = null;
    for (let i = 0; i < 150 && WORLD.ball.toss; i++) { snap(); update(1 / 60); render(1 / 60); if (!WORLD.ball.toss) break; const g = srvPreview(h, kind);
      rows.push({ lx: g.land.x, lz: g.land.z, sx: g.path[0].x, sy: g.path[0].y, sz: g.path[0].z, hx: h.x, hy: h.y, bx: WORLD.ball.x, by: WORLD.ball.y, bz: WORLD.ball.z, vy: WORLD.ball.vy });
      // 球落到「完美時機」的擊球高度時記下球的位置（實際會從這裡打出去）
      const c = srvContact(h, kind); if (!hit && WORLD.ball.vy < 0 && WORLD.ball.y <= c.y + .02) hit = { x: WORLD.ball.x, y: WORLD.ball.y, z: WORLD.ball.z, i }; }
    return { pre: pre.land, rows, hit, n: rows.length }; }, kind);
  if (r.skip) { console.log(`  ${kind}：沒辦法讓玩家發球，略過`); continue; }
  const R = r.rows, d = (a, b) => Math.hypot(a.lx - b.lx, a.lz - b.lz);
  const upTo = r.hit ? R.slice(0, r.hit.i + 1) : R;   // 球到擊球點之前
  const landDrift = Math.max(...upTo.map(x => d(x, upTo[0]))), startDrift = Math.max(...upTo.map(x => Math.hypot(x.sx - upTo[0].sx, x.sz - upTo[0].sz)));
  const jumpAtToss = Math.hypot(upTo[0].lx - r.pre.x, upTo[0].lz - r.pre.z), moved = Math.abs(upTo[upTo.length - 1].hx - upTo[0].hx);
  const off = r.hit ? Math.hypot(upTo[upTo.length - 1].sx - r.hit.x, upTo[upTo.length - 1].sz - r.hit.z) : NaN;
  console.log(`  ${kind}：拋球 ${R.length} 格，球員這段走了 ${moved.toFixed(2)} 公尺；輔助線落點最多移動 ${landDrift.toFixed(2)}、起點最多移動 ${startDrift.toFixed(2)}；拋球那一刻落點跳 ${jumpAtToss.toFixed(2)}；輔助線起點離實際擊球位置 ${off.toFixed(2)} 公尺`);
  ok(landDrift < .3, `${kind}：拋球過程中輔助線的落點沒有跑掉`);
  ok(startDrift < .3, `${kind}：輔助線的起點沒有跑掉`);
  ok(!(off > .35), `${kind}：輔助線從球實際會被打到的位置出發`);
}
ok(!errs.length, '沒有頁面錯誤' + (errs.length ? '：' + errs.join(' / ') : ''));
await b.close(); S.close && S.close(); console.log(fail ? `${fail} 項失敗` : '全部通過'); process.exit(fail ? 1 : 0);
