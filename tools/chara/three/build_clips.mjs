// 把同事的動作片段裁成遊戲用的 src/data/bodyClips.js
// 用法：node tools/chara/three/build_clips.mjs [來源資料夾] [輸出檔，預設 src/data/bodyClips.js]（來源預設 art/three/upstream/pack-1229＝同事 2026-12-29 那包的 editor/src/bio.js，原封不動）
//   來源是照 54 公斤人體求解的動作，每格 105 欄：前 79 欄就是下面這份格式，後面是每節關節自己的角度（遊戲不用）。動作一格都不改，只做單位換算：
//   求解用的那副骨架大腿＋小腿是 306.3 像素，遊戲的標準骨架是 286.3，長度全部乘 286.3/306.3；骨盆到髖、腳踝到腳掌沒有跟著變短，站直時骨盆和手補回 4.9 像素（躺平時不補）
//   片段格式（全身 79 欄，每格存差值的 16 位元整數）：骨盆位置 3、骨盆／胸／頭的方向 4×3、左右各 25 欄（手腕位置 3、手肘朝向 3、手指方向 3、掌心方向 3、腳掌前緣位置 3、腳的方向 4、膝蓋朝向 3、握拳、張指、食指伸直）、球 5、表情 9
//   tr＝這段動作自己在地上往前走了多遠（像素，從片段開頭算起）：原始檔的欄位，遊戲用它把站發往前踏的那一步還給畫面（bodyMotion.js 的 bmRoot）
//   長度單位是設計圖的像素（408＝1 公尺），人物面向 +Z、左手在 +X、地板 y＝0
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..'), SRC = path.resolve(process.argv[2] || path.join(ROOT, 'art', 'three', 'upstream', 'pack-1229'));
const FULL = 105, SCALE = 286.3 / 306.3, HIPUP = 4.9, POS = [0, 1, 2, 15, 16, 17, 27, 28, 29, 40, 41, 42, 52, 53, 54, 65, 66, 67], TALL = [1, 16, 41, 66], Q16 = { 66: 16 };
const W = 79;
const A = (await import('data:text/javascript;base64,' + fs.readFileSync(path.join(SRC, 'bio.js')).toString('base64'))).default;
// 解開一段：取前 79 欄、換算長度
const open = c => { const b = Buffer.from(c.d, 'base64'), v = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), o = new Int16Array(c.n * W); for (let i = FULL; i < v.length; i++) v[i] += v[i - FULL];
  for (let i = 0; i < c.n; i++) { const r = Array.from(v.subarray(i * FULL, i * FULL + W)), x = r[3] / 3e4, z = r[5] / 3e4, up = Math.min(1, Math.max(0, 1 - 2 * (x * x + z * z))) * HIPUP; for (const k of POS) r[k] *= SCALE; for (const k of TALL) r[k] += up * (Q16[k] || 20); o.set(r.map(Math.round), i * W); } return o; };
// 名字後面加數字的是同一種動作的不同版本，遊戲裡每位球員固定用其中一種（bodyMotion.js 的 bmVar）。half＝每兩格取一格（原始每秒 60 格，遊戲用曲線補，30 格就夠）
// 來源、裁切範圍（秒）、關鍵時刻（來源的秒數）：key 碰球、up 離地、down 著地；mirror＝左右對調（遊戲的擊球手是角色的左手）
const USE = { stand: { from: 'stand' }, walk: { from: 'stride' }, run: { from: 'run' }, jump: { from: 'jump', a: .39, b: 2.35, up: 1.017, down: 1.517 }, cheer: { from: 'cheer', a: 0, b: 2.75, up: .75, down: 1.35 },
  spike: { from: 'spikeA', a: .017, b: 2.79, key: 1.263, up: .817, down: 1.517, mirror: 1 }, spike1: { from: 'spikeB', a: .117, b: 2.65, key: 1.395, up: .983, down: 1.633, mirror: 1 }, spike2: { from: 'spikeC', a: .433, b: 3.17, key: 1.766, up: 1.35, down: 2.033, mirror: 1 },
  // 發球：站著發兩種；跳起來發的兩種名字用 spike 開頭，跟扣球走同一條「助跑、起跳、揮臂、落地」時間線（J 大力跳發、F 跳飄）
  serve: { from: 'serveM2', a: .05, b: 3, key: 1.91, toss: .6, mirror: 1 }, serve1: { from: 'serveF1', a: .05, b: 2.5, key: 1.28, toss: .74, mirror: 1 }, spikeJ: { from: 'serveF2', a: .05, b: 3.4, key: 2.11, toss: .49, up: 1.753, down: 2.383, mirror: 1 }, spikeF: { from: 'serveM1', a: .05, b: 2.9, key: 1.705, toss: .63, up: 1.436, down: 1.967, mirror: 1 },
  set: { from: 'tossM1', a: .2, b: 2.2, key: 1.117 }, set1: { from: 'tossM2', a: .2, b: 2.15, key: 1.1 }, set2: { from: 'tossF2', a: .1, b: 2.15, key: 1.017 }, set3: { from: 'tossF1', a: .2, b: 2.2, key: 1.03 },
  bump: { from: 'digM1', a: .1, b: 2.2, key: .945 }, bump1: { from: 'digF1', a: .1, b: 2.2, key: .945 }, bumpLow: { from: 'digM2', a: 0, b: 2.75, key: .722 },
  block: { from: 'blockC', a: .117, b: 2.15, key: 1.115, up: .767, down: 1.417 }, blockL: { from: 'blockL', a: .217, b: 1.95, key: 1.125, up: .787, down: 1.417 }, blockR: { from: 'blockR', a: .317, b: 2.13, key: 1.295, up: .95, down: 1.583 },
  dive: { from: 'dive', a: .233, b: 3.75, key: .79, down: 1.4 }, dive1: { from: 'roll', a: .38, b: 2.6, key: .875, down: 1.18 }, dive2: { from: 'pancake', a: .283, b: 3.6, key: .995, down: 1.5 } };
