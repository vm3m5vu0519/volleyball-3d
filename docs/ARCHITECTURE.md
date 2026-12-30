# 熱血排球 3D：架構重新設計 v1

目標：
1. 把每個系統和核心玩法拆開，各自有清楚的邊界和介面。
2. 角色拆成四個面向建模：**屬性、技能、機制（屬性怎麼影響動作）、外觀**。
3. 網路層獨立出來，替之後的多人功能（甚至伺服器權威）鋪路。
4. **呈現方式不變**：最後輸出仍是單一 HTML（`dist/volleyball-3d.html`），雙擊或網址開啟都能玩。

已定的作法：ES 模組（`import`／`export`）＋ esbuild 打包；建置和測試改用 Node；先文件、再分階段搬，每個階段遊戲都能玩、各自 commit。

**最高原則：拆完之後遊戲必須和以前一模一樣，不能有任何改變**（手感、AI、畫面、介面、存檔、連線訊息）。每個階段都用行為比對器（§9.2）和重構前的版本逐格比對，完全一致才 commit。AI 改成產生 Intent、預測等會改變行為的工作，不在這次重構範圍內。

---

## 1. 重構前的問題（2026-11 量測結果）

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

**規則（`tools/check-layers.mjs` 建置時自動檢查）：**
- 上層可以 import 下層，下層不能 import 上層。
- `sim/`、`model/`、`data/`、`core/` **不能** import `THREE`、碰 `document`／`window`／`localStorage`（存檔走 `core/storage` 介面）。所以模擬可以在 Node 裡無畫面執行，給測試和未來的伺服器用。
- `view/`、`audio/`、`ui/` 對模擬狀態**只讀**，要改狀態一律送「指令」給 sim。
- `net/` 只認得「意圖（Intent）」「快照（Snapshot）」「事件（Event）」三種資料，不直接碰球員欄位。

---

## 3. 目錄結構

2026-12-27 照實際的檔案更新。新增或搬動檔案時同一個 commit 一起改這裡。要加東西不知道改哪裡，看 §19。

