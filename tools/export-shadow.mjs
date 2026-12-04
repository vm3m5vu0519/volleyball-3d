// 把訓練好的網路（tests/node/rl/train.mjs 輸出的 out/rl/policy-best.json）轉成遊戲讀的資料檔 src/data/shadowNet.js。
//   node tools/export-shadow.mjs [網路檔] [--note 說明]
import fs from 'node:fs';
const argv = process.argv.slice(2), ni = argv.indexOf('--note'), NOTE = ni >= 0 ? argv[ni + 1] : '';
const F = argv.find((a, i) => !a.startsWith('--') && i !== ni + 1) || 'out/rl/policy-best.json';
const J = JSON.parse(fs.readFileSync(F, 'utf8'));
const pack = n => ({ sizes: n.sizes, L: n.L.map(l => ({ a: l.a, b: l.b, W: l.W.map(v => +(+v).toFixed(4)), B: l.B.map(v => +(+v).toFixed(4)) })) });
const meta = { it: J.it, share: +(+J.share).toFixed(3), at: J.at, note: NOTE };
const out = `// 影子王牌的決策網路權重：tools/export-shadow.mjs 從 ${F.split(String.fromCharCode(92)).join('/')} 產生，不要手改。\n// 訓練：tests/node/rl/train.mjs（對手是照使用者打法的腳本 tests/node/bots/mimic.mjs），第 ${J.it} 輪，對腳本的得分率 ${(J.share * 100).toFixed(1)}%。${NOTE ? '\n// ' + NOTE : ''}\nexport const SHADOW_NET=${JSON.stringify({ atk: pack(J.atk), srv: pack(J.srv), meta })};\n`;
fs.writeFileSync('src/data/shadowNet.js', out);
console.log(`寫出 src/data/shadowNet.js（${(out.length / 1024).toFixed(0)} KB，第 ${J.it} 輪）`);
