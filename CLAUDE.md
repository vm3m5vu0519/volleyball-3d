# 熱血排球 3D：給 Claude Code 的專案規則

瀏覽器 3D 排球遊戲（4 人制），three.js r128，ES 模組用 esbuild 打包成單一網頁。使用者用繁體中文溝通；回覆、程式註解、介面文字、commit 訊息都用繁體中文。

## 文件（什麼時候讀）

| 文件 | 什麼時候讀 |
|---|---|
| `docs/ARCHITECTURE.md` | 改遊戲程式（`src/` 除了 `studio/`）之前。分層規則、模組邊界、事件、Intent |
| `docs/SPEC.md` | 改玩法、規則、手感之前 |
| `docs/chara-pipeline.md` | 做或修 3D 角色（頭型、臉、頭髮、身體、衣服）之前。角色製作只看這一份 |
| `docs/ai-3d-guide.md` | 使用者要看懂 AI 怎麼做 3D 角色時（白話）；`docs/ai-3d-sources.md`、`docs/ai-3d-sources-2.md` 是逐篇來源和學到什麼 |
| `docs/motion.md` | 改人物動作、踩地、貼球之前 |
| `docs/studio-design.md` | 做角色工作室、匯入角色、立繪、大招演出時。做完同步更新「實作紀錄」和分期狀態 |
| `docs/tournament-design.md` | 做全國大賽、合作關卡、角色檔案／熟練度、技能帶上場、特殊敵人（特質）時。照它的分期做，做完更新「實作紀錄」 |

設計文件記錄「定案」和「實作紀錄」；程式跟對應文件在同一個 commit 一起改。

## 目錄

- `src/`：遊戲（分層見 ARCHITECTURE.md）；`src/studio/`：角色工作室（獨立網頁）
- `dist/volleyball-3d.html`、`dist/studio.html`：建置結果，要 commit。**不要手改 dist/**，改 `src/` 後重新建置
- `skins/`：內建角色 VRM（副檔名 `.vrm.wasm` 只是為了讓網頁伺服器能傳送）
- `net/server.js`：多人連線伺服器＋靜態檔案（`/studio` 開工作室）
- `tests/node/`：Node＋Playwright 測試；`tools/`：建置與資產工具

## 每次改動後

1. `npm run build`（會先跑分層檢查 `tools/check-layers.mjs --strict`）。
2. 改到遊戲程式：`npm run compare`（或 `npm run compare:quick`）跟重構前的版本逐格比對；**遊戲行為不能意外改變**。只改工作室時，確認 `dist/volleyball-3d.html` 跟改動前相同即可。
3. 改到工作室：`node tests/node/studio.mjs`，看 `out/studio/` 的截圖。
4. 建置結果和原始碼一起 commit。

## 規則

- 分層：下層不能 import 上層；`sim`／`model`／`data`／`core` 不能碰 `THREE`、`document`、`localStorage`。
- three.js 用全域 `THREE`（CDN 載入），不要 `import ... from 'three'`。
- 遊戲本體的打包刻意不搖樹、保留頂層全域名稱（測試和連線依賴這點），不要改 `build.mjs` 遊戲那段的設定。
- 角色、素材只收允許在遊戲中使用和轉載的授權（CC0、VRM 授權允許再發佈等），作者與授權寫進 `src/data/skins.js` 的 `credit` 和 `src/shell.html` 的授權說明。
- 新角色、新動作、新演出**先放暫時分類給使用者檢查，使用者說可以才變成正式／預設**。有不清楚或遇到問題就問。
- 檢查截圖時用獨立複查：另開子代理，只給截圖和檢查清單，不給自己的判斷。
- 不要無限重試：一種做法失敗一輪就換方法或跳過，並回報。
- 換方法前先上網查別人實際怎麼做（文章和專案原始碼都要讀），不要只翻自己的舊紀錄。
- 做法換掉時，同一次就把舊做法的文件和工具刪掉（git 找得回來），不要讓互相矛盾的說明並存。
