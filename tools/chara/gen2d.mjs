// 原創角色立繪產圖：照 MECH-CORDON 立繪工房的做法（品質詞＋角色外觀標籤＋姿勢標籤＋畫風詞，一次出多張候選給使用者挑），
// 本機沒有獨立顯示卡，所以不跑 ComfyUI，改呼叫 Hugging Face 上公開的 Animagine XL 4.0 產圖空間（模型授權 CreativeML Open RAIL++-M，可用在遊戲）。
//   node tools/chara/gen2d.mjs <角色 id> [--n 張數] [--pose 姿勢 id] [--seed 起始種子] [--up 1（放大 1.5 倍）]
//   輸出：art/originals/<id>/cand/<姿勢>-<種子>.png、sheet-<姿勢>.html（候選總表）
// 請求裡只有提示詞和參數，不帶任何個人資料。
import fs from 'node:fs';
import path from 'node:path';
import { LOOKS, STYLE, NEG, POSES } from './looks.mjs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const ID = argv.find(a => !a.startsWith('--') && LOOKS[a]); if (!ID) { console.error('用法：node tools/chara/gen2d.mjs <' + Object.keys(LOOKS).join('|') + '>'); process.exit(1); }
const N = +opt('--n', 4), POSE = opt('--pose', 'full'), SEED0 = +opt('--seed', Math.floor(Math.random() * 2 ** 31)), UP = opt('--up', '0') === '1';
const HOST = 'https://asahina2k-animagine-xl-4-0.hf.space';
// Hugging Face 權杖（選用，有的話用帳號的額度）：環境變數 HF_TOKEN，或放在使用者資料夾的 .hf_token 檔（不在專案裡，不會被 commit）
const TF = path.join(process.env.USERPROFILE || process.env.HOME || '', '.hf_token'), TOKEN = (process.env.HF_TOKEN || (fs.existsSync(TF) ? fs.readFileSync(TF, 'utf8') : '')).trim(), AUTH = TOKEN ? { Authorization: 'Bearer ' + TOKEN } : {};
const L = LOOKS[ID], P = POSES[POSE];
const prompt = [L.prompt, (POSE === 'full' && L.pose) || P.prompt, L.style || STYLE].join(', '), neg = [NEG, L.neg, P.neg].filter(Boolean).join(', ');
const dir = path.join('art/originals', ID, 'cand'); fs.mkdirSync(dir, { recursive: true });
async function one(seed) {
  const data = [prompt, neg, seed, P.w, P.h, 5, 28, 'Euler a', 'Custom', '(None)', UP, .5, 1.5, true];
  const r = await fetch(HOST + '/call/generate', { method: 'POST', headers: { 'Content-Type': 'application/json', ...AUTH }, body: JSON.stringify({ data }) });
  if (!r.ok) throw new Error('送出失敗 ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const { event_id } = await r.json(), s = await (await fetch(HOST + '/call/generate/' + event_id, { headers: AUTH })).text();
  const ev = s.trim().split(/\n\n/).pop(), kind = /event: (\w+)/.exec(ev)?.[1], body = ev.slice(ev.indexOf('data: ') + 6);
  if (kind !== 'complete') throw new Error('產圖失敗：' + body.slice(0, 300));
  const out = JSON.parse(body), img = out[0][0].image, url = HOST + '/file=' + img.path;
  const buf = Buffer.from(await (await fetch(url, { headers: AUTH })).arrayBuffer()); if (buf[0] !== 0x89) throw new Error('下載到的不是圖：' + buf.toString('utf8', 0, 120));
  const f = path.join(dir, `${POSE}-${seed}.png`); fs.writeFileSync(f, buf); return f;
}
console.log(TOKEN ? '用帳號額度' : '匿名額度'); console.log('正面：' + prompt + '\n負面：' + neg + '\n');
for (let i = 0; i < N; i++) { const seed = SEED0 + i; try { console.log('完成 ' + await one(seed)); } catch (e) { console.log(`種子 ${seed} ${e.message}`); if (/quota|GPU/i.test(e.message)) break; } }
const files = fs.readdirSync(dir).filter(f => f.startsWith(POSE + '-') && f.endsWith('.png'));
fs.writeFileSync(path.join('art/originals', ID, `sheet-${POSE}.html`), `<!doctype html><meta charset="utf-8"><title>${L.name} 候選（${POSE}）</title><style>body{background:#1b1d22;color:#eee;font:14px sans-serif;margin:16px}div{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}img{width:100%;background:#fff}figure{margin:0}</style><h3>${L.name} 候選（${POSE}）　暫時版，等使用者挑</h3><div>${files.map((f, i) => `<figure><img src="cand/${f}"><figcaption>${i + 1}　${f}</figcaption></figure>`).join('')}</div>`);
console.log(`總表 art/originals/${ID}/sheet-${POSE}.html（${files.length} 張）`);