```
src/
  shell.html          網頁外殼：版面、樣式、授權說明
  main.js             進入點：照順序執行各模組的 init
  app/                ── 啟動、主迴圈、把各層接起來 ──
    boot.js             啟動：載入內建模型、套用畫質、顯示主選單、開始主迴圈
    debug.js            把狀態掛到 window，給測試和主控台用
    loop.js             主迴圈：固定步長、內插、子彈時間、動態解析度
    wire.js             把各層接起來（模組載入時執行，早於所有 init）
  audio/              ── 聲音 ──
    bank.js             介面聲
    dsp.js、recipes.js  算波形的工具、每個音效的配方和音量
    watch.js            看比賽狀態出聲（哨、賽點、輸贏、自己的大招和腳步）
    synth.js            音效 SFX：即時合成、環境音、歡呼
  core/               ── 小工具（數學、DOM、存檔） ──
    base64.js           base64 → ArrayBuffer
    cloud.js            帳號＋伺服器存檔同步（伺服器端見 net/savedb.js，存在 SQLite）
    dom.js              DOM 小工具
    idb.js              IndexedDB 讀寫（自訂模型）
    math.js             數學小工具：clamp、lerp、角度內插、亂數
    storage.js          localStorage 讀寫（JSON），寫入後同步到伺服器存檔
  data/               ── 純資料，沒有規則 ──
    accessories.js      服飾與配件清單
    arenas.js           場館：一座一筆
    balance.js          玩法平衡的參數（電腦的反應和判斷、技能能量上限）
    bodyClips.js        全身動作片段（工具產生，不要手改）
    bio.js              同事原版的動作資料，每格 105 個數值（sync_upstream.mjs 搬來，不要手改）
    bodyKeys.js         手寫的全身動作：關鍵姿勢
    career.js           生涯模式的資料：行程、目標、事件、宿敵、賽程
    careerStory.js      生涯的劇本：宿敵、後來加入的隊友、畢業
    characters.js       照位置分的角色表 CHARS（從 chars/ 組）
    court.js            場地尺寸、網高、規則常數（網在 x=0，紅隊 x<0）
    cutins.js           大招演出（cut-in）的資料：主動技能發動時，一條斜色帶帶著角色特寫和技能名稱閃過畫面
    difficulty.js       難度（AI 強度）表
    drills.js           訓練項目
    entrances.js        王牌登場的字卡台詞
    feats.js            場上解鎖：條件、卡片、每位角色的池子
    fxstyles.js         個人特效的風格清單
    learned.js          從使用者打的比賽學到的打法
    lobbyArt.js         立繪清單 LOBBY_ART（從 chars/ 組）
    modes.js            比賽模式的規則：一個模式一行
    playstyles.js       打法風格、球隊戰術、個性
    proficiency.js      熟練度和配點的數字
    roles.js            位置（左攻、中間快攻、右攻、舉球）與各情境的站位
    sets.js             舉球球路（純資料）：名稱、哪個位置打哪些、球路家族
    shadowMe.js         倒影王牌的網路權重
    shadowNet.js        影子王牌的網路權重
    skilltree.js        技能總表 TSK：把 skills/ 接成一張、分支、發球大招
    skins.js            內建 VRM 角色模型清單、預設對應
    spec.js             專精：六項能力再切成十四個細項
    story.js            全國大賽的劇本（文字）和解析、檢查
    storyVoice.js       每個人自己的講法（從 chars/ 組）
    tournament.js       全國大賽：三層、十所學校（docs/tournament-design.md §4）
    traits.js           特殊敵人的特質（docs/tournament-design.md §3）
    chars/              ── 一位角色一個檔（資料、台詞、立繪），index.js 有欄位說明和「加新角色」步驟 ──
    skills/             ── 一位角色 49 招一個檔；vocab.js 是詞彙表（時機、條件、效果、後續） ──
  input/              ── 本機輸入 ──
    camera.js           鏡頭角度 CAMC 與滑鼠轉鏡頭
    devices.js          鍵盤、滑鼠狀態 INP
    keys.js             動作清單與按鍵綁定（存在 fb-keys2）
    local.js            本機玩家的意圖
    spin.js             滑鼠移動紀錄（旋球）
    touch.js            觸控操作（手機、平板）：自動偵測，不用設定
  model/              ── 角色檔案、設定、進度（不碰畫面） ──
    cardReco.js         選卡的推薦、排序、搜尋
    career.js           生涯模式的規則
    firstGame.js        是不是還沒打完過任何一場
    lineup.js           出賽前的選擇：位置、角色、外觀
    loadout.js          技能查表、等級、威力倍率、電腦挑技能
    mechanics.js        屬性怎麼變成手感：所有換算公式
    profile.js          角色檔案：外觀、熟練度、技能組合、隊友
    settings.js         玩家設定 S（存在 fb-set）
    story.js            劇情的進度和自訂劇本
    storyCast.js        劇情的選角：玩家換隊友時換人講話
    tournament.js       大賽進度
    tune.js             F2 調整面板的數值
  net/                ── 連線：房主算、成員看（見 §7） ──
    client.js           成員端：送輸入、套用快照、內插、重播特效事件
    diag.js             連線診斷紀錄
    host.js             房主端：遠端意圖、事件記錄、定時送快照
    rejoin.js           斷線、離開畫面的處理
    session.js          房間、座位、開賽、訊息分派
    snapshot.js         比賽狀態打包（NET_G 列出要送的欄位）
    transport.js        WebSocket 中轉＋WebRTC 直連
  sim/                ── 比賽的規則和電腦，不碰畫面，Node 可以直接跑 ──
    feedback.js         模擬發出的演出：訊息、震動、慢動作
    hooks.js            可以被包裝的函式（特效）：一律走 HOOKS.xxx()
    intent.js           意圖：模擬只從這裡讀玩家輸入
    ports.js            模擬層對外的接口 IO（音效、畫面、介面、連線）
    pres.js             表現狀態 PRES（模擬寫、畫面讀，不影響判定）
    step.js             模擬一格（固定步長）
    traits.js           特殊敵人特質、對策的查詢
    world.js            比賽狀態 WORLD
    actions/            ── 發球、接球、舉球、扣球、攔網 ──
      aim.js              扣球／發球的落點（真人準星、AI）
      attack.js           扣球、吊球、過網球
      block.js            起跳攔網
      pass.js             接球、一傳品質
      request.js          攻手要球
      serve.js            發球：拋球、跳發、跳飄、站飄、平飄
      set.js              舉球：選攻手、球種、舉球流程
      spin.js             旋球
    ai/                 ── 電腦 ──
      brain.js            隊伍 AI：接發分配、跑位、進攻、防守
      cover.js            隊友補位
      defense.js          防守站位：沒攔網的人各守一塊
      learned.js          電腦照學到的打法出手
      mood.js             氣勢、手感、個性
      planner.js          AI 進攻選擇、落點
      policy.js           學出來的決策
      react.js            電腦讀人：看對手的習慣做反應
      readBlock.js        AI 讀攔網
      shadow.js           影子王牌：落點交給訓練出來的網路
      shadowNet.js        影子王牌的網路計算
      skillAI.js          電腦發動技能的時機
      tipRead.js          看出吊球要一點時間
    ball/               ── 球 ──
      body.js             球撞到球員身體
      collide.js          球和場景的互動：彈跳、滾動、撞網、撞牆、死球
      physics.js          球的飛行、依目標反推初速、預測落點
    duel/               ── 攻擊對攔網 ──
      attackBlock.js      攻防核心：攻擊力 vs 攔網牆判定
      netTouch.js         擦網、觸網
    feats/              ── 場上解鎖 ──
      effects.js          場上解鎖的效果
      state.js            場上解鎖的進度和抽卡
    modes/              ── 模式 ──
      power.js            超能力排球（暫時版）的規則和狀態 WORLD.pw（別的模式是 null）；只依賴 data 和 world，physics、rally 才能呼叫它。
                          資料 data/powers.js、發動和電腦判斷 sim/ai/powerAI.js、特效 view/fx/power.js（只讀）、HUD view/hud/power.js、選能力 ui/power.js
                          低重力改的是 data/court.js 的 G、PG（只有 setGrav 能改），離開模式一定還原
      config.js           這場比賽的模式 MATCH、realMatch() 等判斷
      demo.js             主選單背景的展示比賽
      match.js            開賽設定、王牌、勝利條件、結束
      roster.js           把角色檔案、打法、戰術套到場上球員
      stats.js            比賽表現統計、賽後經驗值結算
      tour.js             大賽：照學校資料建立對手，school()
      training.js         訓練模式
    player/             ── 球員的移動和跳躍 ──
      control.js          真人玩家的輸入 → 動作（地面、空中）
      dive.js             飛撲救球
      factory.js          建立場上球員（屬性 → 跳躍高度等）
      jump.js             起跳、跳躍輔助
      motion.js           球員移動速度、跳躍曲線（屬性怎麼影響動作）
      motor.js            每一格更新球員：移動、跳躍、硬直
    rules/              ── 比賽規則 ──
      pointFacts.js       記下「為什麼得分」需要的事實
      rally.js            回合流程：開賽 matchBegin、發球、得分、輪轉
    skills/             ── 角色技能 ──
      kit.js              角色技能的引擎：條件 CK、效果、後續
      runtime.js          技能量表、集氣、發動、用掉
      team.js             團隊技能（全員進攻）
  studio/             ── 角色工作室（獨立網頁） ──
    check.js            角色模型的相容檢查
    main.js             角色工作室進入點（dist/studio.html）
    storyEditor.js      劇情編輯器
    workshop.js         大招演出（cut-in）編輯
  ui/                 ── 網頁元素的畫面 ──
    account.js          帳號（綁手機、換電腦登入）
    aceArt.js           對手王牌的半身圖、Q 版小人
    autoGfx.js          自動畫質
    career.js           生涯模式的畫面
    cutinWatch.js       什麼時候播大招演出
    entrance.js         王牌登場演出
    icons.js            介面共用的小圖示
    keybinds.js         按鍵設定介面
    lobby.js            多人連線大廳畫面
    lobbyArt.js         主選單的大廳立繪
    menu.js             主選單按鈕
    lab/                「模型與動作」頁（#vLab）：page 開關、stage 場地鏡頭、actor 人和球、moves 動作清單、player 時間軸、drive/keys 鍵盤操控、models 模型抽屜、acc 配件、video 從影片做動作、look 檢視、hit 特效、state 共用（檔案之間要回頭叫的事登記在 LBH）
    modeArt.js          每個模式頁面自己的配色和底圖 MODES
    netNote.js          多人連線的小提示條
    pause.js            暫停、結算頁按鈕
    pointArt.js         得分慶祝的立繪
    prep.js             賽前準備頁、說明頁
    preview.js          選角 3D 預覽、縮圖
    profile.js          「我的球隊」畫面：分頁骨架和按鍵
    results.js          比賽結算畫面（勝負、比分、經驗值、下一關）
    reveal.js           角色登場動畫
    roster.js           角色圖鑑
    sceneArt.js         劇情和生涯的背景、道具、情緒符號
    screens.js          頁面切換
    settings.js         設定頁
    skillArt.js         技能卡的圖案
    stage.js            展示台
    story.js            劇情播放器
    tacArt.js           戰術小圖
    tour.js             全國大賽畫面
    training.js         訓練選單
    tunePanel.js        F2 調整面板
    tutorial.js         首次遊玩教學的畫面
    profile/            ── 「我的球隊」每一頁 ──
      cardOps.js          「我的球隊」技能卡的動作：帶上、拿下、換掉、整套換上、復原
      cards.js            「我的球隊」技能分頁的畫面：帶上場的格子、篩選、卡片牆、說明欄
      fxEdit.js           「我的球隊」扣球特效的編輯區（自己和隊友共用）
      look.js             「我的球隊」外觀分頁：名字、慣用手、長相、3D 模型、備份、扣球特效
      mates.js            「我的球隊」隊友和戰術分頁
      me.js               「我的球隊」能力分頁：能力圖、配點、熟練度
      spec.js             「我的球隊」專精面板（自己和隊友共用）
      state.js            「我的球隊」各分頁共用：現在看哪一頁、選了什麼、展開哪幾列、對手學校的推薦
  view/               ── 3D 畫面和 HUD，只讀 WORLD ──
    arena.js            場館：牆、天花板、地板（資料在 data/arenas.js）
    ball.js             球的模型、光暈、旋轉
    blockCue.js         攔網時機提示
    camera.js           鏡頭模式、轉播鏡頭、震動
    crowd.js            LED 看板（目前不建立）
    cutin.js            大招演出（網頁元素＋CSS）
    featHud.js          場上解鎖的提示（左上角）
    hud.js              2D HUD：每一格照順序畫
    hudCanvas.js        HUD 用的 2D canvas
    jumpCue.js          起跳時機提示
    liveArt.js          會動的立繪
    markers.js          地面標記：落點、陰影、自己腳下的圈、準星
    netMesh.js          球網擺動
    particles.js        方塊粒子
    pointLine.js        得分的那一句話
    post.js             後製：光暈、調色
    render.js           每一畫格的 3D 繪製
    renderer.js         渲染器、場景、相機、燈光、畫質
    ribbon.js           球的拖尾
    scratch.js          共用的暫存 THREE 物件
    tell.js             發球預告指示
    trajectory.js       軌跡預覽
    character/          ── 角色模型和動作 ──
      accessories.js      服飾與配件：量測、材質、號碼布、掛到骨頭上
      animator.js         每一格擺好一個球員（poseRig）
      armEase.js          沒在碰球時的手臂
      bodyMotion.js       選片段、踩地；舊的混合和解骨架（骨頭不齊的模型、「模型與動作」頁預覽）
      bodyReach.js        貼球時手離球的差距怎麼分給骨盆、軀幹、鎖骨、手臂；身體動了以後把腳釘回去
      bodyProxy.js        中介骨架：讓一般 VRM 也能用同一套動作
      cel.js              程式模型角色的著色
    cast/               全身動作：所有 VRM 角色都走這裡（模型沒有的輔助骨只在記憶體裡補）
      cast.js             每格的動作：選片段沿用 bodyMotion.js 的 bmPick，姿勢和關節用 upstream
      style.js            手寫姿勢、個人風格換算成同事的關節角度（手肘只彎一個方向、手腕有上限）
      upstream/motion.js  同事編輯器的動作程式，原樣搬來，不要手改
      clear.js            手不要插進自己的身體
      contact.js          碰球貼合（只影響畫面）
      diveMotion.js       撲救的整段畫面
      dress.js            套件：穿脫和換裝
      faceMotion.js       臉部表情
      flex.js             上半身的彈性
      footRoll.js         踩地的腳：腳踝勾到底就抬腳跟
      groundMotion.js     地面動作的重心
      jersey.js           範例角色的便服改成球衣
      lod.js              省面版切換
      mocap.js            動作擷取片段：建立、取樣、播放、混合
      rig.js              建立角色模型、重定向、手部
      skeleton.js         骨架尺寸、骨頭名稱對照與尋找
      skins.js            角色模型（皮膚）登錄與載入
      stride.js           跑走的步頻、步幅、踩地與騰空的比例
      tails.js            替身加髮束
      toon.js             自訂角色的動漫風著色
      vrm.js              VRM 解析：骨頭對照、顏色
      vrmRuntime.js       VRM 搖擺骨（頭髮）與節點約束
    fx/                 ── 特效 ──
      custom.js           個人特效的畫法 fxSpec
      impact.js           擊球和大絕的演出
      marks.js            落地痕跡、得分亮框
      particles.js        打擊、接球、攔網、落地特效
      skillFx.js          技能發動的光柱、身上的效果
    hud/                ── HUD 的每一塊 ──
      actions.js          HUD：右下角（動作圖示、技能量表、發動中的技能、要球）
      ball.js             HUD：跟球有關的指標（擊球圈、準星、球在畫面外的水滴）
      block.js            HUD：攔網牆（對方站在網前的牆、自己起跳時蓋得到的範圍）
      board.js            HUD：比分牌、賽點、氣勢條、大賽標籤、贏球標題
      court.js            HUD：畫在場上的標記（發球落點、王牌、攻手頭上、教學瞄準的半場、腳下的光環、連線名牌）
      draw.js             HUD 共用的畫法：場上的點換成畫面座標、描邊字、圓角底板、動作圖示、按鍵圖示
      msg.js              HUD：文字訊息（判定、得分原因、訓練說明、鎖定滑鼠的提示）
      pick.js             HUD：選擇列（舉球選人和球路、這球舉給誰、發球種類）
build.mjs             打包 src/ → dist/volleyball-3d.html、dist/studio.html
net/server.js         多人連線伺服器＋靜態檔案；savedb.js 帳號和存檔
tools/
  check-layers.mjs    分層檢查、互相 import 不准變多（npm run build 會跑）
  check-data.mjs      資料表檢查：新角色、學校、特質、技能條件⋯有沒有漏（npm run build 會跑）
  skill-lint.mjs      588 招技能的張數、寫法、強度（check-data 會叫它）
  chara/              立繪、表情、角色模型、動作片段的工具
tests/node/           測試（§9.3）
```

