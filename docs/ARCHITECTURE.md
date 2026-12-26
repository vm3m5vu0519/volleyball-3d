# 熱血排球 3D：架構重新設計 v1

目標：
1. 把每個系統和核心玩法拆開，各自有清楚的邊界和介面。
2. 角色拆成四個面向建模：**屬性、技能、機制（屬性怎麼影響動作）、外觀**。
3. 網路層獨立出來，替之後的多人功能（甚至伺服器權威）鋪路。
4. **呈現方式不變**：最後輸出仍是單一 HTML（`dist/volleyball-3d.html`），雙擊或網址開啟都能玩。

已定的作法：ES 模組（`import`／`export`）＋ esbuild 打包；建置和測試改用 Node；先文件、再分階段搬，每個階段遊戲都能玩、各自 commit。

**最高原則：拆完之後遊戲必須和以前一模一樣，不能有任何改變**（手感、AI、畫面、介面、存檔、連線訊息）。每個階段都用行為比對器（§9.2）和重構前的版本逐格比對，完全一致才 commit。AI 改成產生 Intent、預測等會改變行為的工作，不在這次重構範圍內。

---

## 1. 現況問題（量測結果）

用腳本掃過 `src/g1–g17.js` 的頂層宣告和跨檔引用：

| 問題 | 實例 |
|---|---|
| 所有東西都是全域變數，檔案之間互相讀寫 | 跨檔被「重新指派」的全域變數約 60 個，例如 `state` 被 g3、g5、g8、g14、g16 改；`ball` 被 g5、g14、g16 改 |
| 模擬和畫面混在一起 | g2（物理／規則）直接呼叫 `hitFx`、`rebuildRigs`、改鏡頭 `camYaw`；g15（攔網判定）同時負責畫攔網牆 |
| 輸入直接讀全域按鍵 | 模擬程式到處呼叫 `A('atk')`、`T('rcv')`、`camYaw`、`cursorG` |
| 網路層靠「偷換全域」運作 | `withCtx` 暫時把 `human、A、T、camYaw…` 換成遠端玩家的；`netSnap` 用 `eval` 讀全域名稱清單；特效靠在執行期把 `burst`、`hitFx` 換成包裝函式 |
| 角色資料散在 6 個地方 | 基本資料 `CHARS`（g1）、外觀 `SKINS／CHAR_SKIN`（g8）、配件 `ACC`（g8）、成長 `GROW`（g16）、技能樹（g17）、技能量表（g13）；屬性怎麼換算成跳躍高度、速度的公式散在 g2、g3、g15 |
| 隨機數不可重現 | `rnd=Math.random`（g1），連線無法做 rollback／對帳 |

好消息：模擬檔（g2、g3、g13、g15）幾乎沒有碰 `THREE`、`document`，主要的耦合是 **特效／音效呼叫**、**輸入全域**、**共用狀態變數** 三種，都能用固定手法拆開。

---

## 2. 分層與相依規則

```
            app（啟動、主迴圈、把各層接起來）
   ┌──────────┬─────────┬─────────┬──────────┐
   ui        view      audio     net        input
   └──────────┴────┬────┴─────────┴──────────┘
                   sim（模擬：規則、物理、AI、技能執行）
                   model（角色領域模型）
                   data（靜態資料表）
                   core（工具、事件匯流排、亂數、存檔）
```

**規則（之後用 build 腳本自動檢查）：**
- 上層可以 import 下層，下層不能 import 上層。
- `sim/`、`model/`、`data/`、`core/` **不能** import `THREE`、碰 `document`／`window`／`localStorage`（存檔走 `core/storage` 介面）。所以模擬可以在 Node 裡無畫面執行，給測試和未來的伺服器用。
- `view/`、`audio/`、`ui/` 對模擬狀態**只讀**，要改狀態一律送「指令」給 sim。
- `net/` 只認得「意圖（Intent）」「快照（Snapshot）」「事件（Event）」三種資料，不直接碰球員欄位。

---

## 3. 目錄結構

