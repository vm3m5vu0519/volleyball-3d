---
name: chara-studio
description: 幫這個遊戲做原創角色：寫設定卡和標籤 → 產手遊立繪等級的 2D 候選給使用者挑 → 選定主圖 → 從主圖改出轉 3D 用的站姿 →（之後）轉成有骨架的 VRM 放進暫時分類。使用者說「做原創角色」「做立繪」「再出一輪」「幫我做 XX 這個角色」時用。
---

# 原創角色工作流程（暫時版）

做法照 MECH-CORDON 立繪工房（提示詞結構、候選總表、從主圖改圖、獨立複查），但這台沒有獨立顯示卡，產圖改用 Hugging Face 上的公開空間，**只用免費額度，不用任何付費的東西**。紀錄寫在 `docs/studio-design.md` 的「原創角色」各段，做完同步更新。

## 規則

- 只取畫風方向（手遊立繪：七頭身以上、臉小、四肢修長、細節多、黑白底配一個強調色、機能風混運動服），**不照任何既有角色**。
- 模型只用授權允許放進公開遊戲的（現在：Animagine XL 4.0，CreativeML Open RAIL++-M；Qwen-Image-Edit，Apache-2.0）。換模型前先查授權。
- 成品一律是暫時版，使用者說可以才變正式。每一輪候選都要給使用者看圖（用 SendUserFile 傳總表和推薦的幾張原圖），不要只給路徑。
- 請求裡只放提示詞和圖，不帶個人資料。權杖在使用者資料夾的 `.hf_token`（或環境變數 `HF_TOKEN`），不可以寫進專案、不可以印出來。
- 額度用完時 API 回 `產圖失敗：null`。這不是程式壞掉，隔天再跑，不要一直重試。

## 一、設定卡和標籤（`tools/chara/looks.mjs`）

1. 在 `LOOKS` 加一個角色：`zh` 是中文設定卡（【人設】【臉】【髮型】【服裝】【姿勢】【不要出現】），`prompt` 是 Danbooru 風格英文標籤，`neg` 是這個角色不要的。
2. 標籤骨架：`1girl, solo, original, 年齡體型, 髮, 眼, 表情, 服裝配件…, black and white color scheme, <強調色> accents`。
3. **提到的東西都會被畫出來**，角色沒有的不要寫；要壓掉的寫進 `neg`（別的髮型、別的顏色、露肚、緊身衣等）。
4. 共用的畫風詞 `STYLE`、固定負面 `NEG`、姿勢 `POSES` 在同一個檔。沒有細節詞和放大的圖偏平，不到立繪水準。

## 二、產候選給使用者挑

```
node tools/chara/gen2d.mjs <id> --n 8 --seed <起始種子> --up 1
```

- 輸出 `art/originals/<id>/cand/full-<種子>.png` 和總表 `sheet-full.html`。`--up 1` 是放大 1.5 倍（1248×1824），一定要開。
- 全身姿勢可以每個角色不同：在 `LOOKS.<id>.pose` 寫這個角色自己的姿勢標籤（沒寫就用共用的 `POSES.full`）。
- 自己先看每一張，列出問題（多出的顏色、亂碼字、球或手的位置怪、肌肉線太重、衣服跑掉），推薦 2～3 張。
- 把總表截圖和推薦的原圖傳給使用者，請他挑一張或說要改什麼。不滿意就改標籤再一輪（換一組種子）。
- 使用者選定後：複製成 `art/originals/<id>/master.png`，之後這個角色的所有圖都從主圖改，不重新產。

## 三、從主圖改圖（姿勢、修圖）

```
node tools/chara/edit2d.mjs <輸入圖> <輸出圖> "<英文指示>" [--seed 11]
```