---

## 4. 角色建模（屬性／技能／機制／外觀）

資料分成三塊：**角色的固定資料**（每個人都一樣）、**角色檔案**（玩家養成的）、**場上球員**（只在這場比賽存在）：

```
角色的固定資料（data/chars/<代號>.js，一位一檔）
├─ 身分、六項能力 st、打法 ps、髮色髮型、替身模型      → data/characters.js 組成 CHARS
├─ 立繪、小人、台詞、生涯的話                          → lobbyArt.js、storyVoice.js、career.js 各自組表
└─ 49 招技能                                          → data/skills/<場上代號>.js

角色檔案（玩家存檔，model/profile.js 的 PROF）
├─ 名字、長相 look、慣用手、模型 skin、個人特效
├─ alloc 配點、xp 熟練度、sp 專精                      ← 數字在 data/proficiency.js、data/spec.js
├─ sets 三組技能組合、cards 每張卡的熟練度
└─ mates 三位隊友、tac 戰術

場上球員（只在比賽中存在，WORLD.players，sim/player/factory.js 建、sim/modes/roster.js 套上檔案）
├─ 身分        team、slot、role、ch、owner（連線時是誰的）、human
├─ st、jumpH   有效能力（開賽時算一次）
├─ 身體        x,y,z、vx,vy,vz、yaw、跳躍、飛撲、硬直…  ← player/motor.js 更新
└─ 技能        sk 量表、skOn、skS 發動中的、tree 帶上場的 ← skills/runtime.js 更新
```