```
src/
  core/
    math.js          clamp、lerp、angLerp、angDiff…
    rng.js           可設定種子的亂數（取代 Math.random），sim 一律用這個
    events.js        事件匯流排 emit/on/off；事件型別清單
    storage.js       localStorage／IndexedDB 的包裝（Node 測試時換成記憶體版）
    cloud.js         帳號＋伺服器存檔同步（只有 window.VB_SAVE=1 的頁面才啟動，見 §11）
    schema.js        快照欄位定義、量化、差分工具（net 和存檔共用）
  data/              ── 純資料，沒有邏輯 ──
    court.js         場地尺寸、網高、線、規則常數（NETH、LINES、M…）
    roles.js         位置：oh/mb/op/s、站位 SPOT
    characters.js    12 名角色的身分與基礎屬性（原 CHARS）
    skills.js        主動／被動技能定義（原 g13 SK_* ＋ g17 TS）
    skilltree.js     技能樹欄位、層級、門檻（原 g17 TB、TIER_REQ）
    stages.js        關卡、王牌人數、對手強度（原 g13 STAGES、DIFF）
    drills.js        訓練項目（原 g16 DRILLS）
    accessories.js   配件清單（原 g8 ACC_ITEMS）
    skins.js         內建 VRM 清單（原 g8 BUILTIN）
  model/             ── 角色領域模型（見 §4）──
    character.js     CharacterProfile：組合 屬性＋成長＋技能樹＋外觀
    attributes.js    基礎值＋成長點＋技能被動 → 有效屬性 effectiveStats()
    mechanics.js     有效屬性 → 動作參數（跳高、速度、扣球力量、攔網強度…）
    loadout.js       技能查表、AI 自動配點、威力倍率（玩家的技能組合在 profile.js）
    profile.js       角色檔案：外型、熟練度、技能組合（2026-11-20 取代 growth.js，見 docs/tournament-design.md）
    appearance.js    外觀描述：皮膚（VRM id）、髮色、配件、號碼
    repository.js    讀寫存檔（vb-growth、v3d-acc、角色指定皮膚、fb-prep），舊存檔轉換
  sim/               ── 核心玩法，不碰畫面 ──
    world.js         World：整場比賽唯一的狀態物件（見 §5）
    step.js          step(world, intents, dt)：固定步長推進一格
    ball/
      physics.js     飛行、重力、旋轉、預測落點（原 g2 stepB/predict/flight）
      collide.js     彈跳、滾動、撞網、撞牆（原 g10）
      launch.js      lobTo、driveTo、sendTo：依目標反推初速
    player/
      motor.js       移動、跳躍曲線、滯空、飛撲（原 g3 updatePlayer 物理部分）
      controller.js  把 Intent 轉成動作（原 humanInput／humanAir），真人和遠端共用
    actions/
      serve.js       拋球、跳發、跳飄、站飄、平飄（原 g2 doServe/jumpSrv…）
      pass.js        接球、一傳品質 touch（原 doPass）
      set.js         舉球、球種、跳舉二次球（原 doSet、SET_TYPES）
      attack.js      扣球、吊球、過網球、旋球（原 doSpike/doTip/doOver、g15 applySpin）
      block.js       起跳攔網
    duel/
      attackBlock.js 攻擊力 vs 攔網牆判定（原 g15 attackPower/blockRects/blockResolve）
      netTouch.js    擦網、觸網（原 g15 netCord/netTouchCheck）
    rules/
      rally.js       回合狀態機：發球→進行→死球→得分→輪轉（原 setupServe/point/fault/gameOver）
      rotation.js    輪發、舉球員代舉 chooseSetter
    skills/
      runtime.js     技能量表、集氣、發動、持續時間（原 g13 skGain/skActivate/skTick）
      effects.js     各技能對 sim 的修正（倍率掛在 mechanics 上，不直接改球）
    ai/
      brain.js       每位 AI 球員產生 Intent（原 g3 brain）
      positioning.js 站位、補位、退防
      planner.js     進攻選擇、讀攔網、發球落點（原 aiPlan/planAim/aiReadBlock）
      defense.js     防守站位：照攔網的影子、攻手習慣、玩家站位分配誰守哪一塊
      setter.js      舉球決策（原 setMemo/setTypeFor）
      skillAI.js     技能發動時機（原 skAI）
    modes/
      match.js       自由比賽、關卡（原 newGame/matchSetup/stageWin）
      training.js    訓練模式（原 g16 trainStart/trainTick/trainEv）
      stats.js       比賽表現統計 PERF、賽後結算經驗值
  input/
    devices.js       鍵盤、滑鼠、按鍵綁定（原 g1 KB/held/hitK/mouse）
    local.js         LocalController：裝置 → Intent（含鏡頭方向、準星落點）
    intent.js        Intent 格式定義（見 §6），真人、AI、遠端都產生同一種
  net/               ── 網路層（見 §7）──
    transport.js     WebSocket 連線、重連、ping、頻寬統計
    protocol.js      訊息型別、版本號、編碼／解碼
    session.js       房間、座位、角色選擇、房主／成員身分、斷線交接 AI
    host.js          房主端：收 Intent → 交給 sim；送快照＋事件
    client.js        成員端：送 Intent；收快照 → 緩衝 → 內插（之後可加預測）
    snapshot.js      依 core/schema 打包 World（差分、量化）
  view/              ── 3D 畫面，只讀 World ──
    renderer.js      WebGL、後製、畫質設定 applyGfx（原 g4 開頭、g11 fxSetup）
    arena.js         場館：平塗的牆和天花板（不吃燈光）、地板木紋＋算出來的反光。素面、沒有觀眾（使用者指定）
    ball.js          球、拖尾、落點指示（原 g4 ballMesh/ribbon）
    character/
      rig.js         骨架建立、重定向、找骨頭（原 g4 buildRig/retarget）
      animator.js    每格擺好一個球員：位置、面向、在做什麼 → bodyMotion → contact → 頭髮衣服（poseRig）
      bodyMotion.js  全身動作的唯一來源：選片段、混合、銜接、踩地、解骨架（片段在 data/bodyClips.js、關鍵姿勢在 data/bodyKeys.js）
      mocap.js       動作擷取片段播放（原 g6）
      vrm.js         VRM 載入、搖擺骨、約束（原 g8 parseSkin、g9）
      dress.js       依 appearance 套皮、配件、號碼布（原 g8 acc*）
      lod.js         比賽遠處換省面版、影子併塊、畫面外的人不畫（2026-12-26）
      jersey.js      範例角色的便服改成球衣短褲（替身、對手用）
      tails.js       替身加雙馬尾（小桃）
    fx/
      particles.js   打擊、接球、攔網、落地特效（原 g12）。面片併成地上、空中兩個網格；壽命和光圈數量上限在 FXLIM
      skillFx.js     技能光暈、身上特效（原 g15 skillAura/skillFx）
      marks.js       落地痕跡（原 g11 landMark）、得分半場亮框、賽點邊框、贏球彩帶（得分從狀態變化看出來，連線成員端也有）
    camera.js        鏡頭模式、轉播鏡頭、震動、贏球鏡頭 winCam（原 g5 updateCamera）
    hud.js           2D HUD canvas、準星、提示、攔網牆疊圖（原 g5 drawHUD、g15 draw*）
  audio/
    synth.js         合成音效 SFX（原 g1）
    ambience.js      環境音、歡呼
    bindings.js      訂閱 sim 事件 → 播音效
  ui/                ── DOM 畫面 ──
    screens.js       頁面切換 show/toMenu（原 g5 PAGES）
    menu.js、prep.js、settings.js、help.js
    profile.js       「我的角色」畫面：角色檔案、熟練度、技能組合（取代 tree.js、growth.js）
    skinEditor.js    角色套皮編輯器（原 g8 SKX/sk*）
    mocapTool.js     動作擷取工具（原 g7）
    lobby.js         多人大廳（原 g14 renderNet/netLobby）
  app/
    main.js          啟動：載入資料、建 World、接上 view/audio/ui/net
    loop.js          主迴圈：固定步長 STEP＋內插 ALPHA、子彈時間、hitstop
    debug.js         把常用物件掛到 window（給測試和主控台用，見 §9）
  shell.html         網頁外殼（不變）
  Mannequin_F.glb
server/
  server.js          原 net/server.js（純轉送，不需改）；之後可加「無畫面房主」模式
```

---

## 4. 角色建模（屬性／技能／機制／外觀）

現在一名球員的資料散在 `CHARS`、`GROW`、技能樹、`SKINS`、`ACC`，球員物件 `mkP()` 又直接把屬性算成 `jumpH`。改成**一份角色檔案（Profile）**、**一個比賽中的球員（Player）**，兩者分開：

```
CharacterProfile（跨比賽保存，model/）
├─ identity     id、名字、預設位置、類型（重砲型…）、說明         ← data/characters.js
├─ attributes   base {pow,jmp,spd,rcv,set,blk}＋成長加點          ← model/attributes.js
├─ growth       lv、xp、可用屬性點、可用技能點                     ← model/growth.js
├─ loadout      技能樹投點 tree{}、裝備的主動技能 eq                ← model/loadout.js
└─ appearance   皮膚 skinId、髮色、髮型、配件[]、號碼               ← model/appearance.js

Player（只在比賽中存在，sim/world.js）
├─ ref          profileId、team、slot、role、controller（local/ai/remote:n）
├─ stats        effectiveStats(profile, 比賽加成)   ← 開賽時算一次
├─ mech         deriveMechanics(stats)              ← 開賽時算一次（見下）
├─ body         x,y,z、vx,vy,vz、yaw、跳躍、飛撲、硬直…  ← motor 更新
├─ action       目前動作、揮臂、時機、要球…           ← actions 更新
└─ skill        量表、發動中的技能、剩餘時間          ← skills/runtime 更新
```

**機制層（`model/mechanics.js`）是這次的重點**。現在像 `jumpH:.62+st.jmp*.045`、`spd=(5.2+p.st.spd*.34)*…`、攻擊力、攔網強度、一傳品質的公式散在各檔，改成集中一處：

```js
// 有效屬性 → 動作參數。所有「屬性影響手感」的數字都只在這裡。
export function deriveMechanics(st, mods) {
  return {
    jumpH:     .62 + st.jmp * .045,
    runSpd:    5.2 + st.spd * .34,
    spikePow:  ...,   // 原 g15 attackPower 的屬性部分
    blockStr:  ...,   // 原 g15 blockStrength
    passTouch: ...,   // 原 g2 touch 的屬性部分
    setAcc:    ...,
  };
}
```

技能的被動效果改成修正 `mods`（例如「飄球剋星」修正 `passTouch` 對飄球的扣分），主動技能在 sim 執行時修正倍率。這樣調平衡只要看兩個檔：`data/skills.js`（數字）和 `model/mechanics.js`（公式）。

