# 原創角色立繪「本機」產圖（暫時版）：不用雲端額度，用這台的 Intel 內建顯示晶片跑 Animagine XL 4.0 的 OpenVINO 版。
# 介面和檔名跟 gen2d.mjs 一樣；提示詞直接讀 looks.mjs（用 node 印成 JSON），不另外複製一份。
#   <環境>\venv\Scripts\python.exe tools/chara/gen2d-local.py <角色 id> [--n 張數] [--pose 姿勢 id] [--seed 起始種子] [--up 1（放大 1.5 倍）]
#   其他：--steps 28 --cfg 5 --w 832 --h 1216 --device GPU|CPU --out <資料夾> --force 1（覆蓋已有的檔）
#   輸出：art/originals/<id>/cand/<姿勢>-<種子>.png、sheet-<姿勢>.html（候選總表）
# 環境在 %LOCALAPPDATA%\chara-local（venv、models、ov-cache），不在專案裡。完全離線執行，不送出任何資料。
# 長提示詞：跟雲端空間用的 lpw_stable_diffusion_xl 同一種做法——每 75 個 token 一段分開編碼再接起來，(標籤:1.2) 權重、\( \) 跳脫都支援，不會被截斷。
import os, sys, re, json, time, gc, subprocess, threading, argparse
from pathlib import Path
for _s in (sys.stdout, sys.stderr): _s.reconfigure(encoding='utf-8')  # Windows 主控台預設不是 UTF-8，中文會變亂碼

ROOT = Path(os.environ.get('CHARA_LOCAL', Path(os.environ['LOCALAPPDATA']) / 'chara-local'))
MODEL = ROOT / 'models' / os.environ.get('CHARA_MODEL', 'animagine-xl-4.0-openvino-int8')
HERE = Path(__file__).resolve().parent
QUALITY = ', masterpiece, high score, great score, absurdres'  # 雲端空間會自動加在提示詞後面的品質詞，這裡照加

ap = argparse.ArgumentParser()
ap.add_argument('id'); ap.add_argument('--n', type=int, default=4); ap.add_argument('--pose', default='full')
ap.add_argument('--seed', type=int, default=None); ap.add_argument('--up', default='0')
ap.add_argument('--steps', type=int, default=28); ap.add_argument('--cfg', type=float, default=5.0)
ap.add_argument('--w', type=int, default=0); ap.add_argument('--h', type=int, default=0)
ap.add_argument('--device', default='GPU'); ap.add_argument('--out', default=''); ap.add_argument('--force', default='0')
A = ap.parse_args()

looks = json.loads(subprocess.run(['node', '--input-type=module', '-e',
    "import * as m from " + json.dumps((HERE / 'looks.mjs').as_uri()) + "; console.log(JSON.stringify({LOOKS:m.LOOKS,STYLE:m.STYLE,NEG:m.NEG,POSES:m.POSES,CHIBI:m.CHIBI,CHIBI_POSE:m.CHIBI_POSE,CHIBI_STYLE:m.CHIBI_STYLE,CHIBI_NEG:m.CHIBI_NEG}))"],
    capture_output=True, text=True, encoding='utf-8', check=True).stdout)
LOOKS, STYLE, NEG, POSES = looks['LOOKS'], looks['STYLE'], looks['NEG'], looks['POSES']
if A.id not in LOOKS: sys.exit('用法：gen2d-local.py <' + '|'.join(LOOKS) + '>')
L, P = LOOKS[A.id], POSES[A.pose]
W, H = A.w or P['w'], A.h or P['h']
SEED0 = A.seed if A.seed is not None else int.from_bytes(os.urandom(4), 'little') >> 1
UP = A.up == '1'
prompt = ', '.join([L['prompt'], (A.pose == 'full' and L.get('pose')) or P['prompt'], L.get('style') or STYLE]) + QUALITY
neg = ', '.join(x for x in [NEG, L.get('neg'), P.get('neg')] if x)
if A.pose in looks['CHIBI_POSE']:  # Q 版小人：另一套提示詞
    prompt = ', '.join([looks['CHIBI'][A.id], looks['CHIBI_POSE'][A.pose], looks['CHIBI_STYLE']]) + QUALITY; neg = looks['CHIBI_NEG']
