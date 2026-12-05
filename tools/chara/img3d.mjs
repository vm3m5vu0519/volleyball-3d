// 圖轉 3D 外觀試作（暫時版）：把去背好的立繪丟給 Hugging Face 上公開的圖轉 3D 空間，下載 GLB。
//   --model trellis（預設）：trellis-community/TRELLIS，模型 JeffreyXiang/TRELLIS-image-large（Microsoft，MIT），一次預約 120 秒顯示卡
//   --model trellis2：microsoft/TRELLIS.2（TRELLIS.2-4B，MIT），一次預約 240 秒顯示卡（免費帳號一天的額度可能不夠）
// 只用帳號的免費 ZeroGPU 額度；一次只做一張，失敗不重試（結束碼 2＝額度／顯示卡問題）。
//   node tools/chara/img3d.mjs <輸入圖（要有透明度）> <輸出.glb> [--model trellis|trellis2] [--seed 0] [--tex 2048] [--simplify 0.9] [--res 1024] [--faces 300000]
// 輸入圖有透明度時，空間的前處理只做裁切置中，不會跑它內建的去背模型。
// 請求裡只有圖和參數，不帶任何個人資料。權杖讀法同 gen2d.mjs，不會印出來。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const [IN, OUT] = argv; if (!OUT) { console.error('用法：node tools/chara/img3d.mjs <輸入圖> <輸出.glb> [--model trellis|trellis2]'); process.exit(1); }
const MODEL = opt('--model', 'trellis'), SEED = +opt('--seed', 0), TEX = +opt('--tex', 2048);
const M = {
  trellis: { host: 'https://trellis-community-trellis.hf.space', gen: 'generate_and_extract_glb',
    data: img => [img, [], null, SEED, 7.5, 12, 3, 12, 'stochastic', +opt('--simplify', 0.9), TEX], pick: o => o[3] || o[2] },
  trellis2: { host: 'https://microsoft-trellis-2.hf.space', gen: 'generate_glb',
    data: img => [img, SEED, String(opt('--res', '1024')), 7.5, 0.7, 12, 5, 7.5, 0.5, 12, 3, 1, 0, 12, 3, +opt('--faces', 300000), TEX], pick: o => o[0] },
}[MODEL];
if (!M) { console.error('沒有這個模型：' + MODEL); process.exit(1); }
const TF = path.join(process.env.USERPROFILE || process.env.HOME || '', '.hf_token'), TOKEN = process.argv.includes('--anon') ? '' : (process.env.HF_TOKEN || (fs.existsSync(TF) ? fs.readFileSync(TF, 'utf8') : '')).trim(), AUTH = TOKEN ? { Authorization: 'Bearer ' + TOKEN } : {};
const clean = s => TOKEN ? String(s).replaceAll(TOKEN, '***') : String(s);
console.log(MODEL + '　' + (TOKEN ? '用帳號額度' : '匿名額度'));
const cfg = await (await fetch(M.host + '/config', { headers: AUTH })).json(), API = M.host + (cfg.api_prefix || ''), SESSION = crypto.randomBytes(6).toString('hex');
const fnIndex = name => { const d = cfg.dependencies.find(x => x.api_name === name); if (!d) throw new Error('空間沒有 ' + name + ' 這個函式（介面改了？）'); return d.id; };
// 走佇列協定（同一個 session，錯誤訊息看得到原因；/call 只會回 null）
async function run(name, data) {
  const r = await fetch(API + '/queue/join', { method: 'POST', headers: { 'Content-Type': 'application/json', ...AUTH }, body: JSON.stringify({ data, fn_index: fnIndex(name), session_hash: SESSION, event_data: null, trigger_id: null }) });
  if (!r.ok) throw new Error(name + ' 送出失敗 ' + r.status + ' ' + (await r.text()).slice(0, 300));
  const { event_id } = await r.json(), s = await fetch(API + '/queue/data?session_hash=' + SESSION, { headers: AUTH });
  let buf = ''; const dec = new TextDecoder();
  for await (const chunk of s.body) {
    buf += dec.decode(chunk, { stream: true }); let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const line = buf.slice(0, i); buf = buf.slice(i + 2); if (!line.startsWith('data: ')) continue;
      let m; try { m = JSON.parse(line.slice(6)); } catch { continue; }
      if (m.event_id && m.event_id !== event_id) continue;
      if (m.msg === 'estimation') console.log('  排隊中 第 ' + (m.rank + 1) + ' 位');
      if (m.msg === 'process_starts') console.log('  開始 ' + name);
      if (m.msg === 'process_completed') { if (!m.success) throw new Error(name + ' 失敗：' + JSON.stringify(m.output).slice(0, 500) + ' ' + (m.title || '')); return m.output.data; }
      if (m.msg === 'unexpected_error') throw new Error(name + ' 失敗：' + (m.message || JSON.stringify(m)).slice(0, 500));
    }
  }
  throw new Error(name + ' 失敗：連線中斷，沒有收到結果');
}
const get = async f => Buffer.from(await (await fetch(f.url || API + '/file=' + f.path, { headers: AUTH })).arrayBuffer());
const file = x => ({ path: x, meta: { _type: 'gradio.FileData' } });
try {
  const fd = new FormData(); fd.append('files', new Blob([fs.readFileSync(IN)], { type: 'image/png' }), 'in.png');
  const up = await fetch(API + '/upload', { method: 'POST', headers: AUTH, body: fd }); if (!up.ok) throw new Error('上傳失敗 ' + up.status);
  const [p] = await up.json();
  await run('start_session', []);                                  // 空間在這一步建立這個 session 的暫存資料夾
  const [pre] = await run('preprocess_image', [file(p)]);          // 不用顯示卡：裁成正方形、主體置中、底色變黑
  fs.writeFileSync(OUT.replace(/\.glb$/i, '') + '.input.png', await get(pre)); console.log('前處理完成');
  const t0 = Date.now(), out = await run(M.gen, M.data(file(pre.path))), g = M.pick(out), buf = await get(g.value || g);
  if (buf.toString('latin1', 0, 4) !== 'glTF') throw new Error('下載到的不是 GLB：' + buf.toString('utf8', 0, 200));
  fs.writeFileSync(OUT, buf); console.log('完成 ' + OUT + '（' + (buf.length / 1e6).toFixed(1) + ' MB，' + Math.round((Date.now() - t0) / 1000) + ' 秒）');
} catch (e) { console.error(clean(e.message)); process.exit(/quota|GPU/i.test(e.message) ? 2 : 3); }
