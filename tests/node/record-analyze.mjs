// 分析 tests/node/record-play.mjs 錄下來的真人打法：扣球（起跳點、時機、瞄哪裡、吊球）、發球、接球、站位、叫球和換球種、攔網。
//   node tests/node/record-analyze.mjs [記錄檔，預設最新一個] [--json 輸出檔]
import fs from 'node:fs';
import path from 'node:path';
const argv = process.argv.slice(2), jo = argv.indexOf('--json'), JSONOUT = jo >= 0 ? argv[jo + 1] : null;
const pos = argv.filter((a, i) => !a.startsWith('--') && !(jo >= 0 && i === jo + 1));
const FILE = pos[0] || path.join('out/recordings', fs.readdirSync('out/recordings').filter(f => f.endsWith('.jsonl') && fs.statSync(path.join('out/recordings', f)).size > 0).sort().pop());
const L = fs.readFileSync(FILE, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
const F = L.filter(x => x.k === 'f'), T = L.filter(x => x.k === 'touch'), SC = L.filter(x => x.k === 'score'), M = L.find(x => x.k === 'match');
const ME = M ? M.me : 0, sME = ME ? 1 : -1;           // 我方在 x 的哪一邊（0 隊在負的那邊）
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN, med = a => { if (!a.length) return NaN; const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };
const q = (a, p) => { if (!a.length) return NaN; const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };
const f2 = v => Number.isFinite(v) ? v.toFixed(2) : '—', pc = (a, b) => b ? Math.round(a * 100 / b) + '%' : '—';
const idxAt = t => { let lo = 0, hi = F.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (F[m].t < t) lo = m + 1; else hi = m; } return lo; };
// 每一分的結果：分數變化的時間 → 哪一隊得分
const pts = []; for (let i = 1; i < SC.length; i++) { const a = SC[i - 1].sc.split(':').map(Number), b = SC[i].sc.split(':').map(Number); pts.push({ t: SC[i].t, win: b[ME] > a[ME] ? 1 : 0 }); }
const nextPt = t => pts.find(p => p.t > t);
const R = { file: FILE, match: M && M.info, final: SC.length ? SC[SC.length - 1].sc : '', frames: F.length, minutes: +(F.length / 60 / 60).toFixed(1) };
console.log(`記錄：${FILE}\n比賽：${R.match}　最後比分 ${R.final}（我方在前）　${R.frames} 格（約 ${R.minutes} 分鐘）\n`);

// ---------- 扣球 ----------
const spikes = T.filter(t => t.atk && !t.serve), SP = [];
for (const s of spikes) {
  const i = idxAt(s.t); let j = i; while (j > 0 && F[j].t > s.t - 3 && !(F[j].trig.includes('jump') && F[j].p[1] === 0)) j--;
  const jf = F[j] && F[j].trig.includes('jump') ? F[j] : null;
  let a = i; while (a > 0 && F[a].t > s.t - 1.5 && !F[a].trig.includes('atk')) a--; const af = F[a] && F[a].trig.includes('atk') ? F[a] : null;
  let k = i; while (k > 0 && F[k].t > s.t - 4 && F[k].toMe) k--; const setF = F[k + 1] && F[k + 1].toMe ? F[k + 1] : null;
  const tip = !!(af && af.trig.includes('tip')) || s.tip, aim = af && af.aim ? af.aim : F[i] && F[i].aim;
  const oppF = F[i] && F[i].opps || [], dAim = aim ? Math.min(...oppF.map(o => Math.hypot(o[0] - aim[0], o[2] - aim[1]))) : NaN;
  const blockers = oppF.filter(o => o[1] > .2 && Math.abs(o[0]) < 1.6).length;
  const np = nextPt(s.t), between = np ? T.some(x => x.t > s.t && x.t < np.t) : false;
  SP.push({ t: s.t, first: s.touches === 1, takeoffD: jf ? Math.abs(jf.p[0]) : NaN, takeoffZ: jf ? jf.p[2] : NaN, hitY: s.y, setType: setF ? setF.toMe : (s.touches === 1 ? 'overpass' : '?'),
    setToJump: jf && setF ? jf.t - setF.t : NaN, jumpToAtk: jf && af ? af.t - jf.t : NaN, atkToTouch: af ? s.t - af.t : NaN,
    aimD: aim ? Math.abs(aim[0]) : NaN, aimZ: aim ? aim[1] : NaN, myZ: s.z, cross: aim ? Math.abs(aim[1] - s.z) > 1.5 : null   /* 斜線＝瞄的點離自己這條直線 1.5 公尺以外 */, aimOk: aim ? aim[2] : 0,
    dAimNearestOpp: dAim, blockers, tip, won: np ? np.win : null, direct: np ? !between && np.win === 1 : false, mod: !!(af && af.held.includes('mod')) });
}
console.log(`■ 扣球 ${SP.length} 次（其中直接打對方送過來的第一球 ${SP.filter(s => s.first).length} 次、吊球 ${SP.filter(s => s.tip).length} 次）`);
console.log(`  這一分我方贏 ${pc(SP.filter(s => s.won).length, SP.length)}，扣完對方沒碰到就得分 ${pc(SP.filter(s => s.direct).length, SP.length)}`);
const st = {}; for (const s of SP) st[s.setType] = (st[s.setType] || 0) + 1; console.log('  舉給你的球種：' + Object.entries(st).map(([k, v]) => `${k} ${v}`).join('、'));
console.log(`  起跳點：離網 中位 ${f2(med(SP.map(s => s.takeoffD).filter(Number.isFinite)))} m（25%～75%：${f2(q(SP.map(s => s.takeoffD).filter(Number.isFinite), .25))}～${f2(q(SP.map(s => s.takeoffD).filter(Number.isFinite), .75))}）`);
console.log(`  時機：舉球後 ${f2(med(SP.map(s => s.setToJump).filter(Number.isFinite)))} 秒起跳；起跳後 ${f2(med(SP.map(s => s.jumpToAtk).filter(Number.isFinite)))} 秒按扣球（25%～75%：${f2(q(SP.map(s => s.jumpToAtk).filter(Number.isFinite), .25))}～${f2(q(SP.map(s => s.jumpToAtk).filter(Number.isFinite), .75))}）；按下到碰球 ${f2(med(SP.map(s => s.atkToTouch).filter(Number.isFinite)))} 秒`);
console.log(`  瞄準：離網 中位 ${f2(med(SP.map(s => s.aimD).filter(Number.isFinite)))} m（25%～75%：${f2(q(SP.map(s => s.aimD).filter(Number.isFinite), .25))}～${f2(q(SP.map(s => s.aimD).filter(Number.isFinite), .75))}）；斜線 ${pc(SP.filter(s => s.cross).length, SP.length)}；離最近的對手 中位 ${f2(med(SP.map(s => s.dAimNearestOpp).filter(Number.isFinite)))} m`);
{ const cells = {}; for (const s of SP) { if (!Number.isFinite(s.aimD)) continue; const c = (s.aimD < 3 ? '短' : s.aimD < 6 ? '中' : '深') + (Math.abs(s.aimZ) < 1.5 ? '中' : (s.aimZ * sME > 0 ? '右' : '左')); cells[c] = (cells[c] || 0) + 1; } console.log('  落點（離網×左右，從你的方向看）：' + Object.entries(cells).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join('、')); }
console.log(`  攔網手數：${[0, 1, 2, 3].map(n => `${n} 人 ${SP.filter(s => s.blockers === n).length}`).join('、')}；按住 mod 鍵 ${SP.filter(s => s.mod).length} 次\n`);
R.spike = SP;

