// 規則稽核（只量測，不改遊戲）：使用者回報「發球的人跑進場內」「同一個人連續碰兩次」「一邊摸了四次」。
// 在 Node 無畫面跑整場比賽，另外用一個獨立的「裁判」逐格看球被誰碰（不用遊戲自己的計數），照真實排球規則分類。
//   node tests/node/rule-audit.mjs              全部（現在的 src ＋ 兩個舊版對照：加新卡之前 f5bf77b、「電腦球員起步有先後」之前 6880697），約 6 分鐘，一次只跑一個程序
//   node tests/node/rule-audit.mjs --quick      每組少跑幾場
//   node tests/node/rule-audit.mjs --only ai4,probe   只跑指定的組
//   node tests/node/rule-audit.mjs --nobase     不跑舊版對照
// 輸出：out/rule-audit/<組>.json（每組的數字和案例）、out/rule-audit/summary.txt
// 組：ai4／ai6（全電腦，普通）、ai4h（全電腦，地獄）、soft4／soft6（每個人都帶「軟手攔網」，能量滿就發動）、
//     bot4／bot4set／bot6（腳本玩家當真人：主攻會攔網、舉球員）、tour（全國大賽白鷺，有影子王牌）、app（徒弟隊友＋電腦學我）、
//     ai4nolag（關掉 brain.js 的起步延遲，對照發球站位）、probe（腳本玩家發球：站原地／走到最前面／拋球後往前走 × 四種發球）
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ME = fileURLToPath(import.meta.url), ROOT = path.resolve(path.dirname(ME), '..', '..');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; }, has = k => argv.includes(k);
const r2 = v => Math.round(v * 100) / 100;

