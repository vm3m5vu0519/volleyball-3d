# Automatic rigging, skinning, retopology and VRM conversion for AI-generated anime humanoids (state as of 2026-12-17)

Reading notes for the report writer:
- "Verified" below means I read it on a page during this research session (December 2026). Items marked UNVERIFIED come from secondary snippets or from my own background knowledge and were not confirmed on a primary page.
- I could not open several primary licence pages (Adobe Mixamo FAQ on helpx returned HTTP 403; GitHub LICENSE files for RigAnything, Puppeteer, Anymate, MeshAnything V2, DeepMesh were not read). These are listed under Gaps and should not be reported as settled.
- I found no independent community test (Reddit, YouTube, GitHub issue) that measures shoulder/armpit/hip deformation of any of these tools on anime AI-generated meshes under athletic poses. The only hands-on comparison found used one non-anime mesh and walk/run/wave motions.

## 1. Tool-by-tool survey of auto-rigging and skinning options

### Takeaway
The only options that are simultaneously free, ungated, locally runnable and permissively licensed are the open models from VAST (UniRig, and its 2026 successor SkinTokens/TokenRig, both reported MIT and both trained partly on VRoid anime data) and Make-It-Animatable (MIT code); classic Blender Rigify is also free. Every hosted service has a blocking problem for this user: Tripo free tier is labelled non-commercial, DeepMotion free tier is non-commercial, Cascadeur free tier cannot export FBX, Meshy free tier forces CC BY 4.0 attribution and restricts downloads, and Mixamo forbids distributing raw rigged files.

### Cited Findings

