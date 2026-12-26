// A 字站姿圖 → 360 度環繞影片（雲端，Hugging Face 公開空間的免費額度；模型 Wan 2.2 I2V，Apache-2.0）
// 用法：node tools/chara/three/turn_video.mjs <首格圖> <輸出.mp4> [--end 尾格圖] [--sec 秒數] [--seed 種子] [--steps 步數] [--prompt "英文描述"]
//   沒給 --end：從首格自由環繞。給了 --end：首尾格都固定（正面→背面、背面→正面各一段，再接起來最穩）
//   圖會上傳到別人架設的公開空間，不要放不能外流的圖。權杖讀法同 gen2d.mjs，不會印出來。額度用完就隔天再跑，不要一直重試
import fs from 'node:fs'; import path from 'node:path';
const A = process.argv.slice(2), opt = (k, d) => { const i = A.indexOf(k); return i < 0 ? d : A[i + 1]; }, [IN, OUT] = A, END = opt('--end', '');
if (!OUT) { console.error('用法：node tools/chara/three/turn_video.mjs <首格圖> <輸出.mp4> [--end 尾格圖]'); process.exit(1); }
const HOST = `https://${END ? 'multimodalart-wan-2-2-first-last-frame' : 'zerogpu-aoti-wan2-2-fp8da-aoti-faster'}.hf.space/gradio_api`;
const TF = path.join(process.env.USERPROFILE || process.env.HOME || '', '.hf_token'), T = (process.env.HF_TOKEN || (fs.existsSync(TF) ? fs.readFileSync(TF, 'utf8') : '')).trim(), AUTH = T ? { Authorization: 'Bearer ' + T } : {};
const P = opt('--prompt', 'Turntable shot. The camera orbits smoothly in a full 360 degree circle around the anime girl at constant speed and constant distance, showing her front, side, back, other side and front again. She stands completely still like a statue on a turntable, arms and legs frozen in the same A-pose, hair and clothes do not move. Plain light grey studio background, flat even lighting, full body always in frame, anime cel shading.');
const N = 'walking, moving arms, moving legs, waving, blinking, talking, changing pose, wind, flowing hair, zoom, close-up, cropped, extra limbs, deformed, blurry, text, watermark, background objects, shadow, realistic, 3d render';
const up = async f => { const fd = new FormData(); fd.append('files', new Blob([fs.readFileSync(f)], { type: 'image/png' }), 'in.png'); const r = await fetch(HOST + '/upload', { method: 'POST', headers: AUTH, body: fd }); if (!r.ok) throw new Error('上傳失敗 ' + r.status); return { path: (await r.json())[0], meta: { _type: 'gradio.FileData' } }; };
const sec = +opt('--sec', 5), steps = +opt('--steps', END ? 8 : 6), seed = +opt('--seed', 42), a = await up(IN), data = END ? [a, await up(END), P, N, sec, steps, 1, 1, seed, false] : [a, P, steps, N, sec, 1, 1, seed, false], t0 = Date.now();
const r = await fetch(HOST + '/call/generate_video', { method: 'POST', headers: { 'Content-Type': 'application/json', ...AUTH }, body: JSON.stringify({ data }) }); if (!r.ok) throw new Error('送出失敗 ' + r.status + ' ' + (await r.text()).slice(0, 300));
const { event_id } = await r.json(), s = await (await fetch(`${HOST}/call/generate_video/${event_id}`, { headers: AUTH })).text(), ev = s.trim().split(/\n\n/).pop();
if (!/event: complete/.test(ev)) { console.error('產片失敗：' + s.slice(-700)); process.exit(2); }
const o = JSON.parse(ev.slice(ev.indexOf('data: ') + 6)), f = JSON.stringify(o).match(/"url":\s*"([^"]+\.mp4[^"]*)"/), p = JSON.stringify(o).match(/"path":\s*"([^"]+\.mp4)"/), buf = Buffer.from(await (await fetch(f ? f[1] : HOST + '/file=' + p[1], { headers: AUTH })).arrayBuffer());
if (buf.length < 5000) { console.error('下載到的不是影片'); process.exit(3); } fs.writeFileSync(OUT, buf); console.log('完成', OUT, Math.round(buf.length / 1024), 'KB', Math.round((Date.now() - t0) / 1000), '秒');