// ───────────────────────── 子程序：跑一組 ─────────────────────────
if (argv[0] === '--run') {
  const o = JSON.parse(argv[1]);
  const { createSim, reseed } = await import(pathToFileURL(o.headless).href);
  const { makeMimic, MIMIC_P } = await import(pathToFileURL(path.join(ROOT, 'tests', 'node', 'bots', 'mimic.mjs')).href);
  const sim = await createSim({ seed: 3, teamSize: o.team }), { W, HOOKS, S, MATCH, imp } = sim;
  const G = { W, rnd: Math.random, ...(await imp('sim/intent.js')), ...(await imp('sim/ball/physics.js')), ...(await imp('sim/world.js')), ...(await imp('sim/rules/rally.js')), ...(await imp('sim/player/motion.js')),
    ...(await imp('sim/actions/set.js')), ...(await imp('sim/rules/rotation.js')), ...(await imp('data/court.js')) };
  const lineup = await imp('model/lineup.js'), rt = await imp('sim/skills/runtime.js'), M = G.M, HALF = M.half;
  const margin = p => Math.abs(p.x) - HALF;   // 離底線幾公尺：正＝在場外（底線後面），負＝已經進到場內

  // ── 獨立裁判 ──
  const R = { suite: o.suite, matches: [], frames: 0, rallies: 0, contacts: 0, kinds: {}, whistles: {}, mismatch: 0, multi: 0, touchMis: 0,
    dbl: { afterBlock: 0, afterBlockHuman: 0, viaOppBlock: 0, firstBall: 0, suspect: 0 }, four: { withOwnBlock: 0, real: 0, visViaOppBlock: 0, visMax: 0 },
    tags: {}, cases: { suspect: [], real4: [], afterBlock: [], viaOppBlock: [], withOwnBlock: [], visViaOppBlock: [], firstBall: [] }, serves: [] };
  let cur = null;   // 這一場的資訊
  let bodyHit = null, skUsed = [], pointEv = null, prevState, prevBall, prevSerial, prevNet, prevToss, last = null, last2 = null, poss = null, vis = null, sv = null, landWatch = null;
  const op = HOOKS.point; HOOKS.point = (w, why) => { if (W.state === 'play') pointEv = { w, why: why || '' }; return op(w, why); };
  const os_ = HOOKS.skillUse; HOOKS.skillUse = (p, k) => { skUsed.push(k); return typeof os_ === 'function' ? os_(p, k) : undefined; };
  HOOKS.bodyLog = h => { bodyHit = h; };
  const who = e => `${e.team ? '藍' : '紅'}${e.role}#${e.pid}${e.hum ? '(真人)' : ''}`;
  const desc = e => e ? `${e.kind === 'block' ? '攔網' : e.kind === 'body' ? (e.isBlock ? '身體擋到(算攔網)' : '球打到身體') : e.kind === 'serve' ? '發球' : ({ pass: '接球', set: '舉球', over: '第三球送過網', spike: '扣球', tip: '吊球' }[e.act] || e.act)}${e.pose === 'dig' ? '(飛撲)' : ''}${e.tags.length ? '[' + e.tags.join(',') + ']' : ''}` : '—';
  const mkCase = (e, prev, extra) => ({ suite: o.suite, seed: cur.seed, f: e.f, sec: r2(e.f / 60), score: W.score.join(':'), who: who(e), prev: prev ? { who: who(prev), what: desc(prev), f: prev.f } : null, cur: desc(e), gap: prev ? e.f - prev.f : null, ...extra });
  const push = (k, c) => { if (R.cases[k].length < 40) R.cases[k].push(c); };
  const tagAdd = (cat, e) => { for (const t of e.tags) { const k = cat + ':' + t; R.tags[k] = (R.tags[k] | 0) + 1; } };
  function judge(e) {
    R.contacts++; R.kinds[e.kind + (e.isBlock && e.kind === 'body' ? 'Blk' : '')] = (R.kinds[e.kind + (e.isBlock && e.kind === 'body' ? 'Blk' : '')] | 0) + 1;
    if (e.kind === 'serve') { last2 = null; last = e; poss = { team: e.team, list: [], hits: 0, blocks: 0, flagged: 0 }; vis = { team: e.team, hits: 0, opp: 0, flagged: 0 }; return; }
    // 同一個人連續兩次
    if (last && last.pid === e.pid) { const gap = e.f - last.f;
      if (last.isBlock) { R.dbl.afterBlock++; if (e.hum) R.dbl.afterBlockHuman++; tagAdd('afterBlock', last); push('afterBlock', mkCase(e, last)); }
      else if (last.kind !== 'serve' && poss && poss.team === e.team && poss.hits === 1 && gap <= 12) { R.dbl.firstBall++; push('firstBall', mkCase(e, last)); }
      else { R.dbl.suspect++; tagAdd('suspect', e); push('suspect', mkCase(e, last)); } }
    // 自己扣球被對方攔回來，自己再碰（中間隔了對方的攔網觸球，合法，但看起來像同一個人連碰）
    else if (last && last2 && last2.pid === e.pid && last.team !== e.team && last.isBlock) { R.dbl.viaOppBlock++; push('viaOppBlock', mkCase(e, last2, { between: who(last) + ' ' + desc(last) })); }
    // 一隊的擊球次數（對方任何一次碰球＝重新算；自己的攔網觸球不算）
    if (!poss || poss.team !== e.team) poss = { team: e.team, list: [], hits: 0, blocks: 0, flagged: 0 };
    poss.list.push(e); if (e.isBlock) poss.blocks++; else poss.hits++;
    if (poss.hits > 3 && poss.flagged < 2) { poss.flagged = 2; R.four.real++; tagAdd('real4', e); push('real4', mkCase(e, last, { seq: poss.list.map(x => who(x) + ' ' + desc(x) + '@' + x.f) })); }
    else if (poss.hits + poss.blocks > 3 && !poss.flagged) { poss.flagged = 1; R.four.withOwnBlock++; push('withOwnBlock', mkCase(e, last, { seq: poss.list.map(x => who(x) + ' ' + desc(x) + '@' + x.f) })); }
    // 看起來超過三次：同一隊連續擊球，中間只被對方攔網手碰回來（合法）
    if (!vis) vis = { team: e.team, hits: 0, opp: 0, flagged: 0 };
    if (vis.team === e.team) { if (!e.isBlock) vis.hits++; } else if (e.isBlock) vis.opp++; else vis = { team: e.team, hits: 1, opp: 0, flagged: 0 };
    if (vis.team === e.team && vis.hits > 3 && vis.opp > 0) { if (!vis.flagged) { vis.flagged = 1; R.four.visViaOppBlock++; push('visViaOppBlock', mkCase(e, last, { hits: vis.hits })); } R.four.visMax = Math.max(R.four.visMax, vis.hits); }
    // 遊戲自己的計數跟裁判對不對得上
    if (e.gt !== undefined && !e.isBlock && e.gt !== poss.hits) R.touchMis++;
    last2 = last; last = e;
  }
  function before() { const B = W.ball; prevState = W.state; prevBall = B; prevSerial = B ? B.serial : -1; prevNet = !!B && B.netLive === B.serial; prevToss = !!B && !!B.toss; bodyHit = null; skUsed = []; pointEv = null; }
  function after(f) {
    const B = W.ball, T = W.time; R.frames++;
    // 發球追蹤
    if (W.state === 'serve' && B && (!sv || sv.ball !== B)) { const s = W.server; sv = { ball: B, p: s, startM: margin(s), preMin: margin(s), lastGround: margin(s), tossM: null, minAfterToss: 9, retoss: 0, tossed: false, tag: cur.tag || null }; }
    if (sv && prevState === 'serve' && sv.ball === B) { const s = sv.p, m = margin(s);
      if (W.state === 'serve') { if (B.toss && !sv.tossed) { sv.tossed = true; sv.tossM = m; sv.tossKind = B.tossKind; } else if (!B.toss && sv.tossed) { sv.tossed = false; sv.retoss++; }
        if (!sv.tossed && !prevToss) sv.preMin = Math.min(sv.preMin, m); if (s.y === 0) { sv.lastGround = m; if (sv.tossed) sv.minAfterToss = Math.min(sv.minAfterToss, m); } }
      else if (B.hitK === 'srv') { const air = s.y > .05, rec = { seed: cur.seed, f, hum: !!s.human, role: s.role, kind: B.srvFx || B.srvKind, tossKind: sv.tossKind, q: r2(B.srvQ ?? -1), air, hitY: r2(s.y), startM: r2(sv.startM), preMin: r2(sv.preMin), tossM: r2(sv.tossM ?? m), takeoffM: air ? r2(sv.lastGround) : null, hitM: r2(m), landM: air ? null : r2(m), retoss: sv.retoss, tag: sv.tag, gap: r2(Math.hypot(B.x - s.x, B.z - s.z)) };
        rec.foul = air ? sv.lastGround < 0 : m < 0; rec.toe = air ? sv.lastGround < .15 : m < .15;   // 真實規則：站著發＝擊球時腳在場內；跳發＝起跳時腳在場內（用身體中心算，腳尖還會再往前一點）
        R.serves.push(rec); if (air) landWatch = { p: s, rec }; sv.done = true;
        judge({ f, pid: s.id, team: s.team, role: s.role, hum: !!s.human, kind: 'serve', isBlock: false, tags: [] }); } }
    if (landWatch && landWatch.p.y === 0 && landWatch.rec.f !== f) { landWatch.rec.landM = r2(margin(landWatch.p)); landWatch = null; }
    // 碰球
    if (prevState === 'play' && B === prevBall && B.serial !== prevSerial) { const n = B.serial - prevSerial, evs = [], mk = (p, kind) => ({ f, pid: p.id, team: p.team, role: p.role, hum: !!p.human, kind, pose: p.hit && p.hit.t === T ? p.hit.k : '', y: r2(p.y), isBlock: kind === 'block', tags: [] });
      for (const p of W.players) if (p.hit && p.hit.t === T && /^block/.test(p.hit.k)) evs.push(mk(p, 'block'));
      for (const p of W.players) if (p.hit && p.hit.t === T && !/^block|^serve/.test(p.hit.k)) evs.push(mk(p, 'touch'));
      if (bodyHit && evs.length < n) { const e = mk(bodyHit.p, 'body'); e.part = bodyHit.part; e.pose = ''; evs.push(e); }
      if (evs.length !== n) R.mismatch++; if (n > 1) R.multi++;
      if (evs.length) { const e = evs[evs.length - 1]; e.gt = B.touches; if (e.kind === 'body') e.isBlock = !!B.blockTouch;
        if (e.kind === 'touch') { e.act = B.atk ? 'spike' : B.tip ? 'tip' : ({ 1: 'pass', 2: 'set', 3: 'over' }[B.touches] || 't' + B.touches); if (e.act === 'set' && e.y > .2) e.tags.push('跳舉'); if (e.act !== 'set' && e.act !== 'pass' && B.touches === 2) e.tags.push('二次球'); }
        if (prevNet) e.tags.push('掛網後'); if (e.pose === 'dig') e.tags.push('飛撲'); if (e.kind === 'body') e.tags.push('身體碰撞'); }
      for (const e of evs) { if (skUsed.includes('softblk') && e.kind === 'block') e.tags.push('軟手攔網'); const p = W.players.find(q => q.id === e.pid); if (p.traits && p.traits.includes('shadow')) e.tags.push('影子王牌'); if (!p.human && p.team === W.ME && (p.mateLv | 0) > 0) e.tags.push('徒弟隊友'); judge(e); } }
    if (pointEv) { R.rallies++; const k = pointEv.why || '(落地得分)'; R.whistles[k] = (R.whistles[k] | 0) + 1; last = last2 = poss = vis = null; }
  }
  const stepAll = (think, f) => { before(); if (think) think(); const go = sim.step(); after(f); return go; };
  const endMatch = (seed, f0) => { R.matches.push({ seed, score: W.score.join(':'), frames: f0, contacts: R.contacts, serves: R.serves.length, dbl: { ...R.dbl }, four: { ...R.four } }); };

  // ── 各組怎麼開賽 ──
  const C = o.conf, MAXF = 60 * 60 * 40;
  if (C.nolag) (await imp('sim/ai/brain.js')).LAG.jump = 99;   // 對照：關掉「電腦球員起步有先後」（brain.js settle），看發球站位是不是它造成的
  if (o.suite === 'probe') {
    // 腳本玩家發球：真人能不能自己走進場內發球
    reseed(4242); MATCH.mode = 'free'; S.diff = 'normal'; S.win = 25; S.team = 4; S.learnAI = 0; lineup.prep.side = 0; lineup.prep.role = 'oh'; MATCH.noProf = false; G.newGame();
    const h = W.human, keys = new Set(), trig = new Set(), bot = { keys, trig, yaw: W.ME ? -Math.PI / 2 : Math.PI / 2, pitch: .3, fwd: { x: G.tnet(W.ME), z: 0 }, aim: { x: G.sd(1 - W.ME) * 6.5, z: 0, ok: true }, A: k => keys.has(k), T: k => trig.has(k), spinNow: () => [0, 0], spinBtn: () => 0, consume() { trig.clear(); } };
    G.INTENT.local = G.INTENT.cur = bot; cur = { seed: 4242, tag: null }; let f = 0;
    const run = (think, n) => { for (let i = 0; i < n; i++) { stepAll(think, f++); } };
    for (const kind of ['stand', 'jfloat', 'jump', 'jf']) for (const mode of ['原地不動', '走到最前面再發', '拋球後再往前走0.2秒', '拋球後繼續往前走']) for (let rep = 0; rep < (o.quick ? 2 : 5); rep++) {
      G.setupServe(W.ME); if (W.server !== h) { const s0 = W.server, sp = G.spot(s0, 'r'); s0.x = G.sd(s0.team) * sp.d; s0.z = sp.z; W.server = h; h.x = G.sd(h.team) * (HALF + 1.4); h.z = 0; h.tx = h.x; h.tz = h.z; W.ball.held = h; }
      h.srvType = kind; cur.tag = kind + '｜' + mode; sv = null; keys.clear(); trig.clear();
      run(null, 20); if (mode !== '原地不動') { keys.add('fwd'); run(null, 70); if (mode === '走到最前面再發') keys.delete('fwd'); run(null, 6); }
      let tossF = -1;
      let tossed = false, guard = 0;
      while (W.state === 'serve' && guard++ < 400) { stepAll(() => { const b = W.ball; if (!b.toss && !tossed) { trig.add('atk'); tossed = true; tossF = f; return; }
        if (mode === '拋球後再往前走0.2秒' && f - tossF > 12) keys.delete('fwd');
        if (b.toss) { const jmp = kind === 'jump' || kind === 'jf', hy = h.y + G.HANDUP + .12; if (jmp ? h.y > .2 && (h.vy < 1.2 || b.vy < 0 && b.y < hy + .25) : b.vy < 0 && b.y < hy + .3) trig.add('atk'); } else if (tossed && W.time - (h.tossAt || -9) > .5) tossed = false; }, f++); }
      keys.delete('fwd'); run(null, 70); }
    endMatch(4242, f);
  } else for (const seed of o.seeds) {
    cur = { seed, tag: null }; reseed(seed); sv = null; landWatch = null; last = last2 = poss = vis = null; let MB = null;
    S.learnAI = C.learn || 0;
    if (C.bot) { MATCH.mode = C.tour ? 'tour' : 'free'; if (C.tour) MATCH.school = C.tour; S.diff = C.diff || 'normal'; S.win = 25; S.team = o.team; lineup.prep.side = 0; lineup.prep.role = C.role || 'oh'; MATCH.noProf = false; G.newGame();
      MB = makeMimic(G, { ...MIMIC_P, block: C.block ?? 0 }); if (C.app) for (const p of W.players) if (p.team === W.ME && !p.human) p.mateLv = 99; }
    else sim.newMatch({ teamSize: o.team, win: 25, diff: C.diff || 'normal' });
    if (C.soft) for (const p of W.players) { p.tree.softblk = 1; p.eq = 'softblk'; }
    let f = 0;
    for (; f < MAXF; f++) {
      if (C.soft) for (const p of W.players) if ((p.sk || 0) >= 100 && !rt.skHas(p, 'softblk')) rt.skActivate(p, 0);
      if (!stepAll(MB ? MB.think : null, f) || W.state === 'over') break; }
    endMatch(seed, f); process.stderr.write(`${o.suite}#${seed} ${W.score.join(':')}  `);
  }
  fs.mkdirSync(path.dirname(o.out), { recursive: true }); fs.writeFileSync(o.out, JSON.stringify(R));
  process.exit(0);
}

