# Open-source image-to-3D generative models for anime-style humanoid game characters (state as of 2026-12-17)

Method note: licence fields, gating flags and last-push dates below were read directly from the GitHub REST API (`api.github.com/repos/...`) and the Hugging Face model API (`huggingface.co/api/models/...`) on 2026-12-17, plus direct reads of READMEs, LICENSE files and `pipeline.json` files. "GitHub licence = NOASSERTION" means GitHub could not match a standard licence (i.e. a custom licence file). Where a fact comes only from a secondary/vendor page it is marked as such. Anime-specific user reports turned out to be very sparse; that is stated in the Gaps rather than filled in.

## Key Question 1: Inventory — what each notable open model does, inputs/outputs, hardware, last update

### Takeaway
The live, still-maintained open options in late 2026 are a small set: TRELLIS.2 (Microsoft, Dec 2025), Pixal3D (Tencent ARC, May 2026, built on TRELLIS.2, has a multi-view checkpoint since Sep 2026), Hunyuan3D 2.0/2.1 (last open Tencent generation; 2.5, 3.x and PolyGen are hosted-only), and the geometry-only Direct3D-V3 (Nov 2026). Almost everything else on the requested list (TripoSG, TripoSF, InstantMesh, Unique3D, Era3D, CraftsMan3D, Direct3D-S2, Step1X-3D, Hi3DGen, SF3D/SPAR3D, part-aware models, MV-Adapter) has had no code push since 2025 and every one of them outputs one fused mesh unless it is explicitly a part-aware model.

### Cited Findings

