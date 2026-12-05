// 把訓練好的網路轉成遊戲讀的資料檔。
//   node tools/export-shadow.mjs [網路檔] [--note 說明]          針對你（tests/node/rl/train.mjs 的 out/rl/policy-best.json）→ src/data/shadowNet.js
//   node tools/export-shadow.mjs out/rl/policy-me.json --me      學你（tests/node/rl/clone.mjs）→ src/data/shadowMe.js
import fs from 'node:fs';
const argv = process.argv.slice(2), ni = argv.indexOf('--note'), NOTE = ni >= 0 ? argv[ni + 1] : '', ME = argv.includes('--me');
const F = argv.find((a, i) => !a.startsWith('--') && i !== ni + 1) || (ME ? 'out/rl/policy-me.json' : 'out/rl/policy-best.json');
const J = JSON.parse(fs.readFileSync(F, 'utf8'));
const pack = n => ({ sizes: n.sizes, L: n.L.map(l => ({ a: l.a, b: l.b, W: l.W.map(v => +(+v).toFixed(4)), B: l.B.map(v => +(+v).toFixed(4)) })) });
const meta = { it: J.it, share: +(+J.share).toFixed(3), at: J.at, note: NOTE }, src = F.split(String.fromCharCode(92)).join('/');
const OUT = ME ? 'src/data/shadowMe.js' : 'src/data/shadowNet.js';
const head = ME
  ? `// 「學你」的決策網路權重（倒影王牌、徒弟隊友用）：tools/export-shadow.mjs 從 ${src} 產生，不要手改。\n// 訓練：tests/node/rl/clone.mjs（模仿照使用者打法的腳本 tests/node/bots/mimic.mjs 打 ${J.it} 場的落點；扣球樣本 ${J.samples.atk}、發球樣本 ${J.samples.srv}）。`
  : `// 影子王牌的決策網路權重：tools/export-shadow.mjs 從 ${src} 產生，不要手改。\n// 訓練：tests/node/rl/train.mjs（對手是照使用者打法的腳本 tests/node/bots/mimic.mjs），第 ${J.it} 輪，對腳本的得分率 ${(J.share * 100).toFixed(1)}%。`;
const out = `${head}${NOTE ? '\n// ' + NOTE : ''}\nexport const ${ME ? 'SHADOW_ME' : 'SHADOW_NET'}=${JSON.stringify({ atk: pack(J.atk), srv: pack(J.srv), meta })};\n`;
fs.writeFileSync(OUT, out);
console.log(`寫出 ${OUT}（${(out.length / 1024).toFixed(0)} KB）`);