外觀只有 `view/character/dress.js` 會用；sim 完全不知道角色長什麼樣子。連線時也只需要傳 `appearance`（幾十個位元組），不必傳模型。

---

## 5. 世界狀態（World）

把 g2 那串 `let players, human, ball, state, score, serveTeam, …, time, slowT, hitstop, shake, msgs…` 收成一個物件，分成兩類：

```js
world = {
  // ── 模擬狀態（權威，會同步給連線成員）──
  tick, time,
  phase,            // 原 state：'serve' | 'rally' | 'dead' | 'point' | 'over' …
  players: [],      // Player[]
  ball: {...},
  score: [0,0], serveTeam, serverIdx, served, touches, lastTouch, …
  rules: {...},     // 這場的勝利分數、模式、王牌
  // ── 表現狀態（只影響畫面，不同步，由事件驅動）──
}
presentation = { shake, flash, slowT, hitstop, msgs, cutin, fovKick, camKick, … }  // app 擁有
```

- `human` 不再是全域：每個 Player 有 `controller`；本機看的是 `localPlayerId`。
- `slowT`、`hitstop`（子彈時間）目前同時影響模擬速度和畫面，放在 app/loop 管：sim 發出 `slowmo`、`hitstop` 事件，loop 決定怎麼推進。多人時 loop 直接忽略（現在就是這樣做的）。

---

## 6. 意圖（Intent）：統一真人、AI、遠端的輸入

```js
Intent = {
  move:  {x, z},           // 已換算到場地座標（鏡頭方向在產生端處理）
  held:  Set<Action>,      // 按住的動作：'atk' 'rcv' 'jump' 'blk' 'tip' 'call' …
  trig:  Set<Action>,      // 這一格剛按下的動作
  aim:   {x, z, ok},       // 準星落點（原 cursorG）
  spin:  [sx, sy],         // 滑鼠旋球（原 spinNow/spinBtn）
  look:  {yaw, pitch},     // 球員面向／跳發方向需要時才用
}
```

- `input/local.js` 從鍵盤滑鼠產生 Intent；`sim/ai/brain.js` 也產生 Intent（AI 不再直接改球員座標，跟真人走同一條路，行為比較公平，也比較好測）。
- `net/host.js` 把收到的遠端 Intent 交給 sim；**不再需要 `withCtx` 偷換全域**。
- sim 的入口變成 `step(world, intents, dt)`。同一份 world＋同一串 intents＋同一個亂數種子 → 同樣的結果。這是之後做預測、回放、伺服器權威的基礎。

> 註：AI 改成產生 Intent 是最大的一刀，第一版先保留 AI 直接驅動（`brain` 寫球員欄位），只把「真人與遠端」換成 Intent，避免手感和 AI 行為一次全變。見 §10 第 4 階段。

---

## 7. 網路層

### 7.1 分層

```
 ui/lobby.js ── session.js ──┬── host.js ──┐
                             └── client.js ─┤
                                 snapshot.js │
                                 protocol.js ─┴── transport.js ── WebSocket ── server/server.js
```

| 模組 | 負責 | 不負責 |
|---|---|---|
| `transport.js` | 連線、重連、ping、送收字串或二進位、頻寬統計 | 不懂訊息內容 |
| `protocol.js` | 訊息型別表、`v` 版本號、編碼／解碼（先 JSON，之後可換二進位） | 不懂遊戲 |
| `session.js` | 房間、座位、角色選擇、開賽、斷線交接 AI、房主離開 | 不碰 World |
| `host.js` | 每格把遠端 Intent 交給 sim；每 1/30 秒送快照＋事件 | 不畫畫面 |
| `client.js` | 每 1/30 秒送 Intent；快照緩衝、內插、追趕 | 不跑 sim（第一版） |
| `snapshot.js` | 依 `core/schema.js` 的欄位表打包 World：差分、量化、事件 | |

#### 斷線、切到別的分頁（2026-12-26）
- `net/rejoin.js`：成員斷線重連、房主端的電腦代打與交還；`ui/netNote.js`：上方小提示條。
- 新訊息：`room` 多帶 `tok`（只給本人）；成員→伺服器 `rejoin {code,tok}`、`bye`（自己離開，不保留位子）；伺服器→房主 `peer- {away:1}`（位子保留 60 秒）、`peer+ {re:1}`（回來了）；成員→房主 `away {v}`（切到別的分頁）；`start` 多帶 `mid`（第幾場），`back:1` 是補給回來的人。成員送來的 `peer+`、`peer-` 等伺服器專用訊息一律丟掉，不轉給房主。
- 伺服器→成員 `closed {why}`：`left` 房主自己離開、`lost` 房主斷線、`taken` 同一個位子在別處打開；`rejoin.js netEnd` 開說明頁 `vNetEnd`。回座碼的存取是 `seatKeep`／`seatForget`／`seatBoot`（重新整理後自動回去）。
- `p.away`＝暫時由電腦代打：`human` 變 false，但 `owner` 和座位都留著。只在連線時用到，不進快照。
- `app/loop.js`：推進一格的 `simFrame` 由畫面更新和背景執行緒的計時共用；背景計時只有房主開賽後才開，畫面停超過 0.15 秒才接手。
- `client.js predictMe`：自己的位置換來源（本機預測／房主畫面）時，差距用約 0.25 秒補完（最多 0.4 秒），往前跑時盡量不倒退。模擬連線算過，瀏覽器裡還沒證實有變好。
- 測試：`node tests/node/server-fuzz.mjs`（回座、冒用、壞訊息）、`node tests/node/player-qa.mjs net`（切走、斷線、接回）。

### 7.2 訊息（之後的 protocol v2 草案；這次重構維持現有訊息格式不變）

| 型別 | 方向 | 內容 |
|---|---|---|
| `hello` | 成員→房主 | 名字、協定版本、選的角色 profile（屬性＋外觀） |
| `lobby` | 房主→全部 | 座位表、規則設定 |
| `start` | 房主→全部 | 種子、規則、每位球員的 profile、座位 |
| `in` | 成員→房主 | 序號 seq、Intent（held/trig 用位元旗標） |
| `snap` | 房主→全部 | tick、已確認的 seq（每人）、差分欄位、事件陣列 |
| `ev` | 房主→全部 | 不跟快照的即時事件（得分、暫停、結束） |
| `bye` | 任一 | 離開原因 |

### 7.3 拆完之後可以做的改進（會改變連線訊息，不在這次重構範圍）
- **快照欄位明確列出**：`core/schema.js` 定義每個欄位的型別和精度（例如座標取到 1 公分），取代現在「`for (k in p)` 全部送、`eval` 讀全域」。頻寬可以從約 6 KB/s 再降，也不會因為新增欄位就意外送出大物件。
- **事件走事件匯流排**：sim `emit('hit', …)`，host 訂閱後加進快照；成員端收到再 `emit`，view／audio 照常反應。取代執行期替換 `burst`、`hitFx`。
- **sim 可以在 Node 裡跑**：之後要做「伺服器當房主」（防作弊、房主斷線不散場），只要在 `server/` 加一個 headless host，載入同一份 `sim/`，這是 §24 當時評估 Colyseus 時卡住的地方。
- **為預測留位置**：`in` 帶 seq、`snap` 回 ack seq，之後成員端可以先在本機推進自己的球員、收到快照再修正，協定不必改。

---

## 8. 事件匯流排

sim 只發事件，不呼叫畫面或音效：

