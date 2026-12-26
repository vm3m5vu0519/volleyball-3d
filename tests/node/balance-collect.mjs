// 玩法統計共用：每一格看一次比賽狀態，記每一次攻擊（扣球、吊球、二次吊球）的攔網人數和結果、攔網碰到之後怎麼了、回合和死球時間、站著看球落地的次數。
// 給 balance-check.mjs（電腦對電腦）和 playbot.mjs --bal（假玩家）用。
//   結果分四種：win 這一下之後攻方直接得這一分（對方沒把球送回來）、lose 攻方失分、back 對方救起來送回來、again 攔回自己這邊重打
export async function makeCollector(sim) {
  const { W, HOOKS, imp } = sim;
  const { blockRects, BSTAT, landOf } = await imp('sim/duel/attackBlock.js');
  const { M } = await imp('data/court.js'), { sd } = await imp('sim/world.js');
  const C = { atk: [], rallies: [], dead: [], srv: { n: 0, ace: 0, err: 0 }, stand: 0, standEx: [], pts: 0, stuck: 0, humanSet: { n: 0, floor: 0 } };
  // 試參數用：--set TIPR.base=.7,BLKR.base=1（data/balance.js 裡的名字）
  { const i = process.argv.indexOf('--set'); if (i > 0) { const B = await imp('data/balance.js'); for (const kv of process.argv[i + 1].split(',')) { const [k, v] = kv.split('='), [o, f, g] = k.split('.'); if (g !== undefined) B[o][f][g] = +v; else B[o][f] = +v; } } }
  let cur = null, ser = -1, st = '', bs = {}, r = null, tPt = null, tSrv = null, streak = {}, px = 0;
  const near = (t, z) => blockRects(t).filter(q => Math.abs(q.cz - z) < 1.3).length;
  const done = res => { if (cur) { cur.res = res; cur = null; } };
  const op = HOOKS.point;
  HOOKS.point = (w, why) => { if (W.state === 'play' && r && !r.done) onPoint(w, why || '落地'); return op(w, why); };
  function onPoint(w, why) {
    r.done = 1; C.pts++; const b = W.ball; r.len = W.time - r.t0; r.w = w; C.rallies.push(+r.len.toFixed(2)); tPt = W.time;
    if (r.srvT !== null && !r.ret) { if (w === r.srvT) C.srv.ace++; else if (!r.rcv) C.srv.err++; }
    if (cur) done(w === cur.team ? 'win' : 'lose');
    if (b.y < .3 && Math.abs(b.x) <= M.half && Math.abs(b.z) <= M.wid) { // 站著看：落點 2 公尺內有電腦可以碰，卻幾乎沒在動
      const t = b.x < 0 ? 0 : 1; if (t !== w) { const c = W.players.filter(p => p.team === t && !p.human && p.y < .1 && !(p.stun > 0) && !(p.rec > 0) && !(p.dive > 0) && !(b.lastTeam === t && (b.touches >= 3 || b.lastP === p && !b.blockTouch)) && Math.hypot(p.x - b.x, p.z - b.z) < 2 && Math.hypot(p.vx, p.vz) < 1);
        const slow = Math.hypot(b.vx, b.vz) < 9; if (c.length && slow) { C.stand++; if (C.standEx.length < 40) C.standEx.push({ t: +W.time.toFixed(1), d: +Math.min(...c.map(p => Math.hypot(p.x - b.x, p.z - b.z))).toFixed(2), last: b.lastTeam === t ? '自己人碰過' : '對方打來', n: b.touches, hum: !!(b.setInfo && b.setInfo.hitter && b.setInfo.hitter.human) }); } } }
    if (r.hs) { C.humanSet.n++; if (b.lastTeam === W.ME && b.setInfo && b.setInfo.hitter && b.setInfo.hitter.human && b.touches === 2 && w !== W.ME) C.humanSet.floor++; }
  }
  // 舉給玩家的比例（我方每次舉球：玩家在前排嗎、是不是他接的第一球）；同隊兩個人靠得太近的格數（玩家＝其中一個是玩家）
  C.sets = []; C.near = { f: 0, p50: 0, p70: 0, h50: 0, h70: 0, max: 0 }; const run = {}; let setSer = null, lp1 = null;
  C.crowd = () => { const L = W.players; C.near.f++; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], c = L[j]; if (a.team !== c.team || Math.abs(a.y - c.y) > 1.2) continue;
    const d = Math.hypot(a.x - c.x, a.z - c.z), h = a.human || c.human, k = i + '-' + j; if (d < .7) { C.near.p70++; if (h) C.near.h70++; } if (d < .5) { C.near.p50++; if (h) C.near.h50++; run[k] = (run[k] || 0) + 1; C.near.max = Math.max(C.near.max, run[k]); } else run[k] = 0; } };
  C.setSee = b => { if (b.touches === 1 && b.lastTeam === W.ME) lp1 = b.lastP; if (b.touches === 2 && b.lastTeam === W.ME && b.setInfo && b.setInfo.hitter && b.hitK !== 'atk' && setSer !== b.serial) { setSer = b.serial; const h = W.human; if (h && b.lastP !== h && h.role !== 'set') C.sets.push([b.setInfo.hitter === h, W.players.length < 9 || [2, 3, 4].includes(h.pos), lp1 === h]); } };
  C.tick = () => {
    const b = W.ball, s = W.state; if (b) { C.crowd(); C.setSee(b); }
    if (s !== st) {
      if (s === 'serve') { if (tPt !== null) { C.dead.push([W.time - tPt, null, !!(W.server && W.server.human)]); } tSrv = W.time; cur = null; }
      if (s === 'play') { r = { t0: W.time, srvT: W.serveTeam, ret: 0, rcv: 0, hs: 0 }; C.srv.n++; const d = C.dead[C.dead.length - 1]; if (d && d[1] === null && tPt !== null) d[1] = W.time - tSrv; tPt = null; ser = b.serial; bs = { ...BSTAT }; px = b.x; cur = null; }
      st = s; if (s === 'over') { cur = null; tPt = null; }
    }
    if (s !== 'play' || !b || !r) return;
    if (W.time - r.t0 > 150) { C.stuck++; r = null; return 'stuck'; }
    if (cur && !cur.x) { cur.nb = Math.max(cur.nb, near(1 - cur.team, b.z)); if (Math.sign(b.x) === sd(1 - cur.team)) cur.x = 1; }
    if (b.serial !== ser) {
      ser = b.serial; const p = b.lastP;
      if (r.srvT !== null && b.lastTeam === 1 - r.srvT) r.rcv = 1;
      let k = null; for (const i in BSTAT) if (BSTAT[i] !== (bs[i] || 0)) k = i; bs = { ...BSTAT };
      if (k && cur) { cur.blk = k; const L = landOf(b); cur.land = L ? (Math.sign(L.x) === sd(cur.team) ? '攻方' : '守方') + (Math.abs(L.x) > M.half || Math.abs(L.z) > M.wid ? '外' : '內') : '?'; }
      else if (cur && b.lastTeam === 1 - cur.team) cur.dug = (cur.dug || 0) + 1;
      else if (cur && b.lastTeam === cur.team) { if (cur.blk) done('again'); }
      if (b.setInfo && b.setInfo.hitter && b.setInfo.hitter.human && b.touches === 2 && b.lastTeam === W.ME) r.hs = 1;
      if (b.touches === 2 && b.setInfo && b.hitK !== 'atk') streak[p.team + ':' + p.id] = 0;   // 正常舉球：二次吊球重新算
      if (b.hitK === 'atk' && !b.blockTouch) {
        if (cur) done('back'); if (b.lastTeam === 1 - r.srvT) r.ret = 1;
        const kind = b.tip ? (b.touches === 2 ? 'dump' : 'tip') : 'spike', L = landOf(b), key = p.team + ':' + p.id;
        const deep = W.players.filter(q => q.team !== p.team && !(q.y > .1)).map(q => Math.abs(q.x)); streak[key] = kind === 'spike' ? 0 : (streak[key] || 0) + 1;
        cur = { team: p.team, me: !!p.human, mate: p.team === W.ME && !p.human, kind, nb: near(1 - p.team, b.z), d: L ? Math.abs(L.x) : null, sp: Math.hypot(b.vx, b.vy, b.vz), str: streak[key], bk: Math.abs(p.jx || p.x) > 3, front: deep.filter(x => x < 4.6).length, dumpS: !!b.dumpS, zone: !!p.zone, rage: !!(W.rage && W.rage[p.team] > 0), res: null };
        C.atk.push(cur);
      }
    }
    if (cur && cur.dug && Math.sign(b.x) === sd(cur.team)) { done('back'); }
    if (b.lastTeam === 1 - r.srvT && Math.sign(b.x) === sd(r.srvT)) r.ret = 1;
    px = b.x;
  };
  return C;
}
const pc = (a, b) => b ? (a / b * 100).toFixed(1).padStart(5) + '%' : '   - ';
const med = a => { const v = a.slice().sort((x, y) => x - y); return v.length ? v[v.length >> 1] : 0; }, avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
export function row(a) { const n = a.length, f = k => a.filter(x => x.res === k).length; return `n=${String(n).padStart(5)} 得分 ${pc(f('win'), n)} 失分 ${pc(f('lose'), n)} 被救回 ${pc(f('back'), n)} 攔回重打 ${pc(f('again'), n)}`; }
export function report(C, title) {
  const A = C.atk.filter(a => a.res), L = [`== ${title}：${C.pts} 分、攻擊 ${A.length} 次 ==`];
  const sec = (n, f) => { const a = A.filter(f); if (a.length) L.push('  ' + n.padEnd(12, '　') + row(a)); };
  sec('扣球全部', a => a.kind === 'spike');
  for (const n of [0, 1, 2, 3]) sec(`扣球 ${n} 人攔`, a => a.kind === 'spike' && a.nb === n);
  sec('扣球碰到攔網', a => a.kind === 'spike' && a.blk); sec('扣球沒碰到', a => a.kind === 'spike' && !a.blk && a.nb > 0);
  sec('吊球全部', a => a.kind !== 'spike'); for (const n of [0, 1, 2, 3]) sec(`吊球 ${n} 人攔`, a => a.kind === 'tip' && a.nb === n);
  sec('雙人以上短吊', a => a.kind === 'tip' && a.nb >= 2 && a.d < 4 && a.str <= 1); sec('雙人以上長吊', a => a.kind === 'tip' && a.nb >= 2 && a.d >= 4 && a.str <= 1);
  sec('連吊第2下起', a => a.kind === 'tip' && a.str >= 2); sec('連吊第4下起', a => a.kind !== 'spike' && a.str >= 4);
  sec('二次吊球', a => a.kind === 'dump');
  const B = A.filter(a => a.blk), c = {}; for (const a of B) (c[a.blk] = c[a.blk] || []).push(a);
  const sp = A.filter(a => a.kind === 'spike'), on = sp.filter(a => a.nb > 0);
  L.push(`  攔網碰球 ${B.length}（有人攔的扣球裡 ${pc(on.filter(a => a.blk).length, on.length)}），攻方得分 ${pc(B.filter(a => a.res === 'win').length, B.length)}　守方直接得分 ${pc(B.filter(a => a.res === 'lose').length, B.length)}`);
  for (const [k, a] of Object.entries(c).sort((x, y) => y[1].length - x[1].length)) L.push(`    ${k.padEnd(8)} ${pc(a.length, B.length)} ${row(a)}`);
  const d = C.dead.filter(x => x[1] !== null), dh = d.filter(x => !x[2]);
  L.push(`  回合 中位 ${med(C.rallies).toFixed(1)} 平均 ${avg(C.rallies).toFixed(1)} 秒　死球 得分→站好 ${avg(dh.map(x => x[0])).toFixed(1)}＋發出 ${avg(dh.map(x => x[1])).toFixed(1)}＝${avg(dh.map(x => x[0] + x[1])).toFixed(1)} 秒　發球直接得分 ${pc(C.srv.ace, C.srv.n)} 失誤 ${pc(C.srv.err, C.srv.n)}　站著看球落地 每百分 ${(C.stand / C.pts * 100).toFixed(1)}${C.stuck ? '　卡住 ' + C.stuck : ''}`);
  return L.join('\n');
}