// ───────────────────────── 主程序：一組一組依序跑（不平行） ─────────────────────────
const QUICK = has('--quick'), ONLY = opt('--only', null), OUT = path.join(ROOT, 'out', 'rule-audit'), HEADLESS = path.join(ROOT, 'tests', 'node', 'headless.mjs');
const seq = (a, n) => Array.from({ length: n }, (_, i) => a + i), N = (full, q) => QUICK ? q : full;
const SUITES = [
  { suite: 'ai4', team: 4, seeds: seq(1001, N(20, 3)), conf: {}, base: true, base2: true },
  { suite: 'ai6', team: 6, seeds: seq(2001, N(20, 3)), conf: {}, base: true, base2: true },
  { suite: 'ai4nolag', team: 4, seeds: seq(1001, N(5, 2)), conf: { nolag: 1 } },
  { suite: 'ai4h', team: 4, seeds: seq(3001, N(6, 1)), conf: { diff: 'hell' } },
  { suite: 'soft4', team: 4, seeds: seq(4001, N(8, 2)), conf: { soft: 1 } },
  { suite: 'soft6', team: 6, seeds: seq(4101, N(5, 1)), conf: { soft: 1 } },
  { suite: 'bot4', team: 4, seeds: seq(5001, N(6, 2)), conf: { bot: 1, role: 'oh', block: .6 }, base: true },
  { suite: 'bot4set', team: 4, seeds: seq(5101, N(3, 1)), conf: { bot: 1, role: 'set' } },
  { suite: 'bot4mb', team: 4, seeds: seq(5201, N(3, 1)), conf: { bot: 1, role: 'mb', block: .9 } },
  { suite: 'bot6', team: 6, seeds: seq(6001, N(4, 1)), conf: { bot: 1, role: 'oh', block: .6 } },
  { suite: 'tour', team: 4, seeds: seq(7001, N(2, 1)), conf: { bot: 1, role: 'oh', block: .3, tour: 'bailu' } },
  { suite: 'app', team: 4, seeds: seq(8001, N(3, 1)), conf: { bot: 1, role: 'oh', block: .3, app: 1, learn: 3 } },
  { suite: 'probe', team: 4, seeds: [0], conf: {} },
].filter(s => !ONLY || ONLY.split(',').includes(s.suite));
fs.mkdirSync(OUT, { recursive: true });
const runSuite = (s, headless, tag) => { const out = path.join(OUT, s.suite + (tag ? '.' + tag : '') + '.json'), t0 = Date.now();
  try { execFileSync(process.execPath, ['--max-old-space-size=700', ME, '--run', JSON.stringify({ ...s, headless, out, quick: QUICK })], { stdio: ['ignore', 'inherit', 'inherit'], maxBuffer: 1 << 26 }); }
  catch (e) { console.log(`\n✗ ${s.suite}${tag ? '（' + tag + '）' : ''} 失敗：${String(e.message).slice(0, 300)}`); return null; }
  const R = JSON.parse(fs.readFileSync(out, 'utf8')); console.log(`\n· ${s.suite}${tag ? '（' + tag + '）' : ''}：${R.matches.length} 場、${R.rallies} 分、碰球 ${R.contacts} 次（${((Date.now() - t0) / 1000).toFixed(0)} 秒）`); return R; };