**機制層 `model/mechanics.js`**：能力怎麼變成手感（跳多高、跑多快、扣球力量、攔網強度、一傳品質⋯）的公式都在這一個檔，例如 `jumpHeight(st)`。模擬層不要自己拿 `st.jmp` 算數字，畫面和介面要顯示時也叫同一個函式。

技能的效果用「加成」表示（`sim/skills/kit.js` 的 `K(p,時機,情況)` 回傳），由用到的地方加進去。調平衡看三個地方：`data/skills/`（每一招的數字）、`data/balance.js`（電腦的反應）、`model/mechanics.js`（公式）。

外觀只有 `view/character/` 會用；sim 完全不知道角色長什麼樣子。連線時只傳用哪個模型，不傳模型本身。

---

## 5. 世界狀態（World）

| 容器 | 在哪裡 | 放什麼 |
|---|---|---|
| `WORLD` | `sim/world.js` | 比賽狀態：`players`、`human`、`ball`、`score`、`serveTeam`、`server`、`time`⋯ `state` 是 `menu／serve／play／point／over` |
| `MATCH` | `sim/modes/config.js` | 這場比賽的設定：模式、學校、局數、王牌（模式的規則在 `data/modes.js`） |
| `PRES` | `sim/pres.js` | 演出：子彈時間、震動、訊息、暫停。模擬寫、畫面讀，不影響判定 |
| `S` | `model/settings.js` | 玩家設定 |

- 開賽（單機和連線）都走 `sim/rules/rally.js` 的 `matchBegin(sim)`：比分、局數、技能、氣勢、難度的歸零只寫在這裡。**新加一個整場要歸零的狀態，加在這個函式**，不要在別的地方各寫一次。
- 要送給連線成員的欄位列在 `net/snapshot.js` 的 `NET_G`（欄位 → 放在哪個容器），加一行就會送、成員端也會自動套用。
- 不要用 `window.xxx` 在檔案之間傳狀態（`check-layers` 會擋下層的用法）。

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

- `input/local.js` 從鍵盤滑鼠產生 Intent；模擬只從 `sim/intent.js` 的 `INTENT.cur` 讀。
- `net/host.js` 把收到的遠端 Intent 交給 sim（`remoteIntent`）。
- sim 的入口是 `sim/step.js` 的 `update(dt)`。同樣的開局＋同樣的輸入＋同一個亂數種子 → 同樣的結果。

> 註：AI 仍直接寫球員欄位（`sim/ai/brain.js`），只有真人和遠端走 Intent。

---

## 7. 網路層

### 7.1 分層

```
 ui/lobby.js ── session.js ──┬── host.js ──┐
                             └── client.js ─┤
                                 snapshot.js ─┴── transport.js ── WebSocket／WebRTC ── net/server.js
```

| 模組 | 負責 | 不負責 |
|---|---|---|
| `transport.js` | 連線、重連、ping、送收字串或二進位、頻寬統計 | 不懂訊息內容 |
| `session.js` | 房間、座位、角色選擇、開賽、斷線交接 AI、房主離開 | 不碰 World |
| `host.js` | 每格把遠端 Intent 交給 sim；每 1/60 秒（`NET_DT`）送快照＋事件 | 不畫畫面 |
| `client.js` | 每 1/30 秒送 Intent；快照緩衝、內插、追趕 | 不跑 sim（第一版） |
| `snapshot.js` | 依 `NET_G`（整場共用的欄位）打包狀態、只送有變的球員欄位；`NET_FX` 是會送的特效名單 | |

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
- **快照欄位明確列出**：整場共用的已經列在 `NET_G`；球員身上的還是全部送，之後可以再定義每個欄位的型別和精度（例如座標取到 1 公分），取代現在「`for (k in p)` 全部送」。頻寬可以從約 6 KB/s 再降，也不會因為新增欄位就意外送出大物件。
- **事件走事件匯流排**：sim `emit('hit', …)`，host 訂閱後加進快照；成員端收到再 `emit`，view／audio 照常反應。取代執行期替換 `burst`、`hitFx`。
- **sim 可以在 Node 裡跑**：之後要做「伺服器當房主」（防作弊、房主斷線不散場），只要在 `net/` 加一個 headless host，載入同一份 `sim/`，這是 §24 當時評估 Colyseus 時卡住的地方。
- **為預測留位置**：`in` 帶 seq、`snap` 回 ack seq，之後成員端可以先在本機推進自己的球員、收到快照再修正，協定不必改。

---

## 8. 模擬怎麼叫畫面和聲音

沒有事件匯流排，用兩個接口：

