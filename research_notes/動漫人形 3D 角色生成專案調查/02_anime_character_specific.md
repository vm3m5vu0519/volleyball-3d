# Anime-style 3D humanoid character generation: dedicated research and open-source projects (state as of 2026-12-17)

Reading notes for the report writer:
- Every bullet under "Cited Findings" was read from the linked page in this session (2026-12-17). Where the page was silent, I say "not stated".
- Anything I know only from memory and did not re-verify is placed under "Gaps" and labelled "from memory, unverified". Do not present those as confirmed.
- User constraints applied throughout: free tools only, no gated models (SAM 3, DINOv3), outputs must be usable and redistributable in a publicly released game.

## Key Question 1: Anime-specific image/text to 3D character projects (CharacterGen, StdGEN/StdGEN++, PAniC-3D, NOVA-3D, AniGS, LHM, PSHuman, DrawingSpinUp, 2026 releases, image-to-VRM)

### Takeaway
Only two openly downloadable, anime-specific, full-body image-to-3D systems were confirmed with code and weights: CharacterGen (A-pose single mesh) and StdGEN (A-pose with separated body / clothes / hair). Both are trained on VRoid Hub characters, and StdGEN's README says its checkpoints are research-only even though its Hugging Face tag says Apache-2.0. The 2026 follow-ups (StdGEN++, Anime-Ready, DreamCharacter-1) had no confirmed code or weight release, and the one practical "illustration to VRM" kit found (Charakuru, Oct 2026) depends on the paid Tripo service.

### Cited Findings