const lines = [], say = s => { console.log(s); lines.push(s); };
const pct = (a, b) => b ? (a * 100 / b).toFixed(1) + '%' : '—', avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN, mn = a => a.length ? Math.min(...a) : NaN, mx = a => a.length ? Math.max(...a) : NaN;
function srvTable(serves, label) {
  const g = {}; for (const s of serves) { const k = (s.tag ? s.tag : (s.hum ? '真人(腳本)' : '電腦') + '｜' + s.kind); (g[k] || (g[k] = [])).push(s); }
  say(`  ${label}：共 ${serves.length} 球，照真實規則算進場犯規（身體中心已在場內）${serves.filter(s => s.foul).length} 球、連腳尖踩線也算（離底線不到 0.15）${serves.filter(s => s.toe).length} 球`);
  for (const k of Object.keys(g).sort()) { const a = g[k], air = a.filter(s => s.air), f = v => isNaN(v) ? '—' : v.toFixed(2);
    say(`    ${k}　${a.length} 球｜發球前站位 離底線 ${f(avg(a.map(s => s.preMin)))}｜拋球時 ${f(avg(a.map(s => s.tossM)))}｜` +
      (air.length ? `起跳 平均 ${f(avg(air.map(s => s.takeoffM)))}（最近 ${f(mn(air.map(s => s.takeoffM)))}）｜` : '') +
      `擊球那一格 平均 ${f(avg(a.map(s => s.hitM)))}（最近 ${f(mn(a.map(s => s.hitM)))}、最遠 ${f(mx(a.map(s => s.hitM)))}）` +
      (air.length ? `｜落地 平均 ${f(avg(air.filter(s => s.landM !== null).map(s => s.landM)))}（最裡面 ${f(mn(air.filter(s => s.landM !== null).map(s => s.landM)))}），落在場內 ${pct(air.filter(s => s.landM !== null && s.landM < 0).length, air.length)}` : '') +
      `｜擊球時人離球（水平）平均 ${f(avg(a.map(s => s.gap)))}（最遠 ${f(mx(a.map(s => s.gap)))}）｜空中擊球 ${air.length}/${a.length}｜犯規 ${a.filter(s => s.foul).length}`); }
}
function report(R, title) {
  say(`\n══ ${title}：${R.matches.length} 場、${R.rallies} 分、${R.frames} 格、碰球 ${R.contacts} 次（${Object.entries(R.kinds).map(([k, v]) => k + ' ' + v).join('、')}）══`);
  if (R.suite !== 'probe') { const m = R.matches.length || 1;
    say(`  同一個人連續碰兩次：攔網後自己再碰（合法）${R.dbl.afterBlock} 次（每場 ${(R.dbl.afterBlock / m).toFixed(1)}；其中真人 ${R.dbl.afterBlockHuman}）｜自己扣的球被對方攔回來、自己再碰（合法）${R.dbl.viaOppBlock} 次（每場 ${(R.dbl.viaOppBlock / m).toFixed(1)}）｜第一球雙擊 ${R.dbl.firstBall}｜疑似連擊 ${R.dbl.suspect}`);
    say(`  一隊超過三次：含自己的攔網觸球（合法）${R.four.withOwnBlock} 次（每場 ${(R.four.withOwnBlock / m).toFixed(1)}）｜真的四次擊球（裁判看到、遊戲沒吹）${R.four.real}｜被對方攔回來又打三次、看起來超過三次（合法）${R.four.visViaOppBlock} 次（每場 ${(R.four.visViaOppBlock / m).toFixed(1)}，最多連 ${R.four.visMax} 次）`);
    say(`  遊戲自己吹的：${Object.entries(R.whistles).filter(([k]) => !/落地得分|出界|掛網/.test(k)).map(([k, v]) => k + ' ' + v).join('、') || '無'}　（其他：${Object.entries(R.whistles).filter(([k]) => /落地得分|出界|掛網/.test(k)).map(([k, v]) => k + ' ' + v).join('、')}）`);
    say(`  檢查：遊戲的擊球數跟裁判不一致 ${R.touchMis} 次、同一格多次碰球 ${R.multi} 格、對不上的格 ${R.mismatch}`);
    const tg = Object.entries(R.tags); if (tg.length) say(`  標記：${tg.map(([k, v]) => k + ' ' + v).join('、')}`);
    for (const k of ['suspect', 'real4', 'firstBall']) for (const c of R.cases[k].slice(0, 8)) say(`    ［${k}］種子 ${c.seed} 第 ${c.f} 格（${c.sec} 秒，${c.score}）${c.who}：前一次 ${c.prev ? c.prev.who + ' ' + c.prev.what : '—'} → ${c.cur}，相隔 ${c.gap} 格` + (c.seq ? `　整段：${c.seq.join(' → ')}` : ''));
    for (const k of ['afterBlock', 'viaOppBlock', 'withOwnBlock', 'visViaOppBlock']) for (const c of R.cases[k].slice(0, 2)) say(`    （合法例：${k}）種子 ${c.seed} 第 ${c.f} 格（${c.score}）${c.who}：前一次 ${c.prev ? c.prev.who + ' ' + c.prev.what : '—'}${c.between ? ' → ' + c.between : ''} → ${c.cur}，相隔 ${c.gap} 格`); }
  srvTable(R.serves, '發球（離底線的距離：正＝在場外、負＝已進場內，公尺）');
}
const results = {};
for (const s of SUITES) { const R = runSuite(s, HEADLESS, ''); if (R) { results[s.suite] = R; report(R, s.suite + '（現在的 src）'); } }