| 事件 | 目前的呼叫 | 訂閱者 |
|---|---|---|
| `touch` {player, kind, quality} | `hitFx`、`SFX.*` | fx、audio、stats |
| `block` {player, result} | `blockFx` | fx、audio、camera |
| `land` {x, z, in} | `landFx`、`landMark` | fx、audio、marks |
| `say` {text, color} | `say()` | hud |
| `talk` {player, text} | `talk()` | hud |
| `burst` {…} | `burst()` | fx |
| `point` {team, reason} | `point()` 裡的演出 | camera、hud、audio、ambience |
| `shake`、`slowmo`、`hitstop`、`freeze` | `doShake()`、`slowmo()`… | app/loop、camera |
| `skill` {player, id, on} | `skillFx` | fx/skillFx、hud |

net/host 訂閱所有可重播的事件；net/client 把收到的事件重新 `emit`。

---

## 9. 建置與測試

### 9.1 建置（`build.mjs`，取代 `build.py`）
1. esbuild 從 `src/app/main.js` 打包成一個 IIFE（three.js 仍是全域 `THREE`，從 CDN 載入，不打包）。
2. 把結果和 GLB base64 塞進 `shell.html` → `dist/volleyball-3d.html`。
3. 另外產生 `test.html`（three 改讀 `node_modules`）。
4. 檢查相依規則：讀 esbuild 的 metafile，只要 `sim/ model/ data/ core/` import 了 `view/ ui/ audio/ net/ input/` 或用到 `THREE/document`，建置就失敗。
5. 離線包 `tools/make_offline.py` 之後也改成 Node（`build.mjs --offline`）。

指令：`npm run build`、`npm run dev`（esbuild watch＋本機伺服器）。

### 9.2 行為比對（最高原則：重構後遊戲不能有任何改變）
`npm run compare`（`tests/node/compare.mjs`）：把**重構前的版本**（git commit `835f1f8` 的 dist）和**現在的版本**放在兩個瀏覽器分頁，用一模一樣的條件各跑一次，逐格比對：

| 比對項目 | 做法 |
|---|---|
| 遊戲狀態 | 每一格（1/60 秒）把所有球員、球、比分、回合狀態、訊息、技能、統計…序列化後算雜湊 |
| 3D 畫面 | 每 30 格讀一次 WebGL 像素算雜湊 |
| HUD | 每 30 格讀一次 HUD canvas 像素 |
| 結束時 | DOM 結構、localStorage 存檔內容、整頁截圖 |
| 選單 | 24 個畫面（設定、說明、技能樹投點／退點／加屬性、訓練、連線大廳、賽前準備、套皮）的 DOM、存檔、截圖 |
| 多人連線 | 房主（注入遠端玩家輸入）和成員（收房主訊息）兩邊的狀態、畫面、**送出的每一則網路訊息** |

情境：AI 對打 4 分鐘、真人（鍵盤腳本）當外攻／舉球／中間手（地獄難度）、關卡最後一關、打完一場短比賽（結算＋經驗值＋存檔）、三種訓練、多人連線。

讓結果可重現的條件（只在比對器裡，遊戲本身不改）：固定亂數種子、虛擬時鐘（`performance.now`）、手動步進（`__manual`）、固定動態解析度的影格時間、等 VRM 載完後子物件依名稱排序並用固定種子重建骨架（載入器非同步建立子物件的順序本來就不固定）。

**每個階段的 commit 都必須通過全部比對**（約 25 分鐘）；開發中可用 `npm run compare:quick`。

### 9.3 其他測試
- 測試框架：`@playwright/test`（Node），沿用現在連 `http://localhost:8765/test.html` 的方式。
- 先移植三項驗收：`humsrv`（真人點擊發球過網）、`t4`（攔網連跳、飛撲 48 種、發球 40 種）、`spec_test`（AI 對打 12 分鐘）。其他 49 個 Python 測試照需要再移植。
- **新增 sim 單元測試**（Node 直接跑，不開瀏覽器）：因為 sim 不碰畫面，可以 `import { step } from 'src/sim/step.js'` 跑幾千球統計（例如一傳品質分布、發球過網率），比開瀏覽器快很多。
- `app/debug.js` 在 `window` 上提供 `players`、`human`、`ball`、`state`、`S`、`applyGfx`、`NET` 等舊名稱的 getter，讓舊測試腳本在搬移期間繼續能用。

---

## 10. 分階段搬移

每個階段結束：建置成功、三項驗收測試通過、實際開來玩過一場，再 commit。

| 階段 | 內容 | 遊戲行為 |
|---|---|---|
| **0. 工具** | `build.mjs`（先做到和 `build.py` 輸出完全一樣）、Node 測試環境、移植三項驗收測試、在現有程式上跑出基準數字 | 不變 |
| **1. 狀態收攏** | 還在串接模式下，把跨檔重新指派的約 60 個全域收進 `world`／`presentation`／`settings`／`camState`；`rnd` 換成可設種子的 `core/rng` | 不變 |
| **2. 事件匯流排** | sim 的特效、音效、訊息呼叫改成 `emit`；拿掉 net 的函式替換 | 不變 |
| **3. 轉成 ES 模組** | 依 §3 拆檔、加 import/export、esbuild 打包、相依規則檢查、`debug.js` 相容層 | 不變 |
| **4. Intent** | 真人與遠端輸入改走 Intent，拿掉 `withCtx`；AI 維持原樣 | 不變 |
| **5. 角色建模** | `model/` 四個面向、`deriveMechanics`、存檔集中到 `repository.js`（存檔格式不變） | 不變 |
| **6. 網路層拆分** | transport／protocol／session／host／client／snapshot 分檔；協定和訊息內容**維持不變**（比對器比對每一則訊息） | 不變 |
| **之後（另外討論）** | 明確的快照欄位表、降低頻寬、AI 改產生 Intent、成員端預測、伺服器當房主 | 會改變行為，需要另外決定 |

第 1、2 階段先在串接模式下做，是因為「跨檔重新指派全域」在 ES 模組裡不能直接寫（import 進來的變數不能重新賦值），先收攏再轉模組，每一步都可以單獨驗證。

---

## 11. 風險

| 風險 | 對策 |
|---|---|
| 搬移時悄悄改到手感（例如計算順序改變） | 行為比對器（§9.2）逐格比對狀態、畫面、存檔、連線訊息，**所有階段**都必須完全一致 |
| 模組載入順序改變 → 頂層程式（建 THREE 物件、註冊事件）順序不同，物件 id 不同可能影響繪製順序 | 轉模組時保留原本的頂層執行順序（各模組的頂層副作用依原順序執行），比對器的像素比對會抓到 |
| 程式碼很密（一行多個敘述），拆檔容易出錯 | 拆檔用腳本依頂層宣告切，不手動複製；切完先跑建置和基準比對 |
| 舊測試依賴全域名稱 | `app/debug.js` 相容層，搬完再逐步改測試 |
| 舊存檔（vb-growth、v3d-acc、fb-prep） | `model/repository.js` 讀舊格式、寫新格式；保留讀舊格式的程式至少到下一個大版本 |
| VRM 皮膚用 IndexedDB，Node 測試沒有 | `core/storage` 介面；Node 用記憶體版 |

---

## 12. 目前進度（2026-11-18）

