// 只重畫圖上的一塊（ComfyUI 版，暫時版 2026-12-11）：給一張圖和一張遮罩（白＝要重畫），其他地方一個像素都不動。拆層時用來補「被擋住的地方」。
//   node tools/chara/inpaint-comfy.mjs <輸入圖> <遮罩圖> <輸出圖> "<英文描述>" [--engine sdxl|qwen] [--seed 種子] [--n 張數] [--denoise 0.85] [--neg "<不要的>"] [--steps 步數]
//   sdxl＝畫圖用的那個模型（快，約 5 秒；描述寫「畫面裡有什麼」的標籤）；qwen＝改圖模型（約 1 分鐘，顯示卡會滿載；描述寫「要改什麼」的指示）。
//   輸入圖的寬高要是 8 的倍數。位址讀法同 gen2d-comfy.mjs。模型輸出之後還要在本機用遮罩貼回原圖（l2d 的腳本會做），才保證遮罩外完全不變。
import fs from 'node:fs';
import path from 'node:path';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const [IN, MASK, OUT, PROMPT] = argv; if (!PROMPT) { console.error('用法見檔頭'); process.exit(1); }
const ENGINE = opt('--engine', 'sdxl'), SEED = +opt('--seed', 11), N = +opt('--n', 1), DEN = +opt('--denoise', ENGINE === 'qwen' ? 1 : .85), STEPS = +opt('--steps', ENGINE === 'qwen' ? 20 : 28);
const NEG = opt('--neg', 'lowres, bad anatomy, text, watermark, signature, jpeg artifacts, blurry');
const HF = path.join(process.env.USERPROFILE || process.env.HOME || '', '.comfy_host');
const HOST = (process.env.COMFY_HOST || (fs.existsSync(HF) ? fs.readFileSync(HF, 'utf8') : '')).trim().replace(/\/$/, '');
if (!HOST) { console.error('沒有設定 ComfyUI 位址'); process.exit(1); }
async function upload(f, tag) { const fd = new FormData(); fd.append('image', new Blob([fs.readFileSync(f)], { type: 'image/png' }), tag + '-' + Date.now() + '.png'); fd.append('subfolder', 'ace-rise'); fd.append('overwrite', 'true');
  const up = await fetch(HOST + '/upload/image', { method: 'POST', body: fd }); if (!up.ok) throw new Error('上傳失敗 ' + up.status); const u = await up.json(); return (u.subfolder ? u.subfolder + '/' : '') + u.name; }
const img = await upload(IN, 'inp-in'), msk = await upload(MASK, 'inp-mask');
const common = { 11: { class_type: 'LoadImage', inputs: { image: img } }, 12: { class_type: 'LoadImage', inputs: { image: msk } }, 13: { class_type: 'ImageToMask', inputs: { image: ['12', 0], channel: 'red' } } };
const graph = seed => ENGINE === 'qwen' ? {
  ...common,
  1: { class_type: 'UNETLoader', inputs: { unet_name: 'qwen_image_edit_2511_fp8mixed.safetensors', weight_dtype: 'default' } },
  2: { class_type: 'CLIPLoader', inputs: { clip_name: 'qwen_2.5_vl_7b_fp8_scaled.safetensors', type: 'qwen_image', device: 'default' } },
  3: { class_type: 'VAELoader', inputs: { vae_name: 'qwen_image_vae.safetensors' } },
  4: { class_type: 'ModelSamplingAuraFlow', inputs: { model: ['1', 0], shift: 3.1 } }, 5: { class_type: 'CFGNorm', inputs: { model: ['4', 0], strength: 1 } },
  6: { class_type: 'TextEncodeQwenImageEditPlus', inputs: { clip: ['2', 0], prompt: PROMPT, vae: ['3', 0], image1: ['11', 0] } },
  7: { class_type: 'TextEncodeQwenImageEditPlus', inputs: { clip: ['2', 0], prompt: '', vae: ['3', 0], image1: ['11', 0] } },
  8: { class_type: 'FluxKontextMultiReferenceLatentMethod', inputs: { conditioning: ['6', 0], reference_latents_method: 'index_timestep_zero' } },
  9: { class_type: 'FluxKontextMultiReferenceLatentMethod', inputs: { conditioning: ['7', 0], reference_latents_method: 'index_timestep_zero' } },
  14: { class_type: 'VAEEncode', inputs: { pixels: ['11', 0], vae: ['3', 0] } }, 18: { class_type: 'SetLatentNoiseMask', inputs: { samples: ['14', 0], mask: ['13', 0] } },
  15: { class_type: 'KSampler', inputs: { model: ['5', 0], seed, steps: STEPS, cfg: 4, sampler_name: 'euler', scheduler: 'simple', denoise: DEN, positive: ['8', 0], negative: ['9', 0], latent_image: ['18', 0] } },
  16: { class_type: 'VAEDecode', inputs: { samples: ['15', 0], vae: ['3', 0] } }, 17: { class_type: 'SaveImage', inputs: { filename_prefix: 'ace-rise/inp-' + seed, images: ['16', 0] } },
} : {
  ...common,
  1: { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: opt('--ckpt', 'animagine-xl-4.0.safetensors') } },
  6: { class_type: 'CLIPTextEncode', inputs: { clip: ['1', 1], text: PROMPT } }, 7: { class_type: 'CLIPTextEncode', inputs: { clip: ['1', 1], text: NEG } },
  14: { class_type: 'VAEEncode', inputs: { pixels: ['11', 0], vae: ['1', 2] } }, 18: { class_type: 'SetLatentNoiseMask', inputs: { samples: ['14', 0], mask: ['13', 0] } },
  15: { class_type: 'KSampler', inputs: { model: ['1', 0], seed, steps: STEPS, cfg: 5, sampler_name: 'euler_ancestral', scheduler: 'normal', denoise: DEN, positive: ['6', 0], negative: ['7', 0], latent_image: ['18', 0] } },
  16: { class_type: 'VAEDecode', inputs: { samples: ['15', 0], vae: ['1', 2] } }, 17: { class_type: 'SaveImage', inputs: { filename_prefix: 'ace-rise/inp-' + seed, images: ['16', 0] } },
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
for (let k = 0; k < N; k++) {
  const seed = SEED + k, t0 = Date.now(), out = N > 1 ? OUT.replace(/(\.\w+)$/, '-' + seed + '$1') : OUT;
  const r = await fetch(HOST + '/prompt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: graph(seed) }) });
  if (!r.ok) { console.error('送出失敗 ' + r.status + ' ' + (await r.text()).slice(0, 600)); process.exit(2); }
  const { prompt_id } = await r.json(); let h;
  for (let i = 0; i < 400; i++) { await sleep(1500); h = (await (await fetch(HOST + '/history/' + prompt_id)).json())[prompt_id]; if (h && (h.status?.completed || h.status?.status_str === 'error')) break; }
  const im = h && h.outputs && h.outputs[17] && h.outputs[17].images[0];
  if (!im) { console.error('失敗：' + JSON.stringify(h && h.status).slice(0, 800)); process.exit(3); }
  fs.writeFileSync(out, Buffer.from(await (await fetch(`${HOST}/view?filename=${encodeURIComponent(im.filename)}&subfolder=${encodeURIComponent(im.subfolder)}&type=${im.type}`)).arrayBuffer()));
  console.log('完成 ' + out + '　' + ((Date.now() - t0) / 1000).toFixed(1) + ' 秒');
}