**UniRig (VAST-AI-Research / Tsinghua, SIGGRAPH 2025)**
- Released: skeleton prediction, skinning prediction and training code; one checkpoint trained on Articulation-XL2.0. The full checkpoints trained on Rig-XL/VRoid that reproduce the paper's main results are listed as not yet released. — [UniRig README](https://raw.githubusercontent.com/VAST-AI-Research/UniRig/main/README.md)
- Inputs for skeleton prediction: .obj, .fbx, .glb, .vrm. Outputs: skeleton and skin as FBX; a merge script combines them with the original model into a rigged .glb. VRM import/export is supported through an optional Blender add-on modified from VRM-Addon-for-Blender. — [UniRig README](https://raw.githubusercontent.com/VAST-AI-Research/UniRig/main/README.md)
- Hardware: CUDA GPU with at least 8 GB VRAM for inference; Python 3.11, PyTorch 2.3.1+, spconv, torch_scatter/torch_cluster, flash_attn (README says flash_attn installation often fails). OS support is not stated. — [UniRig README](https://raw.githubusercontent.com/VAST-AI-Research/UniRig/main/README.md)
- Stated limitation: skinning quality drops when the predicted skeleton is wrong (e.g. missing tail/wing bones); refine the skeleton first. Bone-attribute prediction (stiffness for physics-based secondary motion, i.e. the data needed for spring bones) is "coming soon", not released. Input pose requirements are not stated. — [UniRig README](https://raw.githubusercontent.com/VAST-AI-Research/UniRig/main/README.md)
- Licence: the README page text I read does not state a licence. Hugging Face mirrors describe it as "MIT License, following the original UniRig license" and "MIT code + MIT weights, trained on Articulation-XL2.0 / CC-BY-4.0". Weights are at huggingface.co/VAST-AI/UniRig. Secondary sources only; LICENSE file not read. — [WebSearch summary of HF mirrors](https://huggingface.co/VAST-AI/UniRig), [ONNX mirror](https://huggingface.co/fernandotonon/QtMeshEditor-unirig-onnx)
- The paper claims support for "detailed anime characters" and uses a VRoid dataset; its own comparison lists UniRig as fully automatic at about 5 s, versus AccuRig semi-automatic about 1 min and Meshy semi-automatic 1-2 min, and claims 215% rigging-accuracy and 194% motion-accuracy improvements. These are self-reported by the authors. — [UniRig paper](https://arxiv.org/html/2504.12451)
- Community notes: a ComfyUI workflow guide says "fingers remain the trickiest part"; a ComfyUI node page for UniRig skinning says thin features such as fingers "get smeared into its neighbour" and suggests raising voxel grid size. — [Apatero guide](https://apatero.com/blog/comfyui-unirig-automatic-skeleton-rigging-guide-2025), [comfy.icu node page](https://comfy.icu/node/CCTechUniRigApplySkinning)

**SkinTokens / TokenRig (VAST, 2026 — successor to UniRig; the main "new in 2026" item found)**
- What it is: an FSQ-CVAE that compresses skinning weights into discrete tokens, plus TokenRig, an autoregressive Transformer (Qwen3-0.6B architecture, GRPO-refined) that generates skeleton and skin tokens from a mesh in one sequence. Paper arXiv 2602.04805 (February 2026). — [SkinTokens model card](https://huggingface.co/VAST-AI/SkinTokens/blob/main/README.md)
- Licence: MIT on the official VAST-AI Hugging Face card; files are offered for direct download (no gating mentioned). Checkpoints about 1.6 GB; both checkpoints are required. — [SkinTokens model card](https://huggingface.co/VAST-AI/SkinTokens/blob/main/README.md)
- Hardware: NVIDIA GPU with at least 14 GB memory for inference. Input: mesh (.glb example); output .glb. — [SkinTokens model card](https://huggingface.co/VAST-AI/SkinTokens/blob/main/README.md)
- Training data: ArticulationXL 2.0 (70%), VRoid Hub (20%), ModelsResource (10%); processed training data not yet released. — [SkinTokens model card](https://huggingface.co/VAST-AI/SkinTokens/blob/main/README.md)
- Authors claim 98%-133% better skinning accuracy and 17%-22% better bone prediction than prior baselines (self-reported). Code repo: github.com/VAST-AI-Research/SkinTokens. — [UniRig README](https://raw.githubusercontent.com/VAST-AI-Research/UniRig/main/README.md), [SkinTokens model card](https://huggingface.co/VAST-AI/SkinTokens/blob/main/README.md)
- The model card showed the release commit as "8 months ago" when read on 2026-12-17 (so roughly April 2026). — [SkinTokens model card](https://huggingface.co/VAST-AI/SkinTokens/blob/main/README.md)

**Puppeteer (Seed3D / ByteDance-affiliated authors, NeurIPS 2025 spotlight)**
- Timeline: paper 2025-08-15; full dataset, inference code and checkpoints 2025-09-04; FBX export added 2025-09-10. Checkpoints on Hugging Face (Seed3D/Puppeteer), separate folders for skeleton, skinning, animation. — [Puppeteer README](https://raw.githubusercontent.com/Seed3D/Puppeteer/main/README.md)
- Input: mesh (e.g. .obj) plus optional video to drive animation. Output: rig files (skeleton + skinning weights), optional FBX via export.py (needs bpy 4.2.0). Environment: Python 3.10, PyTorch 2.1.1, CUDA 11.8, flash-attn, pytorch3d. VRAM not stated. — [Puppeteer README](https://raw.githubusercontent.com/Seed3D/Puppeteer/main/README.md)
- Licence: the README text I read does not state one. A Gitee mirror lists Apache-2.0 (secondary, unconfirmed). It builds on MagicArticulate, MeshAnything, RigNet, Michelangelo, PartField and others whose terms differ. — [Puppeteer README](https://raw.githubusercontent.com/Seed3D/Puppeteer/main/README.md), [Gitee mirror](https://gitee.com/monkeycc/Puppeteer)
- It is a general-object rigger (template-free), not a humanoid-template rigger; the paper positions itself against MagicArticulate's slow inference and limited generalization. — [Puppeteer paper](https://arxiv.org/html/2508.10898v1)

**MagicArticulate (Seed3D, CVPR 2025)**
- Hugging Face model card lists Apache-2.0. Skeleton-generation weights released 2025-04-16; an August 2025 update fixed a data-loader normalization bug. Needs a separate Michelangelo checkpoint. — [HF Seed3D/MagicArticulate](https://huggingface.co/Seed3D/MagicArticulate/tree/main), [MagicArticulate README](https://raw.githubusercontent.com/Seed3D/MagicArticulate/main/README.md)

**RigAnything (Adobe Research / UCSD, SIGGRAPH 2025 TOG)**
- Template-free autoregressive joint/topology generation plus skinning. Repo (Isabella98Liu/RigAnything) ships inference scripts; checkpoint on Hugging Face (Isabellaliu/RigAnything). Python 3.11, bpy, open3d, pymeshlab. .obj inputs are converted to .glb without textures; large meshes may exceed VRAM. — [RigAnything GitHub](https://github.com/Isabella98Liu/RigAnything), [Adobe Research page](https://research.adobe.com/publication/riganything-template-free-autoregressive-rigging-for-diverse-3d-assets)
- Licence: the repo links a LICENSE.md whose contents I did not see. Not confirmed; treat as possibly research-only until read (Adobe Research releases frequently carry non-commercial terms — that pattern is my background knowledge, UNVERIFIED for this repo). — [RigAnything GitHub](https://github.com/Isabella98Liu/RigAnything)

**Make-It-Animatable (MIA, CVPR 2025; v2 released later)**
- Humanoid-specific; the paper claims any 3D humanoid can be made animation-ready in under one second. — [paper](https://arxiv.org/html/2411.18197v2)
- GitHub repo lists MIT; the Hugging Face model card lists Apache-2.0. Licence for weights is not separately stated on the GitHub page. — [GitHub](https://github.com/jasongzy/Make-It-Animatable), [HF model card](https://huggingface.co/jasongzy/Make-It-Animatable)
- Trained on Mixamo-rigged data (the HF dataset jasongzy/Mixamo is gated — requires agreeing to share contact information) plus 3DBiCar/RaBit samples to generalise to unusual head-body ratios. — [GitHub](https://github.com/jasongzy/Make-It-Animatable), [HF dataset](https://huggingface.co/datasets/jasongzy/Mixamo)
- Has a pose-to-rest transform (ortho6d rotations + joint positions) — i.e. it is designed to handle inputs that are not in rest pose. v2 supports mesh inputs only. — [GitHub](https://github.com/jasongzy/Make-It-Animatable)
- A ComfyUI wrapper ("MIA AutoRig") documents that the input mesh should be complete, closed geometry and offers a no_fingers flag that merges finger weights into the hand bone. — [comfyai.run MIAAutoRig doc](https://comfyai.run/documentation/MIAAutoRig)

**Anymate (SIGGRAPH 2025)**
- Dataset (built on Objaverse-XL) plus baseline models; repo yfde/Anymate has a script to download pretrained checkpoints. Licence not shown in results. — [Anymate GitHub](https://github.com/yfde/Anymate), [paper](https://arxiv.org/html/2505.06227v2)

**HumanRig (CVPR 2025)**
- Paper and project page exist (dataset of humanoid rigs + rigging method). I found no confirmed public weights or licence. — [arXiv 2412.02317](https://arxiv.org/abs/2412.02317v1), [project page](https://c8241998.github.io/HumanRig)

**RigNet / TARig**
- TARig-1 repo states "This project is under LICENSE-GPLv3" and is implemented on top of zhan-xu/RigNet. — [TARig-1 GitHub](https://github.com/jingma-git/TARig-1)

**Hosted services**
- Hands-on comparison (StraySpark blog, 2026-05-14; one ~30K-tri single-material humanoid mesh, walk/run/wave tests in UE 5.7; one author, one mesh):
  - Tripo: fastest end-to-end (~3 min); "shoulder and chest weights are over-smoothed, causing visible mesh slumping during arm raises"; noisy jaw weights; biped only, no facial joints.
  - Meshy: hip/pelvis weighting inconsistent; hip pivots 5-15 cm off from hand-rigged placement, causing foot sliding; non-standard spine/clavicle names; handled varied uploaded topology better than others.
  - AccuRig: "cleanest pure-rigging output", tight weight painting, bone placement like a skilled rigger; expects A-pose mesh facing a specific direction; humanoids only; 0.01x scale issue on import.
  - Mixamo: free, not substantially updated since the late 2010s; assumes tight mesh conventions; Mixamo-specific bone names.
  - Cascadeur: not primarily an auto-rigger; its auto-rig is "OK but not great"; strength is physics-based posing.
  — [StraySpark showdown](https://www.strayspark.studio/blog/ai-auto-rigging-showdown-2026-tripo-meshy-cascadeur-mixamo)
- Tripo free plan: Tripo's own pages conflict. Pricing-page label is "Public Models · Non-Commercial Use" for Free (200 credits) and "Private Models · Commercial Use" for paid; one Tripo help page says Free-plan models "do not support commercial use"; another Tripo blog says the Free tier is CC BY 4.0 with commercial use allowed with attribution. — [Tripo help: commercial use](https://www.tripo3d.ai/help/privacy-policy/can-i-use-models-commercially), [Tripo blog](https://www.tripo3d.ai/blog/commercial-use-ai-3d-models), [Tripo blog on Meshy terms](https://www.tripo3d.ai/blog/meshy-capabilities-and-commercial-terms)
- Meshy free plan: outputs are CC BY 4.0 (commercial use allowed with credit to Meshy; sample credit "Model created with Meshy – CC BY 4.0 License"); 100 credits/month; downloads of models generated by Meshy 6 or Meshy 7 are not included in the Free plan; no-attribution private ownership requires a paid plan. — [Meshy help: commercial use](https://help.meshy.ai/en/articles/9992001-can-i-use-my-generated-assets-for-commercial-projects), [Meshy free plan](https://intercom.help/meshy/en/articles/15696428-what-is-included-on-the-free-plan), [Meshy pricing docs](https://docs.meshy.ai/pricing)
- Hunyuan3D: auto-rigging exists only in the hosted Hunyuan3D Studio / Tencent Cloud "HY 3D Global" product (launched September 2025, with motion templates for human models). Tencent Cloud's Free Credit page lists Auto Rigging at 10 credits/call with a 200-credit free allotment valid one year. I found no evidence that rigging weights are in the open-source Hunyuan3D-2 / 2.1 repos. — [Tencent announcement](https://www.tencent.com/en-us/articles/2202235.html), [Tencent Cloud free credit](https://intl.cloud.tencent.com/document/product/1284/75281), [Hunyuan3D Studio paper](https://arxiv.org/abs/2509.12815), [Hunyuan3D-2.1 README](https://raw.githubusercontent.com/Tencent-Hunyuan/Hunyuan3D-2.1/main/README.md)
- DeepMotion Animate 3D: Freemium plan is non-commercial; DeepMotion's FAQ says licensed animation requires a premium subscription. Third-party sites list about 60 credits or 60 s of animation per month on the free tier (figures conflict). It is primarily video-to-mocap, not a mesh rigger. — [DeepMotion FAQ](https://deepmotion.com/faq)
- Cascadeur: free plan exists but exports only the proprietary .casc format; FBX/DAE export starts at the Indie tier (revenue under $100k/year). Prices conflict across sources. — [Cascadeur plans](https://cascadeur.com/plans), [Cascadeur licensing FAQ](https://cascadeur.com/blog/general/cascadeurs-new-licensing-structure-comprehensive-faq)
- Anything World (Animate Anything): browser tool and Maya plugin that rigs uploaded models, account required; I could not confirm a current free tier. — [CG Channel 2023](https://www.cgchannel.com/2023/10/animate-anything-uses-ai-to-rig-your-3d-characters)
- Auto-Rig Pro: paid Blender add-on, Lite $25 / Full $50 on Superhive (Full includes FBX export and Remap); add-on licence listed as GPL; no free version. — [Superhive Auto-Rig Pro](https://superhivemarket.com/products/auto-rig-pro)
- AccuRig 2.0 (July 2025): free; lets you browse ActorCore motions, but Reallusion said ActorCore motions can only be used inside AccuRig. — [CG Channel 2025-07-17](https://www.cgchannel.com/2025/07/rig-and-animate-3d-characters-for-free-with-accurig-2-0/)

### Inferences
- For this user's constraints (free, no gated terms, redistributable outputs, local GPU), the shortlist is: SkinTokens/TokenRig (MIT, 14 GB VRAM), UniRig (MIT per mirrors, 8 GB VRAM), Make-It-Animatable (MIT/Apache, humanoid-specific with rest-pose correction), Rigify (bundled with Blender), and AccuRig (free desktop tool, Windows). Tripo, DeepMotion, Cascadeur free tiers and Auto-Rig Pro fail the "free + redistributable" test; Hunyuan and Meshy are possible only with caveats (credit cap; CC BY attribution and download limits).
- Make-It-Animatable is the only open model found whose design explicitly addresses non-rest-pose inputs and that targets a fixed humanoid (Mixamo-style) skeleton, which makes mapping to VRM humanoid bones mechanical. UniRig/SkinTokens are template-free: bone count and names vary per mesh, so a mapping step to VRM humanoid bones is needed and may fail if required bones are missing or extra.
- VRoid Hub data in UniRig/SkinTokens training suggests these models can emit hair/skirt-style chains on anime meshes, but the stiffness/physics attributes are not released, so spring-bone parameters would still be authored by hand or by script.
- No source tested deep squat / overhead-arm poses. The one hands-on test already saw shoulder slumping (Tripo) and hip-pivot errors (Meshy) on mild motions, so volleyball-grade deformation from any one-click rigger should be assumed unproven until tested on the user's own meshes.
- The Make-It-Animatable weights were trained on a gated Mixamo dataset and Mixamo's FAQ forbids ML training on Mixamo content (see section 5). Using the released MIT/Apache weights does not require the user to accept the gate, but the provenance is a legal grey area worth flagging.

### Gaps
- LICENSE files not read for: UniRig (official repo), Puppeteer, RigAnything, Anymate, HumanRig, RigNet. RigNet's code is, to my recollection, GPL-3 with a non-commercial note on trained weights — UNVERIFIED.
- No independent benchmark of UniRig, SkinTokens, MIA, Puppeteer on AI-generated fused anime meshes; no data on finger quality beyond "fingers are the trickiest part".
- How each open model behaves on fused single-mesh output (hair fused to back, arms fused to torso, skirt fused to legs) is undocumented in the sources I read; only MIA's wrapper states a closed-mesh expectation.
- "SkinningNet-style" methods: no usable public release found in this session (not searched specifically).
- Tripo and Meshy rigging credit costs on the free tier, and whether rigging a model changes its licence, were not found. Tripo's actual Terms of Service were not opened.
- Anything World current pricing/free tier; DeepMotion exact free credits; Cascadeur current prices — sources conflict or are missing.
- Mixamo auto-rigger behaviour on fused anime meshes in 2026 and whether Adobe still maintains it: only the blog statement "not substantially updated since the late 2010s".
- Other 2026 releases: I searched for additional 2026 auto-rig models and found only SkinTokens; arXiv 2605.13129 (May 2026) appeared in results but I did not open it and cannot say what it is.

## 2. Best deformation for anime characters: AI auto-rig on the generated mesh, or fit the generated look onto an existing well-rigged base body?

### Takeaway
I found no source that directly compares the two approaches on anime characters; the available evidence (auto-riggers already mis-weight shoulders and misplace hip pivots on easy motions, while production pipelines such as Reallusion's and V-Sekai's wrap or transfer onto a pre-weighted base) points to base-body weight transfer as the lower-risk route for large athletic motions, with AI auto-rig as the fast route for anything that only needs mild motion.

### Cited Findings
- Auto-rig failure modes observed on a single-mesh humanoid: Tripo shoulder/chest weights over-smoothed with visible slumping on arm raise; Meshy hip pivots 5-15 cm off causing foot sliding. — [StraySpark showdown, 2026-05-14](https://www.strayspark.studio/blog/ai-auto-rigging-showdown-2026-tripo-meshy-cascadeur-mixamo)
- UniRig's own README: skinning quality depends on skeleton accuracy and manual skeleton refinement is recommended before skinning. — [UniRig README](https://raw.githubusercontent.com/VAST-AI-Research/UniRig/main/README.md)
- Wrap-to-base workflow in practice: a Reallusion forum answer describes wrapping an AI-generated mesh onto the rigged CC base in ZBrush with ZWrap — align landmarks, then wrap, focusing on unarmoured areas such as face and torso. — [Reallusion forum](https://discussions.reallusion.com/t/how-to-convert-an-ai-generated-3d-mesh-into-character-creator-4-cc4/14624)
- Weight-transfer workflow for VRM: the V-Sekai project adopted "robust skin weight transfer" (variable distance threshold plus infilling) so creators with a fully skin-weighted naked base mesh can rig clothing for VRM 1.0. — [V-Sekai decision record, 2024-06-08](https://v-sekai.github.io/manuals/decisions/20240608-skin-weight-transfer-skeleton-merge.html)
- Shrinkwrap cleanup: a Tripo blog describes projecting a clean cage onto the AI mesh with Blender's Shrinkwrap modifier (Project mode, negative direction, small offset) and baking detail back. Vendor blog. — [Tripo blog](https://www.tripo3d.ai/blog/explore/ai-3d-model-generator-and-shrinkwrap-cleanup-workflow)
- Base-body licensing (VRoid): pixiv retains copyright of the data it provides and licenses it for broad use (streaming, selling, editing in other software are listed); sample models and bundled textures have their own conditions; details are in Article 11 of the Terms of Use. Some alpha-era VRoid sample models were released CC0. — [VRoid Studio Guidelines](https://vroid.com/en/studio/guidelines), [OpenGameArt: VRoid CC0 models](https://opengameart.org/content/vroid-studio-cc0-models)
- Fingers: UniRig community notes report finger weights smearing; MIA wrapper offers a no_fingers switch. — [comfy.icu node page](https://comfy.icu/node/CCTechUniRigApplySkinning), [MIAAutoRig doc](https://comfyai.run/documentation/MIAAutoRig)

### Inferences
- A hybrid is likely the practical optimum: keep the generated mesh as the visible surface, but copy skin weights from a proven base body (VRoid-exported body, MPFB/MakeHuman body, or any well-weighted humanoid aligned to the same pose) using Blender Data Transfer or a robust-weight-transfer add-on for the body regions, and treat hair/skirt as separate rigid-or-spring parts. This gets hand-tuned shoulder/armpit/hip weights without relying on the AI rigger, and gives a known humanoid skeleton that maps one-to-one to VRM bones.
- Full wrap (replace generated topology with the base body topology, bake generated look to texture) gives the best deformation and corrective-shape compatibility, but loses silhouette detail that is not body-shaped (clothing volume, hair) and needs landmark alignment; it suits body and face, not outfits.
- Fused meshes are the main obstacle to both routes: weight transfer cannot fix an armpit where arm and torso share triangles, or a skirt welded to thighs. Generating the source in A-pose/T-pose with arms and legs clearly separated matters more than which rigger is used.
- If the base body is a VRoid export, the redistribution question for a public web game is not answered by the guideline summary I read; a CC0 base (alpha-era VRoid CC0 samples, or MakeHuman/MPFB bodies, which I recall as CC0 — UNVERIFIED) avoids that question.

### Gaps
- No source measured armpit/shoulder/hip deformation under overhead-arm or deep-squat poses for either approach on anime meshes. Recommendation above is an inference, not a tested result.
- VRoid Studio Terms of Use Article 11 was not read; whether an exported VRoid base body may be shipped in a publicly downloadable web game is unconfirmed.
- MPFB/MakeHuman asset licence (CC0 for exported models) was not confirmed this session.
- Licence and current maintenance status of Blender robust-weight-transfer add-ons were not checked.

## 3. Retopology and cleanup before rigging

### Takeaway
Field-aligned quad remeshers (QuadriFlow inside Blender, Instant Meshes, QRemeshify) remain the practical free tools for getting an AI-generated mesh into a rig-friendly state; AI retopology models are face-count-limited or only partly released, and I could not confirm their licences.

### Cited Findings
- QRemeshify: Blender add-on listed under GPL, based on QuadWild with the Bi-MDF solver. — [Superhive QRemeshify](https://superhivemarket.com/products/qremeshify)
- Instant Meshes: a third-party add-on (Quadmend) states it bundles Instant Meshes under BSD-3-Clause via pynanoinstantmeshes. Indirect confirmation only. — [Superhive Quadmend](https://superhivemarket.com/products/quadmend)
- AutoRemesher: a July 2026 article headline reports "AutoRemesher Final Goes MIT" (headline only; article not opened). — [Digital Production, 2026-07-28](https://digitalproduction.com/2026/07/28/autoremesher-final-goes-mit.md)
- MeshAnything V2: open-sourced, but trained on meshes under 1,600 faces and cannot generate more than 1,600 faces. Repo has a LICENSE.txt that a third-party index classes as "other" (custom); not read. — [MeshAnythingV2 GitHub](https://github.com/buaacyw/MeshAnythingV2)
- DeepMesh: a 0.5B pretrained weight is released via Hugging Face; pre-training and DPO post-training code not released, 1B version still planned. Licence not shown. — [DeepMesh GitHub](https://github.com/zhaorw02/DeepMesh)
- Hunyuan3D-PolyGen: described in the Hunyuan3D Studio paper as the autoregressive face-by-face topology module of the hosted product; no evidence of open weights found. — [Hunyuan3D Studio paper](https://arxiv.org/html/2509.12815v1)
- Meshtron (NVIDIA): only cited in other papers as an hourglass-transformer method reaching about 16k faces; no code release found. — [secondary mention via search of arXiv 2411.07025](https://export.arxiv.org/pdf/2411.07025)
- Blender Extensions platform policy: add-ons using the bpy API are to be presented as GPL-3. — [Blender devtalk thread](https://devtalk.blender.org/t/requesting-a-change-in-the-licensing/10606?page=3)
- UniRig community note: mesh thin features are sensitive to voxel grid size at skinning time. — [comfy.icu node page](https://comfy.icu/node/CCTechUniRigApplySkinning)

### Inferences
- GPL on a Blender add-on governs the add-on's code, not meshes produced with it, so QRemeshify/QuadriFlow/Rigify output can ship in a game. This is the standard reading of GPL for tool output, not something a source here states.
- A 1,600-face cap makes MeshAnything V2 unusable as the final topology for a character that must bend cleanly at shoulders and hips; DeepMesh-class models are the minimum, and none produce guaranteed edge loops at joints. For deformation quality, the base-body route in section 2 sidesteps retopology of the body entirely.
- The learned riggers (UniRig, SkinTokens, MIA) sample the surface as points, so they do not strictly need quad topology; retopology matters mainly for triangle budget in three.js and for how smoothly weights interpolate at joints.

### Gaps
- Licences not confirmed on primary pages: QuadriFlow (I recall MIT, bundled in Blender — UNVERIFIED), Instant Meshes (BSD-3 only indirectly), QuadWild, MeshAnything V2, BPT (I recall a Tencent non-commercial licence — UNVERIFIED), DeepMesh, Meshtron.
- No comparison found of these remeshers specifically on anime character meshes (face detail, hair strands).
- Whether QRemeshify is still free on GitHub in addition to the Superhive listing was not checked.

## 4. VRM conversion and three.js loading

### Takeaway
VRM Add-on for Blender (MIT and GPL-3.0 dual-licensed, covering Blender 2.93 through 5.3, with a Python automation API and MToon setup) is the free conversion path; on the web side, modern @pixiv/three-vrm is an ES-module GLTFLoader plugin, while a three.js r128-era script-tag project would have to use the old 0.6.x UMD build — which I could not confirm is r128-compatible or VRM 1.0-capable.

### Cited Findings
- VRM Add-on for Blender (saturday06): repo shows "MIT, GPL-3.0 licenses found" with separate licence files; described as "VRM Importer, Exporter and Utilities for Blender 2.93 to 5.3"; separate install paths for Blender 4.2+ (Extensions platform) and 2.93-4.1; includes MToon shader configuration, a "Create Humanoid VRM from scratch" tutorial, and "an API for automation via Python scripts". — [VRM-Addon-for-Blender GitHub](https://github.com/saturday06/VRM-Addon-for-Blender), [Blender Extensions listing](https://extensions.blender.org/add-ons/vrm/)
- UniRig ships an optional Blender add-on derived from VRM-Addon-for-Blender for VRM import/export, and accepts .vrm as input. — [UniRig README](https://raw.githubusercontent.com/VAST-AI-Research/UniRig/main/README.md)
- Modern three-vrm (3.x): import GLTFLoader from three/addons, register VRMLoaderPlugin via loader.register; non-module builds are UMD and inject into the global THREE object; MToonNodeMaterial (WebGPU) needs three.js r174 or later; examples from v1-v3 era use three r153-r169. — [three-vrm 3.6.1 README](https://cdn.jsdelivr.net/npm/@pixiv/three-vrm@3.6.1/README.md), [three-vrm GitHub](https://github.com/pixiv/three-vrm/)
- three-vrm v1 introduced many breaking changes relative to 0.x. — [npm @pixiv/three-vrm](https://www.npmjs.com/package/@pixiv/three-vrm)
- three-vrm 0.6.x README: script-tag usage — a three.js build, examples/js/loaders/GLTFLoader.js, then the three-vrm build, using the global THREE.GLTFLoader. — [three-vrm 0.6.4 README](https://app.unpkg.com/@pixiv/three-vrm@0.6.4/files/README.md), [0.6.7 README](https://unpkg.com/browse/@pixiv/three-vrm@0.6.7/README.md)
- A usable VRM needs a valid humanoid bone mapping and metadata on top of the rig; AI generators only give the base mesh (vendor blog). — [Tripo VRM guide](https://www.tripo3d.ai/blog/vrm-model-generator)

### Inferences
- If the game is on three.js r128 with classic script tags (no ES modules), there are two realistic options: (a) load the character as plain skinned GLB with the r128 GLTFLoader and skip VRM entirely — simplest, but no spring bones or MToon; or (b) use three-vrm 0.6.x, which belongs to the same era and uses the examples/js loader path that r128 still shipped. Option (b) supports VRM 0.x only as far as I recall (VRM 1.0 support arrived with three-vrm v1) — UNVERIFIED — so the Blender export would have to be VRM 0.x.
- If spring-bone hair and MToon are wanted with current tooling, upgrading three.js to a recent ES-module release and using three-vrm 3.x is the supported path; three-vrm 3.x reads both VRM 0.x and 1.0 as far as I recall — UNVERIFIED.
- A plain GLB with a humanoid skeleton is sufficient for body animation in three.js; VRM adds standard bone naming (useful for retargeting motion), spring bones for hair/skirt, expressions, and MToon. For a volleyball game, the decision turns on whether hair/skirt secondary motion is worth the loader dependency.
- Because the Blender add-on has a scripting API and UniRig already embeds a fork of it, a headless Blender script (import rigged GLB, assign humanoid bones, add spring-bone chains, export VRM) is feasible as an automated step.

### Gaps
- Not confirmed on a primary page: that VRM Add-on for Blender exports both VRM 0.x and VRM 1.0 (I believe it does — UNVERIFIED), its spring-bone authoring features, its latest release version/date, and the exact export operator name.
- No source states the minimum three.js revision for any three-vrm version, nor explicit r128 compatibility of 0.6.x. The three-vrm migration guide URL I tried returned 404.
- UniVRM (Unity; MIT as I recall — UNVERIFIED) was not researched this session; it is irrelevant unless Unity is in the pipeline.
- Spring bone specifics (VRM0 secondaryAnimation vs VRM1 VRMC_springBone, collider setup) and MToon behaviour on r128 were not researched.

## 5. Mixamo and AccuRig terms: can rigged characters be redistributed in a public web game?

### Takeaway
Mixamo permits use in games (commercial or not, no credit needed) but its FAQ forbids any distribution of raw character or animation files, and a browser game that serves a GLB anyone can download sits uncomfortably close to that line; AccuRig itself is free for commercial use and a character that is 100% the user's own carries no Reallusion restriction, but ActorCore motions and Reallusion content cannot be taken out freely.

### Cited Findings
- Mixamo FAQ as reproduced in Adobe's community forum (original post 2022-09-29): free with no licensing or royalty fees, "unlimited commercial or non commercial use"; allowed uses include video games, DLC, movies, illustrations, 3D prints, merchandise; not allowed: game-engine templates or asset packs that redistribute raw character or animation files, stock/asset-store packages, and "any free distribution of raw character or animation files"; "really the only thing you can't do is distribute the raw character and animation files"; attribution not required. — [Adobe community: Mixamo FAQ thread](https://community.adobe.com/t5/mixamo-discussions/mixamo-faq-licensing-royalties-ownership-eula-and-tos/td-p/13234775)
- Same FAQ: "The only research application Mixamo content can't be used in is training machine-learning models." — [Adobe community: Mixamo FAQ thread](https://community.adobe.com/t5/mixamo-discussions/mixamo-faq-licensing-royalties-ownership-eula-and-tos/td-p/13234775)
- Status in late 2026: a community expert wrote on 2026-11-08 that "no rules are changed till now"; community experts on 2026-11-05 and 2026-12-15 still point to the helpx Mixamo FAQ. These are unofficial replies. A November 2026 forum post refers to "AI/ML restrictions in the Mixamo Additional Terms". — [Adobe community: Mixamo FAQ thread](https://community.adobe.com/t5/mixamo-discussions/mixamo-faq-licensing-royalties-ownership-eula-and-tos/td-p/13234775), [Adobe community: AI video question](https://community.adobe.com/questions-696/commercial-use-of-mixamo-characters-in-ai-generated-videos-grok-imagine-1656292)
- Community interpretation (not Adobe statements): assets embedded in a game are fine; if the game ships a folder of Mixamo models/animations as OBJ/FBX, or assets can be readily pulled from the project, that breaks the licence; a May 2025 thread asking about handing re-rigged characters back to users has no official answer in the results. — [Adobe community: game mods thread](https://community.adobe.com/t5/mixamo-discussions/mixamo-animations-licence-game-mods/td-p/11956925), [itch.io post](https://itch.io/post/7765268), [Adobe community: Patreon thread](https://community.adobe.com/t5/mixamo-discussions/clarification-on-sharing-ue5-projects-with-re-rigged-mixamo-characters-on-patreon/m-p/15349097)
- Mixamo tool status: described in May 2026 as not substantially updated since the late 2010s, suitable for prototypes and placeholders. — [StraySpark showdown](https://www.strayspark.studio/blog/ai-auto-rigging-showdown-2026-tripo-meshy-cascadeur-mixamo)
- AccuRig: Reallusion forum staff reply — "The AccuRig software can be used for both personal and commercial projects"; the rigged character may have its own licence from wherever it was sourced. Another forum answer: if no Reallusion content is used and the character is 100% your own, AccuRig can be used to rig it for a commercial game. — [Reallusion forum: AccuRig Free](https://forum.reallusion.com/551972/reallusion-Accu-Rig-Free), [Reallusion discussions: AccuRig 2 EULA](https://discussions.reallusion.com/t/question-about-accurig-2s-eula/15034)
- Reallusion content: exporting iContent to FBX/OBJ for use outside Reallusion software requires a Standard License; for commercial games and interactive services one Standard License covers one character, unlimited needs Extended. ActorCore motions browsed in AccuRig 2.0 can only be used inside AccuRig. — [Reallusion Content EULA](https://www.reallusion.com/Content/EULA/EULA.htm), [Reallusion content licence page](https://www.reallusion.com/license/content.html), [CG Channel 2025-07-17](https://www.cgchannel.com/2025/07/rig-and-animate-3d-characters-for-free-with-accurig-2-0/)
- AccuRig requires a Reallusion account. — [StraySpark showdown](https://www.strayspark.studio/blog/ai-auto-rigging-showdown-2026-tripo-meshy-cascadeur-mixamo)

### Inferences
- For a user's own mesh rigged by Mixamo's auto-rigger, the mesh is the user's, but the output file contains Mixamo's skeleton and weights; the FAQ's wording targets "raw character and animation files" and does not separately address a user-uploaded character. A web game necessarily serves the GLB to every visitor, and an open-source repo would publish it outright. The safe reading: Mixamo-rigged characters and especially Mixamo animations should not be placed in a public repo or served as plainly downloadable files; this is unresolved by any official statement I found.
- AccuRig is the cleaner choice legally for the rig itself (own mesh, no Reallusion content, forum staff confirm commercial use), provided no ActorCore motions or Reallusion assets are exported. It does require creating a Reallusion account and accepting its EULA, which the user must decide on personally; I found no standalone AccuRig licence page.
- Open models under MIT/Apache (SkinTokens, UniRig per mirrors, Make-It-Animatable code) and Blender-native rigging place no restriction on redistributing the rigged output, which makes them the only options with no open legal question for a public web game.
- Mixamo's ban on ML training plus the "Additional Terms" AI/ML wording means Mixamo animations should not be fed into any motion-model training.

### Gaps
- The official Adobe Mixamo FAQ (helpx.adobe.com/creative-cloud/faq/mixamo-faq.html) returned HTTP 403; all Mixamo terms above are from the Adobe community forum reproduction dated 2022 plus 2026 community replies. The current wording of Adobe's Mixamo "Additional Terms" (including AI/ML clauses) was not read.
- No official Adobe answer on (a) web games where the GLB is fetchable, (b) open-source repos containing Mixamo-rigged user meshes, (c) whether a user's own mesh after auto-rigging counts as a "raw character file".
- No standalone AccuRig EULA was found; the commercial-use statement rests on Reallusion forum staff replies. Whether AccuRig's skeleton/weights data on a user-owned mesh carry any redistribution condition is not explicitly stated anywhere I found.
- Whether Mixamo requires an Adobe account sign-in and its current upload limits were not confirmed this session.