outdir = Path(A.out) if A.out else Path('art/originals') / A.id / 'cand'
outdir.mkdir(parents=True, exist_ok=True)
print('正面：' + prompt + '\n負面：' + neg + '\n', flush=True)

import numpy as np, torch, psutil, openvino as ov
from PIL import Image
from transformers import CLIPTokenizer
from diffusers import EulerAncestralDiscreteScheduler

# 記憶體尖峰：這支程式自己的、和整台電腦可用記憶體的最低點（內建顯示晶片用的是共用記憶體，要看整台）
proc, peak = psutil.Process(), {'rss': 0, 'avail': psutil.virtual_memory().available, 'stop': False}; AVAIL0 = peak['avail']
def _watch():
    while not peak['stop']:
        peak['rss'] = max(peak['rss'], proc.memory_info().rss); peak['avail'] = min(peak['avail'], psutil.virtual_memory().available); time.sleep(0.5)
threading.Thread(target=_watch, daemon=True).start()

# ---- 提示詞權重和分段（A1111 語法，照 lpw_stable_diffusion_xl 的做法） ----
_re = re.compile(r'\\\(|\\\)|\\\[|\\]|\\\\|\\|\(|\[|:\s*([+-]?[.\d]+)\s*\)|\)|]|[^\\()\[\]:]+|:')
def parse_attention(text):
    res, rb, sb = [], [], []
    def mul(start, m):
        for p in range(start, len(res)): res[p][1] *= m
    for m in _re.finditer(text):
        t, w = m.group(0), m.group(1)
        if t.startswith('\\'): res.append([t[1:], 1.0])
        elif t == '(': rb.append(len(res))
        elif t == '[': sb.append(len(res))
        elif w is not None and rb: mul(rb.pop(), float(w))
        elif t == ')' and rb: mul(rb.pop(), 1.1)
        elif t == ']' and sb: mul(sb.pop(), 1 / 1.1)
        else: res.append([t, 1.0])
    for p in rb: mul(p, 1.1)
    for p in sb: mul(p, 1 / 1.1)
    out = []
    for t, w in res or [['', 1.0]]:
        if out and out[-1][1] == w: out[-1][0] += t
        else: out.append([t, w])
    return out
BOS, EOS = 49406, 49407
def tokens_weights(tok, text):
    ids, ws = [], []
    for t, w in parse_attention(text):
        x = tok(t, truncation=False).input_ids[1:-1]; ids += x; ws += [w] * len(x)
    return ids, ws
def chunks(ids, ws):
    out = []
    for i in range(0, max(len(ids), 1), 75):
        a, b = ids[i:i + 75], ws[i:i + 75]; pad = 75 - len(a)
        out.append(([BOS] + a + [EOS] * pad + [EOS], [1.0] + b + [1.0] * pad + [1.0]))
    return out

core = ov.Core()
CACHE = str(ROOT / 'ov-cache'); os.makedirs(CACHE, exist_ok=True)
def load(name): return core.read_model(MODEL / name / 'openvino_model.xml')
def names(m, outputs=False): return {n: p for p in (m.outputs if outputs else m.inputs) for n in p.get_names()}

