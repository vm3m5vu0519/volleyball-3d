// 舉球節奏量測：AI 對打，逐格推進，記錄每一波「一傳飛多久 → 舉球員出手 → 舉球飛多久 → 攻手擊球」，照球路分類
// 規格（docs/SPEC.md）：一傳約 1.0 秒、舉球約 0.7 秒（快攻約 0.5 秒）
// 用法：npm run build && node tests/node/set-timing.mjs [分鐘=6] [6＝六人制]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), MIN = +process.argv[2] || 6;
const S = await serve([ROOT]);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', e => console.log('頁面錯誤', e.message));
await p.goto(`http://127.0.0.1:${S.port}/test.html`); await p.waitForFunction(() => typeof WORLD === 'object' && document.getElementById('mStart'), null, { timeout: 60000 }); await p.waitForTimeout(1200);
await p.click('#mStart'); await p.waitForTimeout(500); await p.click('#pGo'); await p.waitForFunction(() => inMatch() && WORLD.human, null, { timeout: 30000 }); await p.waitForTimeout(800);
const R = await p.evaluate(steps => { PRES.paused = true; WORLD.human.human = false; const rows = []; let cur = null, lastSerial = -1, t = 0;
  for (let i = 0; i < steps; i++) { if (WORLD.state === 'over') break; if (PRES.hitstop > 0) PRES.hitstop -= 1 / 60; else { snap(); update(1 / 60); } t += 1 / 60; const B = WORLD.ball; if (!B || WORLD.state !== 'play') { cur = null; continue; }
    if (B.serial !== lastSerial) { lastSerial = B.serial;   // 有人碰球
      const k = B.touches, team = B.lastTeam;
      if (k === 1) cur = { team, tPass: t, passY: B.y, px: B.x, pz: B.z, passer: B.lastP && B.lastP.role, hitK: B.hitK || '' };
      else if (k === 2 && cur && cur.team === team) { cur.tSet = t; cur.setY = B.y; cur.setter = B.lastP && B.lastP.role; cur.dPass = Math.hypot(B.x - cur.px, B.z - cur.pz); cur.setK = B.hitK || ''; cur.type = (B.setInfo && B.setInfo.type) || '?'; cur.setterHuman = !!(B.lastP && B.lastP.human); cur.hitter = B.setInfo && B.setInfo.hitter ? B.setInfo.hitter.role : '';
        const h = B.setInfo && B.setInfo.hitter; cur.hDist = h ? Math.hypot(h.x - B.x, h.z - B.z) : null; cur.hAir = h ? h.y : null; cur.hx = h ? Math.abs(h.x) : null; }
      else if (k === 3 && cur && cur.team === team && cur.tSet) { cur.tHit = t; cur.hitY = B.y; cur.atk = !!B.atk; rows.push(cur); cur = null; }
      else cur = null; } }
  return rows; }, MIN * 3600);
const by = {}; for (const r of R) (by[r.type] = by[r.type] || []).push(r);
const st = a => { a = a.filter(Number.isFinite).sort((x, y) => x - y); if (!a.length) return '（沒有資料）'; const q = f => a[Math.min(a.length - 1, Math.floor(a.length * f))]; return `中位數 ${q(.5).toFixed(2)}（最短 ${a[0].toFixed(2)}、一成以下 ${q(.1).toFixed(2)}、九成以下 ${q(.9).toFixed(2)}）`; };
console.log(`共 ${R.length} 波完整的「一傳→舉球→擊球」（模擬 ${MIN} 分鐘）`);
console.log('一傳飛行（一傳碰球 → 舉球員碰球），秒：', st(R.map(r => r.tSet - r.tPass)));
console.log('舉球員碰球的高度，公尺：', st(R.map(r => r.setY)));
for (const [type, a] of Object.entries(by).sort((x, y) => y[1].length - x[1].length)) {
  console.log(`\n球路 ${type}（${a.length} 次）`);
  console.log('  舉球飛行（舉球員碰球 → 攻手碰球），秒：', st(a.map(r => r.tHit - r.tSet)));
  console.log('  舉球出手時攻手離擊球點，公尺：', st(a.filter(r => r.hDist !== null).map(r => r.hDist)), '；出手時攻手已經在空中的比例', (a.filter(r => r.hAir > .05).length / a.length * 100).toFixed(0) + '%');
  console.log('  攻手擊球高度，公尺：', st(a.map(r => r.hitY)));
}
console.log('\n一傳後不到 0.6 秒就被第二個人碰到的：'); for (const r of R.filter(r => r.tSet - r.tPass < .6)) console.log('  ' + (r.tSet - r.tPass).toFixed(2) + ' 秒｜一傳的人 ' + r.passer + '（' + r.hitK + '，高度 ' + r.passY.toFixed(2) + '）→ 第二個碰的人 ' + r.setter + '（' + r.setK + '，高度 ' + r.setY.toFixed(2) + '，離一傳點 ' + r.dPass.toFixed(2) + ' 公尺）→ 球路 ' + r.type + '，舉球飛 ' + (r.tHit - r.tSet).toFixed(2) + ' 秒');
await b.close(); S.close && S.close(); process.exit(0);