- 指示＝`<要改什麼> <KEEP：逐項寫出這個角色的臉、髮、眼、每一件衣服> <畫風和背景：same anime art style, plain pure white background, no text>`。
- 轉 3D 用的那張：正面、A 字站姿（手臂離身體約 40 度）、手空著、外套穿好、全身入鏡、平光、沒有影子。光影和遮擋會直接烤進模型。
- 每個姿勢出 2～3 個種子挑。
- **這支工具寫好時當天額度已用完，還沒成功跑過一次**；第一次跑要先確認輸出正常。

## 四、看圖複查

要給使用者之前，重要的圖（主圖、轉 3D 用的站姿）開兩個獨立子代理複查：只給圖的路徑和下面的清單，不給自己的判斷。兩份都列的問題直接重做。

- 手指數目和形狀正常；手腳沒有多出或接錯。
- 臉、髮色、眼睛顏色和設定卡一致；沒有多出設定卡沒有的顏色或配件。
- 沒有文字、亂碼、標誌、浮水印。
- 衣服每一件都在、左右沒有畫錯邊；鞋子兩隻一樣。
- 背景是乾淨的白或淺灰；全身入鏡沒被切。
- （轉 3D 用的）左右對稱、手臂沒貼著身體、沒有拿東西、沒有明顯的方向光和影子。

## 五、轉成 3D（還沒做，流程未定）

- 找到的現成流程是 Charakuru（立繪 → 頭和身體分開生成 → 綁骨 → VRM 1.0），但它依賴 Tripo（免費方案的產出是公開、非商用）和 Codex。使用者要求不付費，所以要先找免費又授權乾淨的圖轉 3D（Hugging Face 上的公開空間），再用 Blender 綁骨、轉 VRM。**做之前先跟使用者確認路線**，並說清楚臉部品質的風險。
- 遊戲的載入器 VRM 0.x 和 1.0 都吃。成品改名 `.vrm.wasm` 放暫時分類，跑相容性檢查和截圖複查，授權寫進 `src/data/skins.js` 的 `credit` 和 `src/shell.html`。

## 不要無限重試

同一種做法失敗一輪就換方法（標籤、指示、種子）或回報，不要一直重跑。

## 附：Blender 環境（2026-12-05 裝好並實測）

- 免安裝版 Blender 5.3.0 在 `%LOCALAPPDATA%\Programs\Blender\blender-5.3.0-windows-x64\blender.exe`（用 winget 裝會卡在要管理員權限的視窗，所以改用壓縮檔）。
- VRM 外掛：`blender.exe --online-mode --command extension install --sync -e vrm`。
- 無頭模式實測可用：`blender.exe -b --python 腳本.py -- 參數`，`bpy.ops.import_scene.vrm(filepath=…)`、`bpy.ops.export_scene.vrm(filepath=…)`（匯出前把骨架設成作用中物件）。用遊戲內建的 seed 角色匯入再匯出成功（VRM 1.0、141 根骨）。
- **不要呼叫 `bpy.ops.wm.read_factory_settings()`**，它會把外掛關掉；要清場景就逐一刪物件。

## 附：立繪去背，給大廳用（2026-12-05，暫時版）

主圖定稿後，去背成透明底 WebP，放進遊戲大廳（紀錄在 `docs/studio-design.md`「實作紀錄 2026-12-05：大廳立繪」）。