| 階段 | 狀態 | 說明 |
|---|---|---|
| 0. 工具 | ✅ | `build.mjs`、行為比對器（12 個情境）、`tools/refactor/analyze.mjs` |
| 1. 狀態收攏 | ✅ | 跨檔重新指派的 50 個名稱收進 `WORLD`／`PRES`／`CAMC`／`INP`／`HOOKS`（1590 處參照，作用域分析改寫） |
| 3. ES 模組 | ✅ | 105 個模組，目錄照 §3；esbuild 打包 |
| 2. 事件匯流排 | 部分 | 原本排在模組之前；實際上 `HOOKS` 已經解決「函式被包裝替換」的問題，事件匯流排改成和第 4、6 階段一起做 |
| 4. Intent | ✅ | 模擬讀玩家輸入只透過 `sim/intent.js` 的 `INTENT.cur`（按住／剛按下／鏡頭角度／前方／準星／旋球）；本機意圖 `input/local.js`、遠端意圖 `net/host.js` 的 `remoteIntent`；拿掉 `withCtx`（不再暫換全域的按鍵、鏡頭、準星）。AI 仍直接寫球員欄位（改成產生 Intent 會改變行為，留到之後） |
| 5. 角色建模 | ✅ | 身分與基礎屬性 `data/characters.js`；成長 `model/growth.js`；技能樹 `data/skilltree.js`＋`model/loadout.js`；外觀與陣容 `model/lineup.js`＋`data/skins.js`＋`view/character/*`；**機制 `model/mechanics.js`**（31 個屬性換算公式集中，模擬層不再直接拿屬性算數字）；套用到場上球員 `sim/modes/roster.js` |
| 6. 網路層 | ✅ | `net/transport`、`session`、`snapshot`、`host`（遠端意圖、事件記錄、送快照）、`client`（送意圖、套用快照、內插）＋ `ui/lobby`；協定與訊息內容不變 |

### 3. 的實作方式（為什麼 main.js 是一串 init 呼叫）
ES 模組會先執行被 import 的模組，頂層程式的執行順序會跟著 import 關係改變（THREE 物件建立順序 → 物件 id → 透明物件的繪製順序；事件註冊順序）。所以：
- 模組頂層只放跟順序無關的東西：`function` 宣告、沒有副作用的常數（字面值、箭頭函式）。
- 其他頂層程式照原本的全域順序放進 `init_<模組>()` 片段；同一個模組在原順序裡不連續時會有第 2、3 段（例如 `init_view_ball_2`）。
- `main.js` 依原順序呼叫全部 57 段 → 執行順序和拆分前一模一樣。
- 狀態容器的初始值（`WORLD.players=[]` 等 40 個）經過遞移分析，確認原位置之前沒有任何會執行的程式碰到它們，直接寫進容器的物件字面值。
- 打包用 ESM 格式、不搖樹，輸出是平的腳本：頂層名稱仍是全域，舊測試和主控台照常可用。

轉換工具：`tools/refactor/modularize.mjs`（引擎）＋ `tools/refactor/layout.mjs`（每個名稱放哪個模組、每個模組的說明）。之後再搬動程式就直接改模組檔案，不再用這兩個工具。

### 分層：模擬層透過 IO（2026-11-18）
- `PRES`（表現狀態）、`HOOKS`（可包裝的函式）搬到 `sim/`；玩家設定 `S` 搬到 `model/settings.js`；`MATCH` 搬到 `sim/modes/config.js`；`D` 搬到 `data/difficulty.js`。
- 把角色檔案套用到場上球員的 `applyGrowth`、`treeApply`、`oppLevel` 從 `model/` 搬到 `sim/modes/roster.js`；展示比賽搬到 `sim/modes/demo.js`。
- **`sim/ports.js` 的 `IO`**：模擬需要的音效、畫面、介面、輸入、連線功能（32 個）都從 `IO` 取用，`app/wire.js` 在模組載入時接上（getter）。呼叫仍是同步、直接的，順序不變。之後要在 Node 裡無畫面跑模擬（測試、伺服器當房主），只要換一份 `IO`。
- 比賽結算畫面從 `endMatch` 拆到 `ui/results.js`。
- `node tools/check-layers.mjs`：**0 處違反**；`npm run build` 會先跑嚴格檢查，之後新增的程式不能再破壞分層。

### 接下來
- **事件匯流排（第 2 階段後半）**：特效、音效現在透過 `HOOKS`／`IO` 呼叫，房主端用「包裝函式」記錄成連線事件（`net/host.js` 的 `netWrapFx`）。改成正式的事件匯流排對單機行為沒有差別，主要好處在連線（只送模擬層發出的事件、事件格式固定），建議和下一版連線協定一起做。
- **之後可以做的連線改進**（會改變連線訊息或手感，需要另外決定）：明確的快照欄位表與量化（降頻寬）、成員端預測自己的球員、AI 改成產生 Intent、伺服器當房主（`sim/` 已經不依賴畫面，換一份 `IO` 就能在 Node 跑）。

---

## 11. 帳號和伺服器存檔（SQLite）

- **伺服器** `net/savedb.js`（`server.js` 的 `/api`）：Node 內建 `node:sqlite`（22.13 以上，不用裝套件；舊版只是沒有這功能）。資料庫 `save/volleyball.db`，`tools/stage-server.mjs` 重組 `out/play` 時不會清掉 `save/`；備份就是複製整個 `save/`。`save/`、`savedb.js` 不能從網頁下載。
- **資料表**：`accounts`（手機號碼只存 HMAC 雜湊＋遮住中間的顯示用號碼，金鑰 `save/secret.key`）、`tokens`（憑證雜湊）、`links`（連結碼雜湊，10 分鐘、用一次）、`kv`（localStorage 存檔原文，key 限 `fb-`／`vb-`／`v3d-` 開頭）、`files`（IndexedDB 的匯入角色 `skins`、配件 `acc`）。
- **認人**：每台瀏覽器第一次來拿一組憑證（`vb-save-token`），之後憑它找資料，不發簡訊。綁手機號碼後，在別台電腦用「手機號碼＋連結碼」登入（連結碼在已登入的電腦產生；打錯 5 次鎖 10 分鐘）。兩台都不見：管理者 `node server.js code 09xxxxxxxx`。
- **同步**：瀏覽器的 localStorage／IndexedDB 仍是主要存檔（離線照玩）。`core/storage.store`、`core/idb` 寫入後通知 `core/cloud.js`，稍後送出有變的部分；開網頁時整份對一次、每 30 秒和關網頁前補送（抓到直接寫 localStorage 的地方）。
- **換電腦登入**：兩邊都有角色檔案時問玩家用哪一份（`ui/account.js`）；選帳號的 → 寫進這台並重新整理；選這台的 → 整份蓋到帳號。這台原本沒綁手機的帳號會刪掉。
- **不影響遊戲行為**：`VB_SAVE` 只有 `stage-server` 組出來的頁面才有；離線版、測試、行為比對器都不會連線，帳號列也不會出現。
- 測試：`npm run build && npm run stage && node tests/node/save-db.mjs`（API＋兩個瀏覽器模擬兩台電腦）。

## 12. 碰球貼合（2026-11-21）
- `sim/ball/body.js`：比賽中球和球員身體的碰撞（幾何和反彈）。碰球的記帳在 `sim/actions/pass.js bodyTouch`。
- `sim` 每次碰球寫 `p.hit={k,x,y,z,t}`；`view/character/contact.js` 只讀它，不寫回模擬。
- `view/character/contact.js`：`animator.js poseRig` 在 `retarget` 之後、`handPlatform` 之前呼叫 `contactIK`。它會改 `R.g.position`（整個人補位）和手臂、腿的骨頭，都只影響畫面。
- 測試：`tests/node/contact.mjs`（瀏覽器，量手和球的空隙、拍連續畫面）。