// ---------- 發球 ----------
const serves = T.filter(t => t.serve), SV = [];
for (const s of serves) { const i = idxAt(s.t); let a = i; while (a > 0 && F[a].t > s.t - 3 && !(F[a].trig.includes('atk') || F[a].trig.includes('rcv')) ) a--;
  let toss = a; while (toss > 0 && F[toss].t > s.t - 4 && F[toss].toss) toss--;
  const tf = F[toss + 1] || F[a], af = F[Math.max(0, i - 1)], np = nextPt(s.t), between = np ? T.some(x => x.t > s.t && x.t < np.t) : false;
  const kind = s.pose === 'spike' ? (tf.srvT || 'jump') : (tf.srvT || 'stand');
  SV.push({ t: s.t, kind, srvT: tf.srvT, tossKey: (tf.trig.find(k => k === 'atk' || k === 'rcv')) || '?', mod: tf.held.includes('mod'), aimD: af.aim ? Math.abs(af.aim[0]) : NaN, aimZ: af.aim ? af.aim[1] : NaN, won: np ? np.win : null, ace: np ? !between && np.win === 1 : false }); }
{ const k = {}; for (const s of SV) k[s.kind] = (k[s.kind] || 0) + 1;
  console.log(`■ 發球 ${SV.length} 次：${Object.entries(k).map(([a, b]) => `${a} ${b}`).join('、')}；這一分我方贏 ${pc(SV.filter(s => s.won).length, SV.length)}，直接得分 ${pc(SV.filter(s => s.ace).length, SV.length)}`);
  console.log(`  瞄準：離網 中位 ${f2(med(SV.map(s => s.aimD).filter(Number.isFinite)))} m、左右 ${SV.map(s => f2(s.aimZ)).join(' ')}\n`); }
R.serve = SV;

