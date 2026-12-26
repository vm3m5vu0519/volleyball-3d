// 做聲音素材：CC0 音樂剪成一分鐘左右的循環段、介面音效和短音樂併成一個檔 → sound/*.mp3
//   node tools/build-sound.mjs <音樂資料夾> <介面音效資料夾> <短音樂資料夾> <輸出資料夾>　（需要 ffmpeg；三包素材的出處見 sound/CREDITS.md）
// 循環接點：檔案存「循環段前 0.25 秒＋循環段＋循環段後 0.25 秒」，前後都是接得上的內容；
//   播放時 loopStart＝0.25、loopEnd＝0.25＋長度，各瀏覽器解 mp3 開頭多出來的幾十毫秒靜音不一樣也沒關係。
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const [MD, UD, JD, OUT] = process.argv.slice(2); if (!OUT) { console.log('用法：node tools/build-sound.mjs <音樂> <介面> <短音樂> <輸出>'); process.exit(1); }
const SR = 44100, PAD = .25; fs.mkdirSync(OUT, { recursive: true });
const pcm = (f, ch = 2) => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-map', '0:a:0', '-f', 'f32le', '-ac', String(ch), '-ar', String(SR), '-'], { maxBuffer: 1 << 30 }); return new Float32Array(b.buffer, b.byteOffset, b.length >> 2); };
const mp3 = (x, ch, f, kbps) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ac', String(ch), '-ar', String(SR), '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', kbps + 'k', f], { input: Buffer.from(x.buffer, x.byteOffset, x.byteLength), maxBuffer: 1 << 30 });
const find = (d, re) => { const o = []; (function w(p) { for (const e of fs.readdirSync(p, { withFileTypes: true })) e.isDirectory() ? w(path.join(p, e.name)) : re.test(e.name) && o.push(path.join(p, e.name)); })(d); if (!o.length) throw new Error('找不到 ' + re); return o[0]; };
// 名稱、檔名、起點（秒）、長度（秒，0＝整首，原本就能循環）
// 起點和長度是用數據挑的：全曲每 23 毫秒算一次音高分布，找「起點前後 3 秒」跟「終點前後 3 秒」最像的一對（menu 0.96、prep 0.91、match 0.95、point 0.94；隨便挑兩點大約 0.55）
const M = [['menu', /Babe/, 44.70, 56.8421], ['career', /Jellyfish/, 0, 0], ['prep', /Best Move/, 157.62, 53.3333], ['match', /Waterpark/, 35.32, 60.7595], ['point', /Olive/, 4.97, 21.2155], ['win', /Thanks/, 0, 0]];
const meta = {};
for (const [k, re, from, len] of M) {
  const x = pcm(find(MD, re)), N = x.length >> 1; let s = Math.round(from * SR), L = N, why = '整首'; const bars = len;
  if (len) { L = Math.round(len * SR);
    // 對齊波形：在前後 30 毫秒內找最像的位置
    let bc = -2, bo = 0; for (let o = -1323; o <= 1323; o++) { let c = 0, e = 0, g = 0; for (let i = -11025; i < 11025; i += 5) { const u = x[(s + i) * 2] + x[(s + i) * 2 + 1], v = x[(s + L + o + i) * 2] + x[(s + L + o + i) * 2 + 1]; c += u * v; e += u * u; g += v * v; } c /= Math.sqrt(e * g) + 1e-9; if (c > bc) { bc = c; bo = o; } } L += bo;
    why = `起點 ${from} 秒、接點波形相似 ${bc.toFixed(2)}（對齊 ${(bo / SR * 1000).toFixed(1)} 毫秒）`; }
  // 循環段；接點前 40 毫秒慢慢換成「起點前面」的內容，接回起點就是連續的
  const at = (i, c) => x[((i % N + N) % N) * 2 + c], P = Math.round(PAD * SR), F = Math.round(.04 * SR), loop = new Float32Array(L * 2);
  for (let i = 0; i < L; i++)for (let c = 0; c < 2; c++) { let v = at(s + i, c); if (bars && i >= L - F) { const t = (i - (L - F)) / F; v = v * Math.cos(t * Math.PI / 2) + at(s + i - L, c) * Math.sin(t * Math.PI / 2); } loop[i * 2 + c] = v; }
  const o = new Float32Array((L + 2 * P) * 2), G = Math.pow(10, -5 / 20);   // 原曲都是 -11 LUFS，降到 -16，壓成 mp3 才不會破
  for (let i = 0; i < L + 2 * P; i++)for (let c = 0; c < 2; c++)o[i * 2 + c] = loop[((i - P + L) % L) * 2 + c] * G;
  const f = path.join(OUT, 'music-' + k + '.mp3'); mp3(o, 2, f, 128); meta[k] = +(L / SR).toFixed(5); console.log(k, meta[k], '秒', (fs.statSync(f).size / 1024 | 0) + ' KB', why);
}
// 短音效：併成一個檔，每段前面留 60 毫秒靜音（播放時會自己跳過開頭的靜音），統一峰值 0.7
const U = [['click', UD, /^select_001\./], ['tab', UD, /^select_007\./], ['back', UD, /^back_002\./], ['go', UD, /^confirmation_001\./], ['err', UD, /^error_004\./], ['equip', UD, /^maximize_008\./], ['level', UD, /^maximize_006\./], ['unlock', UD, /^confirmation_004\./],
  ['ptUs', JD, /^jingles_PIZZA10\./], ['ptThem', JD, /^jingles_PIZZA09\./], ['win', JD, /^jingles_PIZZA02\./], ['lose', JD, /^jingles_PIZZA01\./]];
{ const parts = [], tb = {}; let n = 0; for (const [k, d, re] of U) { const x = pcm(find(d, re), 1).slice(); let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v)); const F = Math.min(441, x.length >> 2); for (let i = 0; i < x.length; i++)x[i] *= .7 / pk * Math.min(1, (x.length - 1 - i) / F);
    const gap = Math.round(.06 * SR), b = new Float32Array(gap + x.length + gap); b.set(x, gap); tb[k] = [+((n + gap) / SR).toFixed(4), +(x.length / SR).toFixed(4)]; n += b.length; parts.push(b); }
  const all = new Float32Array(n); let o = 0; for (const b of parts) { all.set(b, o); o += b.length; } const f = path.join(OUT, 'ui.mp3'); mp3(all, 1, f, 96); console.log('ui', (fs.statSync(f).size / 1024 | 0) + ' KB'); console.log('src/audio/bank.js 的表：\n' + JSON.stringify(meta) + '\n' + JSON.stringify(tb)); }