---

## 12. 觸控操作（手機、平板）

- `input/touch.js`，自動偵測、不用設定：開網頁時主要指標是手指（`pointer:coarse`）就進觸控模式；之後用哪種切哪種（手指碰螢幕→開，動滑鼠或按鍵盤→關，給有觸控螢幕的筆電）。
- 觸控模式才建立畫面上的按鈕（`#tc`）和樣式，所以電腦版的網頁內容、行為、行為比對完全不變。
- 按鈕只把「動作」記成按住／剛按下（`input/devices.js` 的 `TCH.held`、`TCH.hit`），`INP.A`／`INP.T` 跟鍵盤滑鼠一起看 → 模擬、連線（成員把動作送給房主）、本機預測都不用改。搖桿換成 8 個方向的 fwd／back／left／right。
- 左下浮動搖桿、其他地方滑動轉鏡頭（準星在畫面中央，跟滑鼠版一樣）、右下動作按鈕（照情況換：發球時是發球／跳發／跳飄，舉球員多左中右，技能鈕顯示量表）、右上暫停和全螢幕。搖桿和轉鏡頭用觸控事件（每根手指各自的編號，可以同時）。
- 觸控模式下 HUD 不畫鍵盤提示和右下的技能量表（`view/hud.js` 看 `TCH.on`）；「要球／技能」標籤移到右上。手機拿直的：單機自動暫停，連線顯示「請轉成橫的」。橫向矮螢幕的選單另外縮排（只在 `body.touch` 生效）。
- 測試：`npm run build && node tests/node/touch.mjs`（模擬手機 844×390，用真的多點觸控事件；截圖 `out/touch/`）。還沒在真機上驗證。

## 13. 場上解鎖模組（2026-11-30）

會改變球場計算的機制要獨立成模組，不能散在各個動作裡（使用者要求）。場上解鎖照這個分法：

| 檔案 | 管什麼 | 不能做什麼 |
|---|---|---|
| `data/feats.js` | 定義：條件、次數、名字、說明文字 | 不放計算 |
| `sim/feats/state.js` | 每位球員的計數、解鎖、用掉、每分倒數 | 不改球的速度、品質這些數字 |
| `sim/feats/effects.js` | 解鎖之後對球場計算的所有影響（常數都在最上面）和各自的剋制條件 | 不計數 |
| `view/featHud.js` | 畫面提示 | 不改狀態 |

其他模組只在固定的點各呼叫一個函式（都有註解標明「場上解鎖」）：`rules/rally.js`（開賽 `featInit`、每分 `featPoint`、得分 `featWin`）、`actions/pass.js`（`featSnap`、`featTouch`、`featRecv`、`skyMiss`、`pressSet`）、`actions/serve.js`（`skyKind`、`SKY_APEX`、`srvOrder`）、`actions/set.js`（`linkSet`）、`actions/attack.js`（`featSpike`、`featTip`、`lockDodge`）、`duel/attackBlock.js`（`featBlock`、`featNote`、`featWin`）、`ai/brain.js`（`brkSkip`、`dumpWant`）、`step.js`（電腦發球選 `sky`）。每種球員（12 種）有自己的一組條件（`data/feats.js` 的 `FEAT_POOL`），開賽時 `featInit` 每人隨機抽 `FEAT_N` 個放進 `p.ft.list`，`featNote` 只算抽到的。要加新的條件：在 `FEAT_EV` 加名字、在 `state.js` 寫什麼時候算一次、放進某幾種球員的條件組。要加新的解鎖：在 `data/feats.js` 加一筆定義，效果寫進 `effects.js`，再到對應的動作加一個呼叫點。
`skills/runtime.js` 發動主動技能時呼叫 `featAwakeGive`（大絕覺醒：升級版多拿的解鎖）、`skName`（畫面上的技能名稱）。

## 14. 選擇流程和角色著色（2026-11-30）

- `src/ui/stage.js`：展示台頁（`vStage`）。跟出賽頁（`ui/prep.js`）共用 `ui/preview.js` 的 3D 舞台畫布（`#pvBox`，切頁時搬到那一頁的 `#pHold`／`#sHold`）；四格頭像用 `slotsHTML`。
- 對手每場隨機：`sim/rules/rally.js` 開賽抽 `WORLD.look`、呼叫 `sim/modes/roster.js` 的 `oppVary`（能力）；外觀由 `view/character/skins.js` 的 `oppLook` 照 `WORLD.look` 挑。
- `src/view/character/toon.js`：自訂角色的動漫風著色和描邊（`animeMat`、`animeOutline`、`toonKind`），只被 `view/character/rig.js` 的 `attachGLB` 呼叫。
- `src/view/fx/impact.js`：扣球擊中和大絕覺醒的演出（`spikeFx`、`awakeFx`、`awakeAura`、`awakeUse`）；被 `view/fx/particles.js`（`FX2.spikeFx`）和 `view/fx/skillFx.js` 呼叫。扣球分三級（`spikeTier`／`hitPower`：0 輕吊、1 一般扣、2 重扣），圈、刀光、片數、震動、鏡頭推進（`PRES.hitPow`）、拖尾粗細一起跟著變；接球、托球、飛撲的固定顏色在 `ACTC`。只影響畫面，不進 `sim`。
- `src/view/netMesh.js` 的 `netFadeMat`／`netFade`：球在網子後面時，球旁邊一小圈的白網帶、網線變淡；`renderer.js` 建網子時套上，`render.js` 每格更新。

## 多人連線長時間測試（2026-12-01）

使用者回報「多人模式玩到一半有一方會開始卡頓」。`tests/node/net-soak.mjs`（`npm run soak -- --min 10`，先 build 和 stage）：

- 自己開一個伺服器（`out/soak/srv`，埠 8799，存檔資料庫跟正式的分開），房主和每位成員各開一個獨立的瀏覽器，用真的顯示卡。
- 每個人都由網頁裡的腳本玩家用鍵盤事件操作（走位、接球、起跳、扣球、攔網、發球、技能、偶爾開暫停選單），打完自動再來一場／回房間重開。
- 每 10 秒記一次：JS 記憶體（強制回收後）、瀏覽器各程序記憶體、DOM 節點、three.js 幾何／貼圖／著色器／場景物件、每格時間、模擬／畫圖／介面耗時、快照大小和間隔、成員端積的快照、伺服器記憶體。結束時比前段和後段，會變大的標 ▲；圖表在 `out/soak/report-<tag>.html`。
- 參數：`--clients N`、`--team 6`、`--ws`（不直連，全部經伺服器）、`--win 5`（短場次，多測換場）、`--gfx 2`、`--soft`（沒有顯示卡時）。

第一次量到的問題（已修）：`rebuildRigs()` 把舊角色從場景拿掉但沒釋放，每個有骨架的網格在顯示卡上的骨頭貼圖一直留著，每重建一次（開賽、再來一場、換畫質、自動降畫質）多 174 張；進第一場之前就已經累積到 1368 張。現在先建新的、編譯完再釋放舊的骨架和各角色自己的材質（`freeRig`），維持在 370 張左右。幾何和圖片貼圖是共用的模型快取，不釋放。

單場之內、同一台電腦上，沒有量到會一直變大的東西（記憶體、每格時間、快照大小、成員端積的快照都是平的），所以「打到一半才卡」如果修完還在，下一步要看真實網路（延遲、掉速）和比較弱的電腦／手機。

