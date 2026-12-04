// 錄下真人怎麼打：開一個看得到的瀏覽器視窗讓使用者自己打，每一格（模擬每走一步）記下按住的鍵、剛按下的鍵、
// 準星落點、鏡頭方向，加上當下的球、自己、隊友、對手的位置和比賽狀態，存成 out/recordings/時間.jsonl（不進 git）。
// 之後用 tests/node/record-analyze.mjs 分析，照分析結果寫自動遊玩腳本。
// 2026-12-04 使用者：「你能開啟瀏覽器然後讓我打一把學習我的玩法去寫自動遊玩腳本嗎？」
//   要先有本機伺服器（out/play 裡 node server.js 8787）。node tests/node/record-play.mjs [網址]
//   視窗關掉就結束；可以連打好幾場，每場都會記。
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
const URL = process.argv[2] || 'http://localhost:8787/';
const d = new Date(), stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0');
fs.mkdirSync('out/recordings', { recursive: true });
const FILE = path.resolve('out/recordings', stamp + '.jsonl');
const out = fs.createWriteStream(FILE, { flags: 'a' });
let rows = 0;
const browser = await chromium.launch({ headless: false, args: ['--start-maximized', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: null }), page = await ctx.newPage();
await page.exposeFunction('__recPush', lines => { for (const l of lines) out.write(l + '\n'); rows += lines.length; });
page.on('pageerror', e => out.write(JSON.stringify({ k: 'err', m: String(e.message).slice(0, 300) }) + '\n'));
// 每次載入頁面都裝上記錄器：包住本機玩家意圖的 consume（每一格結束時呼叫一次，這時「剛按下」的鍵還在）
await page.addInitScript(() => {
  const r2 = v => Math.round(v * 100) / 100;
  const tryHook = () => {
    try { if (typeof INTENT === 'undefined' || !INTENT.local || INTENT.local.__rec) return false; } catch (e) { return false; }
    const L = INTENT.local, orig = L.consume, buf = []; L.__rec = 1;
    let lastSc = '', lastMatch = null, lastHit = -1;
    L.consume = function () {
      try {
        const W = WORLD, h = W.human, B = W.ball;
        if (h && h.human && B && (W.state === 'play' || W.state === 'serve' || W.state === 'point')) {
          const held = ACTS.filter(a => L.A(a)), trig = ACTS.filter(a => L.T(a));
          const mk = (typeof MATCH !== 'undefined' ? MATCH.mode + '/' + (MATCH.diff || []).join(',') + '/' + MATCH.teamSize : '') + '/' + h.role;
          if (mk !== lastMatch) { lastMatch = mk; buf.push(JSON.stringify({ k: 'match', at: Date.now(), info: mk, me: W.ME, name: h.ch && h.ch.name })); }
          const sc = W.score.join(':'); if (sc !== lastSc) { lastSc = sc; buf.push(JSON.stringify({ k: 'score', t: r2(W.time), sc })); }
          // 自己碰到球（接、舉、扣、吊、攔、發）：記下動作和品質
          if (B.lastP === h && B.serial !== lastHit) { lastHit = B.serial; buf.push(JSON.stringify({ k: 'touch', t: r2(W.time), pose: h.pose, hitK: B.hitK, touches: B.touches, atk: !!B.atk, tip: !!B.tip, serve: !!B.serve, x: r2(h.x), y: r2(h.y), z: r2(h.z), bx: r2(B.x), by: r2(B.y), bz: r2(B.z), bvx: r2(B.vx), bvy: r2(B.vy), bvz: r2(B.vz) })); }
          const mates = W.players.filter(p => p.team === h.team && p !== h).map(p => [r2(p.x), r2(p.z), p.role]);
          const opps = W.players.filter(p => p.team !== h.team).map(p => [r2(p.x), r2(p.y), r2(p.z), p.role]);
          buf.push(JSON.stringify({ k: 'f', t: r2(W.time), st: W.state, sv: W.server === h ? 1 : W.server && W.server.team === h.team ? 2 : 0,
            p: [r2(h.x), r2(h.y), r2(h.z), r2(h.vx), r2(h.vy), r2(h.vz), r2(h.yaw)], pose: h.pose || '', sw: r2(h.swing || 0), dive: h.dive > 0 ? 1 : 0,
            b: [r2(B.x), r2(B.y), r2(B.z), r2(B.vx), r2(B.vy), r2(B.vz)], lt: B.lastTeam === null ? -1 : B.lastTeam === h.team ? 1 : 0, tc: B.touches, ser: B.serial,
            atk: B.atk ? 1 : 0, tip: B.tip ? 1 : 0, srv: B.serve ? 1 : 0, toss: B.toss ? 1 : 0, toMe: B.setInfo && B.setInfo.hitter === h ? B.setInfo.type : '', setter: B.setter === h ? 1 : 0, call: B.call && B.call[h.team] === h ? 1 : 0,
            held, trig, aim: L.aim ? [r2(L.aim.x), r2(L.aim.z), L.aim.ok ? 1 : 0] : null, yaw: r2(L.yaw || 0), pitch: r2(L.pitch || 0), srvT: h.srvType || '', mates, opps }));
        }
      } catch (e) { }
      if (buf.length >= 120) { const b = buf.splice(0); window.__recPush(b); }
      return orig.apply(this, arguments);
    };
    setInterval(() => { if (buf.length) window.__recPush(buf.splice(0)); }, 2000);
    return true;
  };
  const iv = setInterval(() => { if (tryHook()) clearInterval(iv); }, 500);
});
await page.goto(URL);
console.log('視窗已開：' + URL + '　記錄檔：' + FILE);
const t0 = Date.now();
const iv = setInterval(() => console.log(new Date().toLocaleTimeString(), '已記錄 ' + rows + ' 筆'), 30000);
await new Promise(res => { page.on('close', res); browser.on('disconnected', res); });
clearInterval(iv); out.end();
console.log('結束：共 ' + rows + ' 筆，' + Math.round((Date.now() - t0) / 60000) + ' 分鐘 → ' + FILE);
await browser.close().catch(() => {});