- **特效**：模擬呼叫 `HOOKS.burst(…)`、`HOOKS.skillUse(…)` 等（`sim/hooks.js`）。房主端把它們包一層，記下名字和參數（`NET.ev`），跟著快照送給成員，成員端照樣呼叫一次（`net/client.js`）。一個特效裡面又叫另一個時只記最外層，不然成員會看到兩次。
- **音效、介面、鏡頭**：模擬呼叫 `IO.xxx`（`sim/ports.js`），`app/wire.js` 在載入時接上。Node 裡跑模擬就換一份空的 `IO`。
- 訊息、震動、慢動作：`sim/feedback.js` 的 `say`、`doShake`、`slowmo`，寫進 `PRES`。

---

## 9. 建置與測試

### 9.1 建置（`npm run build`）
1. `tools/check-layers.mjs --strict`：下層不能 import 上層、下層不能碰 `THREE`／`document`／`window`；互相 import 的數量不准變多（檔頭的 `LIMIT`，剪開了就把數字改小）。
2. `tools/check-data.mjs`：每位角色、每所學校、每種特質／條件／效果／特效／模式在各張表都有，還有技能檢查（`skill-lint`）和每一段劇情的語法。
3. `build.mjs`：esbuild 從 `src/main.js` 打包（不搖樹、頂層名稱照舊是全域），跟 `shell.html`、GLB 併成 `dist/volleyball-3d.html`；另外產生 `test.html` 和 `dist/studio.html`。

因為打包後頂層名稱都是全域，**兩個檔不要用同一個頂層名稱**（後面那個會被改名成 `X2`，測試就找不到）。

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
- `tests/node/headless.mjs`：不開瀏覽器直接跑模擬（`VB_SRC` 可以指到另一份 `src` 來比前後）。平衡、技能、連線的測試都從它開始。
- `tests/node/legs.mjs`：同一個網頁連打幾場，每一格檢查腿骨是不是有效數字（下半身不見的那個錯）。
- `tests/node/net-pair.mjs`：不開瀏覽器，一個房主一個成員對打，比兩邊的比分、氣勢、技能特效、哨音一不一樣。改連線、開賽歸零、特效後跑它。
- `tests/node/net-soak.mjs`（`npm run soak`）：真的瀏覽器長時間連線。`tests/node/studio.mjs`：角色工作室。
- `app/debug.js` 在 `window` 上提供 `players`、`human`、`ball`、`state`、`S`、`NET` 等名稱，給測試和主控台用。

---

## 10. 重構紀錄（2026-11 完成）

從 17 個串接的檔拆成現在的 ES 模組：狀態收進 `WORLD`／`PRES`／`CAMC`／`INP`、輸入走 Intent、機制公式集中、網路層分檔，每一步都跟重構前逐格比對（§9.2）。

### 為什麼 main.js 是一串 init 呼叫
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

## 12a. 觸控操作（手機、平板）

- `input/touch.js`，自動偵測、不用設定：開網頁時主要指標是手指（`pointer:coarse`）就進觸控模式；之後用哪種切哪種（手指碰螢幕→開，動滑鼠或按鍵盤→關，給有觸控螢幕的筆電）。
- 觸控模式才建立畫面上的按鈕（`#tc`）和樣式，所以電腦版的網頁內容、行為、行為比對完全不變。
- 按鈕只把「動作」記成按住／剛按下（`input/devices.js` 的 `TCH.held`、`TCH.hit`），`INP.A`／`INP.T` 跟鍵盤滑鼠一起看 → 模擬、連線（成員把動作送給房主）、本機預測都不用改。搖桿換成 8 個方向的 fwd／back／left／right。
- 左下浮動搖桿、其他地方滑動轉鏡頭（準星在畫面中央，跟滑鼠版一樣）、右下動作按鈕（照情況換：發球時是發球／跳發／跳飄，舉球員多左中右，技能鈕顯示量表）、右上暫停和全螢幕。搖桿和轉鏡頭用觸控事件（每根手指各自的編號，可以同時）。
- 觸控模式下 HUD 不畫鍵盤提示和右下的技能量表（`view/hud/` 看 `TCH.on`）；「要球／技能」標籤移到右上。手機拿直的：單機自動暫停，連線顯示「請轉成橫的」。橫向矮螢幕的選單另外縮排（只在 `body.touch` 生效）。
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
- 參數：`--clients N`、`--ws`（不直連，全部經伺服器）、`--win 5`（短場次，多測換場）、`--gfx 2`、`--soft`（沒有顯示卡時）。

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

**藍隊左右鏡射**：站位表（`data/roles.js` 的 `SPOT`、舉球路線）寫的是「自己面向網子時的左右」（負＝左）。以前兩隊直接把它當場地的 z 用，紅隊面向 +x 沒問題，藍隊面向 −x，左攻其實站在自己的右手邊（也就是兩隊的左攻隔網面對面，跟位置說明「右攻負責攔對方的左攻」不符）。

- `sim/world.js` 新增 `zm(t)`（紅 1、藍 −1）。換算只在幾個出口做：`rules/rally.js` 的 `spot()`（回傳場地座標）、`actions/set.js` 的 `laneFor`／玩家舉球的路線、`actions/pass.js` 的一傳目標、`ai/brain.js` 快攻預設點。
- 驗證（無畫面全電腦各 3000 分）：兩隊各位置扣球時的左右一致（左攻 −3.25、右攻 +3.3）；紅 1526：藍 1474。紅隊的行為沒有變，藍隊整隊左右對調，所以跟舊版逐格比對（`npm run compare`）一定不同，這次沒有跑。

## 體育館放大、掛網球可以救、隊長選 AI 隊友（2026-12-01）

使用者：「1. 場地放大一點，這樣我攔網出界至少能救到　2. 有時候掛網球，ai 是可以救到的吧，可以盡力去救看看吧　3. 多人遊戲兩邊第一個加入的人可以調整 ai 隊友，看要哪一個哪一種類型的」。