### 第二輪（2026-12-01，使用者：「第二把玩家端非常卡，鬼拉腳嚴重，他剛玩過單人」）

- 測試多了：`--solo 60`（成員先打 60 秒單人再加入）、`--lag 100 --jitter 120`（每個人收到的訊息晚 100～220 毫秒）、走位預測誤差（`NET.perrMax/perrSum/perrN/psnap`，`client.js predictMe` 量，測試每次取樣歸零）。
- 修了兩個成員端和房主不一致的地方：
  - 跑速：能力值 `st` 不在快照裡，房主開賽時會加王牌 +2（連線每隊隨機一位，真人也會抽到）、技能樹加成，成員自己算的跑速比房主慢約 9%（7.07 對 7.73）。現在房主在 `ak` 的第三格送出每位遠端玩家當下的跑速，成員預測用它。
  - `netStartLocal` 清掉 `PRES.paused/slowT/hitstop`（從別的模式帶進來的話，成員端按鍵全部不收）。正常的介面路徑不會帶進來，是保險。
- 沒有重現「只有第二場卡」：記憶體、每格時間、貼圖數每場都一樣。量到的是**延遲抖動直接變成走位誤差**：房主是「收到輸入的那一刻」才開始用它，網路抖動 120 毫秒時，成員本機預測和房主差平均 0.1～0.2 公尺、最大 1～2 公尺，偶爾超過 1.5 公尺被直接拉回。每一場都一樣，跟第幾場無關。
- 還沒做（要動到房主怎麼移動遠端玩家，等使用者決定）：地面自由走動改成「成員說了算」——成員把自己的位置送給房主，房主只檢查速度和邊界。這樣走位不會再被拉回。

### 伺服器紀錄每一場多人連線（2026-12-01）

- 用戶端 `src/net/diag.js`：比賽中每 10 秒送一筆 `{t:'diag',d}` 給伺服器（一律走 WebSocket，不走直連）。伺服器只記錄、不轉送。
- 伺服器 `net/server.js`：寫到 `save/netlog/日期.jsonl`，一行一筆，`ev`＝create／join／start／end／diag／leave／close；房主每送一次 `lock:true` 算新的一場。
- 看摘要：在伺服器資料夾 `node server.js log [幾場]`。每場每個人一段：裝置、每格時間、JS 記憶體和貼圖數的頭尾、畫質有沒有被自動調低、有沒有切到背景；成員另有直連或經伺服器、畫面延遲、抖動、積的快照、走位誤差和被拉回次數。
- 不記 IP 和角色檔案；有記名字、瀏覽器種類（user-agent）、顯示卡名稱。

## 藍隊左右鏡射、直連失敗原因紀錄（2026-12-01）

使用者實測兩場多人後回報：「還是會卡」「藍隊的左右攻反過來了」。

**伺服器紀錄看到的（`node server.js log`）**：兩邊每格都在 15～17 毫秒、JS 記憶體和貼圖數兩場都沒長（成員 626→583 MB、貼圖 422→424），所以不是記憶體也不是畫面跑不動。問題在網路：兩場從頭到尾都沒連成直連（`rtc 0`），全程經伺服器和 cloudflared 通道中轉；平常抖動約 15～25 毫秒，但每 30～60 秒有一次 100～190 毫秒的停頓（播放緩衝被推到上限 160、積 7～9 筆快照）。走位預測誤差平均 0.04 公尺，第一場被直接拉回 5 次、第二場 0 次。

- 為了知道直連為什麼沒成：`net/transport.js` 的 `rtcInfo()` 回報 ICE 狀態和兩邊各找到哪幾種路徑（host／srflx／relay，不含 IP），沒連成直連時 `net/diag.js` 把它放進 `ice` 欄位；伺服器的 create／join 多記 `via`（連進來用的網址主機，看得出房主是走通道還是 localhost）。
- 還沒做：TURN 中轉（兩邊網路都不讓直連時唯一能用 UDP 的辦法，需要外部服務和金鑰，等使用者決定）。

**藍隊左右鏡射**：站位表（`data/roles.js` 的 `SPOT`、`sim/rules/rotation.js` 的 `COLZ`、舉球路線）寫的是「自己面向網子時的左右」（負＝左）。以前兩隊直接把它當場地的 z 用，紅隊面向 +x 沒問題，藍隊面向 −x，左攻其實站在自己的右手邊（也就是兩隊的左攻隔網面對面，跟位置說明「右攻負責攔對方的左攻」不符）。

- `sim/world.js` 新增 `zm(t)`（紅 1、藍 −1）。換算只在幾個出口做：`rules/rally.js` 的 `spot()`（回傳場地座標）、`actions/set.js` 的 `laneFor`／`BACK_LANE`／玩家舉球的路線、`actions/pass.js` 的一傳目標、`ai/brain.js` 快攻預設點。`rotation.js` 裡面的 `p.fz`、`spot6` 維持「自己的左右」，重疊判定讀玩家位置時乘 `zm`。
- 驗證（無畫面全電腦各 3000 分）：兩隊各位置扣球時的左右一致（左攻 −3.25、右攻 +3.3，6 人制後排也一致）；4 人制紅 1526：藍 1474，6 人制 1503：1497。紅隊的行為沒有變，藍隊整隊左右對調，所以跟舊版逐格比對（`npm run compare`）一定不同，這次沒有跑。

## 體育館放大、掛網球可以救、隊長選 AI 隊友（2026-12-01）

使用者：「1. 場地放大一點，這樣我攔網出界至少能救到　2. 有時候掛網球，ai 是可以救到的吧，可以盡力去救看看吧　3. 多人遊戲兩邊第一個加入的人可以調整 ai 隊友，看要哪一個哪一種類型的」。

- **體育館放大**：`data/court.js` 的 `M.gz`／`M.gx`＝牆離邊線／底線多遠，6／7 → 9／10 公尺（球場本身沒變）。球碰到牆才算出界，所以場外多 3 公尺可以追。以前寫死在各處的數字都改成讀這兩個值：畫體育館（`view/renderer.js`）、球撞牆（`sim/ball/collide.js`）、球員走得到的範圍（`sim/player/motor.js`，牆內 1 公尺）、成員端預測的範圍（`net/client.js`，以前跟房主不一樣，現在同一個）、鏡頭範圍（`view/camera.js`）、觀眾和看板（`view/crowd.js`、`view/post.js`）。
- **掛網球**：以前球打到網沒過去一律當場判失分。現在照真實規則：發球掛網、已經碰滿三次才掛網＝失分；還有次數的話球是活的（`rules/rally.js` 的 `crossNet` 設 `ball.netLive＝當時的球序號`，有人再碰球序號就變、自動失效）。`ai/brain.js`：`netSave` 時把這球當成對方打過來的球去追（剛碰過球的人不能連擊，不派他）。沒救到落地照一般落地判，顯示「掛網！」（`sim/step.js`）。玩家本來就可以碰（`player/control.js` 只擋連擊和滿三次）。
  - 量測（全電腦 60 場）：4 人制掛網後球還活著 100 次，救起 65 次，其中 20 次最後贏下那一分；6 人制 56 次、救起 46 次、贏 19 次。沒有多出連擊或四次擊球。