**TRELLIS (v1) — Microsoft**
- Code MIT; repo created 2024-12-02, last push 2026-10-27; 14.6k stars — [GitHub](https://github.com/microsoft/TRELLIS)
- Weights `microsoft/TRELLIS-image-large`: licence tag MIT, not gated, last modified 2024-12-06 — [HF](https://huggingface.co/microsoft/TRELLIS-image-large)
- Image conditioner is DINOv2 (`"image_cond_model": "dinov2_vitl14_reg"` in its pipeline.json), not DINOv3 — [pipeline.json](https://huggingface.co/microsoft/TRELLIS-image-large/raw/main/pipeline.json)
- A third-party comparison (older Hunyuan3D-2 era) ranked geometry cleanliness Trellis 2 > Hunyuan 3D > TripoSR — [trify3d blog](https://trify3d.com/blog/trellis-2-vs-hunyuan-3d) (vendor blog, low reliability)

**TRELLIS.2 — Microsoft (4B params)**
- Code and model "released under the MIT License"; "certain dependencies operate under separate license terms" (nvdiffrast, nvdiffrec) — [GitHub README](https://github.com/microsoft/TRELLIS.2)
- Repo created 2025-11-26, last push 2026-07-10, 13.8k stars; weights `microsoft/TRELLIS.2-4B` licence tag MIT, not gated, last modified 2025-12-27 — [GitHub](https://github.com/microsoft/TRELLIS.2), [HF](https://huggingface.co/microsoft/TRELLIS.2-4B)
- Hardware: "An NVIDIA GPU with at least 24GB of memory is necessary"; tested on A100/H100; "tested only on Linux" — [GitHub README](https://github.com/microsoft/TRELLIS.2)
- Output: GLB with PBR (Base Color, Roughness, Metallic, Opacity); resolution 512³–1536³; example export uses `decimation_target=1000000`, `texture_size=4096`; H100 timings ~3 s (512³), ~17 s (1024³), ~60 s (1536³); GLB exported as OPAQUE with alpha kept but unconnected — [GitHub README](https://github.com/microsoft/TRELLIS.2)
- Stated limitation: raw meshes "may occasionally contain small holes or minor topological discontinuities"; model "has not been aligned with human preferences ... or fine-tuned for specific aesthetic standards" — [HF model card](https://huggingface.co/microsoft/TRELLIS.2-4B)
- Training code is included ("We provide the full training codebase") — [GitHub README](https://github.com/microsoft/TRELLIS.2)
- Output is a single fused mesh (no part separation described anywhere in README) — [GitHub README](https://github.com/microsoft/TRELLIS.2)

**Pixal3D — Tencent ARC / Tsinghua (SIGGRAPH 2026)**
- Code MIT ("This project is released under the MIT License"; third-party components keep their terms per NOTICE); repo created 2026-05-10, last push 2026-09-01, 2.8k stars — [GitHub](https://github.com/TencentARC/Pixal3D)
- Weights `TencentARC/Pixal3D`: licence tag MIT, not gated, last modified 2026-08-31 — [HF](https://huggingface.co/TencentARC/Pixal3D)
- Timeline: Apr 2026 accepted; May 2026 inference code + demo, improved TRELLIS.2-backbone version, training code; Sep 2026 multi-view inference code (`inference_mv.py`, separate `_mv` weights, views + `transforms.json`, views are never cropped/rescaled, first frame must be canonical front view) — [GitHub README](https://github.com/TencentARC/Pixal3D)
- Output GLB with PBR textures; default resolution 1536 (1024 in low-VRAM mode); `paper` branch is the Direct3D-S2-based original — [GitHub README](https://github.com/TencentARC/Pixal3D)
- No VRAM number in README; a third-party pipeline says 24 GB NVIDIA tested and "Pixal3D's authors run it on 16 GB" — [AssetFurnace README](https://github.com/Bingeljell/image-to-3dlab) (secondary)
- Comfy blog: Pixal3D "generally performs better than Trellis.2" because mesh "strictly aligns with the input image" — [Comfy blog 2026-08-31](https://blog.comfy.org/p/trellis2-and-pixal3d-are-now-native) (vendor statement, not a benchmark)

**Hunyuan3D 2.0 / 2mv / 2mini — Tencent**
- Repo `Tencent-Hunyuan/Hunyuan3D-2` created 2025-01-21, last push 2025-10-28, 15.9k stars, custom licence (NOASSERTION) — [GitHub](https://github.com/Tencent-Hunyuan/Hunyuan3D-2)
- Weights `tencent/Hunyuan3D-2`, `-2mv` (multi-view input), `-2mini`: licence tag `tencent-hunyuan-community`, not gated, last modified 2025-10-17 — [HF 2](https://huggingface.co/tencent/Hunyuan3D-2), [HF 2mv](https://huggingface.co/tencent/Hunyuan3D-2mv), [HF 2mini](https://huggingface.co/tencent/Hunyuan3D-2mini)
- In one 2026 test, Hunyuan 2.0's voxel-face extraction left terraced bands; higher extraction resolution added triangles/time "without recovering eye, nose or mouth structure" — [Giant Aperture, updated 2026-10-29](https://giantaperture.com/lab/characters/image-to-3d-models/)

**Hunyuan3D 2.1 — Tencent (last fully open Hunyuan generation)**
- Released 2025-06-13 with "full model weights and training code"; VRAM ~10 GB shape, ~21 GB texture, ~29 GB both; PBR texture pipeline — [GitHub README](https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1)
- Repo last push 2025-10-17, 4.8k stars; weights not gated, tag `tencent-hunyuan-community` — [GitHub](https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1), [HF](https://huggingface.co/tencent/Hunyuan3D-2.1)
- RTX 5090 (WSL2) field report: full run 209 s (shape 52.9 s gen + 29.6 s load; paint 42.4 s gen + 17.3 s load); measured peak ~9.5 GiB shape, ~20.4 GiB paint when run as separate processes; official README targets PyTorch 2.5.1+cu124 which does not support 50-series, so PyTorch 2.11+cu128 and hand-built C++/CUDA extensions (`TORCH_CUDA_ARCH_LIST=12.0`) were needed; paint remesh fails on very dense meshes so author decimates to 150k faces first; paint writes OBJ even when given a GLB filename; in the author's output only the colour map survived although paint officially produces colour/metallic/roughness — [ai-muninn blog](https://ai-muninn.com/en/blog/hunyuan3d-image-to-3d-rtx5090)
- Another RTX 5090 test: Hunyuan 2.1 warm shape generation 49.4 s; decoder output ~6.08M triangles, processed 699,511; Hunyuan Paint stalled in UV prep on a 7.1M-triangle input, ~54.7 s on a 100k-triangle mesh with small coverage defects — [Giant Aperture](https://giantaperture.com/lab/characters/image-to-3d-models/)

**Hunyuan3D 2.5 / 3.0 / 3.1 / PolyGen — NOT open**
- `tencent/Hunyuan3D-2.5`, `-3.0`, `-3.1`, `-PolyGen` return 401 (no such public repo) on the HF API, and `Tencent-Hunyuan/Hunyuan3D-2.5`, `-3.0`, `-PolyGen` return 404 on GitHub (checked 2026-12-17) — [HF tencent org](https://huggingface.co/tencent), [GitHub Tencent-Hunyuan org](https://github.com/Tencent-Hunyuan)
- Hunyuan3D 3.0 launched 2025-09-16 as a hosted product (free tier ~20 generations/day, Tencent Cloud API) — [Notebookcheck](https://www.notebookcheck.net/Tencent-s-new-Hunyuan-3D-3-0-brings-realistic-AI-model-generation-to-developers-and-creators.1116964.0.html), [Gizmochina](https://www.gizmochina.com/2025/09/17/tencent-hunyuan-3d-3-0-launched/)
- A Nov 2026 release timeline states hosted version names "do not establish open checkpoints"; Tencent's legacy HunyuanTo3D 2.5 endpoints were scheduled to end 2026-10-20 with users directed to HY-3D-3.1 on TokenHub; "Hunyuan3D-Buffalo 1.0" (2026-08-05) is an announcement with "no weights verified" — [Cinevva timeline, updated 2026-11-21](https://app.cinevva.com/guides/ai-3d-model-generation-timeline-2026) (vendor guide, secondary)
- PolyGen is described in the Hunyuan3D Studio paper as an autoregressive low-poly module; no public weights statement — [arXiv 2509.12815](https://arxiv.org/html/2509.12815v1)

**Hunyuan3D-Omni — Tencent**
- Controllable generation built on Hunyuan3D 2.1, conditions: point cloud, voxel, bounding box, skeleton pose — [arXiv 2509.21245](https://arxiv.org/abs/2509.21245)
- Repo created 2025-09-25, last push 2025-10-17, custom licence; weights not gated, tag `tencent-hunyuan-community` — [GitHub](https://github.com/Tencent-Hunyuan/Hunyuan3D-Omni), [HF](https://huggingface.co/tencent/Hunyuan3D-Omni)

**Hunyuan3D-Part (P3-SAM + X-Part) — Tencent**
- Input is a mesh, not an image: P3-SAM segments a whole mesh into parts + bounding boxes; X-Part generates complete parts; "The current release is a light version of X-Part", full version only in Hunyuan3D-Studio; authors recommend meshes from Hunyuan3D V2.5/V3.0 — [GitHub README](https://github.com/Tencent-Hunyuan/Hunyuan3D-Part)
- Repo last push 2025-12-05, custom licence; HF repo not gated, no licence tag in card metadata — [GitHub](https://github.com/Tencent-Hunyuan/Hunyuan3D-Part), [HF](https://huggingface.co/tencent/Hunyuan3D-Part)

**TripoSG / TripoSF / TripoSR — VAST / Tripo**
- TripoSG: code MIT (last push 2025-04-18), weights `VAST-AI/TripoSG` MIT, not gated; geometry only (shape synthesis); requires CUDA GPU with ≥8 GB VRAM — [GitHub](https://github.com/VAST-AI-Research/TripoSG), [HF](https://huggingface.co/VAST-AI/TripoSG)
- TripoSG pipeline auto-downloads RMBG-1.4 for background removal — [GitHub](https://github.com/VAST-AI-Research/TripoSG)
- TripoSF: code MIT (last push 2025-04-07), weights MIT, not gated — [GitHub](https://github.com/VAST-AI-Research/TripoSF), [HF](https://huggingface.co/VAST-AI/TripoSF)
- TripoSR: code MIT (last push 2026-06-04), weights `stabilityai/TripoSR` MIT, not gated (2024 model, fast but lowest fidelity) — [GitHub](https://github.com/VAST-AI-Research/TripoSR), [HF](https://huggingface.co/stabilityai/TripoSR)

**InstantMesh — Tencent ARC**: code Apache-2.0 (last push 2025-01-03), weights Apache-2.0, not gated — [GitHub](https://github.com/TencentARC/InstantMesh), [HF](https://huggingface.co/TencentARC/InstantMesh)

**Unique3D**: code MIT (last push 2025-07-17); a weights mirror `Luffuly/unique3d-mvimage-diffuser` is tagged MIT, not gated — [GitHub](https://github.com/AiuniAI/Unique3D), [HF](https://huggingface.co/Luffuly/unique3d-mvimage-diffuser)

**Era3D**: code AGPL-3.0 (last push 2024-12-09); weights `pengHTYX/MacLab-Era3D-512-6view` tagged Apache-2.0, not gated — [GitHub](https://github.com/pengHTYX/Era3D), [HF](https://huggingface.co/pengHTYX/MacLab-Era3D-512-6view)

**CraftsMan3D**: repo is now `HKUST-SAIL/CraftsMan3D`, GitHub reports no licence detected, last push 2025-06-26; weights `craftsman3d/craftsman` tagged `creativeml-openrail-m`, not gated; geometry only — [GitHub](https://github.com/HKUST-SAIL/CraftsMan3D), [HF](https://huggingface.co/craftsman3d/craftsman)

**Direct3D-S2 — DreamTech**: code MIT (last push 2025-09-26), weights `wushuang98/Direct3D-S2` MIT, not gated; 512 resolution needs ≥10 GB VRAM, 1024 around 24 GB; geometry only — [GitHub](https://github.com/DreamTechAI/Direct3D-S2), [HF](https://huggingface.co/wushuang98/Direct3D-S2)

**Direct3D-V3 — DreamTech (NEW, 2026-11-19; v1.1 2026-12-11)**
- Latent-free diffusion on raw SDF voxels; SIGGRAPH Asia 2026 (ACM TOG); inference code + models released 2026-11-19; stages 512/1024/1536; GLB out, default 4M faces (100k–5M adjustable); geometry only ("White clay"/"Normal" views) — texture model and training code are unreleased TODO items; image encoder is DINOv3; default CLI also pulls Qwen-Image-2.1-Turbo (Qwen Research License, non-commercial) and VecShape coarse-mesh generator — [GitHub README](https://github.com/DreamTechAI/Direct3D-V3)
- Code MIT, last push 2026-12-11; weights `wushuang98/Direct3D-V3-1.1`, `wushuang98/Direct3D-V3`, `wushuang98/VecShape` all tagged MIT and not gated — [GitHub](https://github.com/DreamTechAI/Direct3D-V3), [HF](https://huggingface.co/wushuang98/Direct3D-V3-1.1)
- Authors' own paper says Hunyuan3D 2.1 "usually captures the coarse object shape ... but it tends to miss or smooth out fine structures" (hair, ornaments) — [arXiv 2611.26511](https://arxiv.org/pdf/2611.26511) (self-reported comparison)

**Step1X-3D — StepFun**: code Apache-2.0 (last push 2025-09-08), weights Apache-2.0, not gated; geometry + texture models, training code released — [GitHub](https://github.com/stepfun-ai/Step1X-3D), [HF](https://huggingface.co/stepfun-ai/Step1X-3D)

**Hi3DGen — Stable-X**: repo now named `Stable-X/Stable3DGen`, MIT, last push 2025-07-02; weights `Stable-X/trellis-normal-v0-1` MIT, not gated (TRELLIS v1 backbone, normal-bridged geometry; geometry only) — [GitHub](https://github.com/Stable-X/Stable3DGen), [HF](https://huggingface.co/Stable-X/trellis-normal-v0-1)
- A "Hi3D v1.0" (2026-10-23) geometry refiner (reference image + coarse mesh → refined geometry, no textures, Sparc3D-based) is reported under a custom "Hi3D Open License Agreement" — [Cinevva timeline](https://app.cinevva.com/guides/ai-3d-model-generation-timeline-2026) (secondary; I could not open the HF repo — `Stable-X/Hi3D` returned 401)

**Stable Fast 3D / SPAR3D (Stable Point Aware 3D) — Stability AI**
- Both HF repos are gated (`gated=auto`), licence `stabilityai-ai-community`; code repos last pushed 2025-01-22 and 2025-05-05 — [HF SF3D](https://huggingface.co/stabilityai/stable-fast-3d), [HF SPAR3D](https://huggingface.co/stabilityai/stable-point-aware-3d), [GitHub SF3D](https://github.com/Stability-AI/stable-fast-3d), [GitHub SPAR3D](https://github.com/Stability-AI/stable-point-aware-3d)
- SF3D outputs UV-unwrapped meshes with material properties in ~0.3–0.5 s — [Stability announcement](https://stability.ai/news/introducing-stable-fast-3d)

**MIDI-3D — VAST**: code Apache-2.0 (last push 2026-11-28), weights Apache-2.0, not gated; it is a single-image-to-multi-instance *scene* generator, not a character model — [GitHub](https://github.com/VAST-AI-Research/MIDI-3D), [HF](https://huggingface.co/VAST-AI/MIDI-3D)

**Part-aware generation**
- PartCrafter: code MIT (last push 2026-04-16), weights MIT, not gated; image → multiple separate part meshes; setup downloads RMBG-1.4 — [GitHub](https://github.com/wgsxm/PartCrafter), [HF](https://huggingface.co/wgsxm/PartCrafter)
- PartPacker (NVIDIA): weights licence `nvidia-non-commercial-license`, not gated; code repo custom licence, last push 2025-06-26 — [HF](https://huggingface.co/nvidia/PartPacker), [GitHub](https://github.com/NVlabs/PartPacker)
- HoloPart (VAST): code MIT (last push 2025-04-11), weights MIT, not gated; takes an existing mesh + segmentation and completes each part — [GitHub](https://github.com/VAST-AI-Research/HoloPart), [HF](https://huggingface.co/VAST-AI/HoloPart)
- OmniPart: code MIT (last push 2025-11-06), weights `omnipart/OmniPart` tagged MIT, not gated — [GitHub](https://github.com/HKU-MMLab/OmniPart), [HF](https://huggingface.co/omnipart/OmniPart)

**MV-Adapter (multi-view generation / texturing)**: code Apache-2.0 (last push 2025-06-26), weights Apache-2.0, not gated; ComfyUI nodes `huanngzh/ComfyUI-MVAdapter` (Apache-2.0, last push 2025-06-26) — [GitHub](https://github.com/huanngzh/MV-Adapter), [HF](https://huggingface.co/huanngzh/mv-adapter), [ComfyUI nodes](https://github.com/huanngzh/ComfyUI-MVAdapter)

**Anime-specific models found while searching (relevant because they output A-pose / separable parts)**
- StdGEN (CVPR 2025): single anime image in any pose → A-pose image → decomposed (body / clothes / hair) 3D character; code Apache-2.0 (last push 2026-04-17), HF repo tagged Apache-2.0 and not gated, BUT the README disclaimer describes the checkpoints as "for research purposes only"; trained on VRoid data that cannot be redistributed "due to policy restrictions"; full-body input works best; hair refinement depends on a hair mask and needs manual `--outside_ratio` tuning; has `--low_vram` flag — [GitHub](https://github.com/hyz317/StdGEN), [HF](https://huggingface.co/hyz317/StdGEN), [paper](https://arxiv.org/abs/2411.05738)
- CharacterGen: canonicalises any pose to A-pose, trained on anime characters from VRoid Hub; code Apache-2.0 (last push 2025-04-11), weights Apache-2.0, not gated — [GitHub](https://github.com/zjp-shadow/CharacterGen), [HF](https://huggingface.co/zjpshadow/CharacterGen), [paper](https://arxiv.org/abs/2402.17214)
- StdGEN++ paper exists (Jan 2026) — [arXiv 2601.07660](https://arxiv.org/html/2601.07660v1); release status of its code/weights not verified.

**Other 2025–2026 items**
- UltraShape 1.0 (geometry refiner, Dec 2025): code custom licence, last push 2026-01-06; weights `infinith/UltraShape` tagged Apache-2.0, not gated — [GitHub](https://github.com/PKU-YuanGroup/UltraShape-1.0), [HF](https://huggingface.co/infinith/UltraShape)
- SAM 3D Objects (Meta, 2025-11-19): HF repo gated (`gated=manual`), custom SAM licence — [HF](https://huggingface.co/facebook/sam-3d-objects), [GitHub](https://github.com/facebookresearch/sam-3d-objects)
- BLIP-3D (Dec 2026 preprint, "fully open recipe and data"; authors claim it beats TRELLIS.2 and Hunyuan3D 2.1) — [arXiv 2612.04855](https://arxiv.org/pdf/2612.04855); no public repo located (`Salesforce/BLIP-3D` returned 404).
- AssetGen (May 2026 preprint): says TRELLIS.2 is less robust on complex inputs, citing distorted fingers and garbled lettering — [arXiv 2605.26137](https://arxiv.org/pdf/2605.26137); open-source status not confirmed.

### Inferences
- For the user's purpose there are effectively three candidate pipelines: (a) TRELLIS.2 / Pixal3D family, (b) Hunyuan3D 2.1 (shape + paint), (c) older multi-view-diffusion pipelines (Unique3D, InstantMesh, Era3D, CharacterGen/StdGEN). Everything newer and better from Tencent (2.5, 3.x, PolyGen, full X-Part) is hosted-only and therefore out of scope for a free-local-only workflow.
- None of the general models emits a rig-ready, part-separated, low-poly character. All emit one fused, dense (hundreds of thousands to millions of triangles) mesh that needs decimation/retopology; separable hair/clothes only come from StdGEN (research-only weights) or from running a part model (PartCrafter/OmniPart, or mesh-input HoloPart/Hunyuan3D-Part) afterwards.
- Pixal3D's multi-view checkpoint (Sep 2026) is the only currently maintained, MIT-tagged route for feeding a front/side/back turnaround into a TRELLIS.2-class generator.

### Gaps
- Polygon counts for most models are not documented by the authors; only TRELLIS.2 (decimation target example 1M), Direct3D-V3 (default 4M) and third-party Hunyuan 2.1 numbers (~6M raw) were found.
- I did not read the README of TripoSF, InstantMesh, Unique3D, Era3D, CraftsMan3D, Step1X-3D, Hi3DGen, HoloPart, OmniPart or MIDI in full this session; their VRAM figures and precise input/output formats are therefore not recorded here (only licence/gating/date were verified). A secondary guide cites ~27–29 GB for Step1X-3D both stages, unverified.
- Whether Hunyuan3D-PolyGen, 2.5 or 3.x will ever be opened: no primary statement found; only the absence of repos was verified.
- StdGEN++ and BLIP-3D code/weights availability not verified.

## Key Question 2: Licences — which allow commercial/game use of outputs, which are research-only or region-restricted

### Takeaway
Cleanly permissive on both code and weights (MIT or Apache-2.0, ungated): TRELLIS v1, TripoSG, TripoSF, TripoSR, InstantMesh, Step1X-3D, Direct3D-S2, Direct3D-V3, Hi3DGen/Stable3DGen, PartCrafter, HoloPart, OmniPart, MIDI, MV-Adapter, CharacterGen. TRELLIS.2 and Pixal3D are MIT themselves but carry a DINOv3-licensed encoder. Hunyuan3D (all open variants) is a custom community licence excluding the EU, UK and South Korea; Stability models are gated with a US$1M revenue cap; PartPacker is non-commercial; StdGEN weights are declared research-only in the README despite an Apache tag.

### Cited Findings
- Hunyuan3D 2.1 licence title: "TENCENT HUNYUAN 3D 2.1 COMMUNITY LICENSE AGREEMENT"; Territory = "the worldwide territory, excluding the territory of the European Union, United Kingdom and South Korea"; "Any such use outside the Territory is unlicensed and unauthorized under this Agreement"; licensees with "greater than 1 million monthly active users in the preceding calendar month" must request a licence which Tencent "may grant ... in its sole discretion"; outputs may not be used to train other (non-Hunyuan) models; "Tencent claims no rights in Outputs You generate"; "You and Your users are solely responsible for Outputs and their subsequent uses"; acceptable-use policy bans military use, impersonation, etc.; the LICENSE file is directly downloadable (not gated) — [HF LICENSE](https://huggingface.co/tencent/Hunyuan3D-2.1/blob/main/LICENSE)
- Hunyuan3D 2.0 has the equivalent "TENCENT HUNYUAN 3D 2.0 COMMUNITY LICENSE AGREEMENT" with the same EU/UK exclusion and 1M MAU clause — [Wind River licence archive](https://open.windriver.com/info/uni-license-list/licenses/tencent-hunyuan-3d-2.0-cla.html), [HF LICENSE](https://huggingface.co/tencent/Hunyuan3D-2/blob/main/LICENSE)
- One blogger's reading of the 2.1 licence adds that it "requires published outputs to be marked as machine-generated" — [ai-muninn blog](https://ai-muninn.com/en/blog/hunyuan3d-image-to-3d-rtx5090) (secondary; I did not locate this clause in the text I retrieved)
- Hunyuan3D-Omni: HF licence tag `tencent-hunyuan-community`; a third-party wiki says its licence also excludes EU/UK/South Korea — [HF](https://huggingface.co/tencent/Hunyuan3D-Omni), [DeepWiki](https://deepwiki.com/Tencent-Hunyuan/Hunyuan3D-Omni/6.1-licensing-and-legal) (secondary)
- Hunyuan3D-Part ships under a "Tencent Hunyuan 3D-Part Community License Agreement" — [HF](https://huggingface.co/tencent/Hunyuan3D-Part)
- Stability AI Community License (SF3D, SPAR3D): free for non-commercial use and for commercial use by individuals/organisations up to US$1M annual revenue; above that an Enterprise licence is required; HF pages require agreeing to the licence and sharing contact info — [Stability SF3D announcement](https://stability.ai/news/introducing-stable-fast-3d), [HF SPAR3D](https://huggingface.co/stabilityai/stable-point-aware-3d), [Stability licence page](https://stability.ai/license)
- PartPacker weights: NVIDIA Non-Commercial License — [HF](https://huggingface.co/nvidia/PartPacker)
- StdGEN: README disclaimer says checkpoints are "for research purposes only" (HF tag says apache-2.0 — conflict) — [GitHub](https://github.com/hyz317/StdGEN); contradicted by tag on [HF](https://huggingface.co/hyz317/StdGEN)
- TRELLIS.2 upstream code depends on nvdiffrast and nvdiffrec, which are under NVIDIA's non-commercial Source Code License; ComfyUI's native integration removed those dependencies and Comfy states the integration is free to use "including commercially" — [Comfy blog](https://blog.comfy.org/p/trellis2-and-pixal3d-are-now-native)
- DINOv3 License (dated 2025-08-14): grants a "non-exclusive, worldwide, non-transferable and royalty-free limited license" to use, reproduce, distribute and modify; redistribution must include the agreement and "prominently display 'Built with DINOv3'"; prohibits ITAR activities, military/warfare, nuclear, espionage, weapons uses; user owns own derivative works; Meta claims no ownership of outputs — [Meta DINOv3 License](https://ai.meta.com/resources/models-and-libraries/dinov3-license/)
- A third-party pipeline classifies Pixal3D and TRELLIS.2 output as "commercial-clear" on its reading that the DINOv3 licence permits commercial use with no revenue limit — [AssetFurnace README](https://github.com/Bingeljell/image-to-3dlab) (third-party interpretation, not legal advice)
- Era3D code is AGPL-3.0 (weights tagged Apache-2.0) — [GitHub](https://github.com/pengHTYX/Era3D), [HF](https://huggingface.co/pengHTYX/MacLab-Era3D-512-6view)
- CraftsMan3D weights are `creativeml-openrail-m`; GitHub repo shows no detected licence — [HF](https://huggingface.co/craftsman3d/craftsman), [GitHub](https://github.com/HKUST-SAIL/CraftsMan3D)
- Direct3D-V3's default CLI/demo uses Qwen-Image-2.1-Turbo under the Qwen Research License (non-commercial research/evaluation only) — [GitHub README](https://github.com/DreamTechAI/Direct3D-V3)
- An academic survey note: "Hunyuan3D 2.0 carries regional usage restrictions (e.g., EU and Korea), and TripoSG relies on restrictively licensed dependencies, whereas TRELLIS is distributed under the permissive MIT License" — [arXiv 2606.12994](https://arxiv.org/pdf/2606.12994)

### Inferences
- Lowest licence risk for a publicly released game: TRELLIS v1 (MIT + DINOv2 Apache), TripoSG/TripoSF (MIT, but swap out RMBG-1.4), Step1X-3D and InstantMesh (Apache-2.0), Direct3D-S2 (MIT), PartCrafter/OmniPart/HoloPart (MIT), MV-Adapter and CharacterGen (Apache-2.0). These have neither field-of-use limits on outputs nor territorial carve-outs in the licence tags verified here.
- Hunyuan3D 2.x: Tencent claims no rights in outputs and commercial use is allowed below 1M MAU, but the licence is only granted inside the Territory. Whether shipping a game containing Hunyuan-generated meshes to EU/UK/Korean players counts as "use of Output outside the Territory" is ambiguous in the text retrieved; for a globally distributed game this is an unresolved legal risk and should be treated as "not clearly allowed".
- TRELLIS.2/Pixal3D outputs: MIT for the generator, and the DINOv3 licence text retrieved contains no non-commercial clause or claim on outputs, so output use in a game looks permitted; the remaining issue is the user's own rule about gated terms (see next question), not a commercial-use ban.
- Stability (gated, revenue cap), PartPacker (NC), StdGEN weights (research-only statement), SAM 3D Objects (gated, custom) are out under the user's constraints.

### Gaps
- I did not read the full LICENSE files of Hunyuan3D-Omni and Hunyuan3D-Part; territory exclusions for those rest on a third-party wiki and on the licence family name.
- No legal source was found on whether redistribution of *outputs* into excluded territories violates the Tencent licence.
- Licence terms of zero123++ weights (dependency of InstantMesh; `sudo-ai/zero123plus-v1.2` has no licence tag on HF) and of the SD-based backbones in Unique3D/Era3D were not verified.
- Exact text of the Hi3D Open License Agreement not retrieved.

## Key Question 3: Gated dependencies (DINOv3, SAM 3, FLUX.1-dev, RMBG-2.0, etc.)

### Takeaway
TRELLIS.2, Pixal3D and Direct3D-V3 all condition on DINOv3, whose official Hugging Face repo is manually gated; TRELLIS.2 and Pixal3D upstream configs additionally point to BRIA RMBG-2.0 (gated, non-commercial). ComfyUI's native integration sidesteps the click-through by shipping DINOv3 weights inside ungated Comfy-Org repos and using BiRefNet (MIT) for matting — but the DINOv3 licence terms still attach to that file. TRELLIS v1, Hunyuan3D 2.x, TripoSG and the older models do not need DINOv3.

### Cited Findings
- `facebook/dinov3-vitl16-pretrain-lvd1689m`: `gated=manual`, licence `dinov3-license` — [HF](https://huggingface.co/facebook/dinov3-vitl16-pretrain-lvd1689m)
- TRELLIS.2 `pipeline.json`: `image_cond_model` = `DinoV3FeatureExtractor` with `facebook/dinov3-vitl16-pretrain-lvd1689m`; `rembg_model` = `BiRefNet` with `briaai/RMBG-2.0`; it also loads `microsoft/TRELLIS-image-large/ckpts/ss_dec_conv3d_16l8_fp16` — [pipeline.json](https://huggingface.co/microsoft/TRELLIS.2-4B/raw/main/pipeline.json)
- Pixal3D `pipeline.json` has the same two entries (DINOv3 ViT-L/16 and `briaai/RMBG-2.0`) — [pipeline.json](https://huggingface.co/TencentARC/Pixal3D/raw/main/pipeline.json)
- `briaai/RMBG-2.0`: `gated=auto`, licence `bria-rmbg-2.0`; described as non-commercial CC BY-NC 4.0 on a TRELLIS.2 repackage card — [HF RMBG-2.0](https://huggingface.co/briaai/RMBG-2.0), [moonbox-dev/trellis2](https://huggingface.co/moonbox-dev/trellis2)
- `briaai/RMBG-1.4` (used by TripoSG and PartCrafter setup): not gated, but custom licence `bria-rmbg-1.4` — [HF](https://huggingface.co/briaai/RMBG-1.4)
- Community wrapper `visualbruno/ComfyUI-Trellis2`: "You need to have access to facebook dinov3 models in order to use Trellis.2"; model cloned from the gated repo; background removal via `rembg` package — [GitHub](https://github.com/visualbruno/ComfyUI-Trellis2)
- ComfyUI native (core nodes since ComfyUI 0.34.0, blog 2026-08-31) uses `Comfy-Org/TRELLIS.2`, `Comfy-Org/Pixal3D`, `Comfy-Org/BiRefNet`, `Comfy-Org/MoGe` — [Comfy blog](https://blog.comfy.org/p/trellis2-and-pixal3d-are-now-native), [Comfy docs](https://docs.comfy.org/tutorials/3d/trellis2)
- `Comfy-Org/TRELLIS.2` is `gated=False`, tagged MIT, and contains `clip_vision/dino_v3_vit_l.safetensors` (1.21 GB) alongside `trellis_2_bf16.safetensors` (10.3 GB), `trellis_2_int8_convrot.safetensors` (5.25 GB) and two VAEs; `Comfy-Org/Pixal3D` is `gated=False`, tagged MIT, and contains `clip_vision/dino_v3_L_naf_fp32.safetensors`, `pixal3d_bf16` (11.0 GB), `pixal3d_int8_convrot` (5.58 GB) and multiview variants; the README carries no DINOv3 licence statement — [HF Comfy-Org/TRELLIS.2](https://huggingface.co/Comfy-Org/TRELLIS.2), [HF Comfy-Org/Pixal3D](https://huggingface.co/Comfy-Org/Pixal3D)
- `Comfy-Org/BiRefNet` and upstream `ZhengPeng7/BiRefNet` are MIT, not gated — [HF Comfy-Org/BiRefNet](https://huggingface.co/Comfy-Org/BiRefNet), [HF ZhengPeng7/BiRefNet](https://huggingface.co/ZhengPeng7/BiRefNet)
- AssetFurnace: "BRIA RMBG-2.0 is deliberately left unloaded in the TRELLIS pipeline"; BiRefNet-lite (MIT) used for Pixal3D; DINOv3 requires manual approval by Meta for its TRELLIS.2 Mac route, while its Pixal3D build bundles the encoder — [AssetFurnace README](https://github.com/Bingeljell/image-to-3dlab)
- TRELLIS v1 uses DINOv2 (`dinov2_vitl14_reg`); `facebook/dinov2-large` / `dinov2-giant` are Apache-2.0 and not gated — [TRELLIS pipeline.json](https://huggingface.co/microsoft/TRELLIS-image-large/raw/main/pipeline.json), [HF dinov2-large](https://huggingface.co/facebook/dinov2-large)
- Direct3D-V3 1.1 combines features from four DINOv3 layers (encoder set in `model_index.json`) — [GitHub README](https://github.com/DreamTechAI/Direct3D-V3)
- Other gated models checked for reference: `black-forest-labs/FLUX.1-dev` `gated=auto` (flux-1-dev-non-commercial-license); `facebook/sam3` `gated=manual`; `facebook/sam-3d-objects` `gated=manual`; `stabilityai/stable-fast-3d` and `stable-point-aware-3d` `gated=auto` — [FLUX.1-dev](https://huggingface.co/black-forest-labs/FLUX.1-dev), [sam3](https://huggingface.co/facebook/sam3), [sam-3d-objects](https://huggingface.co/facebook/sam-3d-objects), [SF3D](https://huggingface.co/stabilityai/stable-fast-3d)
- Hunyuan3D 2.1 README lists DINOv2 only in acknowledgements; install needs Real-ESRGAN x4plus weights and compiled custom rasterizer — [GitHub README](https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1)
- StdGEN downloads the ViT-H SAM (v1) checkpoint from Meta's public host (not gated) — [GitHub](https://github.com/hyz317/StdGEN)

### Inferences
- Under a strict "no gated-terms acceptance" rule: upstream TRELLIS.2, upstream Pixal3D, community ComfyUI-Trellis2 wrapper and Direct3D-V3 all require the gated DINOv3 repo → blocked in their stock form. Upstream also wants RMBG-2.0 (gated + NC) but that is trivially replaceable with BiRefNet (MIT).
- The ComfyUI-native route technically needs no click-through (DINOv3 weights are in ungated Comfy-Org repos), but the file is still Meta's DINOv3 under the DINOv3 License (redistribution is allowed by that licence provided the agreement is passed on and "Built with DINOv3" displayed; the Comfy-Org README passes on no such notice). This is a judgement call the user must make explicitly — it should be reported to the user rather than silently treated as "ungated". Same applies to the AssetFurnace Pixal3D bundle.
- Fully gate-free and DINOv3-free stacks: TRELLIS v1 (DINOv2), Hunyuan3D 2.0/2.1 (licence issue instead), TripoSG/TripoSF, Step1X-3D, Direct3D-S2, InstantMesh, Unique3D, CharacterGen, PartCrafter/OmniPart/HoloPart, MV-Adapter (SDXL base is ungated).
- None of the surveyed image-to-3D models was found to depend on FLUX.1-dev or SAM 3 for its core pipeline.

### Gaps
- Not verified which image encoder Direct3D-S2, Step1X-3D, TripoSG, OmniPart, PartCrafter and Hi3DGen load (most 2025 models use DINOv2 or CLIP, but I did not read each config). Step1X-3D's texture stage and some pipelines may optionally use FLUX for text-to-image — unverified.
- Whether Comfy-Org has Meta's permission to host DINOv3 ungated, or relies on the licence's redistribution grant, is not stated anywhere I found.
- Exact licence text of BRIA RMBG-1.4 not retrieved this session (tag is a custom BRIA licence; treat as non-commercial until checked).

## Key Question 4: Actual quality on anime characters and known failure modes

### Takeaway
I found almost no first-hand, anime-specific user evidence; what exists points to (1) Pixal3D keeping flat saturated colours best, (2) TRELLIS.2 giving the sharpest geometry but "severe colour drift" on flat/vector-style illustrations, and (3) Hunyuan3D 2.1 giving smoother, more stable, watertight shapes that lose fine structure such as hair and ornaments. Fingers, thin parts, unseen back sides and redrawn turnaround views are the recurring failure modes across all of them.

### Cited Findings
- TRELLIS.2's material model "can produce severe colour drift" on flat or vector-style illustrations; photographs or softly lit 3D-style references are recommended; Pixal3D "keeps flat, saturated colours in a single pass, where TRELLIS.2 often needs a separate repaint"; painting from front + back keeps the back of a character (e.g. a hood) that a single view loses; the project calls Pixal3D the "best results we have" and TRELLIS.2 "highest fidelity" — [AssetFurnace README, v0.7.0 2026-12-03](https://github.com/Bingeljell/image-to-3dlab) (project's own experience, not anime-specific)
- RTX 5090 character-head comparison (cartoon mouse, plus fox/dragon/gecko): TRELLIS.2 gave pronounced eyelid and muzzle contours with visible surface variation; Pixal3D single-image gave fine facial construction; Pixal3D four-view gave broader, planar facial forms; Hunyuan 2.1 gave smoother cheeks and softer fine contours; some extra detail was "fur-like relief or surface noise" — [Giant Aperture, 2026-10-29](https://giantaperture.com/lab/characters/image-to-3d-models/)
- Same source: a front view can look plausible while side/back is wrong (sculpted smile, tail entering trunk); AI-generated turnaround views can redraw the character (fox and dragon drifted from the original drawing); cropping each view independently broke Pixal3D's multi-view checkpoint — shared framing and correct FOV matter; simplification can change silhouette and attachments — [Giant Aperture](https://giantaperture.com/lab/characters/image-to-3d-models/)
- Clothed-human study: Hunyuan3D-2.1 produces watertight surfaces and preserves front-view lighting (i.e. bakes input lighting), while o-voxel models (TRELLIS.2, Pixal3D) capture sharper creases and garment folds — [Proteus paper, arXiv 2611.40830](https://arxiv.org/pdf/2611.40830)
- Hunyuan3D 2.1 "tends to miss or smooth out fine structures" such as hair and ornaments — [Direct3D-V3 paper](https://arxiv.org/pdf/2611.26511) (competitor's paper)
- TRELLIS.2 failures on complex inputs include distorted fingers and garbled lettering — [AssetGen paper](https://arxiv.org/pdf/2605.26137) (competitor's paper)
- Comfy's own assessment: TRELLIS.2 textures "are not perfect" and closed-source generators (Hunyuan 3D hosted, Tripo, Rodin) "still produce better results" — [Comfy blog](https://blog.comfy.org/p/trellis2-and-pixal3d-are-now-native)
- Hunyuan3D 2.1 on RTX 5090: flat-footed characters often grew an extra floor slab; smooth featureless subjects could collapse (a white robot shrank to a lump); thin details (long spear, plumed helmet, layered armour) survived on a guard figure; hidden sides get invented content — [ai-muninn blog](https://ai-muninn.com/en/blog/hunyuan3d-image-to-3d-rtx5090)
- Generic Hunyuan3D ComfyUI guidance: thin parts (antennas, fingers) and transparent objects are the hardest and need hand fixing; busy backgrounds become slabs of geometry; raise octree resolution or use multi-view input for lost thin parts; lumpy surface often means CFG too high — [freakyjolly guide](https://freakyjolly.com/comfyui-hunyuan3d-guide/)
- A Korean video comparing Hunyuan3D 2.1 vs TRELLIS.2 vs Pixal3D on one orc character (untextured, seed 42) concluded Hunyuan3D 2.1 was closest to the original 3D — [YouTube](https://www.youtube.com/watch?v=iGUbbWlMbeo) (only the search snippet was read, not the video)
- Scenario's guide says Trellis 2 suits complex topologies and stylized characters — [Scenario help](https://help.scenario.com/en/articles/comparing-generative-3d-models/) (vendor)
- Pose handling: general models reproduce whatever pose is in the image; only CharacterGen and StdGEN canonicalise an arbitrary-pose anime image to A-pose, and both were trained on VRoid-derived anime data — [CharacterGen paper](https://arxiv.org/abs/2402.17214), [StdGEN paper](https://arxiv.org/abs/2411.05738)
- StdGEN limitations: half-body inputs "may lead to suboptimal results"; background residue "can significantly impact the results"; public demo is a coarse preview — [GitHub](https://github.com/hyz317/StdGEN), [project page](https://stdgen.github.io)

### Inferences
- For a finished anime illustration with cel shading, expect: geometry from TRELLIS.2/Pixal3D sharper than Hunyuan 2.1, but TRELLIS.2 texture likely to drift on flat colours; Pixal3D (pixel-aligned, optionally front+back or multi-view) is the most promising of the open models for preserving the drawn face. This is inferred from non-anime tests and one project's notes, not from a controlled anime benchmark.
- Because all general models bake whatever shading is in the input and fuse hair, face and clothes into one surface, anime faces (which rely on drawn eyes and flat normals) will need texture repaint/projection of the original art and manual cleanup of fingers and hair tips regardless of the model chosen.
- Feeding an A-pose (or T-pose) standing illustration with arms away from the body and fingers spread is the practical mitigation for fused hands/arms, since no ungated commercial-safe general model canonicalises pose; a properly framed real turnaround (same camera/FOV, no per-view cropping) for Pixal3D-MV or Hunyuan3D-2mv reduces invented backs, but AI-generated turnarounds risk redrawing the character.

### Gaps
- No Reddit threads (r/StableDiffusion, r/comfyui) with first-hand anime-character results could be retrieved; searches returned only vendor/aggregator pages. Claims about "melted faces" or "fused hair" specifically on anime inputs are therefore NOT evidenced here beyond the generic findings above.
- No side-by-side anime test of TRELLIS v1, TripoSG, Step1X-3D, Unique3D, InstantMesh, CharacterGen against the 2026 models was found.
- No evidence found on eye/face texture quality for anime inputs in Hunyuan3D-Paint 2.1 versus TRELLIS.2/Pixal3D texture stages.

## Key Question 5: ComfyUI support and realistic VRAM/time on a 32 GB GPU (RTX 5090) and on laptops

### Takeaway
TRELLIS.2 and Pixal3D are native ComfyUI core nodes since ComfyUI 0.34.0 (Aug 2026) with int8 (~5.3–5.6 GB) and bf16 (~10–11 GB) checkpoints, and are also covered by an actively maintained Windows-tested community wrapper; Hunyuan3D 2.x has community wrappers (kijai, visualbruno). On an RTX 5090, measured times are roughly 30 s for TRELLIS.2 and 50 s shape + 45–55 s paint for Hunyuan3D 2.1; all fit in 32 GB if shape and paint are not held in memory together carelessly (Hunyuan both-stages figure is ~29 GB).

### Cited Findings
- "Trellis.2 and Pixal3D are now native" in ComfyUI 0.34.0; adds UV unwrap node, bakes normal and AO maps, and mesh nodes (Remesh, Decimate, Smooth Normals, Fill Holes, Merge, Paint, Render) — [Comfy blog 2026-08-31](https://blog.comfy.org/p/trellis2-and-pixal3d-are-now-native)
- Native workflow stages: BiRefNet matting → sparse structure → shape refine/upsample to 1536 → PBR texture voxels (base colour, metallic, roughness) → DC remesh, QEM decimation, UV unwrap, bake; output saved under `ComfyUI/output/3d/`; a boolean switch selects TRELLIS.2 vs Pixal3D; docs give no VRAM or timing figures — [Comfy docs](https://docs.comfy.org/tutorials/3d/trellis2)
- Checkpoint sizes: `trellis_2_int8_convrot` 5.25 GB, `trellis_2_bf16` 10.3 GB; `pixal3d_int8_convrot` 5.58 GB, `pixal3d_bf16` 11.0 GB, plus multiview variants of the same sizes — [HF Comfy-Org/TRELLIS.2](https://huggingface.co/Comfy-Org/TRELLIS.2), [HF Comfy-Org/Pixal3D](https://huggingface.co/Comfy-Org/Pixal3D)
- `visualbruno/ComfyUI-Trellis2` (MIT, last push 2026-12-16): tested on Windows 11, Python 3.11, Torch 2.7.0+cu128 with prebuilt Windows wheels; multi-view generator nodes; mesh texturing/refiner nodes; remesh incl. quad; fill-holes nodes; FP8 models (2026-02-26); Pixal3D (2026-05-13) and Pixal3D MultiView (2026-09-07) support, requires `natten`; needs gated DINOv3 access; 99 open issues — [GitHub](https://github.com/visualbruno/ComfyUI-Trellis2)
- `PozzettiAndrea/ComfyUI-TRELLIS2` (MIT, last push 2026-08-24) is another wrapper — [GitHub](https://github.com/PozzettiAndrea/ComfyUI-TRELLIS2)
- Hunyuan3D: `kijai/ComfyUI-Hunyuan3DWrapper` (last push 2026-03-16) and `visualbruno/ComfyUI-Hunyuan3d-2-1` (last push 2026-12-16; listed in Tencent's README contribution list); a 2026 guide says native ComfyUI Hunyuan3D is geometry-only and the Kijai wrapper is needed for texture — [kijai wrapper](https://github.com/kijai/ComfyUI-Hunyuan3DWrapper), [visualbruno wrapper](https://github.com/visualbruno/ComfyUI-Hunyuan3d-2-1), [trify3d guide](https://trify3d.com/blog/how-to-use-hunyuan-3d-comfyui) (vendor blog)
- `PozzettiAndrea/ComfyUI-Hunyuan3D-Part` wraps Hunyuan3D-Part (last push 2026-08-24) — [GitHub](https://github.com/PozzettiAndrea/ComfyUI-Hunyuan3D-Part)
- `MrForExample/ComfyUI-3D-Pack` (MIT, last push 2025-12-29) bundles older models (InstantMesh, Unique3D, Era3D, CharacterGen, TripoSR, etc.) — [GitHub](https://github.com/MrForExample/ComfyUI-3D-Pack)
- `if-ai/ComfyUI-IF_Trellis` for TRELLIS v1 (MIT, last push 2025-03-09) — [GitHub](https://github.com/if-ai/ComfyUI-IF_Trellis)
- RTX 5090 timings: TRELLIS.2 31.7 s to raw + processed exports; Hunyuan 2.1 shape 49.4 s warm — [Giant Aperture](https://giantaperture.com/lab/characters/image-to-3d-models/); Hunyuan 2.1 full run 209 s incl. loads, peaks ~9.5 GiB (shape) and ~20.4 GiB (paint) — [ai-muninn blog](https://ai-muninn.com/en/blog/hunyuan3d-image-to-3d-rtx5090)
- RTX 4090 (rented) Pixal3D ~3 min; M5 MacBook 32 GB: Pixal3D ~6 min, Hunyuan3D ~9 min, TRELLIS.2 15–35 min — [AssetFurnace README](https://github.com/Bingeljell/image-to-3dlab)
- Official minimums: TRELLIS.2 ≥24 GB (Linux only tested) — [GitHub](https://github.com/microsoft/TRELLIS.2); Hunyuan3D 2.1 10/21/29 GB — [GitHub](https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1); TripoSG ≥8 GB — [GitHub](https://github.com/VAST-AI-Research/TripoSG); Direct3D-S2 ≥10 GB at 512, ~24 GB at 1024 — [GitHub](https://github.com/DreamTechAI/Direct3D-S2); Direct3D-V3 gives no minimum, OOM mitigated by lowering `max_tokens` (default 180,000) — [GitHub](https://github.com/DreamTechAI/Direct3D-V3)
- RTX 50-series caveat: upstream Hunyuan3D 2.1 pins PyTorch 2.5.1+cu124, which does not support 50-series; needs newer torch + rebuilt extensions — [ai-muninn blog](https://ai-muninn.com/en/blog/hunyuan3d-image-to-3d-rtx5090)

### Inferences
- An RTX 5090 32 GB comfortably runs TRELLIS.2/Pixal3D at 1536 (bf16 weights ~10–11 GB plus VAEs/encoder) and Hunyuan3D 2.1 shape+paint run sequentially; expected wall-clock is on the order of 0.5–4 minutes per asset. The 5090 timings come from two independent bloggers and are consistent with each other.
- Laptop feasibility: only the int8 (~5 GB) Comfy checkpoints, Hunyuan shape-only (~10 GB), TripoSG (≥8 GB) and Direct3D-S2 at 512 (≥10 GB) have any realistic chance on a 8–16 GB laptop GPU; no measured laptop-GPU numbers were found, so this is unverified.
- For a Windows user, the ComfyUI-native route avoids compiling CUDA extensions and avoids nvdiffrast's non-commercial licence, which the upstream Linux-only repos do not.

### Gaps
- No published VRAM measurement for TRELLIS.2 or Pixal3D in native ComfyUI (bf16 vs int8, 1024 vs 1536), and no laptop-class GPU reports, were found.
- ComfyUI node availability for Direct3D-V3, Step1X-3D, OmniPart, PartCrafter, HoloPart and StdGEN was not checked.
- Timing for Pixal3D multi-view on a 5090 not found.