t0 = time.time()
tok1, tok2 = CLIPTokenizer.from_pretrained(MODEL / 'tokenizer'), CLIPTokenizer.from_pretrained(MODEL / 'tokenizer_2')
def encode():
    # 文字編碼器只用幾次，放 CPU；用完就釋放，把記憶體留給 UNet
    te = []
    for name in ('text_encoder', 'text_encoder_2'):
        m = load(name); m.reshape({p: [1, 77] for p in m.inputs}); te.append(core.compile_model(m, 'CPU'))
    def hidden(c, ids):
        r = c({c.inputs[0]: np.array([ids], dtype=np.int64)})
        hs = sorted(((int(n.split('.')[-1]), o) for o in c.outputs for n in o.get_names() if n.startswith('hidden_states')), key=lambda x: x[0])
        return r[hs[-2][1]], r[c.outputs[0]]
    (p1, pw1), (n1, nw1) = tokens_weights(tok1, prompt), tokens_weights(tok1, neg)
    (p2, pw2), (n2, nw2) = tokens_weights(tok2, prompt), tokens_weights(tok2, neg)
    np_, nn_ = len(p1), len(n1)
    def pad(a, aw, b, bw):
        d = len(a) - len(b)
        if d > 0: b += [EOS] * d; bw += [1.0] * d
        else: a += [EOS] * -d; aw += [1.0] * -d
    pad(p1, pw1, n1, nw1); pad(p2, pw2, n2, nw2)
    def run(i1, w1, i2, w2):
        embs, pooled = [], None
        for (a, aw), (b, bw) in zip(chunks(i1, w1), chunks(i2, w2)):
            h1, _ = hidden(te[0], a); h2, pooled = hidden(te[1], b)
            e = np.concatenate([h1, h2], axis=-1)[0].astype(np.float32)
            for j, w in enumerate(aw):
                if w != 1.0: e[j] = e[-1] + (e[j] - e[-1]) * w
            embs.append(e)
        return np.concatenate(embs, axis=0)[None], pooled.astype(np.float32)
    r = run(p1, pw1, p2, pw2), run(n1, nw1, n2, nw2)
    print(f'提示詞 token：正面 {np_}、負面 {nn_} → {r[0][0].shape[1] // 77} 段（每段 77），不截斷', flush=True)
    return r
(pe, pp), (ne, npool) = encode()
SEQ = pe.shape[1]

sched = EulerAncestralDiscreteScheduler.from_config(json.loads((MODEL / 'scheduler' / 'scheduler_config.json').read_text()))
vcfg = json.loads((MODEL / 'vae_decoder' / 'config.json').read_text()); SF = vcfg.get('scaling_factor', 0.13025)