**CharacterGen (SIGGRAPH 2024; Tsinghua / VAST)**
- Code licence is Apache-2.0; input is a single image; outputs are 2D multi-view images and then a 3D character; weights are on Hugging Face at zjpshadow/CharacterGen in `2D_Stage` and `3D_Stage` folders; the README states no VRAM requirement and no licence for the weights — [GitHub zjp-shadow/CharacterGen](https://github.com/zjp-shadow/CharacterGen)
- The Hugging Face model page for the weights is tagged apache-2.0 (per search result summary; I did not open the model card itself) — [HF zjpshadow/CharacterGen](https://huggingface.co/zjpshadow/CharacterGen)
- Training data "Anime3D" is 13,746 characters collected from VRoid Hub — [arXiv 2402.17214](https://arxiv.org/abs/2402.17214)
- README: "we cannot redistribute the raw data of VRM format 3D character"; users are sent to PAniC-3D to get the VRoid dataset. The repo builds on Tune-A-Video and TripoSR — [GitHub zjp-shadow/CharacterGen](https://github.com/zjp-shadow/CharacterGen)
- A 2026 review describes CharacterGen as using pose canonicalization so the mesh comes out in a standard pose needed for rigging — [arXiv 2603.28365](https://arxiv.org/pdf/2603.28365)

**StdGEN (CVPR 2025; Tencent AI Lab / Tsinghua / Beihang)**
- Generates 3D characters "with separated semantic components such as the body, clothes, and hair" from a single image; core is a semantic-aware large reconstruction model (S-LRM) — [arXiv 2411.05738](https://arxiv.org/abs/2411.05738)
- Code licence: Apache-2.0. Pipeline stages: reference image → A-pose image → multi-view → S-LRM reconstruction → multi-layer refinement; decomposed output is the default, `--no_decompose` is available. Release log: inference code, dataset lists and checkpoints on 2025-03-04; Gradio demo on 2025-03-17. No VRAM figure, only "with model offloading to save VRAM (may be slower)". Install targets CUDA 11.8 / Python 3.9 — [GitHub hyz317/StdGEN](https://github.com/hyz317/StdGEN)
- README disclaimer: "Our released checkpoints are also for research purposes only." — [GitHub hyz317/StdGEN](https://github.com/hyz317/StdGEN); contradicted by the Hugging Face model card, which is tagged "License: apache-2.0", is not gated, and has no research-only text — [HF hyz317/StdGEN](https://huggingface.co/hyz317/StdGEN)
- Dataset Anime3D++: "Due to policy restrictions, we are unable to redistribute the raw VRM format 3D character data"; only a Blender render script and train/test lists are provided. Extra requirements: ViT-H SAM checkpoint (original SAM, separate download), Blender with VRM Add-on — [GitHub hyz317/StdGEN](https://github.com/hyz317/StdGEN)

**StdGEN++ (arXiv 2601.07660, January 2026)**
- New versus StdGEN: dual-branch S-LRM with two LoRA adapters (global body, facial detail); extraction grid 256×256×384 versus 100×100×150; hole-filling regularisation for thin structures; video-diffusion texture decomposition that splits the face into eyebrow/lash, skin and iris layers; accepts text, arbitrary-pose image or A-pose image — [arXiv 2601.07660](https://arxiv.org/html/2601.07660v1)
- Outputs: semantically separated meshes (body, clothing, hair) plus editable facial texture layers. Training data Anime3D-EX: about 14k VRoid Hub models cleaned to 10,811 — [arXiv 2601.07660](https://arxiv.org/html/2601.07660v1)
- Stated weaknesses: refinement "can be counterproductive for thin structures" and "relies on a valid initial topology". No code or weights URL in the first 100k characters of the paper (final ~4k characters not read) — [arXiv 2601.07660](https://arxiv.org/html/2601.07660v1)
- The StdGEN GitHub README does not mention StdGEN++ — [GitHub hyz317/StdGEN](https://github.com/hyz317/StdGEN)

**Anime-Ready (ICLR 2026)**
- "Anime-Ready: Controllable 3D Anime Character Generation with Body-Aligned Component-Wise Garment Modeling" (Jiachen Qian, Hongye Yang et al.); builds an Anime-SMPL body template for animatability and generates garments component-wise — [ICLR 2026 poster](https://iclr.cc/virtual/2026/poster/10010948)
- A paper-notes listing gives its code status as "TBD"; no GitHub repo was found — [papernotes ICLR2026](https://en.papernotes.org/ICLR2026/3d_vision/anime-ready_controllable_3d_anime_character_generation_with_body-aligned_compone/)

**DreamCharacter-1 (arXiv 2607.07817, July 2026; ByteDance Intelligent Creation)**
- Single reference image → fully textured character mesh, canonicalised to T-pose; supports downstream "automatic mesh rigging, and weight-based skinning"; built by post-training Seed3D 1.0, not TRELLIS or Hunyuan3D; test set is PAniC-3D-based. Paper gives only a project page (dreamcharacter-x.github.io) and no code/weights statement. Stated limits: SDF gives watertight meshes so open surfaces and thin details are hard; inference is slow — [arXiv 2607.07817](https://arxiv.org/html/2607.07817v1)
- Overlapping layers (outer clothing over body) are split into two disjoint meshes textured separately (search-result summary of the same paper) — [arXiv 2607.07817](https://arxiv.org/html/2607.07817v1)

**PAniC-3D (CVPR 2023)**
- Head-only: "reconstruct stylized 3D character heads directly from illustrated (p)ortraits of (ani)me (c)haracters", using a volumetric radiance field; mesh extraction (marching cubes) only appears in the talking-head demo. Weights are distributed as `panic_data_models_merged.zip` from a Google Drive folder. The VRoid dataset is in a separate repo (ShuhongChen/vroid-dataset). No licence file or licence entry is shown for the code, and no terms are stated for the dataset — [GitHub shuhongchen/panic3d-anime-reconstruction](https://github.com/shuhongchen/panic3d-anime-reconstruction)

**NOVA-3D (2024)**
- Paper says "Codes and datasets are available at https://github.com/NOVA-3D-Anime-Character-Synthesis/NOVA-3D" — [arXiv 2405.12505](https://arxiv.org/pdf/2405.12505); that GitHub URL returned HTTP 404 on 2026-12-17 — [GitHub NOVA-3D](https://github.com/NOVA-3D-Anime-Character-Synthesis/NOVA-3D). The project page still exists — [NOVA-3D project page](https://nova-3d-anime-character-synthesis.github.io/NOVA-3D/)

**DrawingSpinUp (SIGGRAPH Asia 2024)**
- Input: a 512×512 character drawing plus mask. Output: textured `.obj`, rigged `rest_pose.fbx`, retargeted animation `.fbx`. Rigging is via Mixamo (online service) or rokoko-studio-live-blender. "We need to train a model for each sample". Sample data is from the Amateur Drawings Dataset (children's-style drawings, not anime illustration). No licence shown on the repo page — [GitHub LordLiang/DrawingSpinUp](https://github.com/LordLiang/DrawingSpinUp)

**Realistic-human methods sometimes proposed for toon use (AniGS, LHM, PSHuman)**
- AniGS: Apache-2.0 badge, but the README still says "We are working on releasing the code..." with unchecked items; its own news (2025-03-14) points to LHM as "more stable and faster than AniGS" — [GitHub aigc3d/AniGS](https://github.com/aigc3d/AniGS)
- LHM: repo LICENSE is Apache-2.0; an issue reports the model card saying CC BY-NC 4.0 while HF/ModelScope say Apache-2.0; a maintainer replied the weights are Apache-2.0 but that LHM is built on SMPL-X and FLAME, whose parameters have their own non-commercial terms — [GitHub aigc3d/LHM issue #175](https://github.com/aigc3d/LHM/issues/175)
- PSHuman: code licence is MIT (Fudan University, 2024) — [PSHuman LICENSE](https://github.com/pengHTYX/PSHuman/blob/main/LICENSE.txt)

**Image-to-VRM kits (2026)**
- Charakuru (きゃらくる) by Nano, published 2026-10-06, sponsored by Tripo: one full-body illustration → VRM, with an AI coding agent driving Tripo and Blender. Requires Node.js 22+, a Chromium browser, Codex with image generation and browser control, a Tripo account, Blender 5.2, VRM Add-on for Blender, Blender MCP. "外部サービスのアカウントや料金は利用者自身の負担" — [Mogura VR](https://www.moguravr.com/charakuru-ai-character-modeling-kit/)
- Charakuru licence (source-available, not open source): free for personal or work use unless "annual revenue or total funding raised is JPY 100 million or more"; "The models you make are yours to use" including selling; kit itself may not be redistributed or built into another product. "Tripo credits are used to generate the 3D models". Seven steps: source → 8 images (head and body, four directions each) → Tripo meshes for head and body separately → proportions/UV/texture assembly → rigging with swaying parts → expressions (smile, anger, sadness, surprise, blink, wink, A/I/U/E/O) → test. Exports VRM 1.0, about 100,000 polygons, quad-based via Tripo Smart Mesh. Badge shows version 2.0.0 — [GitHub nanocle/Charakuru](https://github.com/nanocle/Charakuru)
- Conflict: the Mogura VR article (launch time) says "表情や視線の動きには対応していません" — [Mogura VR](https://www.moguravr.com/charakuru-ai-character-modeling-kit/); the current GitHub README lists an expressions step — [GitHub nanocle/Charakuru](https://github.com/nanocle/Charakuru). Most likely added between launch and v2.0.0.
- Research rigging for anime-style assets: DRiVE generates 3D Gaussians plus skeleton (including hair and clothes) and skinning from one image; UniRig compares automation level and time across rigging methods — [arXiv 2411.17423](https://arxiv.org/html/2411.17423v1), [arXiv 2504.12451](https://arxiv.org/html/2504.12451)

**2026 anime-specific TRELLIS / Hunyuan3D finetunes**
- A search for anime finetunes or LoRAs of TRELLIS.2 or Hunyuan3D found none. What exists is a generic TRELLIS.2 LoRA fine-tuning pipeline (demo trained on 188 footwear objects); TRELLIS.2-4B is MIT, but its DINOv3 image encoder "is gated under Meta's license and isn't redistributed" — [GitHub suvadityamuk/trellis2-finetuning](https://github.com/suvadityamuk/trellis2-finetuning), [HF blog](https://huggingface.co/blog/3d-lora-finetuning)

### Inferences
- StdGEN is the closest open match to "separated body / clothes / hair in A-pose", but the README's research-only sentence about the checkpoints makes it unsafe for a released game regardless of the Apache-2.0 tag on Hugging Face. When two statements from the same authors conflict, the stricter one should be assumed.
- CharacterGen has the cleanest stated licence position of the anime-specific generators (Apache-2.0 code, Apache-2.0 tag on weights, no research-only disclaimer found), but its output is a single fused mesh and its training data is VRoid Hub models whose individual terms were not cleared. That is a provenance risk, not a licence restriction on outputs.
- Neither CharacterGen nor StdGEN publishes VRAM numbers. Both are LRM-class models from 2024-25, so an RTX 5090 32GB is very likely sufficient; laptop suitability is unverified.
- Every confirmed anime-specific model here descends from the same VRoid Hub scrape (PAniC-3D's vroid-dataset → Anime3D → Anime3D++ → Anime3D-EX → AnimeHair). Outputs therefore tend to look like VRoid avatars.
- Charakuru is the only end-to-end VRM path found, but it fails the "free tools only" constraint because mesh generation consumes Tripo credits.
- TRELLIS.2 itself (and anything fine-tuned from it) conflicts with the user's no-gated-models rule because of DINOv3.

### Gaps
- VRoid Hub's own terms on machine-learning use were not found; the search only surfaced the content protection policy and per-model "conditions of use" pages, none mentioning AI training — [VRoid Hub Content Protection Policy](https://hub.vroid.com/en/content-protection-policy). The legal status of the VRoid-derived datasets is therefore unverified.
- Real output quality (face, hands, flat-shaded look) for CharacterGen and StdGEN: no community test reports were retrieved this session. From memory, unverified: both give soft, low-resolution faces and fused or blobby hands, and CharacterGen textures are blurry.
- Not researched this session, from memory and unverified: Pippo (Meta, realistic humans, multi-view diffusion, I recall a non-commercial licence); IDOL (realistic humans, SMPL-X based); Tailor3D (front/back image editing to 3D, generic objects and characters); Make-A-Character / Mach (Alibaba, text to realistic rigged human, I recall no full open weights); CharacterShot (4D character animation from one image, 2025); AnimeGamer (Tencent, anime game-state video generation, not 3D). A search for licences on CharacterShot, AnimeGamer, Make-A-Character and Tailor3D returned only unrelated Reallusion pages.
- HumanGaussian-style toon variants, 3DTopia, AnimeRun: not researched.
- StdGEN++ and Anime-Ready and DreamCharacter-1 release status after their papers: no repo found, but I did not open their project pages.
- NOVA-3D repo: 404 today; unknown whether it moved or was removed.
- Last-commit dates for CharacterGen, StdGEN, PAniC-3D could not be read from the fetched pages.

## Key Question 2: Anime hair generation (HairDeck, CHARM, DiffLocks, HAAR, Perm, TANGLED, hair-card tools)

### Takeaway
Two projects generate chunky anime hair cards rather than realistic strands: CHARM (SIGGRAPH Asia 2025) and HairDeck (released 2026-10-30, Apache-2.0, outputs spring-bone chains and VRM). HairDeck is the best fit on paper but requires the gated SAM 3 and DINOv3, which the user cannot use. DiffLocks and HAAR produce realistic strands and are non-commercial.

### Cited Findings
- HairDeck: "generates stylized hair cards and the spring-bone chains that animate them from a single image"; outputs `cards_seed0.json`, `chains_seed0.json`, `hair_seed0.glb` with per-card UVs, `avatar_seed0.vrm` and a head-turn preview video; "HairDeck code and checkpoints are licensed under Apache-2.0"; third-party components "retain their respective licences"; released 2026-10-30; runs on Linux and native Windows with NVIDIA CUDA, Python 3.12, PyTorch 2.8, CUDA 12.8; no VRAM figure; VRM workflow needs Blender 4.2 LTS — [GitHub hyz317/HairDeck wiki](https://github.com/hyz317/HairDeck/wiki)
- HairDeck gated dependencies: "SAM 3 and DINOv3 are gated: first accept their licences". Other credited dependencies: CHARM, Dora-VAE, BiRefNet, VRM Add-on for Blender. Training starts "from the CHARM dataset and the characters' VRM files" — [GitHub hyz317/HairDeck wiki](https://github.com/hyz317/HairDeck/wiki)
- CHARM: each hair card is a sequence of control points with five parameters (3D position, width, thickness), generated by an autoregressive transformer; main conditioning is a 10,000-point surface point cloud, with image conditioning (DINO features on hair sketches, SAM for isolation) only in the supplement. AnimeHair dataset: 37K hairstyles "derived from publicly available 3D character models on VRoid-Hub". Stated failures: repeated cards at one location, positional jumps, coverage gaps, bias to feminine styles — [arXiv 2509.21114](https://arxiv.org/html/2509.21114v1)
- CHARM project page links code at github.com/hyz317/CHARM and a model at huggingface.co/hyz317/CHARM; no dataset link and no licence stated on the page — [CHARM project page](https://hyzcluster.github.io/charm)
- DiffLocks (CVPR 2025, MPI / Meshcapade): single image → realistic 3D strands; licence limits use to non-commercial research, education or artistic work; commercial use via Meshcapade — [DiffLocks licence](https://difflocks.is.tue.mpg.de/license.html)
- HAAR: text → realistic strand-based hair; "this code and model are available for scientific research purposes" — [GitHub Vanessik/HAAR](https://github.com/Vanessik/HAAR)
- TANGLED (ShanghaiTech / Deemos): image → 3D hair strands in arbitrary styles including braids and locs, conditioned on lineart features — [arXiv 2502.06392](https://arxiv.org/html/2502.06392v1)

### Inferences
- For anime hair as separate, animatable geometry, the only two card-based generators both come from the same author group as StdGEN (GitHub user hyz317) and both inherit VRoid Hub data.
- HairDeck's own Apache-2.0 licence would allow game use, but the gated SAM 3 / DINOv3 dependency rules it out under the user's constraints unless someone has replaced those components. I found no evidence of such a fork.
- CHARM's main mode needs a 3D hair surface as input, so it is a "re-card an existing hair blob" tool more than an image-to-hair tool. It could in principle convert the hair mesh from StdGEN into cards.
- Strand methods (DiffLocks, HAAR, TANGLED) are the wrong representation for flat-shaded anime hair and are licence-blocked anyway.

### Gaps
- CHARM code and weight licences: not read (project page silent; repo and model card not opened).
- HairDeck paper (arXiv 2610.40599) could not be fetched (file too large), so training set size, VRAM, inference time and stated limitations are unverified.
- Perm (parametric hair model): not researched. From memory, unverified: realistic strands, non-commercial.
- TANGLED code release and licence: not confirmed.
- Blender hair-card add-ons and community "anime hair strip" tools: not researched this session.

## Key Question 3: Anime face handling on a 3D head

### Takeaway
No released tool was found that reliably produces a clean anime face on a generated 3D head. The evidence points to two workable directions: generate the head separately from the body (Charakuru), and treat the face as layered textures rather than geometry (StdGEN++ in research, See-through in 2D).

### Cited Findings
- StdGEN++ adds a face-specific LoRA branch and decomposes the facial texture into separate eyebrow/lash, skin and iris layers using video diffusion — [arXiv 2601.07660](https://arxiv.org/html/2601.07660v1)
- Charakuru generates head and body as separate Tripo meshes from separate four-direction image sets, and lets the user remake only the head; Mogura VR says the kit exists to fix Tripo's "顔の粗さ" (rough faces) — [GitHub nanocle/Charakuru](https://github.com/nanocle/Charakuru), [Mogura VR](https://www.moguravr.com/charakuru-ai-character-modeling-kit/)
- PAniC-3D reconstructs anime heads from a portrait as a radiance field, not a game-ready mesh — [GitHub shuhongchen/panic3d-anime-reconstruction](https://github.com/shuhongchen/panic3d-anime-reconstruction)
- See-through splits an anime illustration into up to 23 inpainted layers "including hair, face, eyes, clothing, accessories" — [GitHub shitagaki-lab/see-through](https://github.com/shitagaki-lab/see-through)

### Inferences
- Generic image-to-3D models bake eyes and brows into noisy geometry and texture. The projects that address this either raise face resolution with a dedicated branch (StdGEN++) or give the head its own generation pass (Charakuru). The second is reproducible with any free image-to-3D model.
- See-through's separated eye / brow / face / hair layers are a plausible free source for VRoid-style layered face textures projected onto a base head, including the brows-over-hair see-through effect. I found no project that automates this projection; it would be custom work.

### Gaps
- No source found for an automated "project illustration onto a VRoid-like base head" tool.
- AniPortrait3D and toon head datasets: not researched.
- StdGEN++ face-layer code is unreleased as far as found, so its quality cannot be tested.

## Key Question 4: 2D decomposition and turnaround helpers (See-through, Qwen-Image-Layered, LayerDiffuse, MV-Adapter, turnaround LoRAs)

### Takeaway
The 2D helper layer is the most open part of the stack: See-through (Apache-2.0 code, 8-16 GB VRAM), Qwen-Image-Layered (Apache-2.0), MV-Adapter (Apache-2.0 code, works with Animagine XL 3.1) and Qwen-Image-Edit turnaround LoRAs (Apache-2.0) are all downloadable without gating. The trap is Qwen-Image 2.1, whose weights are under a research licence.

### Cited Findings
- See-through: "decomposes a single image into fully inpainted, semantically distinct layers with inferred drawing orders"; exports a layered `.psd` plus depth maps and masks; code Apache-2.0; weights on Hugging Face (`layerdifforg/seethroughv0.0.2_layerdiff3d`, SDXL-based; `24yearsold/seethroughv0.0.1_marigold`; `24yearsold/l2d_sam_iter2`) with no licence stated on the repo page; VRAM "approximately 12-16 GB ... at 1280 resolution", about 10 GB with group offload, about 8 GB with NF4; no gated access mentioned; latest changelog 2026-04-14 (V3 training scripts) — [GitHub shitagaki-lab/see-through](https://github.com/shitagaki-lab/see-through)
- See-through paper — [arXiv 2602.03749](https://arxiv.org/abs/2602.03749); CGWORLD reports the release as Apache-2.0 open source, plus an Apache-2.0 WebUI fork and MIT downstream tools — [CGWORLD](https://cgworld.jp/flashnews/01-202604-See-through.html); ComfyUI wrapper by jtydhr88 is MIT — [comfy.icu](https://comfy.icu/extension/jtydhr88__ComfyUI-See-through)
- Qwen-Image-Layered: official model card licence is Apache 2.0 — [HF Qwen/Qwen-Image-Layered](https://huggingface.co/Qwen/Qwen-Image-Layered)
- Qwen-Image-2.1 weights are under a Qwen Research License Agreement that requires a separate licence for commercial use — [runtimewire](https://runtimewire.com/article/alibaba-qwen-image-2-1-transparent-editing-research-license)
- Qwen-Image 2.1 Multiple-Angles LoRA (v2 on 2026-10-07): 36 camera poses (12 azimuths × 4 elevations); the LoRA is Apache-2.0 but its base model is under the Qwen research licence; trained on Dome-Objaverse objects, not anime — [ComfyUI Wiki](https://comfyui-wiki.com/en/news/2026-10-07-qwen-image-2-1-multiple-angles-lora)
- Character turnaround sheet LoRA for Qwen-Image-Edit-2511: Apache-2.0, not gated, outputs one composited sheet (recommended 2600×1080 or 3000×1080); author reports "output characters are always narrower than they should be", fixed by stretching about 20% horizontally — [HF tarn59/character_turnaround_sheet_qwen_edit_2511](https://huggingface.co/tarn59/character_turnaround_sheet_qwen_edit_2511)
- MV-Adapter (ICCV 2025): code Apache-2.0; plug-in adapter for SDXL / SD2.1 giving text- or image-to-multiview and geometry-guided texture generation; documented example with `cagliostrolab/animagine-xl-3.1`; image-to-multiview "requires about 14G GPU memory"; last listed update 2025-06-26; weight licence not stated on the page — [GitHub huanngzh/MV-Adapter](https://github.com/huanngzh/MV-Adapter)
- A separate anime layer-decomposition paper exists ("Workflow-Aware Structured Layer Decomposition") — [arXiv 2603.14925](https://arxiv.org/abs/2603.14925)

### Inferences
- All of these fit an RTX 5090 32GB. See-through's 8 GB mode and MV-Adapter's 14 GB figure put them within reach of a higher-end laptop GPU, but not a low-VRAM one.
- For turnarounds usable in a commercial game, Qwen-Image-Edit-2511-based LoRAs are safer than Qwen-Image 2.1-based ones, assuming Qwen-Image-Edit-2511 itself is Apache-2.0 (base licence not re-verified this session).
- MV-Adapter's geometry-guided texturing with an anime SDXL checkpoint is a candidate for re-texturing a generated mesh in flat anime style. The licence of the chosen anime checkpoint (Animagine etc.) then becomes the binding term.

### Gaps
- See-through weight licences on the three Hugging Face model cards: not opened.
- LayerDiffuse licence: not found in search. From memory, unverified: code Apache-2.0, weights OpenRAIL-M family.
- Kontext turnaround LoRAs: not researched. From memory, unverified: FLUX.1 Kontext [dev] is under a non-commercial licence and is gated on Hugging Face, so it likely fails both user constraints.
- Animagine XL licence, Qwen-Image-Edit-2511 base licence, MV-Adapter weight licence: not verified.
- Licences of the Civitai-hosted turnaround LoRAs: not read.

## Key Question 5: Which licences permit using outputs in a publicly released game?

### Takeaway
Confirmed permissive on what I could read: CharacterGen, See-through (code), Qwen-Image-Layered, MV-Adapter (code), the tarn59 turnaround LoRA, HairDeck, PSHuman (code). Confirmed blocked or risky: StdGEN checkpoints (README research-only), DiffLocks, HAAR, anything on Qwen-Image 2.1, and SMPL-X/FLAME-based methods such as LHM. HairDeck and TRELLIS.2-based routes are permissive but need gated models.

### Cited Findings

| Project | Code licence | Weights licence | Gated dependency | Game-use verdict | Source |
|---|---|---|---|---|---|
| CharacterGen | Apache-2.0 | Apache-2.0 tag on HF (search summary) | none stated | Permitted by licence; VRoid training-data provenance unresolved | [GitHub](https://github.com/zjp-shadow/CharacterGen), [HF](https://huggingface.co/zjpshadow/CharacterGen) |
| StdGEN | Apache-2.0 | HF tag Apache-2.0, README "for research purposes only" | original SAM ViT-H (not gated per README) | Treat as research-only | [GitHub](https://github.com/hyz317/StdGEN), [HF](https://huggingface.co/hyz317/StdGEN) |
| StdGEN++ / Anime-Ready / DreamCharacter-1 | none released found | none released found | n/a | Not usable | [arXiv 2601.07660](https://arxiv.org/html/2601.07660v1), [papernotes](https://en.papernotes.org/ICLR2026/3d_vision/anime-ready_controllable_3d_anime_character_generation_with_body-aligned_compone/), [arXiv 2607.07817](https://arxiv.org/html/2607.07817v1) |
| PAniC-3D | no licence shown | no licence shown (Google Drive zip) | none stated | No licence granted, so not safe | [GitHub](https://github.com/shuhongchen/panic3d-anime-reconstruction) |
| DrawingSpinUp | no licence shown | no licence shown | Mixamo service | No licence granted, so not safe | [GitHub](https://github.com/LordLiang/DrawingSpinUp) |
| LHM | Apache-2.0 | maintainer says Apache-2.0 | SMPL-X / FLAME non-commercial | Blocked by SMPL-X / FLAME | [issue #175](https://github.com/aigc3d/LHM/issues/175) |
| PSHuman | MIT | not found | not found | Code fine; weights unverified; realistic humans | [LICENSE](https://github.com/pengHTYX/PSHuman/blob/main/LICENSE.txt) |
| Charakuru | source-available, revenue cap JPY 100M | n/a (uses Tripo) | paid Tripo credits, Codex | Outputs "yours to use" incl. games; fails free-tools rule | [GitHub](https://github.com/nanocle/Charakuru) |
| HairDeck | Apache-2.0 | Apache-2.0 | SAM 3 and DINOv3 gated | Permitted, but unusable under no-gated rule | [wiki](https://github.com/hyz317/HairDeck/wiki) |
| DiffLocks | non-commercial | non-commercial | n/a | Blocked | [licence](https://difflocks.is.tue.mpg.de/license.html) |
| HAAR | scientific research only | same | n/a | Blocked | [GitHub](https://github.com/Vanessik/HAAR) |
| See-through | Apache-2.0 | not stated on repo page | none mentioned | Likely fine; confirm weight cards | [GitHub](https://github.com/shitagaki-lab/see-through) |
| Qwen-Image-Layered | Apache-2.0 | Apache-2.0 | none | Permitted | [HF](https://huggingface.co/Qwen/Qwen-Image-Layered) |
| Qwen-Image 2.1 + Multiple-Angles LoRA | LoRA Apache-2.0 | base under Qwen Research License | none | Blocked without a commercial licence | [ComfyUI Wiki](https://comfyui-wiki.com/en/news/2026-10-07-qwen-image-2-1-multiple-angles-lora), [runtimewire](https://runtimewire.com/article/alibaba-qwen-image-2-1-transparent-editing-research-license) |
| tarn59 turnaround LoRA (Qwen-Image-Edit-2511) | Apache-2.0 | Apache-2.0 | none | Permitted, subject to base-model licence | [HF](https://huggingface.co/tarn59/character_turnaround_sheet_qwen_edit_2511) |
| MV-Adapter | Apache-2.0 | not stated | none | Code fine; depends on chosen SDXL checkpoint | [GitHub](https://github.com/huanngzh/MV-Adapter) |
| TRELLIS.2-4B (generic, for finetunes) | MIT | MIT | DINOv3 gated | Permitted, but unusable under no-gated rule | [GitHub](https://github.com/suvadityamuk/trellis2-finetuning) |

### Inferences
- Under all three user constraints together (free, ungated, game-redistributable), the only anime-specific 3D generator that survives is CharacterGen, and it does not output separated parts.
- No confirmed project delivers "separated body / clothes / hair + rig-ready + commercially clean + ungated" as of 2026-12-17. A workable route would have to be assembled from permissive pieces: turnaround generation (Qwen-Image-Edit LoRA or MV-Adapter with an anime SDXL checkpoint), 2D layer separation (See-through or Qwen-Image-Layered) to generate body, clothes and hair as separate images, a permissive ungated generic image-to-3D model per part (covered by other researchers), then Blender plus the VRM add-on for rigging.
- A repository with no licence file (PAniC-3D, DrawingSpinUp) grants no rights by default; "no restriction text" is not permission.

### Gaps
- Whether model outputs are legally affected by VRoid Hub training data is an open legal question; no authoritative source found.
- Weight licences not confirmed for: See-through, MV-Adapter, PSHuman, CHARM.
- The StdGEN README-versus-HF-tag conflict was not resolved; no issue thread or author statement was found clarifying it.
