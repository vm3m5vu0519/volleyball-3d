// 從主圖改姿勢／修圖（照 MECH-CORDON 立繪工房：同一角色的其他姿勢不重新產，一律從主圖用改圖模型改，才會是同一個人）。
// 呼叫 Hugging Face 上公開的 Qwen-Image-Edit-2511 空間（模型授權 Apache-2.0）。權杖讀法同 gen2d.mjs。
//   node tools/chara/edit2d.mjs <輸入圖> <輸出圖> "<英文指示>" [--seed 種子] [--w 寬] [--h 高] [--steps 步數]
import fs from 'node:fs';
import path from 'node:path';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const [IN, OUT, PROMPT] = argv; if (!PROMPT) { console.error('用法：node tools/chara/edit2d.mjs <輸入圖> <輸出圖> "<指示>"'); process.exit(1); }
const SEED = +opt('--seed', 11), W = +opt('--w', 832), H = +opt('--h', 1216), STEPS = +opt('--steps', 40);
const HOST = 'https://qwen-qwen-image-edit-2511.hf.space/gradio_api';
const TF = path.join(process.env.USERPROFILE || process.env.HOME || '', '.hf_token'), TOKEN = (process.env.HF_TOKEN || (fs.existsSync(TF) ? fs.readFileSync(TF, 'utf8') : '')).trim(), AUTH = TOKEN ? { Authorization: 'Bearer ' + TOKEN } : {};
const fd = new FormData(); fd.append('files', new Blob([fs.readFileSync(IN)], { type: 'image/png' }), 'in.png');
const up = await fetch(HOST + '/upload', { method: 'POST', headers: AUTH, body: fd }); if (!up.ok) throw new Error('上傳失敗 ' + up.status);
const [p] = await up.json();
const data = [[{ image: { path: p, meta: { _type: 'gradio.FileData' } }, caption: null }], PROMPT, SEED, false, 4, STEPS, H, W, false];
const r = await fetch(HOST + '/call/infer', { method: 'POST', headers: { 'Content-Type': 'application/json', ...AUTH }, body: JSON.stringify({ data }) });
if (!r.ok) throw new Error('送出失敗 ' + r.status + ' ' + (await r.text()).slice(0, 200));
const { event_id } = await r.json(), s = await (await fetch(HOST + '/call/infer/' + event_id, { headers: AUTH })).text();
const ev = s.trim().split(/\n\n/).pop(), kind = /event: (\w+)/.exec(ev)?.[1], body = ev.slice(ev.indexOf('data: ') + 6);
if (kind !== 'complete') { console.error('改圖失敗：' + s.slice(-600)); process.exit(2); }
const out = JSON.parse(body), g = out[0][0], img = g.image || g, buf = Buffer.from(await (await fetch(img.url || HOST + '/file=' + img.path, { headers: AUTH })).arrayBuffer());
if (buf.length < 1000) { console.error('下載到的不是圖：' + buf.toString('utf8', 0, 200)); process.exit(3); }
fs.writeFileSync(OUT, buf); console.log('完成 ' + OUT + '（' + Math.round(buf.length / 1024) + ' KB）');