// ---------- 接球 ----------
const rec = T.filter(t => !t.atk && !t.serve && t.touches === 1), RC = [];
for (const r of rec) { const i = idxAt(r.t); let a = i; while (a > 0 && F[a].t > r.t - 2 && !F[a].trig.includes('rcv')) a--; const af = F[a] && F[a].trig.includes('rcv') ? F[a] : null;
  const before = F[Math.max(0, i - 1)]; let c = i; while (c > 0 && F[c].t > r.t - 3 && Math.sign(F[c].b[0]) === sME) c--; const from = F[c + 1];   // before：碰球前一格（看是發球還是扣球）；from：球剛過網到我方的那一刻
  const prevSrv = before && before.srv, prevAtk = before && (before.atk || before.tip);
  RC.push({ t: r.t, pose: r.pose, stun: r.pose === 'stun', pressed: !!af, pressToTouch: af ? r.t - af.t : NaN, startD: from ? Math.hypot(from.p[0] - r.bx, from.p[2] - r.bz) : NaN, kind: prevSrv ? '接發球' : prevAtk ? '接扣球' : '其他', held: F[i] && F[i].held.includes('rcv') }); }
{ const by = {}; for (const r of RC) { const o = by[r.kind] || (by[r.kind] = { n: 0, stun: 0 }); o.n++; if (r.stun) o.stun++; }
  console.log(`■ 第一下接球 ${RC.length} 次：${Object.entries(by).map(([k, o]) => `${k} ${o.n}（被打飛 ${o.stun}）`).join('、')}`);
  console.log(`  有按接球鍵 ${pc(RC.filter(r => r.pressed).length, RC.length)}，按下到碰球 中位 ${f2(med(RC.map(r => r.pressToTouch).filter(Number.isFinite)))} 秒；球過網時離碰球點 中位 ${f2(med(RC.map(r => r.startD).filter(Number.isFinite)))} m\n`); }
R.receive = RC;
const sets = T.filter(t => t.pose === 'over' || (!t.atk && !t.serve && t.touches === 2)); console.log(`■ 舉球（第二下）${sets.length} 次\n`);

// ---------- 站位 ----------
const zone = (f) => f.st !== 'play' ? null : f.lt === 0 && f.tc === 2 ? '對方要扣球' : f.lt === 0 && (f.atk || f.tip) ? '對方扣出來了' : f.lt === 0 && f.srv ? '對方發球' : f.lt === 1 && f.tc === 1 && !f.toMe ? '我方一傳後' : f.toMe ? '舉給我' : null;
const ZS = {}; for (const f of F) { const z = zone(f); if (!z) continue; const o = ZS[z] || (ZS[z] = { d: [], z: [], v: [] }); o.d.push(Math.abs(f.p[0])); o.z.push(f.p[2]); o.v.push(Math.hypot(f.p[3], f.p[5])); }
console.log('■ 站位（離網 d、左右 z，中位數；速度 m/s）');
for (const [k, o] of Object.entries(ZS)) console.log(`  ${k.padEnd(6, '　')} d ${f2(med(o.d))}（${f2(q(o.d, .25))}～${f2(q(o.d, .75))}）　z ${f2(med(o.z))}　移動中 ${pc(o.v.filter(v => v > .5).length, o.v.length)}`);
R.zones = Object.fromEntries(Object.entries(ZS).map(([k, o]) => [k, { d: med(o.d), d25: q(o.d, .25), d75: q(o.d, .75), z: med(o.z), moving: o.v.filter(v => v > .5).length / o.v.length }]));

// ---------- 攔網、叫球、換球種、技能、鏡頭 ----------
const trigAt = k => F.filter(f => f.trig.includes(k));
const blk = trigAt('block'), call = trigAt('call'), stype = trigAt('stype'), sk = F.filter(f => f.trig.includes('skill') || f.trig.includes('skill2'));
console.log(`\n■ 攔網鍵 ${blk.length} 次；對方要扣球時在網前（離網 1.6 m 內）的比例 ${pc(F.filter(f => zone(f) === '對方要扣球' && Math.abs(f.p[0]) < 1.6).length, F.filter(f => zone(f) === '對方要扣球').length)}`);
console.log(`■ 叫球 ${call.length} 次`);
{ const o = {}; for (const f of call) { const k = f.st === 'serve' ? '發球前' : f.lt === 1 ? '我方碰了 ' + f.tc + ' 下' : '對方的球'; o[k] = (o[k] || 0) + 1; } console.log('  叫球的時機：' + Object.entries(o).map(([k, v]) => `${k} ${v}`).join('、')); }
{ const o = {}; for (const f of stype) { const k = f.st === 'serve' ? '發球前' : f.lt === 1 ? '我方碰了 ' + f.tc + ' 下' : '對方的球'; o[k] = (o[k] || 0) + 1; } console.log(`■ 換球種 ${stype.length} 次：` + Object.entries(o).map(([k, v]) => `${k} ${v}`).join('、')); }
console.log(`■ 技能 ${sk.length} 次`);
{ const ys = F.filter(f => f.st === 'play').map(f => f.yaw); let turn = 0; for (let i = 1; i < ys.length; i++) turn += Math.abs(ys[i] - ys[i - 1]); console.log(`■ 鏡頭：比賽中平均每秒轉 ${f2(turn / (ys.length / 60))} 弧度，角度範圍 ${f2(q(ys, .05))}～${f2(q(ys, .95))}`); }
R.counts = { block: blk.length, call: call.length, stype: stype.length, skill: sk.length };
if (JSONOUT) { fs.writeFileSync(JSONOUT, JSON.stringify(R, null, 1)); console.log('\n寫出 ' + JSONOUT); }
