// 生涯模式畫面：開始 → 每週行動（含選能力、選隊友）→ 事件選項 → 正式比賽（進得去比賽、結算記回生涯、回到生涯頁）→ 走完 12 週 → 畢業卡 → 名人堂。
// 正式比賽除了第一場實際開賽確認流程，其餘用 careerAfter 直接給結果。　node tests/node/career-ui.mjs [網址]　截圖存 out/career/
import fs from 'node:fs';
import { chromium } from '@playwright/test';
const URL0 = process.argv.find(a => a.startsWith('http')) || 'http://localhost:8787/'; fs.mkdirSync('out/career', { recursive: true });
let bad = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad++; };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [tag, vp] of [['pc', { width: 1280, height: 720 }], ['ph', { width: 844, height: 390 }]]) {
  const p = await b.newPage({ viewport: vp }); const errs = []; p.on('pageerror', e => errs.push(e.message)); const ev = (f, a) => p.evaluate(f, a);
  await p.goto(URL0); await p.waitForTimeout(1500); await p.keyboard.press('Shift'); await p.waitForTimeout(2200);
  await ev(() => { STP.off = true; document.getElementById('mTree').click(); }); await p.waitForTimeout(1800);
  ok(await ev(() => !document.getElementById('vCareer').hidden && !!document.getElementById('crNew')), `[${tag}] 主選單「生涯」進到生涯頁，有開始按鈕`); await p.screenshot({ path: `out/career/${tag}-0.png` });
  await ev(() => document.getElementById('crNew').click()); await p.waitForTimeout(400);
  ok(await ev(() => CAR.cur && CAR.cur.week === 1 && document.querySelectorAll('.crAct').length === 5 && document.querySelectorAll('.crW').length === 12), `[${tag}] 開始：第 1 週、5 個行動、12 格週曆`);
  await ev(() => document.querySelector('[data-act=train]').click()); await p.waitForTimeout(200); ok(await ev(() => document.querySelectorAll('.crSub [data-arg]').length === 6), `[${tag}] 點練習：出現 6 項能力`); await p.screenshot({ path: `out/career/${tag}-1.png` });
  await ev(() => document.querySelector('.crSub [data-arg=pow]').click()); await p.waitForTimeout(300);
  ok(await ev(() => CAR.cur.grow.pow >= 1 && CAR.cur.res.sta === 58 && document.querySelector('.crLog')), `[${tag}] 練力量：力量有長、體力 80→58、下面列出結果`);
  // 一路走到第一場正式比賽：有事件就選第一個，沒有就看體力決定練或休
  let sawEv = false, shotEv = false;
  for (let i = 0; i < 40; i++) { const s = await ev(() => ({ m: carIsMatch(CAR.cur), pend: !!CAR.cur.pend, sta: CAR.cur.res.sta })); if (s.m) break;
    if (s.pend) { sawEv = true; if (!shotEv) { shotEv = true; await p.screenshot({ path: `out/career/${tag}-2.png` }); } await ev(() => document.querySelector('[data-ev]').click()); }
    else if (s.sta < 55) await ev(() => document.querySelector('[data-act=rest]').click());
    else { await ev(() => document.querySelector('[data-act=bond]').click()); await ev(() => document.querySelector('.crSub [data-arg=mio]').click()); }
    await p.waitForTimeout(120); }
  ok(await ev(() => CAR.cur.week === 4 && !!document.getElementById('crGo')), `[${tag}] 走到第 4 週：出現正式比賽和出賽按鈕${sawEv ? '（途中有事件）' : ''}`); await p.screenshot({ path: `out/career/${tag}-3.png` });
  await ev(() => document.getElementById('crGo').click()); await p.waitForTimeout(1500);
  ok(await ev(() => !document.getElementById('vPrep').hidden && MATCH.mode === 'tour' && MATCH.career === true), `[${tag}] 出賽：進賽前準備，是生涯的比賽`);
  await ev(() => document.getElementById('pGo').click()); await p.waitForTimeout(2500); await p.keyboard.press('Space'); await p.waitForTimeout(2500);
  { const tg = await ev(() => matchTag()); ok(/^生涯・第 4 週　對 /.test(tg) && !/預賽|決賽|第 d 場/.test(tg), `[${tag}] 場上橫幅寫生涯的資訊：「${tg}」`); }
  ok(await ev(() => WORLD.state !== 'menu' && WORLD.players.length >= 8), `[${tag}] 比賽真的開始了（${await ev(() => WORLD.state)}）`);
  const tries0 = await ev(() => JSON.stringify((profCur() || {}).tour || {}));
  await ev(() => { WORLD.score[WORLD.ME] = 15; WORLD.score[1 - WORLD.ME] = 9; const h = WORLD.players.find(q => q.human); if (h) h.ms = { kill: 7, blk: 1, ace: 1 }; endMatch(); }); await p.waitForTimeout(1500);
  ok(await ev(() => !document.getElementById('vOver').hidden && /生涯・評分/.test(document.getElementById('resN').textContent) && CAR.cur.week === 5 && CAR.cur.wins === 1), `[${tag}] 打贏：結算寫出生涯評分（${await ev(() => document.getElementById('resN').textContent)}），進到第 5 週`);
  ok(tries0 === await ev(() => JSON.stringify((profCur() || {}).tour || {})), `[${tag}] 生涯的比賽不會動到全國大賽的進度`); await p.screenshot({ path: `out/career/${tag}-4.png` });
  await ev(() => document.getElementById('bMenu').click()); await p.waitForTimeout(1500); ok(await ev(() => !document.getElementById('vCareer').hidden && WORLD.state === 'menu'), `[${tag}] 結算按「回生涯」回到生涯頁`);
  // 其餘週數：比賽直接給結果（第 8 週先輸一次看重賽）
  let lostOnce = false;
  for (let i = 0; i < 80; i++) { const s = await ev(() => ({ done: CAR.cur.done, m: carIsMatch(CAR.cur), pend: !!CAR.cur.pend, sta: CAR.cur.res.sta, w: CAR.cur.week })); if (s.done) break;
    if (s.m) { const win = !(s.w === 8 && !lostOnce); if (!win) lostOnce = true; await ev(w => { MATCH.mode = 'tour'; MATCH.career = true; WORLD.players = [{ human: true, ms: { kill: 5 } }]; careerAfter(w); renderCareer(); }, win);
      if (!win) ok(await ev(() => CAR.cur.week === 8 && CAR.cur.retry === 1 && CAR.cur.flags.lost === 1), `[${tag}] 第 8 週輸了：留在這一週，重賽剩 1 次`); }
    else if (s.pend) await ev(() => document.querySelector('[data-ev]').click());
    else if (s.sta < 55) await ev(() => document.querySelector('[data-act=rest]').click());
    else { await ev(() => document.querySelector('[data-act=train]').click()); await ev(() => document.querySelector('.crSub [data-arg=jmp]').click()); }
    await p.waitForTimeout(60); }
  console.log('    狀態', await ev(() => JSON.stringify({ w: CAR.cur.week, done: CAR.cur.done, early: !!CAR.cur.early, wins: CAR.cur.wins, losses: CAR.cur.losses, retry: CAR.cur.retry, score: carScore(CAR.cur), grad: !!document.querySelector('.crGrad .crRank'), log: CAR.cur.log.filter(x => x.vs) })));
  ok(await ev(() => CAR.cur.done && !CAR.cur.early && !!document.querySelector('.crGrad .crRank')), `[${tag}] 走完 12 週：畢業畫面，評價 ${await ev(() => (document.querySelector('.crRank') || {}).textContent)}`); await p.waitForTimeout(900); await p.screenshot({ path: `out/career/${tag}-5.png` });
  await ev(() => document.getElementById('crKeep').click()); await p.waitForTimeout(300);
  ok(await ev(() => CAR.cur === null && CAR.hall.length === 1 && document.querySelectorAll('.crCard').length === 1 && JSON.parse(localStorage.getItem('v3d-career')).hall.length === 1), `[${tag}] 收進名人堂：有存檔，回到開始畫面`); await p.screenshot({ path: `out/career/${tag}-6.png` });
  ok(errs.length === 0, `[${tag}] 沒有頁面錯誤 ${errs.slice(0, 2).join(' | ')}`); await p.close(); }
await b.close(); console.log(bad ? `有 ${bad} 項沒過` : '全部通過'); process.exit(bad ? 1 : 0);