const out = {}; for (const [k, u] of Object.entries(USE)) { const c = A[u.from], v = open(c);
  const st = u.half ? 2 : 1, i0 = u.a === undefined ? 0 : Math.round(u.a * c.fps), i1 = u.b === undefined ? c.n - 1 : Math.min(c.n - 1, Math.round(u.b * c.fps)), n = Math.floor((i1 - i0) / st) + 1, d = new Int16Array(n * W); for (let i = 0; i < n; i++) d.set(v.subarray((i0 + i * st) * W, (i0 + i * st + 1) * W), i * W); for (let i = d.length - 1; i >= W; i--) d[i] -= d[i - W];
  const o = { n, fps: +(c.fps / st).toFixed(4), loop: c.loop && u.a === undefined ? 1 : 0, len: +((c.trl || 0) * SCALE).toFixed(1) }; for (const q of ['key', 'up', 'down', 'toss']) if (u[q] !== undefined) o[q] = +(u[q] - i0 / c.fps).toFixed(3); if (u.mirror) o.mirror = 1; o.from = u.from; o.a = +(i0 / c.fps).toFixed(4); if (!o.loop && c.tr) { const t = Array.from({ length: n }, (_, i) => +((c.tr[i0 + i * st] - c.tr[i0]) * SCALE).toFixed(1)); if (t.some(v => Math.abs(v) > 1)) o.tr = t; } o.d = Buffer.from(d.buffer).toString('base64'); out[k] = o; }
// 跑步要從哪裡開始播，左右腳才跟走路同一拍（差最少的那一格）：兩段混在一起時腳才不會打架
{ const flat = o => { const b = Buffer.from(o.d, 'base64'), v = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); for (let i = W; i < v.length; i++) v[i] += v[i - W]; return (q, i = Math.round(q * o.n) % o.n) => [15, 27, 40, 52].flatMap(p => [0, 1, 2].map(k => (v[i * W + p + k] - (k === 1 ? 0 : v[i * W + k])) / 20)); }, w = flat(out.walk), r = flat(out.run); let best = [Infinity, 0]; for (let f = 0; f < 1; f += .01) { let e = 0; for (let q = 0; q < 1; q += .02) { const a = w(q), b = r(q + f); e += a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0); } if (e < best[0]) best = [e, f]; } out.run.sync = +best[1].toFixed(2); }
fs.writeFileSync(path.resolve(process.argv[3] || path.join(ROOT, 'src', 'data', 'bodyClips.js')), '// 全身動作片段（由 tools/chara/three/build_clips.mjs 產生，不要手改；格式說明在那支工具和 docs/chara-pipeline.md）\n// 來源：同事 2026-12-29 那包（照 54 公斤人體的骨骼、肌力求解），動作沒有改，只換算長度單位；參考資料：走路、跑步、跳躍取自 CMU 動作捕捉資料庫（mocap.cs.cmu.edu，NSF EIA-0196217），扣球、發球、攔網、托球、墊球逐格取自真人影片（Pexels），魚躍救球是編排的\nexport const BODY_W=79;\nexport const BODY_CLIPS=' + JSON.stringify(out) + ';\n');
console.log(Object.entries(out).map(([k, o]) => `${k} ${o.n}格 ${(o.n / o.fps).toFixed(2)}秒`).join('｜'), Math.round(JSON.stringify(out).length / 1024), 'KB');