- **體育館放大**：`data/court.js` 的 `M.gz`／`M.gx`＝牆離邊線／底線多遠，6／7 → 9／10 公尺（球場本身沒變）。球碰到牆才算出界，所以場外多 3 公尺可以追。以前寫死在各處的數字都改成讀這兩個值：畫體育館（`view/renderer.js`）、球撞牆（`sim/ball/collide.js`）、球員走得到的範圍（`sim/player/motor.js`，牆內 1 公尺）、成員端預測的範圍（`net/client.js`，以前跟房主不一樣，現在同一個）、鏡頭範圍（`view/camera.js`）、觀眾和看板（`view/crowd.js`、`view/post.js`）。
- **掛網球**：以前球打到網沒過去一律當場判失分。現在照真實規則：發球掛網、已經碰滿三次才掛網＝失分；還有次數的話球是活的（`rules/rally.js` 的 `crossNet` 設 `ball.netLive＝當時的球序號`，有人再碰球序號就變、自動失效）。`ai/brain.js`：`netSave` 時把這球當成對方打過來的球去追（剛碰過球的人不能連擊，不派他）。沒救到落地照一般落地判，顯示「掛網！」（`sim/step.js`）。玩家本來就可以碰（`player/control.js` 只擋連擊和滿三次）。
  - 量測（全電腦 60 場）：掛網後球還活著 100 次，救起 65 次，其中 20 次最後贏下那一分。沒有多出連擊或四次擊球。
- **隊長選 AI 隊友**：每一隊最早坐下的人是隊長（座位的 `at`＝坐下順序，同隊換位置不變；`net/session.js` 的 `netCaptain`）。這一隊沒人坐的位置由隊長決定球員類型（角色模板，每個位置三種；訊息 `{t:'ai',i,ch}` → `netAiCh`）和外觀（原本只有房主能換，現在也是隊長）；整隊沒人坐就由房主決定。權限在房主端檢查（`netAiCan`），大廳畫面（`ui/lobby.js`）每個 AI 位置多一個類型選單、每隊標題下顯示隊長是誰。
  - 測試 `tests/node/net-captain.mjs`（兩個瀏覽器經真的伺服器）：隊長判定兩邊一致、各自只能換自己隊、硬送訊息換別隊被擋、開賽後兩邊那位 AI 是同一種。

## 15. 新技能卡的效果模組、選卡推薦（2026-12-05）

- 當時的 10 張新卡（`sim/skills/cards.js`）2026-12-27 已經改成每位角色 49 招的資料表，引擎是 `sim/skills/kit.js`（`docs/skills-design.md`）。
- `model/cardReco.js`：選卡畫面的位置適合度、推薦分數、推薦理由、搜尋文字、位置推薦組合（純資料，`ui/profile.js` 用）。

## 16. 介面共用圖示、隊友讓位、手臂避開身體（2026-12-25）

- `src/ui/icons.js`：`icon(代號)` 回傳 24×24 單色圖示、`STAT_COL` 是六項能力的顏色。能力、技能、生涯、結算、訓練共用，不要各自再畫一套。
- `sim/player/motor.js` 的 `keepApart()` 在 `sim/step.js` 所有球員移動完之後呼叫一次。會改變比賽過程，所以跟舊版逐格比對（`compare`）從第 1 格就不同是正常的。
- `view/character/clear.js` 的 `armClear()` 在 `poseRig` 最後、搖擺骨之前呼叫，只影響畫面。

## 17. 介面共用樣式、第一次進來的入口（2026-12-26）

- `src/shell.html` 的 `/*LAYER*/ … /*LAYEREND*/` 是所有頁面共用的樣式層，放在最後，會蓋過前面各頁的舊樣式。字級 `--fs-1..5`、間距 `--sp-1..5`、圓角 `--rd-1..3`、手指點得到的高度 `--tap`、動態時間 `--mo` 都從這裡拿，新畫面不要自己再定一套。字最小 12 像素。
- 主選單：每個時候只有一顆大按鈕（沒做過教學是教學，做過是快速比賽）。模型與動作、操作說明、只看角色、素材授權收在 `#menuMore`（按 `#mMore` 打開）；**測試要先點 `#mMore` 才點得到裡面的按鈕**。
- 設定「介面動畫」＝`S.uiAnim`（沒存過就當開），關掉時 `body[data-anim="0"]`，選單動態和轉場都不播。
- `src/ui/tacArt.js`：戰術選項的半場小圖。
- 出賽頁：「紅隊／藍隊」直接放在頁面上（`#pSide`），不收起來。能力點和專精點分開顯示，不要加總成一個數字。
- 開場動畫（`ui/lobbyArt.js`）：點一下跳過時，手指下面是選單按鈕就直接按下那顆；圖還沒載完玩家就已經在操作的話不播。
- 贏球（`view/hud/board.js` 的 `finale()`／`drawFinale()`）：整場或一局的最後一球打完那幾秒，畫面只留比分牌和大標題（勝利！／惜敗／拿下這一局！／這一局先讓出），其他提示都不畫；`body[data-fin="1"]` 讓手機按鍵、對手陣容用樣式收掉。賽點、局點（`matchPointTeam()`）只動比分牌：放大、加金框、分數下面掛「賽點」，不在人頭上寫字。
- 出賽頁、展示台：角色模型還沒載好時，舞台上放這個角色自己的立繪（`#pvArt`，`ui/preview.js` 的 `pvHold`），不顯示別人或素色人偶；最多等 40 秒。
- 連線頁：「開房間」和「輸入房號」兩張大卡都在第一個畫面，房間清單空白時寫下一步要做什麼。
- 配點：`AL_PS`（`ui/profile.js`）是一鍵配點的五組，每組加起來 18 點、每項最多 6 點，跟自己一點一點按的結果一樣；隊友的「幫他加好」把剩下的點加在他最強的能力上。
- 開賽演出一次只出現一種：王牌登場（`ui/entrance.js`，播的時候 `body.entOn` 藏起比分和按鍵）→ 我方先發 2.7 秒（`teamIntro`）→ 對手陣容 3.3 秒（`oppIntro`）；點一下就換下一種，那一下照樣會操作到。
- 比賽中的訊息只有一個位置：`view/hud/msg.js` 的 `msgPill`（`MSG_Y`，比分牌和賽點牌正下方，字不小於 15）。得分、提示都走這裡，一次一則；要加新訊息用 `say()`，不要另外找地方畫。
- 開場動畫整段最多 3.4 秒，圖等 1.5 秒沒到齊就用已經到的；`tests/node/ui-match.mjs` 檢查這三件事。
- `tests/node/ui-first.mjs`：手機橫向第一次進來的流程（動畫中點按鈕、主要按鈕在第一眼、加減鍵 44×44、對手陣容不壓搖桿、教學按鍵）。
- `tests/node/ui-pages.mjs`：每頁電腦和手機橫向各拍一張，順便量有沒有超出畫面、按鈕互蓋、主要按鈕在不在第一個畫面。

