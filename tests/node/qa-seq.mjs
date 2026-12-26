// 一次排隊連續跑幾項：node tests/node/qa-seq.mjs "net pc" "stuck pc"
// 項目前面可以加環境變數："QATAG=-old QAHTML=C:/…/old.html net pc 0 25"。log/next.txt 有內容時改跑裡面的項目（一行一個；排到一半想換要測什麼，不用重排）
import { spawnSync } from 'node:child_process'; import fs from 'node:fs';
fs.mkdirSync('log', { recursive: true });
const nx = 'log/next.txt', LS = fs.existsSync(nx) ? fs.readFileSync(nx, 'utf8').split('\n').map(s => s.trim()).filter(Boolean) : process.argv.slice(2); if (fs.existsSync(nx)) fs.renameSync(nx, 'log/next-used.txt');
for (const a0 of LS) { const E = { ...process.env }, a = a0.split(' ').filter(x => { const m = /^([A-Z]+)=(.*)$/.exec(x); if (m) E[m[1]] = m[2]; return !m; }).join(' '); const t = Date.now(), f = 'log/' + (a + (E.QATAG || '')).replace(/[ /.]/g, '-') + '.txt', fd = fs.openSync(f, 'w'), A = a.startsWith('tests/') ? a.split(' ') : ['tests/node/player-qa.mjs', ...a.split(' ')]; const r = spawnSync('node', A, { stdio: ['ignore', fd, fd], timeout: 230000, env: E }); fs.appendFileSync(f, `\n結束 ${r.status} ${((Date.now() - t) / 1000) | 0}s ${r.error || ''}\n`); }
