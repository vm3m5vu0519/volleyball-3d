# 熱血排球 3D

瀏覽器 3D 排球遊戲（4 對 4），玩法參考 Free Ball。three.js r128，單一網頁，不需要安裝。

## 怎麼玩
- **線上／單檔：** 打開 `dist/volleyball-3d.html`（需要連網載入 three.js 和角色模型；角色模型要和 `skins/` 放在同一層，用網址開啟）。
- **離線包：** `npm run build && python3 tools/make_offline.py` 產生 `out/熱血排球3D.7z`，解壓後直接雙擊 `index.html`。

操作：WASD 移動、滑鼠轉視角、空白鍵跳、左鍵扣球／發球、Shift+左鍵跳發、F 吊球、右鍵接球（移動中按是飛撲）、E 攔網、Q 叫球。

## 架伺服器（多人連線）
- **一鍵部署（Windows）：** 專案拉下來後雙擊 `deploy/部署伺服器.bat`：自動抓最新版、裝 Node.js／套件、建置、組 `out/play`、開防火牆 port、啟動伺服器並顯示網址。參數：`-Port 9000`、`-AutoStart`（登入時自動啟動）、`-Tunnel`（Cloudflare 臨時網址）。
- **手動：** `npm run build && npm run stage`，然後在 `out/play` 執行 `node server.js 8787`。
- **帳號和存檔：** 從伺服器開的遊戲會自動把存檔同步到伺服器的 SQLite（`out/play/save/`，要 Node.js 22.13 以上；備份就是複製這個資料夾）。設定頁最上面可以綁手機號碼，換電腦時在舊電腦產生連結碼、新電腦輸入號碼＋連結碼登入（不發簡訊）。玩家兩台電腦都不見時：`node server.js code 09xxxxxxxx` 產生連結碼。詳見 [docs/ARCHITECTURE.md §11](docs/ARCHITECTURE.md)。

## 專案結構
程式碼是 ES 模組，依系統分層（詳見 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)），建置時用 esbuild 打包成單一網頁。

| 路徑 | 內容 |
|---|---|
| `src/main.js` | 進入點：依固定順序初始化各模組 |
| `src/core/` | 工具：數學、DOM、localStorage、IndexedDB、伺服器存檔同步 |
| `src/data/` | 靜態資料：場地常數、位置、角色、難度、關卡、技能樹、訓練、內建模型、配件 |
| `src/model/` | 角色領域模型：賽前陣容與外觀、成長（等級／屬性點）、技能樹配點 |
| `src/sim/` | 核心玩法（不畫畫面）：比賽狀態、球員動作、球的物理、發球／接球／舉球／扣球／攔網、攻防判定、AI、技能、比賽與訓練模式 |
| `src/input/` | 鍵盤、滑鼠、按鍵綁定、鏡頭角度 |
| `src/net/` | 多人連線：連線、房間與座位、快照、房主端、成員端 |
| `src/audio/` | 合成音效 |
| `src/view/` | 3D 畫面：渲染器、場館、球、角色（骨架、動作、VRM、配件）、特效、鏡頭、HUD |
| `src/ui/` | DOM 畫面：選單、設定、賽前準備、技能樹、培養、訓練、大廳、套皮編輯器、動作擷取工具 |
| `src/app/` | 啟動、主迴圈、設定、跨系統狀態、除錯相容層 |
| `src/shell.html` | 網頁外殼（選單、設定、介面） |
| `src/studio/` | 角色工作室（獨立網頁 `dist/studio.html`，伺服器路徑 `/studio`；見 [docs/studio-design.md](docs/studio-design.md)） |
| `net/server.js` | 多人連線伺服器（Node 18＋，不需要套件） |
| `skins/` | 內建角色（VRM，副檔名 .vrm.wasm 只是為了讓網頁伺服器能傳送） |
| `pose/` | 動作擷取用的 MediaPipe Pose 模型 |
| `tools/` | `vrmshrink.py`、`make_offline.py`（離線包）、`check-layers.mjs`（分層檢查）、`refactor/`（這次重構用的轉換工具） |
| `tests/node/` | 行為比對器（見下方） |
| `tests/*.py` | 舊的 Playwright 測試（Python） |
| `docs/ARCHITECTURE.md` | 架構設計 |
| `docs/SPEC.md` | 設計規格與每次修改紀錄 |
| `legacy/volleyball-2d.html` | 2D 版「熱血排球大會」（3 對 3，像素風）。3D 版的 AI 決策就是參考它寫的 |

## 建置與測試
```bash
npm install                      # esbuild、Playwright、three
npx playwright install chromium
npm run build                    # 產生 dist/volleyball-3d.html 與 test.html
npm run compare:quick            # 行為比對（選單＋短比賽，約 1 分鐘）
npm run compare                  # 完整行為比對（12 個情境，約 30 分鐘）
node tests/node/probe.mjs ai_match   # 玩法統計：攔網結果、一傳評分分布（調數值時看效果）
node --no-warnings tests/node/mass.mjs --points 20000   # 無畫面大量模擬（不開瀏覽器，約 1 萬分／2 分鐘）：回合長度、得分原因、攔網人數、攔網彈出的速度角度與追不追得到
node --no-warnings tests/node/shots.mjs out/s --team 6 --n 6   # 截圖：AI 代打一場，每隔幾格截一張（看角色模型、動作、畫面提示）
npm run serve                    # 在 http://localhost:8765/test.html 提供網頁（給舊的 Python 測試）
```
行為比對器把重構前的版本（commit `835f1f8`）和現在的版本用同樣的亂數種子、時鐘和輸入各跑一次，逐格比對遊戲狀態、3D 與 HUD 像素、存檔和連線訊息（說明見 ARCHITECTURE.md §9.2）。**只整理程式、不改玩法的修改，必須完全一致。**刻意修改玩法時，比對當然會不一樣，這時改用 `--base <新的 commit>` 當基準。

## 素材授權
- 千駄谷篠、千駄谷澀、櫻田文莉也、Vita、Vivi、Victoria、髮型範例、暗黑澀：© pixiv Inc.，VRoid Studio 範例模型，CC0
- 三葉（three-vrm-girl）、藍葉（VRM1_Constraint_Twist_Sample）：© pixiv Inc.，three-vrm／VRM 規格範例模型
- Seed-san：© VirtualCast, Inc.，VRM Public License 1.0
- Mannequin_F：Quaternius Universal Animation Library 2，CC0 1.0
- three.js（MIT）、MediaPipe Pose（Apache License 2.0）
