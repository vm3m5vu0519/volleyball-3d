// 原創角色立繪產圖（ComfyUI 版）：把提示詞送到區網上另一台有顯示卡的電腦跑，圖存回這台。介面、檔名跟 gen2d.mjs 一樣。
//   node tools/chara/gen2d-comfy.mjs <角色 id> [--n 張數] [--pose 姿勢 id] [--seed 起始種子] [--up 1（放大 1.5 倍）] [--flat 1（平塗畫風）] [--out 資料夾]
//   ComfyUI 的位址：環境變數 COMFY_HOST，或放在使用者資料夾的 .comfy_host 檔（例如 http://192.168.0.10:8188；內網位址不寫進專案）。
//   模型和參數跟雲端空間同一組：Animagine XL 4.0、28 步、CFG 5、Euler a；放大＝潛空間最近鄰 1.5 倍＋強度 0.5 重畫。
//   請求裡只有提示詞和參數，不帶任何個人資料。
import fs from 'node:fs';
import path from 'node:path';
import { LOOKS, STYLE, NEG, POSES, CHIBI, CHIBI_POSE, CHIBI_STYLE, CHIBI_NEG, FLAT_STYLE, FLAT_NEG } from './looks.mjs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const ID = argv.find(a => !a.startsWith('--') && LOOKS[a]); if (!ID) { console.error('用法：node tools/chara/gen2d-comfy.mjs <' + Object.keys(LOOKS).join('|') + '>'); process.exit(1); }
const N = +opt('--n', 4), POSE = opt('--pose', 'full'), SEED0 = +opt('--seed', Math.floor(Math.random() * 2 ** 31)), UP = opt('--up', '0') === '1', OUT = opt('--out', ''), FLAT = opt('--flat', '0') === '1';
const HF = path.join(process.env.USERPROFILE || process.env.HOME || '', '.comfy_host');
const HOST = (process.env.COMFY_HOST || (fs.existsSync(HF) ? fs.readFileSync(HF, 'utf8') : '')).trim().replace(/\/$/, '');
if (!HOST) { console.error('沒有設定 ComfyUI 位址：設環境變數 COMFY_HOST，或把位址寫進 ' + HF); process.exit(1); }
const QUALITY = ', masterpiece, high score, great score, absurdres';   // 雲端空間會自動加的品質詞，這裡照加
const L = LOOKS[ID], P = POSES[POSE];
let prompt = [L.prompt, (POSE === 'full' && L.pose) || P.prompt, FLAT ? FLAT_STYLE : L.style || STYLE].join(', ') + QUALITY, neg = [NEG, L.neg, P.neg, FLAT && FLAT_NEG].filter(Boolean).join(', ');
if (CHIBI_POSE[POSE]) { prompt = [CHIBI[ID], CHIBI_POSE[POSE], CHIBI_STYLE].join(', ') + QUALITY; neg = CHIBI_NEG; }
const dir = OUT || path.join('art/originals', ID, 'cand'); fs.mkdirSync(dir, { recursive: true });
const CKPT = opt('--ckpt', 'animagine-xl-4.0.safetensors'), KS = { steps: 28, cfg: 5, sampler_name: 'euler_ancestral', scheduler: 'normal' };
const graph = seed => {
  const g = {
    1: { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: CKPT } },
    2: { class_type: 'CLIPTextEncode', inputs: { text: prompt, clip: ['1', 1] } },
    3: { class_type: 'CLIPTextEncode', inputs: { text: neg, clip: ['1', 1] } },
    4: { class_type: 'EmptyLatentImage', inputs: { width: P.w, height: P.h, batch_size: 1 } },
    5: { class_type: 'KSampler', inputs: { ...KS, seed, denoise: 1, model: ['1', 0], positive: ['2', 0], negative: ['3', 0], latent_image: ['4', 0] } },
    8: { class_type: 'VAEDecode', inputs: { samples: [UP ? '7' : '5', 0], vae: ['1', 2] } },
    9: { class_type: 'SaveImage', inputs: { filename_prefix: `ace-rise/${ID}-${POSE}-${seed}`, images: ['8', 0] } },
  };
  if (UP) {
    g[6] = { class_type: 'LatentUpscaleBy', inputs: { samples: ['5', 0], upscale_method: 'nearest-exact', scale_by: 1.5 } };
    g[7] = { class_type: 'KSampler', inputs: { ...KS, seed, denoise: .5, model: ['1', 0], positive: ['2', 0], negative: ['3', 0], latent_image: ['6', 0] } };
  }
  return g;
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function one(seed) {
  const r = await fetch(HOST + '/prompt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: graph(seed) }) });
  if (!r.ok) throw new Error('送出失敗 ' + r.status + ' ' + (await r.text()).slice(0, 300));
  const { prompt_id } = await r.json();
  for (let i = 0; i < 600; i++) {
    await sleep(500); const h = (await (await fetch(HOST + '/history/' + prompt_id)).json())[prompt_id]; if (!h) continue;
    if (h.status && h.status.status_str === 'error') throw new Error('產圖失敗：' + JSON.stringify(h.status.messages).slice(0, 300));
    const im = h.outputs && h.outputs[9] && h.outputs[9].images && h.outputs[9].images[0]; if (!im) continue;
    const buf = Buffer.from(await (await fetch(`${HOST}/view?filename=${encodeURIComponent(im.filename)}&subfolder=${encodeURIComponent(im.subfolder)}&type=${im.type}`)).arrayBuffer());
    if (buf[0] !== 0x89) throw new Error('下載到的不是圖');
    const f = path.join(dir, `${POSE}-${seed}.png`); fs.writeFileSync(f, buf); return f;
  }
  throw new Error('等太久（5 分鐘）');
}
console.log('正面：' + prompt + '\n負面：' + neg + '\n');
for (let i = 0; i < N; i++) { const seed = SEED0 + i, t = Date.now(); try { console.log('完成 ' + await one(seed) + '　' + ((Date.now() - t) / 1000).toFixed(1) + ' 秒'); } catch (e) { console.log(`種子 ${seed} ${e.message}`); break; } }
if (!OUT) {
  const files = fs.readdirSync(dir).filter(f => f.startsWith(POSE + '-') && f.endsWith('.png'));
  fs.writeFileSync(path.join('art/originals', ID, `sheet-${POSE}.html`), `<!doctype html><meta charset="utf-8"><title>${L.name} 候選（${POSE}）</title><style>body{background:#1b1d22;color:#eee;font:14px sans-serif;margin:16px}div{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}img{width:100%;background:#fff}figure{margin:0}</style><h3>${L.name} 候選（${POSE}）　暫時版，等使用者挑</h3><div>${files.map((f, i) => `<figure><img src="cand/${f}"><figcaption>${i + 1}　${f}</figcaption></figure>`).join('')}</div>`);
}
