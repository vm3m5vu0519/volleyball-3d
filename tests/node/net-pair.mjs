// 連線的房主／成員同步檢查（不開瀏覽器）：兩個執行緒各跑一份遊戲，房主真的跑比賽、把快照和事件送過去，成員套用，再比兩邊
//   查：得分隊、氣勢條、技能用掉的特效、開賽歸零（技能紀錄、比分、局數）
// 用法：node --no-warnings tests/node/net-pair.mjs      VB_SRC=<別份 src> 可以量別的版本（2026-12-27 以前的再加 OLD=1）
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

if (isMainThread) {
  const mk = side => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { side }, execArgv: ['--no-warnings'] }); let ok; w.on('message', m => { const f = ok; ok = null; f(m); }); w.on('error', e => { console.error(side, e); process.exit(1); }); return m => new Promise(r => { ok = r; w.postMessage(m); }); };
  const H = mk('host'), C = mk('client'); let fail = 0;
  const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
  const st = await H({ t: 'start' }), c0 = await C({ t: 'start', m: st.m });
  ok(st.kinit, '開賽時技能的上一場記錄有清掉（房主）'); ok(st.fresh && c0.fresh, '開賽時比分、局數、背水一戰歸零（兩邊）'); ok(st.dk, '開賽時電腦隊員就照對手強度設定好（房主）');
  let whH = 0, whC = 0, skH = 0, skC = 0, pt = 0, ptOk = 0, mom = 0, momN = 0, sur = 0, bad = [], bytes = 0, n = 0;
  for (let i = 0; i < 260; i++) {
    const h = await H({ t: 'run', n: 60 }), c = await C({ t: 'apply', L: h.L }); whH += h.wh; whC += c.wh; skH += h.sk; skC += c.sk; n += h.L.length; bytes += h.L.reduce((a, x) => a + x.length, 0); if (c.err && !bad.includes(c.err)) bad.push(c.err);
    if (h.state === 'point') { pt++; if (c.win === h.win) ptOk++; }
    if (h.mom && h.mom.some(x => x > 0)) { momN++; if (JSON.stringify(h.mom) === JSON.stringify(c.mom) && JSON.stringify(h.sur) === JSON.stringify(c.sur)) mom++; }
    if (h.sur && h.sur.some(x => x > 0)) sur++;
    if (h.state === 'over') { console.log(`打完一場 ${h.score.join('-')}`); break; }
  }
  ok(pt && pt === ptOk, `得分那段時間，成員知道是哪隊得分 ${ptOk}/${pt}`); ok(momN && mom === momN, `氣勢條兩邊一樣 ${mom}/${momN}（氣勢爆發的取樣 ${sur}）`);
  ok(skH && skC === skH, `技能用掉的特效 房主 ${skH} 次、成員 ${skC} 次`); /* 哨音 2026-12-27 起由 audio/watch.js 看比賽狀態吹，不走 SFX.whistle，這裡數不到；兩邊各自看狀態 */ ok(!bad.length, '成員套用沒有錯誤 ' + bad.join('、'));
  console.log(`快照平均 ${(bytes / n).toFixed(0)} 位元組`); console.log(fail ? fail + ' 項沒過' : '全部通過'); process.exit(fail ? 1 : 0);
}

// ── 執行緒裡：一份遊戲。畫面、網頁元素換成什麼都不做的假物件 ──
const host = workerData.side === 'host';
registerHooks({ load(url, ctx, next) { const r = next(url, ctx), P = [[/\/view\/character\/rig\.js$/, 'export function rebuildRigs(){', 'export function rebuildRigs(){return;'], [/\/ui\/screens\.js$/, 'export function show(id){', 'export function show(id){return;'], [/\/input\/devices\.js$/, 'export let g3;', 'export let g3={focus(){},requestPointerLock(){},addEventListener(){}};']].find(x => x[0].test(url));
  if (!P) return r; const s = String(r.source); if (!s.includes(P[1])) throw new Error('找不到要換掉的地方 ' + url); return { ...r, source: s.replace(P[1], P[2]) }; } });
const el = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : k === 'then' ? undefined : k === 'length' ? 0 : el(), apply: () => el(), set: () => true, construct: () => el() });
globalThis.document = el(); globalThis.addEventListener = () => {};
const { createSim, reseed } = await import('./headless.mjs');
const sim = await createSim({ seed: 9 }), { W, imp, MATCH, HOOKS } = sim;
const S = await imp('net/session.js'), Snap = await imp('net/snapshot.js'), Host = await imp('net/host.js'), Cl = await imp('net/client.js'), { SFX } = await imp('audio/synth.js'), { IO } = await imp('sim/ports.js'), { update } = await imp('sim/step.js');
S.init_net_session(); Snap.init_net_snapshot(); (await imp('app/debug.js')).init_app_debug();
const cnt = { wh: 0, sk: 0 }; for (const k of Object.keys(SFX)) if (k !== 'point') SFX[k] = k === 'whistle' ? () => { cnt.wh++; } : () => {};
HOOKS.skillUse = () => { cnt.sk++; }; Host.netWrapFx(); IO.SFX = SFX; IO.NET = S.NET;
const NET = S.NET, fresh = () => W.score.join() === '0,0' && W.sets.join() === '0,0' && W.setNo === 1 && W.setLog.length === 0 && (W.rage || [0]).every(x => x === 0);
const dirty = () => { W.score = [25, 9]; W.sets = [1, 1]; W.setNo = 3; W.setLog = [[25, 9]]; W.rage = [0, 1]; W.kw = { t: 1, n: 9, last: 1, tc: 0, lk: null }; W.players = []; };   // 上一場留下來的東西
const out = {
  start({ m }) { dirty(); reseed(4); Object.assign(NET, { on: true, host, client: !host, id: host ? 1 : 2, name: host ? '甲' : '乙', win: 15, diff: 'hard' });
    if (host) { S.netInitSlots(); NET.slots[5].owner = 2; NET.slots[5].name = '乙'; m = { t: 'start', slots: JSON.parse(JSON.stringify(NET.slots)), win: 15, diff: 'hard', serve: 1, mid: 1 }; }
    NET.slots = m.slots; NET.win = m.win; NET.diff = m.diff; S.netStartLocal(m.serve); cnt.wh = 0;
    const r = { m, fresh: fresh(), kinit: !W.kw || W.kw.n !== 9, dk: W.players.some(p => p.dk) }; for (const p of W.players) p.human = false; if (host) for (const p of W.players) p.rc = null; return r; },
  run({ n }) { cnt.wh = cnt.sk = 0; const L = []; for (let i = 0; i < n && W.state !== 'over'; i++) { for (const p of W.players) p.sk = Math.max(p.sk || 0, W.state === 'serve' ? 100 : 0); update(1 / 60); L.push(JSON.stringify(Snap.netSnap())); } return { L, ...cnt, state: W.state, win: W.serveTeam, mom: W.mom, sur: W.surge, score: W.score }; },
  apply({ L }) { cnt.wh = cnt.sk = 0; let err = ''; for (const s of L) try { Cl.netApply(JSON.parse(s)); } catch (e) { err = e.message; } return { ...cnt, err, win: process.env.OLD ? globalThis.ptWin : W.state === 'point' ? W.serveTeam : -1, mom: W.mom, sur: W.surge }; },
};
parentPort.on('message', m => parentPort.postMessage(JSON.parse(JSON.stringify(out[m.t](m)))));
