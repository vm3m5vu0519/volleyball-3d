// 從一張圖改表情／姿勢（ComfyUI 版）：送到區網上另一台有顯示卡的電腦，用 Qwen-Image-Edit-2511（Apache-2.0）改。介面跟 edit2d.mjs 一樣。
//   node tools/chara/edit2d-comfy.mjs <輸入圖> <輸出圖> "<英文指示>" [--seed 種子] [--n 張數（輸出檔名後面加 -種子）] [--w 寬] [--h 高] [--steps 步數]
//   位址讀法同 gen2d-comfy.mjs（環境變數 COMFY_HOST 或使用者資料夾的 .comfy_host）。圖和參數照那台存的工作流程 ace-rise-edit。
import fs from 'node:fs';
import path from 'node:path';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const [IN, OUT, PROMPT] = argv; if (!PROMPT) { console.error('用法：node tools/chara/edit2d-comfy.mjs <輸入圖> <輸出圖> "<指示>"'); process.exit(1); }
const SEED = +opt('--seed', 11), N = +opt('--n', 1), W = +opt('--w', 832), H = +opt('--h', 1216), STEPS = +opt('--steps', 40);
const HF = path.join(process.env.USERPROFILE || process.env.HOME || '', '.comfy_host');
const HOST = (process.env.COMFY_HOST || (fs.existsSync(HF) ? fs.readFileSync(HF, 'utf8') : '')).trim().replace(/\/$/, '');
if (!HOST) { console.error('沒有設定 ComfyUI 位址'); process.exit(1); }
const fd = new FormData(); fd.append('image', new Blob([fs.readFileSync(IN)], { type: 'image/png' }), 'edit-in-' + Date.now() + '.png'); fd.append('subfolder', 'ace-rise'); fd.append('overwrite', 'true');
const up = await fetch(HOST + '/upload/image', { method: 'POST', body: fd }); if (!up.ok) throw new Error('上傳失敗 ' + up.status);
const u = await up.json(), img = (u.subfolder ? u.subfolder + '/' : '') + u.name;
const graph = seed => ({
  1: { class_type: 'UNETLoader', inputs: { unet_name: 'qwen_image_edit_2511_fp8mixed.safetensors', weight_dtype: 'default' } },
  2: { class_type: 'CLIPLoader', inputs: { clip_name: 'qwen_2.5_vl_7b_fp8_scaled.safetensors', type: 'qwen_image', device: 'default' } },
  3: { class_type: 'VAELoader', inputs: { vae_name: 'qwen_image_vae.safetensors' } },
  4: { class_type: 'ModelSamplingAuraFlow', inputs: { model: ['1', 0], shift: 3.1 } },
  5: { class_type: 'CFGNorm', inputs: { model: ['4', 0], strength: 1 } },
  11: { class_type: 'LoadImage', inputs: { image: img } },
  13: { class_type: 'ImageScale', inputs: { image: ['11', 0], upscale_method: 'lanczos', width: W, height: H, crop: 'center' } },
  6: { class_type: 'TextEncodeQwenImageEditPlus', inputs: { clip: ['2', 0], prompt: PROMPT, vae: ['3', 0], image1: ['13', 0] } },
  7: { class_type: 'TextEncodeQwenImageEditPlus', inputs: { clip: ['2', 0], prompt: '', vae: ['3', 0], image1: ['13', 0] } },
  8: { class_type: 'FluxKontextMultiReferenceLatentMethod', inputs: { conditioning: ['6', 0], reference_latents_method: 'index_timestep_zero' } },
  9: { class_type: 'FluxKontextMultiReferenceLatentMethod', inputs: { conditioning: ['7', 0], reference_latents_method: 'index_timestep_zero' } },
  14: { class_type: 'VAEEncode', inputs: { pixels: ['13', 0], vae: ['3', 0] } },
  15: { class_type: 'KSampler', inputs: { model: ['5', 0], seed, steps: STEPS, cfg: 4, sampler_name: 'euler', scheduler: 'simple', denoise: 1, positive: ['8', 0], negative: ['9', 0], latent_image: ['14', 0] } },
  16: { class_type: 'VAEDecode', inputs: { samples: ['15', 0], vae: ['3', 0] } },
  17: { class_type: 'SaveImage', inputs: { filename_prefix: 'ace-rise/edit-' + seed, images: ['16', 0] } },
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
for (let k = 0; k < N; k++) {
  const seed = SEED + k, t0 = Date.now(), out = N > 1 ? OUT.replace(/(\.\w+)$/, '-' + seed + '$1') : OUT;
  const r = await fetch(HOST + '/prompt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: graph(seed) }) });
  if (!r.ok) { console.error('送出失敗 ' + r.status + ' ' + (await r.text()).slice(0, 600)); process.exit(2); }
  const { prompt_id } = await r.json(); let h;
  for (let i = 0; i < 600; i++) { await sleep(1500); h = (await (await fetch(HOST + '/history/' + prompt_id)).json())[prompt_id]; if (h && (h.status?.completed || h.status?.status_str === 'error')) break; }
  const im = h && h.outputs && h.outputs[17] && h.outputs[17].images[0];
  if (!im) { console.error('改圖失敗：' + JSON.stringify(h && h.status).slice(0, 800)); process.exit(3); }
  fs.writeFileSync(out, Buffer.from(await (await fetch(`${HOST}/view?filename=${encodeURIComponent(im.filename)}&subfolder=${encodeURIComponent(im.subfolder)}&type=${im.type}`)).arrayBuffer()));
  console.log('完成 ' + out + '　' + ((Date.now() - t0) / 1000).toFixed(1) + ' 秒');
}
