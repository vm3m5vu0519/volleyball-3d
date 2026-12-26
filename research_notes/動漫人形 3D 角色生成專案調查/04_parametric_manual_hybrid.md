# Parametric / template-based / manual / hybrid routes to a rigged anime 3D character matching a 2D design (state as of 2026-12-17)

Research note on method: about 25 search/fetch calls. vroid.com and developer.vroid.com returned HTTP 403 to direct fetches, so every statement about VRoid's own terms below comes from search-engine extracts of those pages, not from a full read of the page. Treat VRoid licence wording as "extract seen, full text unverified" and re-read the official page in a browser before shipping.

## 1. VRoid Studio (version, terms, redistribution, custom hair/textures, automation, XWear) and VRoid sample models as bases

### Takeaway
VRoid Studio is still free, still actively updated (v2.14.0, 2026-06-29, was the newest release found), and its guidelines, as extracted, allow commercial use of preset meshes/textures including in games; the one restriction found that matters for a game is a ban on building an application that itself generates/outputs models from VRoid meshes and textures. No scripting API, headless mode or documented .vroid format was found, so VRoid is a manual GUI step; automation has to happen after VRM export.

### Cited Findings
- Latest release found: v2.14.0, released 2026-06-29; it added ads to the iPad version, a "VRoid Plus" subscription (1/3/6-month plans, removes ads) and stronger pixiv account integration. Platforms: Windows, macOS, iPad. — [MoguraVR](https://www.moguravr.com/vroid-studio-v2-14-0-ipad-ads-vroid-plus/)
- Earlier 2026 releases: v2.10.0 (2026-01-29) lets accessories be handled as "custom items" like outfits and hairstyles; v2.11.0 (2026-02-26) added new presets and a Sticker tool. — [CGWORLD](https://cgworld.jp/flashnews/01-202602-VRoidStudio.html); [App Store listing](https://apps.apple.com/us/app/-/id6449727674)
- v2.0.0 officially released the dress-up feature and the XWear format. — [VRoid notice](https://vroid.com/en/studio/notice/3rgHw1j8oCVkdWM0LKHBH6); release reported 2024-11-29 by [Game*Spark](https://www.gamespark.jp/article/2024/11/29/147353.html)
- Rights split (search extract of the guidelines): "The copyright and other rights for textures and hair meshes you created from scratch on VRoid Studio or other tools belong to you, the creator. However, model mesh, clothing mesh, and other preset items included with VRoid Studio are all content provided by pixiv Inc." — [VRoid Studio Guidelines](https://vroid.com/en/studio/guidelines)
- Commercial use of presets (search extract): any individual or corporation may sell or use for commercial purposes any mesh, texture or preset item provided by VRoid Studio, provided no special clauses are indicated in the licence; listed examples include profit from videos, books, goods, games, applications, software, websites, and selling exported model data. — [VRoid Studio Guidelines](https://vroid.com/en/studio/guidelines)
- Restriction found (search extract): you cannot create an application that can generate or output 3D models, avatars or items consisting of deformed or combined meshes and textures created in VRoid Studio. — [VRoid Studio Guidelines](https://vroid.com/en/studio/guidelines)
- No credit requirement for presets was found in the extract; model authors can set their own conditions (commercial use, credit etc.) on each model. — [Steam listing](https://store.steampowered.com/app/1486350/VRoid_Studio/)
- Sample models: the guidelines say that when using a sample model or included textures you must refer to that sample model's own conditions of use; CC0 is not a blanket assumption for pixiv-provided content. — [VRoid Studio Guidelines](https://vroid.com/en/studio/guidelines)
- A mirror of VRoid's sample-model page says some sample models are CC0 ("copyright is waived, no particular limit when using them") while others may be used freely subject to separate conditions. Secondary source. — [gitee mirror vrm-samples](https://gitee.com/melovemingming/vrm-samples)
- OpenGameArt hosts "VRoid Studio CC0 models" (alpha-era VRoid samples, including AvatarSample_D, E, F, G zips), stated as released by VRoid under CC0, linking the pixiv help article as conditions of use. — [OpenGameArt](https://opengameart.org/content/vroid-studio-cc0-models)
- A commenter there reports the licence metadata inside the .vrm files is inconsistent: some contain the text "CC0", others link to pixiv's customizable licence page with everything set to "allow". — [OpenGameArt comment](https://opengameart.org/comment/110110)
- A Hugging Face dataset README states its VRoid models (naming AvatarSample-E, F, G among them) are all CC0. Third-party claim. — [Mitsua vroid-image-dataset-lite](https://huggingface.co/datasets/Mitsua/vroid-image-dataset-lite)
- BOOTH distributes the .vroid source files of four former CC0 sample models (千駄ヶ谷渋, 千駄ヶ谷篠, 桜田史利矢, old Darkness Shibu), citing the official help articles (AvatarSample_D article 360012381793). — [BOOTH item 3094418](https://booth.pm/en/items/3094418)
- The .vroid file is a proprietary format used only by VRoid Studio, storing base model, hairstyle, costume data, textures and parameters; this is a secondary description, not a spec. — [fileinfo.com](https://fileinfo.com/extension/vroid); [RenderHub guide](https://www.renderhub.com/guides/3d-file-formats/vroid)
- A third-party tool comparison states VRoid Studio offers no API surface for batch provisioning. Not an official statement. — [VRM_TOOLS_ALTERNATIVES.md](https://glama.ai/mcp/servers/@sandraschi/robotics-mcp/blob/1a30c5b0589845c1a950e2aa131169da3a9f5e6f/docs/models/VRM_TOOLS_ALTERNATIVES.md)
- Automation that exists is post-export: e.g. a community Blender Python script that builds eye shape keys for VRoid characters imported through the VRM add-on. — [itch.io script](https://meringue-rouge.itch.io/vrm-bone-eyes-shape-keys)
- Ease of use: Steam listing says first-time users can get a result with preset items and sliders alone; a Japanese how-to notes the tool needs practice and that making a desired hairstyle takes time and effort. — [Steam](https://store.steampowered.com/app/1486350/VRoid_Studio/); [BCN](https://www.bcnretail.com/news/detail/20240104_389011.html)
- Third-party VRoid assets carry their own terms and commonly forbid redistribution: a BOOTH seller allows embedding in games only with credit and only in a form where the data cannot easily be extracted, and bans redistribution/sale; a BOOTH chibi base allows commercial use only if substantially modified, credit required, no as-is redistribution. — [BOOTH ゆるれあ terms](https://booth.pm/ja/items/8067126); [BOOTH chibi bases](https://booth.pm/en/items/8071790)

### Inferences
- A character built in VRoid Studio from pixiv presets plus self-painted textures and self-made hair appears legally usable in a public web game, on the extract seen. Shipping the .vrm in a web game does expose the file to download; no clause forbidding that for pixiv presets was found, but the full guidelines were not readable, so this is the single most important item to verify by hand.
- The "no application that generates/outputs models from VRoid assets" clause means an in-game character creator that recombines VRoid preset meshes would be prohibited; shipping fixed, finished characters is a different case.
- "Hard to extract" embedding conditions on BOOTH items are effectively impossible to satisfy in a browser game (assets are fetched over HTTP), so most paid/free BOOTH VRoid parts should be treated as unusable unless their terms explicitly allow redistribution.
- For AvatarSample bases, the safest ones are D–G via the pixiv help pages; the licence of AvatarSample_A/B/C was not confirmed.
- Because there is no API, VRoid cannot sit inside an automated pipeline; its realistic role is a one-off manual authoring step, with Blender (scriptable) doing everything repeatable afterwards.

### Gaps
- Full text and last-updated date of the VRoid Studio guidelines and Terms of Use (403 on fetch).
- Licence of AvatarSample_A/B/C and of the current v2 in-app sample characters.
- Whether v2.12/v2.13 or anything after v2.14.0 exists; no release after 2026-06-29 was found, but only one search was run.
- Whether the free desktop version is affected by the ads/VRoid Plus subscription (the article describes them for iPad).
- Details of texture import, painting an outfit from an illustration, and the procedural hair workflow in v2: no 2026 primary source was read. That VRoid supports importing custom textures and drawing hair by hand is long-standing general knowledge, unverified here.
- XWear specifics (which tools read it, licence implications) and any 2026 changes to VRoid Hub.
- The VRoid Hub "conditions of use" field list (developer.vroid.com returned 403). The page exists at https://developer.vroid.com/en/guidelines/conditions_of_use.html but was not read.

## 2. VRM ecosystem tools and web avatar makers (VRM Add-on for Blender, CATS/Avatar Toolkit, Vket Avatar Maker, Ready Player Me, Avaturn, Union Avatars, others)

### Takeaway
The consumer avatar-maker field shrank sharply in 2026: Ready Player Me closed on 2026-01-31 and Union Avatars went offline in July 2026, and the survivors are realistic, paid-API, or engine-locked. For anime output only VRoid Studio and Vket Avatar Maker remain, and Vket's terms exclude selling model data and require prior confirmation for uses outside its permitted list, so it is not a safe source for a game.

### Cited Findings
- Ready Player Me: Netflix announced the acquisition on 2025-12-19; services including the online avatar creator and PlayerZero wound down on 2026-01-31. — [TechCrunch](https://techcrunch.com/2025/12/19/netflix-acquires-gaming-avatar-maker-ready-player-me/); [Genies blog](https://genies.com/blog/ready-player-me-shutdown)
- After the shutdown only previously exported GLB files keep working; anything served from RPM servers does not. Netflix has given no launch date for an avatar product. — [Avatar SDK blog, 2026-08-31](https://avatarsdk.com/blog/2026/08/31/avatar-platforms-2026-whos-alive-whos-gone/)
- Union Avatars: offline since July 2026, no public shutdown notice found. Spatial announced closure in July 2026. — [Avatar SDK blog, 2026-08-31](https://avatarsdk.com/blog/2026/08/31/avatar-platforms-2026-whos-alive-whos-gone/)
- Avaturn: active, more stylized than photo-real but not anime; Pro tier $800/month for 1,000 avatars; same company as in3D (Goodsize Inc.). — [Avatar SDK blog](https://avatarsdk.com/blog/2026/08/31/avatar-platforms-2026-whos-alive-whos-gone/)
- MetaPerson (Avatar SDK): active, realistic photo likeness, first avatar free, Pro $800/month. Genies: active, free SDK on Unity Asset Store in 2026, Unity only. MetaHuman: free, Unreal Engine, film-grade realistic. Character Creator (Reallusion): paid desktop software. VRoid Studio: active, free, anime, VRM convertible to GLB/FBX. Note the source is a vendor blog (Avatar SDK) comparing competitors. — [Avatar SDK blog](https://avatarsdk.com/blog/2026/08/31/avatar-platforms-2026-whos-alive-whos-gone/)
- Vket Avatar Maker exports VRM; official guides cover VRM saving and VRChat export. — [Vket Magazine](https://magazine.vket.com/n/n41c3cd95d8dc); [Vket Magazine VRChat guide](https://magazine.vket.com/n/n475935dade90)
- Vket Avatar Maker terms (2025-01-15 revision comparison table): permitted uses are avatar use on VR/streaming platforms, video sites/media/SNS, commercial use as an avatar for streaming/show appearances ("The sale of model data shall be excluded"), and production/sale of derivative works (videos, posters, websites, goods). "Other uses shall require prior confirmation by the Company", as does using the avatar after modification in software other than Avatar Maker. — [Vket terms update notice](https://account.vket.com/terms/update/20250115_2?locale=en); later PDF dated 2025-06-12 exists at [account.vket.com](https://account.vket.com/docs/pdf/avatar-maker_20250612.pdf)
- VRM Add-on for Blender (saturday06): distributed through the Blender Extensions Platform for Blender 4.2+; the listing changelog shows v3.2.0 → v3.3.0; a third-party index records the licence as MIT and Blender support of 2.93–4.4. — [Blender Extensions](https://extensions.blender.org/add-ons/vrm/); [ecosyste.ms index](https://awesome.ecosyste.ms/projects/github.com%2Fsaturday06%2FVRM-Addon-for-Blender)
- A October 2026 kit (Charakuru) runs "Blender 5.2 with the VRM Add-on and Blender MCP", which indicates the add-on works on Blender 5.2. — [MoguLive, 2026-10-08](https://www.moguravr.com/charakuru-ai-character-modeling-kit/)
- VRM files carry embedded licence metadata (options include a CC0-style setting, CC BY, and "Redistribution Prohibited"). — [vrm.dev licence settings](https://vrm.dev/en/vrm/meta/license/)

### Inferences
- A game embedding a Vket Avatar Maker model is not in the permitted list and falls under "other uses", which needs the company's prior confirmation; treat as not usable without written permission.
- Blender + VRM Add-on is the one fully scriptable, permissively licensed link in the chain (Blender Python, headless `blender -b`), which is why 2026 agent-driven kits build on it.
- None of the surviving non-VRoid avatar platforms produces anime characters for free with redistributable output.

### Gaps
- CATS Blender Plugin / Avatar Toolkit status in 2026: not researched (no call budget). Unverified.
- MakeAvatar, "Vカツ"-style makers, VRM Posing tools, and other anime web character creators: no usable 2026 source found; status and licences unknown.
- Exact latest version/date of VRM Add-on for Blender and primary-source confirmation of its MIT licence.
- Avaturn licence for redistributing exported GLB in a game.
- Which Vket Avatar Maker terms version is current in late 2026.

## 3. MakeHuman / MPFB2, Blender base meshes, and the non-anime/non-free tools (Human Generator, Character Creator, MetaHuman, Daz)

### Takeaway
MPFB2 is the best-maintained free parametric human generator (2.0.18 on 2026-10-10, GPLv3 code, CC0 core assets, batch generation), but nothing found shows anime-proportion targets, so it is a realistic-human tool that would need a hand-sculpted anime head. Free CC0 anime base meshes exist but are scattered, mostly male or unrigged; no CC0 rigged anime female base was found.

### Cited Findings
- MPFB 2.0.18 was released 2026-10-10 with asymmetry targets and improved new-user UX. — [MakeHuman Community](https://static.makehumancommunity.org)
- MPFB 2.0.17 added randomization including batch generation; 2.0.16 added an expressions workflow. — [MPFB 2.0.17 notes](https://static.makehumancommunity.org/mpfb/releases/release_2017.html); [MPFB 2.0.16 notes](https://static.makehumancommunity.org/mpfb/releases/release_2016.html)
- Licence: source code GPLv3, bundled assets CC0. — [CG Channel, 2025-03-11](https://www.cgchannel.com/2025/03/check-out-open-source-blender-character-generation-plugin-mpfb-2)
- The asset-pack page also has a CC-BY section for some system materials, so licences must be checked per asset. — [MakeHuman asset packs](https://static.makehumancommunity.org/assets/assetpacks/index.html)
- MPFB is distributed as a Blender extension (listing showed 2.0.16 as latest, possibly lagging). — [Blender Extensions](https://extensions.blender.org/add-ons/mpfb/)
- CC0 stylized/anime-leaning rigged bases on OpenGameArt: a stylized male humanoid with anime-inspired proportions, rigged, CC0; "Base Rigged Stylized Humanoid Character (YW)" by Girush, CC0 (not clearly anime). — [OpenGameArt node 190293](https://opengameart.org/node/190293); [OpenGameArt YW base](https://opengameart.org/content/base-rigged-stylized-humanoid-character-yw)
- An itch.io "Cartoon-Anime Character Pack" is listed CC0; whether it is rigged is unconfirmed (commenters ask). — [itch.io aethercode](https://aethercode.itch.io/pack-3d-base-character-mesh)
- Marketplace anime base meshes (CGTrader, TurboSquid) are mostly paid "royalty free" licences, not CC0; example: a TurboSquid anime female base at $25 with 151 shape keys. — [TurboSquid](https://www.turbosquid.com/3d-models/anime-female-base-mesh-blend-3d-model-2420367)
- Reallusion offers free rigged CC bases (FBX/OBJ) behind account login under its EULA, not CC0, not anime-specific; Character Creator itself is paid. — [Reallusion free base](https://www.reallusion.com/character-creator/free-3d-character-base.html); [Avatar SDK blog](https://avatarsdk.com/blog/2026/08/31/avatar-platforms-2026-whos-alive-whos-gone/)
- MetaHuman is free but tied to Unreal Engine and is high-fidelity realistic. — [Avatar SDK blog](https://avatarsdk.com/blog/2026/08/31/avatar-platforms-2026-whos-alive-whos-gone/)

### Inferences
- MPFB2's batch/randomization and Python-in-Blender nature make it the most automatable body generator, and CC0 output is clean for a game; the cost is that the face and proportions are not anime, so it only helps for bodies/clothing topology, not for the look.
- For an anime look, starting from a VRoid body (pixiv preset, commercial use allowed per extract) gives far better style fit than MakeHuman-family tools.

### Gaps
- Any MakeHuman/MPFB anime-proportion targets or community anime asset packs: none found; may exist in the community asset repository but unverified.
- Whether MPFB output generated from CC0 assets is explicitly declared CC0 by the project in 2026 (the CC0-assets statement is from a 2025 article).
- Human Generator (paid) and Daz redistribution terms were not looked up in this run. From general knowledge, unverified: Human Generator is a paid Blender add-on, and Daz requires an extra interactive licence to ship its assets in a game. Neither is anime-oriented.

## 4. CC0 / permissive anime base models and parts libraries shippable in a game

### Takeaway
Clean CC0 sources exist, but the well-documented ones are mostly non-anime (Polygonal Mind's 100Avatars, the OS3A asset site); the anime-styled CC0 material is essentially the old VRoid CC0 sample models. Every file needs its embedded VRM licence and its download page checked individually.

### Cited Findings
- Open Source Avatars (ToxSam) is a registry of avatar collections by licence; its original CC0 set is the 100Avatars series ("free avatars, no attribution needed"), stored on Arweave. Licence is per collection (projects.json); some collections are CC-BY (e.g. VIPE Heroes). — [GitHub toxsam/open-source-avatars](https://github.com/toxsam/open-source-avatars)
- Open Source 3D Assets (OS3A): launched 2026-02-11 by ToxSam, over 900 files, CC0, GLB/glTF optimized for Three.js and game engines, most made by Polygonal Mind; has in-browser preview, GLB inspector with texture extraction, batch download and an asset registry repo. The article does not say whether any are anime-styled. — [CGWORLD, 2026-03-04](https://cgworld.jp/flashnews/01-202603-OS3A.html); site: [opensource3dassets.com](https://www.opensource3dassets.com/ja)
- VRoid CC0 sample models (AvatarSample_D–G and earlier named characters) are mirrored on OpenGameArt; .vroid sources of four are on BOOTH. — [OpenGameArt](https://opengameart.org/content/vroid-studio-cc0-models); [BOOTH 3094418](https://booth.pm/en/items/3094418)
- An "awesome-cc0" list indexes CC0 assets including "200 CC0 VRM + FBX avatars". — [GitHub madjin/awesome-cc0](https://www.github.com/madjin/awesome-cc0)
- OpenGameArt also lists other CC0 anime-tagged material (e.g. "wlilys characters", a visual-novel/anime/manga CC0 collection). Contents not inspected. — [OpenGameArt wlilys](https://opengameart.org/content/wlilys-characters); [OpenGameArt VN/anime CC0](https://opengameart.org/content/visualnovelanimemanga-cc0)
- VRM licence metadata is authoritative per file and includes a redistribution flag. — [vrm.dev](https://vrm.dev/en/vrm/meta/license/)
- BOOTH VRoid parts typically prohibit redistribution and require non-extractable embedding. — [BOOTH ゆるれあ terms](https://booth.pm/ja/items/8067126)

### Inferences
- A VRoid CC0 sample .vroid file opened in VRoid Studio is the cleanest legal anime starting point: the base is CC0, and edits made by the user belong to the user.
- 100Avatars/OS3A are useful for props and stylized non-anime NPCs, not for matching a mobile-game-illustration anime look.

### Gaps
- Quaternius and Kenney: not searched in this run. From general knowledge, unverified here: both publish CC0 packs, low-poly rather than anime illustration style.
- VRoid Hub models filtered by permissive conditions of use: the system exists but the field definitions were not readable (403); no count of game-redistributable models obtained.
- Whether any sizeable CC0 library of anime hair/clothing parts exists: none found.

## 5. Hybrid AI workflows (illustration → VRM): what creators do in 2026

### Takeaway
The clearest 2026 evidence of an illustration→VRM shortcut is not a VRoid-parameter-fitting tool but agent-driven kits around generative 3D: "Charakuru" (released 2026-10-06, free, Tripo + Blender 5.2 + VRM Add-on + Blender MCP + coding agents) turns one full-body illustration into a VRM with human checkpoints, though without facial expressions or eye movement yet. For VRoid-based work, AI is used at the texture level (eye textures, AI-assisted texture editors), not to set VRoid sliders.

### Cited Findings
- Charakuru (きゃらくる) by Nano: free, locally run kit that makes a VRM avatar from one full-body illustration; released 2026-10-06; still in development; sponsored by Tripo; described as a collaborative tool where an AI agent assists rather than a fully automatic service. — [MoguLive, 2026-10-08](https://www.moguravr.com/charakuru-ai-character-modeling-kit/); also covered by [GIGAZINE, 2026-10-20](https://gigazine.net/news/20261020-charakuru)
- Charakuru workflow has five human steps: load the illustration, check generated images, pick a 3D candidate, adjust proportions, check motion; the agent pauses at checkpoints. — [MoguLive](https://www.moguravr.com/charakuru-ai-character-modeling-kit/)
- Charakuru stack: Tripo (Smart Mesh) for 3D generation; Blender 5.2 + VRM Add-on + Blender MCP in the background for rigging/setup (user does not operate Blender directly); Codex for image generation and browser operation; needs Node.js 22+, a Chromium browser and a Tripo account; external service fees are the user's. — [MoguLive](https://www.moguravr.com/charakuru-ai-character-modeling-kit/)
- Charakuru licence: usable for non-commercial or commercial purposes if the business's annual revenue and cumulative funding are each under 100 million yen. Limits: no facial expressions or eye movement yet; many features missing. Download: github.com/nanocle/Charakuru releases. — [MoguLive](https://www.moguravr.com/charakuru-ai-character-modeling-kit/)
- VRoid-side AI texture aids on BOOTH: an AI-assisted kit that generates VRoid eye (iris) textures (ER / Eye Rise). — [BOOTH 8444177](https://booth.pm/en/items/8444177)
- "VRM Texture Editor" (BOOTH, free trial version): paint directly on the 3D model with linked image-editor workflow; its AI functions need a user-supplied Gemini or ChatGPT API key. — [BOOTH 8577231](https://booth.pm/ja/items/8577231)
- StableProjectorz: free Windows tool for texturing 3D models by Stable Diffusion multi-view projection with ControlNet and inpaint masks, built around Automatic1111; single developer (Igor Aherne). Newest dated item found was March 2024; 2026 status unconfirmed; licence not confirmed. — [Unreal forum post by developer](https://forums.unrealengine.com/t/free-tool-for-texturing-2d-and-3d-assets-using-ai-stableprojectorz/1612620); [STYLY tutorial](https://styly.cc/tips/ai-stablediffusion-stableprojectorz/); [GitHub mirror](https://gh.r-mj.com/IgorAherne/StableProjectorz)
- StableGen: GPL-3.0 Blender add-on that textures meshes through a ComfyUI server. — [StableGen README](https://raw.githubusercontent.com/sakalond/StableGen/main/README.md)
- A Tripo blog frames VRM creation as three routes: VRoid Studio (guided, beginner), Blender + VRM Add-on (deeper customization), AI generation + UniVRM. Vendor source. — [Tripo blog](https://www.tripo3d.ai/ja/blog/vrm-model-generator)

### Inferences
- No tool that fits VRoid parameters to a 2D illustration was found; in this search the "fast" 2026 routes are either (a) generative 3D plus automated Blender rigging/VRM export, or (b) manual VRoid with AI-made textures.
- Charakuru depends on a paid external service (Tripo) and paid agent subscriptions, so it is "free kit, not free pipeline"; it also conflicts with a hard free-only constraint unless Tripo's free tier suffices (not verified). Its idea, though, a coding agent driving Blender through MCP with human checkpoints, is reproducible with local models.
- Missing expressions/eye movement in Charakuru is exactly what VRoid gives for free (blendshapes, eye bones, spring-bone hair), which is the main argument for a hybrid: VRoid base for face/rig, AI for textures and possibly hair/clothes meshes.
- Projection texturing tools (StableProjectorz, StableGen) produce baked lighting and view seams by nature; for flat-shaded anime (MToon) they would need flat-colour prompts/LoRAs and manual cleanup. This is an inference; no source evaluated them on anime characters.

### Gaps
- What Chinese creator communities do in 2026: no source found in this run.
- Blender Dream Textures status in 2026; ComfyUI texture-projection nodes specific to anime; any "AI VRoid texture" tool beyond the BOOTH items: not found or not checked.
- Time per character with Charakuru and resulting quality versus VRoid: the article gives no numbers.
- Licence of Tripo outputs on the free tier for commercial/redistributed use (belongs to the generative-3D researcher's scope; not checked here).
- GIGAZINE article could not be fetched (socket error); only the MoguLive article was read.

## 6. Effort estimates (beginner hours, VRoid vs Blender) and commission prices

### Takeaway
No source giving beginner hours was found; the only hard numbers obtained are commission listings: VRoid-based custom models on Coconala sit in the tens of thousands of yen (one listing: regular 80,000 yen, launch price 60,000 yen) with delivery from 3–4 weeks to about 3 months.

### Cited Findings
- One Coconala seller prices a VRoid model at a regular 80,000 yen, offered at 60,000 yen to the first three buyers. — [Coconala 3882016](https://coconala.com/services/3882016)
- Delivery times: 3–4 weeks of modelling at one seller; about 3 months per model at another, with a rush option down to 1 month. — [Coconala listings](https://coconala.com/services/1579252); [Coconala 2846849](https://coconala.com/services/2846849)
- Typical flow: hearing, rough draft, production, check/fine adjustment, delivery; some sellers only accept clients who already have a design sheet; AI-generated design images are "ask first" at some sellers. — [Coconala 1319741](https://coconala.com/services/1319741)
- VRoid is described as usable by first-timers through presets and sliders, but custom hair is called time-consuming. — [Steam](https://store.steampowered.com/app/1486350/VRoid_Studio/); [BCN](https://www.bcnretail.com/news/detail/20240104_389011.html)

### Inferences
- The price/attribution of individual Coconala listings above is from search snippets; which listing said which delivery time was not individually verified.
- Commission lead times of weeks to months for a VRoid-based model imply that a faithful reproduction of a specific design is tens of hours of skilled work even inside VRoid; a beginner should expect more. This is an inference, not a sourced figure.

### Gaps
- Beginner hours for VRoid Studio versus Blender full-scratch: no source found. Commonly repeated community figures exist but none was retrieved, so none is stated here.
- Full-scratch Blender anime model commission prices (generally much higher than VRoid-based): not retrieved.
- English-language market prices (Fiverr, VGen): not searched.