// ── 對照：加新卡之前（f5bf77b）同樣的種子 ──
if (!has('--nobase')) for (const [BASE, note, flag] of [['f5bf77b', '加新卡之前', 'base'], ['6880697', '「電腦球員起步有先後」e3f1fcf 之前', 'base2']]) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vb-rule-audit-base-'));
  try {
    const list = execFileSync('git', ['ls-tree', '-r', '--name-only', BASE, 'src/core', 'src/data', 'src/model', 'src/sim', 'tests/node/headless.mjs'], { cwd: ROOT }).toString().trim().split('\n');
    for (const f of list) { const to = path.join(dir, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, execFileSync('git', ['show', BASE + ':' + f], { cwd: ROOT, maxBuffer: 1 << 26 })); }
    say(`\n══ 對照：${BASE}（${note}）的 ${list.length} 個檔，同樣的種子 ══`);
    for (const s of SUITES.filter(x => x[flag])) { const R = runSuite(s, path.join(dir, 'tests', 'node', 'headless.mjs'), BASE), H = results[s.suite]; if (!R || !H) continue;
      const key = X => JSON.stringify(X.matches.map(m => [m.seed, m.score, m.frames, m.contacts, m.serves])), sf = X => X.serves.filter(v => v.foul).length, m = X => X.matches.length || 1, pm = (v, X) => `${v}（每場 ${(v / m(X)).toFixed(1)}）`;
      for (const [nm, X] of [['舊版', R], ['現在', H]]) say(`  ${s.suite} ${nm}：${X.matches.length} 場｜連擊：疑似 ${X.dbl.suspect}、攔網後再碰 ${pm(X.dbl.afterBlock, X)}、被攔回再碰 ${pm(X.dbl.viaOppBlock, X)}｜四次：真的 ${X.four.real}、含自己攔網 ${pm(X.four.withOwnBlock, X)}、看起來 ${pm(X.four.visViaOppBlock, X)}｜遊戲吹連擊 ${X.whistles['連擊犯規'] | 0}、四次 ${X.whistles['四次擊球'] | 0}｜發球進場犯規 ${sf(X)}/${X.serves.length}（${pct(sf(X), X.serves.length)}）`);
      say(`  　　　 ${key(R) === key(H) ? '每一場的比分、格數、碰球次數、發球數完全相同（行為沒變）' : '每一場的比分不同（行為有變）：' + R.matches.map((mm, i) => mm.score + '→' + (H.matches[i] ? H.matches[i].score : '?')).join(' ')}`);
      if (flag === 'base2') srvTable(R.serves, s.suite + ' 舊版發球'); }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
fs.writeFileSync(path.join(OUT, 'summary.txt'), lines.join('\n') + '\n');
console.log(`\n→ ${path.join(OUT, 'summary.txt')}`);