## 18. 聲音（2026-12-27，還沒有人用耳朵聽過，數字和頻譜圖挑的）

- **沒有背景音樂**：`src/audio/music.js`、設定的「音樂音量」、`sound/music-*.mp3` 的下載都拿掉。2026-12-28 使用者說還是很吵，再拿掉：每一分的得分小旋律、合成的歡呼（`crowd.js`）、環境底噪、滑鼠移過的聲音。換局、賽點只剩低鼓；輸贏各一段 2～3 秒的短句，不循環。
- **全部用程式合成，不下載任何聲音檔**（`sound/ui.mp3` 也不用了）。檔案：
  - `src/audio/dsp.js`：在陣列上算波形的工具（雜訊、滑音、共鳴、鈴、鋸齒波、回聲、收尾），Node 也能跑。
  - `src/audio/recipes.js`：每個音效的配方和音量 `lv`（分貝）。**改音色、大小聲只改這裡**。
  - `src/audio/synth.js`：總線、事先算好的版本（`BANK`）、播放 `sndPlay`、比賽用的 `SFX`。
  - `src/audio/watch.js`：每格只「看」比賽狀態就出聲：發球哨、賽點、輸贏、自己的大招、鞋聲；切到背景分頁停住。連線成員端看到的狀態一樣，不用另外傳。
  - `src/audio/bank.js`：介面聲。
- **擊球**：扣球分輕、一般、重三級（球速 11～28 公尺／秒換成力道，0.3、0.68 分級），完美扣球再加一層低音和尾音；吊球、站飄發球、被打飛、界外落地、碰網柱各有自己的聲音。
- **大招**：沒有旋律，只有風聲和撞擊；只有自己的出聲（以前五種樂器、八個人輪流放，聽起來像一直有配樂）。
- **哨音**：得分 0.4 秒、局末一短一長、終場兩短一長；發球哨只在每局第一球吹。
- **鞋聲**：急停或轉向才「吱」，全場每 1.4 秒最多一聲；起跳、落地只有自己的出聲，撲地每個人都有。以前一分鐘 127 聲裡鞋聲佔 62 聲。
- **不破音**：大聲的走壓縮器，小聲的（鞋、介面、底噪）繞過去，最後一起過軟性限幅（最大 0.885）。壓縮器門檻不能低、反應不能快，不然扣球開頭那聲「啪」會被壓掉。
- **不會卡**：開聲音後趁空檔算好，每次只算 2～4 毫秒；還沒算到就要用時當場算一個。同時最多 28 個聲音（手機 16），滿了先丟鞋聲和介面聲。
- **每次不一樣**：每種 1～9 個版本不連續重複，音高和音量再各差一點。左右照鏡頭看到的位置，遠的比較小聲、比較悶、殘響比較多。
- 檢查：`node tests/node/audio.mjs [音效|比賽]`。

## 19. 要加新的 X，改哪裡（2026-12-27）

每一項都是照現在的程式寫的。共同的收尾：`npm run build`（會先跑分層檢查和 `tools/check-data.mjs`，漏掉的表會直接列出來）→ 沒帶技能時的比賽不能變 → 更新 §3 的目錄。

**角色**
1. 複製 `src/data/chars/` 裡任一個檔改內容，在 `chars/index.js` import 並放進 `CHAR_LIST`。欄位說明在 `chars/index.js` 檔頭。場上代號 `ch` 定了就不能改（存檔記的是它）。
2. 技能：`src/data/skills/<ch>.js`（49 招，主動 20 放前面）＋ `skills/index.js`。
3. 模型：`src/data/skins.js` 的 `TEMP_SKINS` 加一筆（`ch` 填這位）；圖檔放 `skins/_temp/art/`、`expr/`、`chibi/`、`live/`；授權寫進 `src/shell.html`。
4. 劇情：`src/data/story.js` 的 `STORY_JOIN`；`src/data/careerStory.js` 的 `bond.<id>.2`、`bond.<id>.4`、`career.pal.<id>`；`src/data/career.js` 的 `CAR_MATES`。
5. 名字只有一個字或是男生：`src/model/storyCast.js` 的 `SC_NM`、`SC_BOY`。

**技能**
1. 改 `src/data/skills/<角色>.js` 裡的那一筆，寫法在 `vocab.js` 檔頭（時機 `ev`、條件 `if`、後續 `th`、疊層 `stk`）。
2. 存檔記的是第幾招（`oh1-7`），只能原地改，不要調換順序；說明文字自動產生，不要手寫數字。
3. `node tools/skill-lint.mjs <角色> -v` 看強度和說明；`node tests/node/skill-use.mjs`、`balance-check.mjs` 量實際影響。

**技能效果**
1. `src/data/skills/vocab.js` 的 `MOD.<時機>` 加一項：`t` 說明、`w` 大約值幾分、`max` 單招上限、`flag`／`sc:0`。
2. 在算那個動作的檔讀它：扣球、吊球 `sim/actions/attack.js`，接球 `pass.js`，舉球 `set.js`，發球 `serve.js`，攔網 `sim/duel/attackBlock.js`（電腦讀攔網另外看 `sim/ai/readBlock.js`），跑跳 `sim/skills/kit.js` 的 `kRun`、`kJump`。
3. 沒帶技能時 `K()` 回傳空的，寫成 `X.新效果||0`，結果才不會變。
4. 圖示：`src/ui/skillArt.js` 的 `EMK`。沒有程式讀它的話 `check-data` 會擋下來。

**技能條件**
1. `src/data/skills/vocab.js` 的 `COND` 加一項：`t` 說明、`f` 大約多常成立、`on` 哪些時機能用。
2. `src/sim/skills/kit.js` 的 `CK` 加同名的函式 `(p,c)=>真假`；`c` 是呼叫 `K(p,時機,c)` 的地方帶進來的情況，缺欄位就到那裡補。
3. 要記住之前做過什麼：這一分的放 `R(p)`，這一場的放 `Mm(p)`（都在 `kit.js`，每場開始由 `kInit` 清掉）。