def make_unet(w, h):
    m = load('unet'); sh = {}
    for n, p in names(m).items():
        if n == 'sample': sh[p] = [1, 4, h // 8, w // 8]
        elif n == 'encoder_hidden_states': sh[p] = [1, SEQ, 2048]
        elif n == 'text_embeds': sh[p] = [1, 1280]
        elif n == 'time_ids': sh[p] = [1, 6]
        elif n == 'timestep': sh[p] = p.get_partial_shape() if p.get_partial_shape().rank.get_length() == 0 else [1]
    m.reshape(sh)
    c = core.compile_model(m, A.device, {'CACHE_DIR': CACHE, 'PERFORMANCE_HINT': 'LATENCY'})
    return c, names(c)
def make_vae(w, h, device=None):
    m = load('vae_decoder'); m.reshape({m.inputs[0]: [1, 4, h // 8, w // 8]})
    # SDXL 的 VAE 用半精度容易算出全黑，所以強制 32 位元
    return core.compile_model(m, device or A.device, {'CACHE_DIR': CACHE, 'INFERENCE_PRECISION_HINT': 'f32'})

def denoise(unet, un, lat, timesteps, w, h, gen, tag):
    tid = np.array([[h, w, 0, 0, h, w]], dtype=np.float32)
    ts = un['timestep']; tdt = np.int64 if 'i64' in str(ts.get_element_type()) else np.float32; scalar = ts.get_partial_shape().rank.get_length() == 0
    for i, t in enumerate(timesteps):
        t1 = time.time(); x = sched.scale_model_input(lat, t).numpy().astype(np.float32)
        tv = np.array(float(t), dtype=tdt) if scalar else np.array([float(t)], dtype=tdt)
        def call(e, pool): return unet({un['sample']: x, un['timestep']: tv, un['encoder_hidden_states']: e, un['text_embeds']: pool, un['time_ids']: tid})[unet.outputs[0]]
        nc, nu = call(pe, pp), call(ne, npool)
        lat = sched.step(torch.from_numpy(nu + A.cfg * (nc - nu)), t, lat, generator=gen).prev_sample
        print(f'  {tag} {i + 1}/{len(timesteps)}  {time.time() - t1:.1f} 秒', flush=True)
    return lat
def decode(vae, lat):
    img = vae({vae.inputs[0]: (lat / SF).numpy().astype(np.float32)})[vae.outputs[0]]
    if not np.isfinite(img).all(): raise RuntimeError('VAE 解碼出現 NaN')
    return Image.fromarray((np.clip(img[0].transpose(1, 2, 0) / 2 + 0.5, 0, 1) * 255).round().astype(np.uint8))

seeds = [SEED0 + i for i in range(A.n)]
todo = [s for s in seeds if A.force == '1' or not (outdir / f'{A.pose}-{s}.png').exists()]
for s in seeds:
    if s not in todo: print(f'已有 {A.pose}-{s}.png，跳過（要覆蓋加 --force 1）')
times, lats = {}, {}
if todo:
    unet, un = make_unet(W, H); vae = None if UP else make_vae(W, H)
    print(f'載入＋編譯 {time.time() - t0:.0f} 秒（第一次編譯比較久，之後有快取）　裝置 {A.device}　{W}×{H}　{A.steps} 步', flush=True)
    for s in todo:
        t1 = time.time(); gen = torch.Generator().manual_seed(s)
        sched.set_timesteps(A.steps)
        lat = torch.randn((1, 4, H // 8, W // 8), generator=gen) * sched.init_noise_sigma
        lat = denoise(unet, un, lat, sched.timesteps, W, H, gen, f'種子 {s}')
        times[s] = time.time() - t1
        if UP: lats[s] = (lat, gen)
        else:
            f = outdir / f'{A.pose}-{s}.png'; decode(vae, lat).save(f); times[s] = time.time() - t1
            print(f'完成 {f}　{times[s]:.0f} 秒', flush=True)
    if UP:
        # 放大 1.5 倍：跟雲端空間同一種做法——潛空間用最近鄰放大，再用強度 0.5 重畫後半段的步數
        # 內建顯示晶片的共用記憶體放不下兩個 UNet，也放不下放大後的 VAE 解碼（實測 CL_OUT_OF_RESOURCES），所以：先釋放再編譯，放大後的解碼改用 CPU
        del unet, un; gc.collect(); W2, H2 = int(W * 1.5) // 8 * 8, int(H * 1.5) // 8 * 8
        unet, un = make_unet(W2, H2)
        for s, (lat, gen) in lats.items():
            t1 = time.time()
            lat = torch.nn.functional.interpolate(lat, size=(H2 // 8, W2 // 8), mode='nearest-exact')
            sched.set_timesteps(A.steps); k = min(int(A.steps * 0.5), A.steps); ts = sched.timesteps[A.steps - k:]
            if hasattr(sched, 'set_begin_index'): sched.set_begin_index(A.steps - k)
            lat = sched.add_noise(lat, torch.randn(lat.shape, generator=gen), ts[:1])
            lats[s] = denoise(unet, un, lat, ts, W2, H2, gen, f'放大 {s}'); times[s] += time.time() - t1
        del unet, un; gc.collect(); vae = make_vae(W2, H2, 'CPU')
        for s, lat in lats.items():
            t1 = time.time(); f = outdir / f'{A.pose}-{s}.png'; decode(vae, lat).save(f); times[s] += time.time() - t1
            print(f'完成 {f}　共 {times[s]:.0f} 秒', flush=True)

if not A.out:
    files = sorted(f.name for f in outdir.glob(f'{A.pose}-*.png'))
    (outdir.parent / f'sheet-{A.pose}.html').write_text(f'<!doctype html><meta charset="utf-8"><title>{L["name"]} 候選（{A.pose}）</title><style>body{{background:#1b1d22;color:#eee;font:14px sans-serif;margin:16px}}div{{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}}img{{width:100%;background:#fff}}figure{{margin:0}}</style><h3>{L["name"]} 候選（{A.pose}）　暫時版，等使用者挑</h3><div>' + ''.join(f'<figure><img src="cand/{f}"><figcaption>{i + 1}　{f}</figcaption></figure>' for i, f in enumerate(files)) + '</div>', encoding='utf-8')
    print(f'總表 art/originals/{A.id}/sheet-{A.pose}.html（{len(files)} 張）')
peak['stop'] = True
print(f'總時間 {time.time() - t0:.0f} 秒；程式記憶體尖峰 {peak["rss"] / 2**30:.1f} GB；整台可用記憶體 開始 {AVAIL0 / 2**30:.1f} GB、最低 {peak["avail"] / 2**30:.1f} GB')
