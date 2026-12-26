# Commercial / hosted AI 3D generation services (free tiers) for anime humanoid characters — state as of 2026-12-17

All pages accessed 2026-12-17. Important access caveat: every `tripo3d.ai` page returned HTTP 403 to my fetcher, `csm.ai` did not resolve, and two `hitem3d.ai` FAQ URLs returned 404. For those vendors I only have search-result excerpts and third-party pages, and I mark each such item "(snippet only)" or "(third party)". Many "2026 comparison" pages are published by vendors (Tripo, 3D AI Studio, Neural4D, Avatar SDK) and are biased; this is flagged per item.

## Q1. Per-service facts: model version, free-tier allowance, features, formats

### Takeaway
Only Meshy's free tier could be verified end to end from the vendor's own pages (100 credits/month, 10 Meshy 6 Lite downloads/month, rigging and animation included, CC BY 4.0). Tripo's free tier is 200 credits/month but restricted to older models for download and its licence wording is self-contradictory; Rodin's free tier is essentially preview-only; Hunyuan's hosted site has the most generous free quota (20/day reported at global launch) but its consumer terms could not be read.

### Cited Findings

**Meshy (verified on vendor pages)**
- Plans: Free, Pro, Premium, Ultra (individuals); Studio, Enterprise (teams). Free = 100 credits/month — [Meshy docs pricing](https://docs.meshy.ai/en/webapp/pricing)
- Current models named in the price list: Meshy 7.5, Meshy 7.1, Meshy 6 (20 credits per image-to-3D), Ultra 2K/4K (25), Meshy 6 Lite (10); texture adds 10 credits. Remesh, rigging and animation clips are listed at 0 credits; "Text to Motion costs credits"; "Clips beyond the free set need a paid plan" — [Meshy docs pricing](https://docs.meshy.ai/en/webapp/pricing)
- Free plan card: "100 monthly credits", "up to 10 assets", downloads "10 Meshy 6 Lite models / month", "Low queue priority", 1 concurrent task, no free retries; includes Image to 3D, Text to 3D, AI Texturing, "Rigging & animation", animation library of 20 items. Excluded on Free: Multi-view Image to 3D, Text to Image, Remesh, AI texture editing, API, plugins — [Meshy pricing](https://www.meshy.ai/pricing)
- Download formats listed for image-to-3D: .fbx, .obj, .usdz, .glb, .stl, .blend, .3mf (page does not tie formats to a plan). No VRM — [Meshy pricing](https://www.meshy.ai/pricing)
- Third-party reading of the same limits: free allowance is "up to 10 untextured Meshy 6 Lite models"; texturing a Lite result falls outside the free download allowance (checked 14 Dec 2026; vendor-competitor source) — [3D AI Studio blog](https://www.3daistudio.com/blog/best-free-ai-3d-model-generators-2026)
- Credits reset at midnight UTC on the 1st of each month; "Free accounts can't download most models" (competitor source, checked 1 Nov 2026) — [3D AI Studio pricing comparison](https://www.3daistudio.com/3d-generator-ai-comparison-alternatives-guide/ai-3d-generator-pricing-compared)
- Meshy rigging is humanoid-only — [Fuser](https://fuser.studio/articles/best-ai-3d-model-generators)
- Meshy has a dedicated anime character landing page (marketing; not evaluated) — [Meshy anime character generator](https://www.meshy.ai/3d-tools/anime-character-generator)

**Tripo (vendor pages blocked; snippet / third party only)**
- Free plan = 200 credits/month, no card (snippet of Tripo's own Studio product doc) — [Tripo product doc](https://www.tripo3d.ai/product-doc/getting-started/pricing-credits); other Tripo-hosted pages say 300 credits/month (conflict, snippet only) — [Tripo blog](https://www.tripo3d.ai/blog/illustration-to-stl-free-plan-limits)
- Free plan per CostBench (verified 20 Oct 2026, medium confidence, does not name its sources): 200 credits/month (~13 models), 1 concurrent task, standard queue, 15 downloads/month, storage of 10 models, public models only. Paid-only: private models, commercial use, Multi-view to 3D, Smart Segmentation, Ultra Mesh Quality, batch generation, DCC Bridge; Smart Mesh is a 1-day trial on free. Rigging and smart low poly are not mentioned — [CostBench](https://www.costbench.com/software/ai-3d-generation/tripo-ai/free-plan/)
- Free downloads are limited to "H2.5 models only" (competitor source, checked 14 Dec 2026) — [3D AI Studio blog](https://www.3daistudio.com/blog/best-free-ai-3d-model-generators-2026)
- Model line-up late 2026: Tripo 3.1 ("Prism 3.1"), P1.0, Tripo 3.5; H3.5 Preview launched 25 Nov 2026 at 30 credits/generation; "all users can generate and preview H3.5 Preview, but free accounts cannot export" (competitor source) — [Neural4D blog](https://blog.neural4d.com/?p=1936)
- Auto Rig step costs 20 credits, ~60 s, exports FBX with a T-pose skeleton usable with Mixamo animations (one hands-on write-up, via snippet) — [Level Up Coding](https://levelup.gitconnected.com/building-game-ready-3d-assets-fast-the-best-ai-generators-for-production-workflows-in-2026-f1f725ff5df0)

**Rodin / Hyper3D (Deemos)**
- Vendor pricing page: Free = "Free previews for some models", "10 private assets", pay-by-result; Creator $30/month (about 60 models), Business $120/month, direct credits "$1.5 per credit". Free credit amount, model versions and formats are not stated on the page — [Hyper3D pricing](https://hyper3d.ai/pricing)
- Third-party: new accounts get 10 credits; generation previews are free and credits are charged on download; a Gen-2 high-density download costs far more than the free credits (snippet only; figures unverified) — [iTechGuides](https://www.itechguides.com/hyper3d-rodin-cost-what-credits-cover-and-when-downloads-are-free)
- Current model referred to as Rodin Gen-2.5; quad topology, quality tiers, PBR; a "Hyper3D LowPoly" mode produced a 3,409-triangle mesh from a 4,000-face budget — [Fuser](https://fuser.studio/articles/best-ai-3d-model-generators)
- Competitor table summarises the free tier as "Preview only; payment needed to confirm" (1 Nov 2026) — [3D AI Studio pricing comparison](https://www.3daistudio.com/3d-generator-ai-comparison-alternatives-guide/ai-3d-generator-pricing-compared)

**Hunyuan3D / Hy3D hosted (Tencent)**
- At the global launch Tencent stated individual users get 20 free generations per day on the Hunyuan 3D platform, and enterprise API users 200 free credits (search excerpt of Tencent press release) — [Tencent](https://www.tencent.com/en-us/articles/2202235.html)
- The Chinese Hunyuan 3D website offers five free generations a day (article dated 30 Nov 2026). This conflicts with / is separate from the 20/day global figure — [i-SCOOP](https://www.i-scoop.eu/tencent-hy3d-3-6/)
- Hunyuan 3D was renamed Hy3D; Hy3D 3.6 released 27 Nov 2026 (default 2M faces, 2K/4K/8K textures); Hy3D 3.1 default 500k faces. 3.6 is API/service only, weights not released. Inputs: text, one image, or front view plus up to seven extra views. Formats: OBJ, GLB, STL, USDZ, FBX. Part segmentation into 50+ components, quad retopology, rigging as a separate API — [i-SCOOP](https://www.i-scoop.eu/tencent-hy3d-3-6/)
- API price: $15 per 1,000 credits, 25 per textured model, needs a Tencent Cloud account (competitor source) — [3D AI Studio pricing comparison](https://www.3daistudio.com/3d-generator-ai-comparison-alternatives-guide/ai-3d-generator-pricing-compared)

**Hitem3D / Hi3D (Sparc3D, Math Magic)**
- Sparc3D is the research model behind Hitem3D; it went commercial rather than open source in June 2025, with five free generations per day at launch — [CGWORLD](https://cgworld.jp/flashnews/01-202506-Sparc3D-Hitem3D.html); [Techno-Edge](https://www.techno-edge.net/article/2025/06/27/4445.html)
- Free allowance in 2026: 100 credits, one time only (not recurring); Pro $19.90/month for 1,000 credits (competitor source, 1 Nov 2026) — [3D AI Studio pricing comparison](https://www.3daistudio.com/3d-generator-ai-comparison-alternatives-guide/ai-3d-generator-pricing-compared)
- Has part-splitting and multicolour features ("Split and Multicolor") exposed via Scenario — [Scenario help](https://help.scenario.com/articles/8845150591-hitem3d-split-and-multicolor-the-essentials)

**3D AI Studio (aggregator of Tripo / Hunyuan / Rodin / Hitem3D models)**
- 100 monthly free credits; "Downloading your own generation requires a paid plan" — free users can only preview; Prism 3.1 (Tripo 3.1) usable with free credits, Tripo 3.5 and Hunyuan 3.6 need a paid plan — [3D AI Studio blog](https://www.3daistudio.com/blog/best-free-ai-3d-model-generators-2026)
- Claims generate + rig + VRM export for VTubing (vendor's own blog, 3 Jun 2026) — [3D AI Studio VTuber blog](https://www.3daistudio.com/blog/best-ai-tools-for-vrchat-vtuber-avatars-2026)

**Hugging Face Spaces (TRELLIS.2, Hunyuan3D-2.x)**
- microsoft/TRELLIS.2 and tencent/Hunyuan3D-2 Spaces run on ZeroGPU — [TRELLIS.2 Space](https://huggingface.co/spaces/microsoft/TRELLIS.2/discussions); [Hunyuan3D-2 Space](https://huggingface.co/spaces/tencent/Hunyuan3D-2/tree/main)
- ZeroGPU free quota figures conflict: a HF blog gives anonymous 2 min/day, free account 5 min/day, PRO 40 min/day — [HF blog](https://huggingface.co/blog/victor/building-zerogpu-spaces-autonomously); a forum post gives 3.5 minutes for free accounts — [HF forum](https://discuss.huggingface.co/t/what-is-the-free-zerogpu-quota-for-1-space/178610). Quota resets 24 h after first GPU use — [HF ZeroGPU docs](https://huggingface.co/docs/hub/spaces-zerogpu)

**Services that are gone, paid-only, or not character generators**
- Luma Genie: sunset on 1 January 2026; existing content can still be exported; Luma now focuses on video/agents — [Fast.io Luma review](https://fast.io/resources/luma-ai-review-2026/)
- Ready Player Me: acquired by Netflix (announced 19 Dec 2025), public services shut down 31 Jan 2026 — [TechCrunch](https://techcrunch.com/2025/12/19/netflix-acquires-gaming-avatar-maker-ready-player-me/); [Avatar SDK blog](https://avatarsdk.com/blog/2026/08/31/avatar-platforms-2026-whos-alive-whos-gone/)
- Avaturn: active, same company as in3D, leans stylised but no free tier mentioned (Pro $800/month per 1,000 avatars); Genies: active, free Unity-only Avatar SDK with Genies' own stylised look; Union Avatars offline since July 2026; VRoid Studio active, free, exports VRM (source is competitor Avatar SDK, 31 Aug 2026) — [Avatar SDK blog](https://avatarsdk.com/blog/2026/08/31/avatar-platforms-2026-whos-alive-whos-gone/)
- Kaedim: no free plan; third-party price reports conflict ($29/month Starter vs $400/month Indie) — [Toolradar](https://toolradar.com/tools/kaedim/pricing); [iTechGuides](https://www.itechguides.com/products/kaedim/pricing/)
- Masterpiece X: "does not offer a free plan as of November 2026", paid from $15/month — [CostBench](https://www.costbench.com/software/ai-3d-generation/masterpiece-x/free-plan/); Toolradar lists it as freemium (conflict) — [Toolradar](https://toolradar.com/tools/masterpiece-x/pricing)
- Sudo AI: G2 says the vendor has provided no pricing information — [G2](https://www.g2.com/products/sudo-ai/pricing)
- Sloyd: free plan is personal-use licence only (snippet) — [Sloyd pricing](https://sloyd.ai/pricing)
- Neural4D "AnimeArt": vendor claims a rigged VRM avatar from text or a reference image with auto-rigging on every character, and a free tier; its own table also lists a Pro plan for AnimeArt (vendor marketing, snippet only) — [Neural4D blog](https://blog.neural4d.com/anime-art-generation/how-to-make-vtuber-model/). Neural4D exports FBX, GLB, OBJ, USDZ, STL and invites users to "claim your free credits" with no amount stated — [Neural4D blog](https://blog.neural4d.com/?p=1936)

### Inferences
- Meshy is the only service where a free user can verifiably generate, auto-rig, animate and download a character under a stated licence, but only with the Meshy 6 Lite model and (per the competitor reading) possibly untextured — a serious limitation for anime characters where the texture carries the look.
- Tripo's newest models (3.5 / H3.5) are effectively paid-only for export; the free tier's usable output is the older H2.5 generation.
- Rodin and 3D AI Studio free tiers are preview-only in practice and can be dropped for a free-only workflow.
- No mainstream generator exports VRM directly; VRM claims come only from 3D AI Studio and Neural4D marketing. VRM conversion will most likely be done locally (Blender VRM add-on / UniVRM).

### Gaps
- Tripo: exact free-tier credit costs per operation, whether rigging / stylisation / smart low poly / format conversion are usable on free, and download formats could not be verified (vendor site returned 403). The 200 vs 300 credit conflict is unresolved.
- Hunyuan hosted site (3d.hunyuan.tencent.com): current free daily quota for international accounts (20/day at launch vs 5/day on the Chinese site), login requirements from outside China, which model version free users get, and whether rigging/segmentation are free — not verified.
- Rodin: exact free credit number and Gen-2.5 download cost not on the vendor page; third-party figures unverified.
- Hitem3D: resolution limits and formats on free not verified; vendor FAQ pages returned 404.
- CSM (Cube): site did not resolve from my environment; no free-tier facts obtained. I could not establish whether CSM is still operating.
- Sudo AI, Krikey, DeepMotion: no 2026 free-tier facts obtained (not searched in depth).
- Watermarks: no source mentioned watermarks for any service.
- "Image to VRM" Japanese services and VRoid-related AI services: I found no reliable source for any such service existing in 2026.
- New 2026 entrants found only by name: Neural4D (N4D 3.0, AnimeArt), "Idol Max" (inside Fuser), Tripo P1.0 — no independent evaluation of any.

## Q2. Which services give the best anime-character results per independent 2026 comparisons? Typical defects?

### Takeaway
I found no independent 2026 head-to-head test on anime characters; available comparisons are on props, figurines and photo busts, and most are vendor-affiliated. On those, Hunyuan3D 3.x is most often placed top for clean geometry, Rodin for organic characters, Tripo for speed and rig integration, Meshy for the all-in-one rig/animate workflow.

### Cited Findings
- Fuser (last verified 8 Dec 2026) names Hunyuan3D 3.6 the best overall for clean production-ready meshes; Meshy 7 for a light textured mesh in one step; Trellis 2 is "weak on articulated joints, hair cards, engraved text"; all generators invent the unseen back side — [Fuser](https://fuser.studio/articles/best-ai-3d-model-generators)
- A community blind benchmark (Feb 2026) placed Hunyuan 3D v3.1 and Hitem3D in the top three; one comparison suggests "Hitem3D for prints, Meshy 6 for rigs, Tripo for game assets" (search excerpt; competitor source) — [3D AI Studio comparison](https://www.3daistudio.com/blog/hitem3d-vs-meshy-vs-tripo-comparison)
- Photo-to-bust test: Tripo was fastest but hair, face shape and eyes drifted from the source; Meshy gave a more coherent bust but eyelids, nose-to-mouth proportions and face shape drifted; Hunyuan3D still needed manual face/mesh/scale work (realistic portrait, not anime; search excerpt) — [LayerJourney](https://layerjourney.com/articles/photo-to-3d-portrait-test)
- Tripo's own guide: hair is the hardest anime feature; reconstruction "may fuse bangs, back hair, ears, collars, and accessories into one shell"; recommends front view plus side/back views (search excerpt) — [Tripo blog](https://www.tripo3d.ai/blog/anime-avatar-to-3d)
- Auto-rig test in UE 5.7 (14 May 2026): Tripo fastest end to end (~3 min), bone names close to the UE mannequin, but over-smoothed shoulder/chest weights, noisy jaw weights, no facial joints, no IK. Meshy auto-rig ~30 s but hip pivots sometimes 5–15 cm off (foot sliding) and non-standard spine/clavicle names. AccuRig (free with Reallusion account) gave the cleanest rig but expects an A-pose humanoid; Mixamo is free with the largest animation library — [StraySpark](https://www.strayspark.studio/blog/ai-auto-rigging-showdown-2026-tripo-meshy-cascadeur-mixamo)
- Competitor claim: Tripo H3.1 weight painting failed at shoulders and knees, mesh collapsing past ~30° rotation — [Neural4D blog](https://blog.neural4d.com/?p=1936)
- Neural4D claim: general-purpose AI 3D generators miss the humanoid and blendshape requirements VTuber apps need (vendor, search excerpt) — [Neural4D blog](https://blog.neural4d.com/anime-art-generation/how-to-make-vtuber-model/)
- A third-party anime tool recommends Hunyuan 3D as its default model for anime characters (vendor page, search excerpt) — [3D AI Studio anime page](https://www.3daistudio.com/UseCases/Anime)

### Inferences
- Expected defects for anime inputs on any service: fused hair/ears/collar shell, non-separable clothing and hair, face likeness drift, invented back side, no facial bones or blendshapes, weak finger/shoulder weights. None of the sources shows a hosted generator producing VRM-grade faces with expression blendshapes.
- Free and widely used local rigging tools (AccuRig, Mixamo) rate at least as well as the generators' built-in rigs, so built-in rigging is not a strong reason to pick a service.
- For anime specifically, ranking between services is unproven; the user would need to test their own character sheet on Meshy, Tripo and Hunyuan.

### Gaps
- No Reddit or YouTube 2026 anime-character comparison was found; my search returned none.
- No evidence on T/A-pose conversion quality, hands, flat-colour texture fidelity or separable-part output for anime characters on any service.
- No evidence on anime "style modes" beyond marketing pages (Meshy anime page, Tripo stylisation, Neural4D AnimeArt).

## Q3. Which free tiers legally permit shipping the output in a public (possibly later commercial) web game, and with what attribution?

### Takeaway
Meshy Free is the only free tier with a clear, vendor-published grant: CC BY 4.0, commercial use allowed with attribution. Tripo Free is contradictory across Tripo's own pages (attribution-commercial vs non-commercial vs Tripo-owned) and should be treated as not cleared; Hitem3D Free reportedly allows commercial use with attribution but I could not read the vendor page; Hunyuan's hosted consumer terms are unverified.

### Cited Findings
- Meshy Free: "CC BY 4.0 license (commercial use with attribution)"; paid plans are "Private & Customer owned"; FAQ says free users get a CC BY 4.0 licence instead of ownership — [Meshy pricing](https://www.meshy.ai/pricing). The docs table also lists Free as CC BY 4.0 with commercial use "with attribution" — [Meshy docs pricing](https://docs.meshy.ai/en/webapp/pricing)
- Tripo Free, version A (snippet of Tripo Studio product doc): commercial use "With attribution", output ownership "IP belongs to Tripo" — [Tripo product doc](https://www.tripo3d.ai/product-doc/getting-started/pricing-credits)
- Tripo Free, version B: free models are "Public, non-commercial models only" (competitor, 1 Nov 2026) — [3D AI Studio pricing comparison](https://www.3daistudio.com/3d-generator-ai-comparison-alternatives-guide/ai-3d-generator-pricing-compared); CostBench likewise lists CC BY 4.0, non-commercial, public models only — [CostBench](https://www.costbench.com/software/ai-3d-generation/tripo-ai/free-plan/)
- Tripo Free, version C (snippets of Tripo help pages): Terms Section 5.2.1 says Tripo retains all rights to Inputs and Outputs generated by Free Users; a Tripo help page says commercial use is allowed "if you are on a paid plan"; one Tripo blog admits the free-plan wording is not aligned between the pricing page and the Terms; Terms reportedly dated 13 Nov 2026 — [Tripo help](https://www.tripo3d.ai/help/privacy-policy/can-i-use-models-commercially); [Tripo help](https://www.tripo3d.ai/help/privacy-policy/how-to-use-tripo-models-commercially); [Tripo blog](https://www.tripo3d.ai/blog/ai-3d-commercial-use-license)
- Hitem3D Free: vendor FAQ says the free version "supports commercial use but requires source attribution" (search excerpt; page 404 on fetch) — [Hitem3D FAQ](https://www.hitem3d.ai/ai-faq/what-is-hitem3ds-pricing-model); a listing site gives the wording "Generated with Hitem3D" — [gptzone](https://gptzone.net/aplicaciones-ia/en/hitem3d)
- Rodin: vendor page states no licence for Free; "Unlimited export and any use" appears under paid Creator — [Hyper3D pricing](https://hyper3d.ai/pricing)
- 3D AI Studio: commercial use needs a qualifying paid subscription at generation time; free users cannot download — [3D AI Studio blog](https://www.3daistudio.com/blog/best-free-ai-3d-model-generators-2026)
- Hunyuan API (Tencent Cloud International AI Service Terms, as summarised by a third party): you own input and output as far as the law recognises rights; Tencent does not promise uniqueness — [i-SCOOP](https://www.i-scoop.eu/tencent-hy3d-3-6/)
- Hunyuan3D-2.x open weights (also what HF Spaces run): Tencent Hunyuan 3D community licence; territory is worldwide excluding the EU, UK and South Korea; licence text (via HF mirror) says Tencent claims no rights in Outputs; over 1M monthly active users needs a separate licence (secondary summaries) — [Hunyuan3D-2 LICENSE](https://huggingface.co/tencent/Hunyuan3D-2/blob/main/LICENSE); [DeepWiki](https://deepwiki.com/Tencent/Hunyuan3D-2/9-license-and-terms)
- TRELLIS.2: model and code under MIT; the DINOv3 image encoder is under Meta's separate DINOv3 licence; nvdiffrast/nvdiffrec dependencies have their own licence — [microsoft/TRELLIS.2-4B](https://huggingface.co/microsoft/TRELLIS.2-4B/blob/main/README.md); [DeepWiki](https://deepwiki.com/microsoft/TRELLIS.2/9-legal)
- The question "may I use models from the free Hugging Face TRELLIS demo commercially" was asked on GitHub on 8 Aug 2025 and has no reply — [TRELLIS issue 305](https://github.com/microsoft/TRELLIS/issues/305)

### Inferences
- For a free-only user who must redistribute in a public game: Meshy Free (CC BY 4.0) is the safe hosted choice. Attribution under CC BY 4.0 means crediting the creator/licensor, linking the licence and noting changes; the exact credit string Meshy expects was not captured — check Meshy's licence help page before shipping.
- CC BY 4.0 is compatible with a later commercial release as long as the credit stays in the game.
- Tripo Free should be treated as not usable for the game until Tripo's live Terms are read by a human; if Section 5.2.1 is as quoted, the user would not own the output at all.
- Outputs from the official TRELLIS.2 Space are the least encumbered free option (MIT, no output claim), with DINOv3's licence as the residual caveat. Outputs from Hunyuan3D-2.x Spaces fall under the Tencent community licence, whose territory exclusion (EU/UK/South Korea) is awkward for a worldwide web game; the user is in Taiwan, which is inside the territory, but distribution of outputs outside it is restricted according to a secondary summary.
- A Space itself adds no output licence; what applies is the model licence plus Hugging Face's terms. This is inference — no source states it directly.

### Gaps
- Tripo's actual Terms text (Section 5.2.1) and pricing-page wording were not read first-hand.
- Hunyuan hosted site consumer terms (not the Tencent Cloud API terms) on ownership and commercial use were not found.
- Hitem3D terms not read first-hand; whether attribution wording is mandated is from a listing site only.
- Rodin's licence for assets downloaded with free credits is unresolved; third-party reviews contradict each other.
- Exact attribution string required by Meshy not captured.
- Whether the Hunyuan community licence's territory limit really binds outputs (not just the model) needs the full licence text; I only have secondary summaries.

## Q4. Are uploaded images / generated models made public or used for training on the free tier?

### Takeaway
Tripo free outputs are public by default according to every source; Meshy's pages only say paid plans are "Private", implying free assets are not private but never stating it outright. Training use was documented only for Tencent's API (opt-in only); for all others it is unverified.

### Cited Findings
- Tripo: free tier includes only public models; private models are paid-only — [CostBench](https://www.costbench.com/software/ai-3d-generation/tripo-ai/free-plan/). A summary of Tripo's Terms says free outputs are public by default and that anyone may use them commercially without payment or attribution (search excerpt, unverified first-hand) — [Tripo blog](https://www.tripo3d.ai/blog/ai-3d-commercial-use-license). Even paid users grant Tripo a royalty-free non-exclusive licence to use and display content as necessary to provide the service (snippet) — [Tripo help](https://www.tripo3d.ai/help/privacy-policy/how-to-use-tripo-models-commercially)
- Meshy: paid plans are labelled "Private & Customer owned"; the page does not say explicitly whether Free assets are public — [Meshy pricing](https://www.meshy.ai/pricing)
- Rodin: the Free plan includes "10 private assets" — [Hyper3D pricing](https://hyper3d.ai/pricing)
- Tencent Hy3D API (third-party summary of Tencent Cloud International terms): inputs and outputs used for training only with explicit opt-in; content generally kept up to 30 days; Zero Data Retention available in Singapore, Frankfurt and Silicon Valley — [i-SCOOP](https://www.i-scoop.eu/tencent-hy3d-3-6/). A search excerpt of Tencent's data-processing material instead says Service Generated Content is generally retained up to 7 days (conflict) — [Tencent Cloud docs](https://intl.cloud.tencent.com/document/product/1284/75293)

### Inferences
- If the character design must stay unpublished before release, Tripo Free is unsuitable (public gallery, and possibly free reuse by others). Meshy Free's CC BY 4.0 licence by its nature lets anyone who obtains the model reuse it, and the asset is probably visible to the community, but that is not confirmed.
- Rodin's free "private assets" is the only free-tier privacy statement found, but the tier is preview-only in practice.
- Uploading an original character illustration to any free tier should be assumed to expose it unless the service states otherwise.

### Gaps
- Training-on-uploads policies for Meshy, Tripo, Rodin, Hitem3D and the Hunyuan consumer site were not found.
- Whether Meshy free assets are listed publicly in the community feed was not confirmed.
- Whether inputs to Hugging Face Spaces are logged or retained by the Space owner was not researched.