- **隊長選 AI 隊友**：每一隊最早坐下的人是隊長（座位的 `at`＝坐下順序，同隊換位置不變；`net/session.js` 的 `netCaptain`）。這一隊沒人坐的位置由隊長決定球員類型（角色模板，每個位置三種；訊息 `{t:'ai',i,ch}` → `netAiCh`）和外觀（原本只有房主能換，現在也是隊長）；整隊沒人坐就由房主決定。權限在房主端檢查（`netAiCan`），大廳畫面（`ui/lobby.js`）每個 AI 位置多一個類型選單、每隊標題下顯示隊長是誰。
  - 測試 `tests/node/net-captain.mjs`（兩個瀏覽器經真的伺服器）：隊長判定兩邊一致、各自只能換自己隊、硬送訊息換別隊被擋、開賽後兩邊那位 AI 是同一種。

## 15. 新技能卡的效果模組、選卡推薦（2026-12-05）

- `sim/skills/cards.js`：2026-12-05 新增的 10 張技能卡對球場計算的所有影響（照 §13 的規定獨立成模組）。卡片定義和數字在 `data/skilltree.js`（`TSK` 最後 10 筆、`NC`）。每個函式對沒帶卡的球員都回傳「不改變」的值（×1、+0、null），不抽亂數、不寫新欄位；只在帶了卡的球員身上才有 `p.trans`、`p.stk`、`p.venge`。呼叫點列在檔案開頭。
- `model/cardReco.js`：選卡畫面的位置適合度、推薦分數、推薦理由、搜尋文字、位置推薦組合（純資料，`ui/profile.js` 用）。

## 16. 介面共用圖示、隊友讓位、手臂避開身體（2026-12-25）

- `src/ui/icons.js`：`icon(代號)` 回傳 24×24 單色圖示、`STAT_COL` 是六項能力的顏色。能力、技能、生涯、結算、訓練共用，不要各自再畫一套。
- `sim/player/motor.js` 的 `keepApart()` 在 `sim/step.js` 所有球員移動完之後呼叫一次。會改變比賽過程，所以跟舊版逐格比對（`compare`）從第 1 格就不同是正常的。
- `view/character/clear.js` 的 `armClear()` 在 `poseRig` 最後、搖擺骨之前呼叫，只影響畫面。

## 17. 介面共用樣式、第一次進來的入口（2026-12-26）

- `src/shell.html` 的 `/*LAYER*/ … /*LAYEREND*/` 是所有頁面共用的樣式層，放在最後，會蓋過前面各頁的舊樣式。字級 `--fs-1..5`、間距 `--sp-1..5`、圓角 `--rd-1..3`、手指點得到的高度 `--tap`、動態時間 `--mo` 都從這裡拿，新畫面不要自己再定一套。字最小 12 像素。
- 主選單：每個時候只有一顆大按鈕（沒做過教學是教學，做過是快速比賽）。上傳模型、動作擷取、操作說明、只看角色、素材授權收在 `#menuMore`（按 `#mMore` 打開）；**測試要先點 `#mMore` 才點得到裡面的按鈕**。
- 設定「介面動畫」＝`S.uiAnim`（沒存過就當開），關掉時 `body[data-anim="0"]`，選單動態和轉場都不播。
- `src/ui/tacArt.js`：戰術選項的半場小圖。
- 出賽頁：「4 人制／6 人制」和「紅隊／藍隊」直接放在頁面上（`#pTeam`、`#pSide`），不收起來。能力點和專精點分開顯示，不要加總成一個數字。
- 開場動畫（`ui/lobbyArt.js`）：點一下跳過時，手指下面是選單按鈕就直接按下那顆；圖還沒載完玩家就已經在操作的話不播。
- 贏球（`view/hud.js` 的 `finale()`／`drawFinale()`）：整場或一局的最後一球打完那幾秒，畫面只留比分牌和大標題（勝利！／惜敗／拿下這一局！／這一局先讓出），其他提示都不畫；`body[data-fin="1"]` 讓手機按鍵、對手陣容用樣式收掉。賽點、局點（`matchPointTeam()`）只動比分牌：放大、加金框、分數下面掛「賽點」，不在人頭上寫字。
- 出賽頁、展示台：角色模型還沒載好時，舞台上放這個角色自己的立繪（`#pvArt`，`ui/preview.js` 的 `pvHold`），不顯示別人或素色人偶；最多等 40 秒。
- 連線頁：「開房間」和「輸入房號」兩張大卡都在第一個畫面，房間清單空白時寫下一步要做什麼。
- 配點：`AL_PS`（`ui/profile.js`）是一鍵配點的五組，每組加起來 18 點、每項最多 6 點，跟自己一點一點按的結果一樣；隊友的「幫他加好」把剩下的點加在他最強的能力上。
- 開賽演出一次只出現一種：王牌登場（`ui/entrance.js`，播的時候 `body.entOn` 藏起比分和按鍵）→ 我方先發 2.7 秒（`teamIntro`）→ 對手陣容 3.3 秒（`oppIntro`）；點一下就換下一種，那一下照樣會操作到。
- 比賽中的訊息只有一個位置：`view/hud.js` 的 `msgPill`（`MSG_Y`，比分牌和賽點牌正下方，字不小於 15）。得分、提示、6 人制站位說明（換位置後 4 秒）都走這裡，一次一則；要加新訊息用 `say()`，不要另外找地方畫。
- 開場動畫整段最多 3.4 秒，圖等 1.5 秒沒到齊就用已經到的；`tests/node/ui-match.mjs` 檢查這三件事。
- `tests/node/ui-first.mjs`：手機橫向第一次進來的流程（動畫中點按鈕、主要按鈕在第一眼、加減鍵 44×44、對手陣容不壓搖桿、教學按鍵）。
- `tests/node/ui-pages.mjs`：每頁電腦和手機橫向各拍一張，順便量有沒有超出畫面、按鈕互蓋、主要按鈕在不在第一個畫面。

## 18. 聲音（2026-12-26，還沒有人用耳朵聽過，數字挑的）

- `src/audio/synth.js`：即時合成的擊球、哨音、歡呼（`crowdRender` 用離線算圖做一群人的聲音）。`SFX.*` 觸發點沒有傳力道，自己看球速（`forceOf`）。
- `src/audio/bank.js`：`sound/*.mp3` 的下載、介面音效 `uiSnd(名稱)`、整頁按鈕聲（在最外層聽點擊，按鈕不用自己加）。抓不到檔案就安靜略過。
- `src/audio/music.js`：`musicTick()` 每格看現在的頁面和比分決定放哪一首（`musicWant`）、壓低多少（`duckOf`）；切到背景分頁整個停住。音量：`S.sound` 總靜音、`S.musVol`／`S.sfxVol` 0～100（沒設過是 60／80，不寫進存檔）。
- 音樂接在總線最後的軟性限幅（`MASTER.mix`），不經過壓縮器。
- 每種擊球的音量在 `synth.js` 的 `HIT_LV`（最輕、最重），順序：重扣 > 攔死 > 重落地 > 重墊 > 托球，重扣至少比重墊大 3 dB；調了要跑 `audio.mjs`。比賽音樂的底在 `music.js` 的 `MUS_BASE`。
- 回到前景時沒有恢復出聲：`musicTick` 每 1.5 秒再試，手指碰一下或按鍵也會再試。
- 伺服器送聲音檔（MIME、304、分段讀取）的檢查：`node tests/node/sound-server.mjs`（不開瀏覽器）。
- 素材用 `tools/build-sound.mjs` 做，出處在 `sound/CREDITS.md`。檢查：`node tests/node/audio.mjs`。
