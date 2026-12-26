// 把同事的動作片段（art/three/haru/src/clips.js、moves.js）裁成遊戲用的 src/data/bodyClips.js
// 用法：node tools/chara/three/build_clips.mjs [來源資料夾] [輸出檔，預設 src/data/bodyClips.js]（來源預設 art/three/upstream/haru＝同事最新那包，原封不動；換新版用 import_zip.mjs）
//   片段格式（全身 79 欄，每格存差值的 16 位元整數）：骨盆位置 3、骨盆／胸／頭的方向 4×3、左右各 25 欄（手腕位置 3、手肘朝向 3、手指方向 3、掌心方向 3、腳掌前緣位置 3、腳的方向 4、膝蓋朝向 3、握拳、張指、食指伸直）、球 5、表情 9
//   tr＝這段動作自己在地上往前走了多遠（像素，從片段開頭算起）：原始檔的欄位，遊戲用它把站發往前踏的那一步還給畫面（bodyMotion.js 的 bmRoot）
//   長度單位是設計圖的像素（408＝1 公尺），人物面向 +Z、左手在 +X、地板 y＝0
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..'), SRC = path.resolve(process.argv[2] || path.join(ROOT, 'art', 'three', 'upstream', 'haru'));
const read = f => { const t = fs.readFileSync(path.join(SRC, 'src', f + '.js'), 'utf8'); return JSON.parse(t.slice(t.indexOf('export default ') + 15).trim().replace(/;$/, '')); }, A = { ...read('clips'), ...read('moves'), ...read('film'), ...read('dives') }, W = 79;
// 名字後面加數字的是同一種動作的不同版本，遊戲裡每位球員固定用其中一種（bodyMotion.js 的 bmVar）。half＝每兩格取一格（原始每秒 60 格，遊戲用曲線補，30 格就夠）
// 來源、裁切範圍（秒）、關鍵時刻（來源的秒數）：key 碰球、up 離地、down 著地；mirror＝左右對調（遊戲的擊球手是角色的左手）
const USE = { stand: { from: 'stand' }, walk: { from: 'stride' }, run: { from: 'run' }, jump: { from: 'jump', a: 0, b: 1.95, up: .63, down: 1.24 }, cheer: { from: 'cheer', a: 0, b: 2.75, up: .75, down: 1.36 },
  spike: { from: 'spikeA', a: .1, b: 2.8, key: 1.28, up: .9, down: 1.53, mirror: 1 }, spike1: { from: 'spikeB', a: .2, b: 2.6, key: 1.37, up: 1.07, down: 1.58, mirror: 1 }, spike2: { from: 'spikeC', a: .5, b: 3.2, key: 1.795, up: 1.42, down: 2.07, mirror: 1 },
  // 發球：站著發兩種；跳起來發的兩種名字用 spike 開頭，跟扣球走同一條「助跑、起跳、揮臂、落地」時間線（J 大力跳發、F 跳飄）
  serve: { from: 'serveM2', a: .05, b: 3, key: 1.915, toss: .6, mirror: 1 }, serve1: { from: 'serveF1', a: .05, b: 2.5, key: 1.285, toss: .74, mirror: 1 }, spikeJ: { from: 'serveF2', a: .05, b: 3.4, key: 2.115, toss: .5, up: 1.82, down: 2.35, mirror: 1 }, spikeF: { from: 'serveM1', a: .05, b: 2.9, key: 1.71, toss: .63, up: 1.52, down: 1.92, mirror: 1 },
  set: { from: 'tossM1', a: .2, b: 2.2, key: 1.117 }, set1: { from: 'tossM2', a: .2, b: 2.15, key: 1.1 }, set2: { from: 'tossF2', a: .1, b: 2.15, key: 1.017 }, set3: { from: 'tossF1', a: .2, b: 2.2, key: 1.03 },
  bump: { from: 'digM1', a: .1, b: 2.2, key: .945 }, bump1: { from: 'digF1', a: .1, b: 2.2, key: .945 }, bumpLow: { from: 'digM2', a: .05, b: 2.75, key: .795 },
  block: { from: 'blockC', a: .2, b: 2.15, key: 1.115, up: .85, down: 1.4 }, blockL: { from: 'blockL', a: .3, b: 1.9, key: 1.125, up: .87, down: 1.4 }, blockR: { from: 'blockR', a: .4, b: 2.1, key: 1.295, up: 1.03, down: 1.58 },
  dive: { from: 'dive', a: .3, b: 2.75, key: .895, down: 1.45 }, dive1: { from: 'roll', a: .3, b: 2.4, key: .795, down: 1.1 }, dive2: { from: 'pancake', a: .3, b: 2.75, key: .995, down: 1.5 } };
const out = {}; for (const [k, u] of Object.entries(USE)) { const c = A[u.from], b = Buffer.from(c.d, 'base64'), v = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); for (let i = W; i < v.length; i++) v[i] += v[i - W];
  const st = u.half ? 2 : 1, i0 = u.a === undefined ? 0 : Math.round(u.a * c.fps), i1 = u.b === undefined ? c.n - 1 : Math.min(c.n - 1, Math.round(u.b * c.fps)), n = Math.floor((i1 - i0) / st) + 1, d = new Int16Array(n * W); for (let i = 0; i < n; i++) d.set(v.subarray((i0 + i * st) * W, (i0 + i * st + 1) * W), i * W); for (let i = d.length - 1; i >= W; i--) d[i] -= d[i - W];
  const o = { n, fps: +(c.fps / st).toFixed(4), loop: c.loop && u.a === undefined ? 1 : 0, len: +(c.trl || 0).toFixed(1) }; for (const q of ['key', 'up', 'down', 'toss']) if (u[q] !== undefined) o[q] = +(u[q] - i0 / c.fps).toFixed(3); if (u.mirror) o.mirror = 1; if (!o.loop && c.tr) { const t = Array.from({ length: n }, (_, i) => +(c.tr[i0 + i * st] - c.tr[i0]).toFixed(1)); if (t.some(v => Math.abs(v) > 1)) o.tr = t; } o.d = Buffer.from(d.buffer).toString('base64'); out[k] = o; }
fs.writeFileSync(path.resolve(process.argv[3] || path.join(ROOT, 'src', 'data', 'bodyClips.js')), '// 全身動作片段（由 tools/chara/three/build_clips.mjs 產生，不要手改；格式說明在那支工具和 docs/chara-pipeline.md）\n// 來源：同事的「晴」最新版，一格都沒改；走路、跑步、跳躍取自 CMU 動作捕捉資料庫（mocap.cs.cmu.edu，NSF EIA-0196217），扣球、發球、攔網、托球、墊球逐格取自真人影片（Pexels），魚躍救球是編排的\nexport const BODY_W=79;\nexport const BODY_CLIPS=' + JSON.stringify(out) + ';\n');
console.log(Object.entries(out).map(([k, o]) => `${k} ${o.n}格 ${(o.n / o.fps).toFixed(2)}秒`).join('｜'), Math.round(JSON.stringify(out).length / 1024), 'KB');