**動作片段**
1. 同事的片段：`tools/chara/three/build_clips.mjs` 的 `USE` 加一行（來源、裁切、碰球 `key`、離地 `up`、著地 `down`）再跑它，產生 `src/data/bodyClips.js`（不要手改）。手寫的姿勢：`src/data/bodyKeys.js`。
2. `src/view/character/bodyMotion.js`：同一種動作的其他版本加進 `bmVars`；全新的動作在挑片段的地方（`bmPick` 一帶）決定什麼時候播。
3. 名字開頭有意思：`spike*`、`serve*`、`bump*`、`block*`、`set*`、`dive*` 會套用那一種動作的時間線，不要亂取。
4. 檢查：`tests/node/motions.mjs`、`body-clip.mjs`、`contact.mjs`（手和球有沒有對上）。

**個人動作風格**
1. 現在沒有「某位角色專用」的資料欄位：`bodyMotion.js` 的 `bmVar` 是照場上第幾個人輪流用不同版本。
2. 要做的話：在 `src/data/chars/<代號>.js` 加欄位（例如 `mot:{spike:'spike1'}`），`bmVar` 先看 `p.ch.id` 對應的角色，沒寫才照現在的輪流。
3. 只能換片段，不能改擊球的時間點（`key` 對準碰球那一刻），不然手感會變。
4. 電腦的「打法風格」（愛打直線、愛吊球）是另一件事：`src/data/playstyles.js` 的 `PSTYLE`，角色檔的 `ps` 選一種。

**模式**
1. `src/data/modes.js` 的 `MODE_RULE` 加一行：`name`、`real`（算不算正式比賽）、`own`（用不用自己的角色檔案）、`pts`（一局幾分）。
2. 程式裡問 `realMatch()`、`ownProf()`、`soloMatch()`（`src/sim/modes/config.js`），不要問 `MATCH.mode==='…'`。
3. 還沒收進表裡、每個模式真的做法不同的地方，列在 `modes.js` 檔頭（對手強度、結束後記到哪裡、結束畫面的按鈕⋯），照著看一遍。
4. 入口按鈕在 `src/shell.html` 的 `vMenu` 和 `src/ui/menu.js`；頁面配色在 `src/ui/modeArt.js` 的 `MODES`。

**學校**
1. `src/data/tournament.js`：`SCHOOLS` 加一所（欄位說明在檔頭）、`TIERS` 排進一層、`SCOUT` 寫偵察報告。
2. 王牌的 `look` 要是同一個位置的角色代號，`traits` 從 `src/data/traits.js` 選。
3. 劇情：`src/data/story.js` 的 `<學校>.pre`、`.win`、`.lose`。
4. 生涯賽程：`src/data/career.js` 的 `CAR_MATCH`、`CAR_MATCH_Y`。

**劇情**
1. 大賽寫在 `src/data/story.js`，生涯寫在 `src/data/careerStory.js`；語法在 `story.js` 檔頭，也可以用角色工作室的劇情編輯器寫。
2. 新的場景、道具、音效、情緒符號：名字加進 `STORY_BG`、`STORY_PROP`、`STORY_SE`、`STORY_EMO`，圖畫在 `src/ui/sceneArt.js`，播放在 `src/ui/story.js`。
3. 什麼時候播：比賽前後自動照代號播；其他地方呼叫 `playStory(代號)`；幕間寫進 `STORY_BEFORE`。
4. 檢查：`check-data` 會跑每一段的 `storyCheck`；看畫面在網址後面加 `#story=<代號>`。

**音效**
1. 配方：`src/audio/recipes.js` 加一筆（音色、大小聲 `lv`、版本數）。
2. 比賽音效：`src/audio/synth.js` 的 `SFX` 加一個名字；模擬層用 `IO.SFX.<名字>()` 叫它。只要看比賽狀態就知道該響的，寫在 `src/audio/watch.js`。
3. 介面聲：`src/audio/bank.js`。遊戲沒有背景音樂，也不下載聲音檔。
4. 連線時成員端要聽得到的，要跟著會送出去的事件走（`src/net/host.js` 記錄、`src/net/client.js` 重播）。

**介面頁**
1. `src/shell.html` 加 `<div class="page" id="vXxx" hidden>`；`src/ui/screens.js` 的 `PAGES` 加進去，要在打開時重畫就在 `show()` 加一行。
2. 新檔 `src/ui/<頁>.js`：`renderXxx()` 畫內容，事件放 `init_ui_xxx()`，在 `src/main.js` 最後面呼叫。
3. 按鈕寫 `data-go="vXxx"` 就會切頁；圖示用 `src/ui/icons.js`，共用樣式見 §17。
4. 「我的球隊」裡加分頁：`src/ui/profile/<分頁>.js`，再到 `src/ui/profile.js` 的 `PGS`、`renderProfile()` 接上。

**設定**
1. `src/shell.html` 的 `vSet` 加一列 `<div class="seg" data-k="名字">`，每個選項 `data-v="數字"`；按鈕、亮起來、存檔都是自動的（`src/ui/settings.js`）。
2. 預設值：`src/model/settings.js` 的 `S`。舊存檔沒有這一項也會吃到預設。
3. 放在哪個分頁：`settings.js` 的 `SETG`（沒列到的歸「比賽」）。改了要馬上生效的，在同一個檔的點擊處理加一行。
4. 模擬層讀設定要小心：連線時以房主的為準，不要用會讓兩邊算出不同結果的設定。

**特效**
1. 個人特效的新風格：`src/data/fxstyles.js` 的 `FXS` 加一筆，`src/view/fx/custom.js` 的 `fxSpec` 三段（`spk`、`trail`、`land`）各加一個分支；要新圖樣就加在同一個檔的 `FXT` 貼圖。漏畫任何一段 `check-data` 會擋。
2. 擊球、攔網、大絕：`src/view/fx/impact.js`；技能身上的光：`skillFx.js`；粒子的產生和上限 `FXLIM`：`particles.js`。
3. 模擬層叫特效一律走 `HOOKS`（`src/sim/hooks.js`），房主才錄得到。會送給成員的特效名字列在 `src/net/snapshot.js` 的 `NET_FX`。
4. 用特效自己的亂數，不要呼叫 `rnd()`（會改變比賽的亂數順序）。

**場館**
1. `src/data/arenas.js` 的 `ARENAS` 加一筆（欄位說明在檔頭），`arenaOf()` 決定什麼時候用；大賽是照層級代號（`local`、`city`、`nation`）自動對應。
2. 畫法在 `src/view/arena.js`，燈光在 `src/view/renderer.js`。使用者指定素面、木地板、沒有觀眾。
3. 球場尺寸、網高在 `src/data/court.js`，那是規則，不要為了場館改。