- 環境（工具端獨立的一套，不進專案；**不要動同資料夾的 `venv`、`python`、`models`**）。只需要建一次：
  ```
  %LOCALAPPDATA%\Programs\uv\uv.exe venv %LOCALAPPDATA%\chara-local\venv-cut --python 3.11
  %LOCALAPPDATA%\Programs\uv\uv.exe pip install --python %LOCALAPPDATA%\chara-local\venv-cut\Scripts\python.exe "rembg[cpu]" pillow numpy
  ```
  分割模型 isnet-anime（約 176 MB）第一次跑會自動下載到 `%LOCALAPPDATA%\chara-local\cut-models\`。
- 去背：
  ```
  %LOCALAPPDATA%\chara-local\venv-cut\Scripts\python.exe tools/chara/cutout.py art/originals/<id>/master.png art/originals/<id>/lobby.webp --check out/lobby
  ```
  `--h 1600` 成品高度、`--q 86` 品質（檔案目標 400 KB 以內；晴是 128 KB）。內顯電腦約 20 秒。
- 一定要看 `--check` 輸出的三張檢查圖（`cut-<檔名>-dark／magenta／alpha.png`），再放大看頭髮、白衣服、鞋子、外套邊緣：沒有破洞、沒有亮邊、沒有殘留的底色塊、腳和球都在。產的圖底色常常不是純白（晴是淺灰綠），工具會自己量底色。
- 放進遊戲：把成品複製成 `skins/_temp/art/<id>.webp`（暫時分類），在 `src/data/lobbyArt.js` 加一筆（代號、名字、背號、位置、強調色、台詞照設定卡的人設寫一句、圖的寬高、授權），`npm run build && node tests/node/lobby.mjs`，看 `out/lobby/` 的截圖，再開獨立子代理複查。
- 分割失敗（人被切掉一大塊）時不要一直重跑：換 `--model`（例如 `isnet-general-use`、`u2net`），再不行就回報。

## 附：本機產圖（2026-12-05 裝好並實測，暫時版）

雲端額度用完時改用這台的內建顯示晶片（Intel Arc 130V）跑，不用任何付費的東西、不需要管理員權限、執行時不連網。

- 指令（介面、檔名跟 `gen2d.mjs` 一樣，提示詞同樣讀 `looks.mjs`）：
  ```
  %LOCALAPPDATA%\chara-local\venv\Scripts\python.exe tools/chara/gen2d-local.py <id> --n 4 --seed <起始種子> [--up 1]
  ```
  已有同名的檔會跳過（要覆蓋加 `--force 1`）；`--out <資料夾>` 可以改輸出位置（不寫總表）。
- 環境都在 `%LOCALAPPDATA%\chara-local\`（不在專案裡）：`venv`（Python 3.12＋openvino 2026.5、optimum-intel、diffusers、torch CPU 版）、`python`（uv 裝的 Python）、`models\animagine-xl-4.0-openvino-int8`（Hugging Face 上 MiKl-LS/animagine-xl-4.0-openvino，別人用 optimum-intel 官方轉檔空間轉好的，授權同原模型 openrail++；UNet 是 8 位元權重壓縮，4.2 GB）、`ov-cache`（編譯快取，**每一種「尺寸×提示詞段數」約 3 GB**，可以整個刪掉，下次會重新編譯）。uv 在 `%LOCALAPPDATA%\Programs\uv\uv.exe`。
- 速度（實測）：832×1216、28 步，每張約 60 秒（每步 1.8 秒）；每次啟動另外要 1～2.5 分鐘載入模型，所以一次用 `--n` 多出幾張比較划算。`--up 1`（放大成 1248×1824，做法跟雲端空間相同）每張約 4～5 分鐘，其中放大後的解碼要用 CPU（顯示晶片的共用記憶體不夠，會 CL_OUT_OF_RESOURCES），而且要先出完全部小圖才換放大用的模型。
- 記憶體：程式尖峰約 8～9 GB，整台可用記憶體會被吃到見底（靠分頁檔撐），跑的時候其他程式會變慢；不要同時跑兩份。
- 長提示詞不會被截斷：跟雲端空間用的 `lpw_stable_diffusion_xl` 同一種做法（每 75 個 token 一段分開編碼再接起來，支援 `(標籤:1.2)` 和 `\( \)`），也照雲端空間自動補上 `masterpiece, high score, great score, absurdres`。
- 跟雲端版的差別：同一個種子畫出來的圖**不一樣**（亂數來源不同、8 位元權重）；畫質同級，但球衣上常出現號碼和亂碼小字（雲端版也會），要靠多出幾張挑。
