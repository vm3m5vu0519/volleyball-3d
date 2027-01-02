# AI 做 3D 角色：讀過的資料和學到什麼

這是 [AI 做 3D 角色：白話說明](ai-3d-guide.md) 的來源清單，2026-12-31～2027-01-01 讀的，共 231 條（230 起是之後補的）。第二批 252 篇在 [第二份清單](ai-3d-sources-2.md)。先看那一份就好，想查某一句話是誰說的再來這裡找。

**可信程度**

- 大部分網頁是工具整理過再給我看的，不是逐字原文；圖片和影片沒看。**數字要寫死進程式之前，先回原頁核對。**
- 多數是一個人的經驗，不是實驗結果。公釐數是他自己那個模型的尺寸。
- 有些來源很薄（只有介紹、清單或提案），照樣列出並註明。
- 別人的模型和程式碼只學方法，不複製。

## 中文：貼文、專案文件

Threads 沒登入看不到回覆，只讀到主文。同一個專案的不同文件各列一條。

1. [darklian2 個人頁](https://www.threads.com/@darklian2)（約 2027-01-01（頁面只寫幾小時前））
   - 沒給頭髮規則時，AI做出來是一團海草。頭髮是最難的部分。
2. [darklian2 頭髮指南主文](https://www.threads.com/@darklian2/post/DhpoCKTI11M)（約 2027-01-01）
   - 順序：先做頭冠殼 → 每束照參考圖刻、接到殼上。除髮尾外禁止急轉（他自己設約 60 度，依角色改）。髮束要分層、不可互穿。貼圖直接照參考圖畫。
   - 主要失敗：只有 2D 圖時AI判斷不了深度。做法：先用 Tripo 出白模，讓AI照著立體刻。用 Opus 5.6，第三次才到展示的樣子，仍在精修。
3. [darklian2 同主題較早一版](https://www.threads.com/@darklian2/post/Dhpfxb9I2hr)（約 2027-01-01）
   - 內容與上一條幾乎相同：頭冠殼、約 60 度、分層不穿、用生圖補髮束參考、AI自己寫程式檢查。
4. [darklian2](https://www.threads.com/@darklian2/post/Dhnd0HWCD4i)（約 2026-12-31）
   - 只有一句：物理和穿模跟頭髮、臉一樣麻煩。沒有步驟。
5. [zeppeilintsai 第三章（表情鍵）](https://www.threads.com/@zeppeilintsai/post/Df2B9sbH5zT)（2026-11-17）
   - 先備好頭模、身模、正面頭像三個檔，連同 skill.md 給 Claude（至少 Opus 5.5）。用檢視器逐一拉表情鍵、開關眨眼和說話。一般檢視器不做虹膜遮罩，看到虹膜穿眼皮不一定是模型壞。其他章節只在 YouTube 標題看到，沒讀到。
6. [aistart_up 介紹 Charakuru 2.0](https://www.threads.com/@aistart_up/post/Dgpe1HjEn8B)（2026-12-07）
   - 全身圖 → AI操作 → Tripo 生模型 → Blender 組裝 → VRM 1.0。沒有細節。
7. [character-3d・README](https://github.com/CheshireMew/character-3d)
   - 兩條路：從零做、或精修外部生成模型。參考圖裡猜的部分要標「猜」。
8. [character-3d・SKILL.md](https://raw.githubusercontent.com/CheshireMew/character-3d/main/SKILL.md)
   - 髮型剪影優先於細絲。最弱的角度不能用其他角度抵。改了看不出差別就換方法，先排除舊版本、改錯零件、投影看錯。程式有跑、面數變多、誤差變小都不能代替看圖。
9. [character-3d・references/hair.md](https://raw.githubusercontent.com/CheshireMew/character-3d/main/references/hair.md)
   - 短髮分五區：中瀏海、外撇瀏海、側髮、後髮、呆毛；另有髮帽和內層。相鄰束只有三種關係：相接（共用邊、不疊兩層共面薄片）、覆蓋（寫明誰在前，根到梢都成立）、開縫（寫明露出的是底髮、皮膚還是背景）。
   - 等寬等厚一圈會像管子。寬髮片先定兩側邊，再用 4u(1−u)×弧高 鼓起中間。「整片像一頂帽子」先藏掉覆蓋束，看是底層缺、外層太寬、還是幾層擠在同一深度。
   - 瀏海漏亮縫：先修外層深度，不可以塗色、塞細絲或整體加厚蓋掉。
10. [character-3d・references/hair-revision.md](https://raw.githubusercontent.com/CheshireMew/character-3d/main/references/hair-revision.md)
   - 先在原線稿從髮尖往回追整束，再對模型；圈只表示位置。分叉：上段共用同一片連續面，分支從零偏移慢慢離開。根埋在別的網格裡不等於相連。
   - 接縫檢查和厚度檢查分開做：先看兩邊在空間中有沒有接上，再看從哪裡看得穿。看穿問題要用無光照純色：頭一色、每束一色。不可宣稱「任何角度都不漏」。
11. [character-3d・references/hairlab.md](https://raw.githubusercontent.com/CheshireMew/character-3d/main/references/hairlab.md)
   - 每束的截面、寬、厚、扭轉沿弧長變化。交叉規則要寫 over / under / 從哪裡開始 / 間距 mm / 哪個視角，間距容許 0.005 mm，不夠或循環就不准套用。限制不過不能建置，但可以預覽。自動檢查不涵蓋：完全被包住的件、細絲、動作中的碰撞。
12. [character-3d・references/face-revision.md](https://raw.githubusercontent.com/CheshireMew/character-3d/main/references/face-revision.md)
   - 用來對齊的量，不能再拿來證明一致。每隻眼約 40 像素時，眼角差 1 像素約等於 1.4 度，放大圖不會變準。一次只改一層。臉寬要在去掉頭髮的灰模上驗。
13. [character-3d・references/generated-models.md](https://raw.githubusercontent.com/CheshireMew/character-3d/main/references/generated-models.md)
   - 生成模型先分辨是顏色、法線、輪廓還是接縫問題。融成一塊的頭髮可以局部修邊，但不算已分束的工程。禁止整件統一平滑、體素重建。
14. [character-3d・references/rigging.md](https://raw.githubusercontent.com/CheshireMew/character-3d/main/references/rigging.md)
   - 兩層衣服：外層權重照內層對應點複製。每點最多 4 根骨。權重要留一個沒參與求解的姿勢來驗。碰撞數變少不能掩蓋關節反折。
15. [character-3d・references/model-guide.md](https://raw.githubusercontent.com/CheshireMew/character-3d/main/references/model-guide.md)
   - 髮型拆成前、側、後、翹束；每組都要能單獨成立。裝回時從後髮開始。圖上看不到的髮尖數不能用鏡像補。補圖越補越不像時，回定稿找第一處偏離，停止補圖。
16. [character-3d・references/animation.md](https://raw.githubusercontent.com/CheshireMew/character-3d/main/references/animation.md)
   - 瀏海、側髮、後髮分開擺，後髮較慢停；根部固定。驗證要看最後上色畫面，控制器數值有動不代表看得見的頭髮有動。抽幾個姿勢不能證明整套動作不穿。
17. [character-3d・references/garments.md](https://raw.githubusercontent.com/CheshireMew/character-3d/main/references/garments.md)
   - 穿模先改衣服（版型、厚度、權重、碰撞距離），不刪身體面。要藏身體就用可開關的遮罩，原網格保留。裸身版本不能跟著漂。
18. [StalinLoveYouForever・README](https://github.com/StalinLoveYouForever/Blender-Anime-Modeling)
   - 拆成模型、手、頭髮、動作、臉五個技能。固定機位、多視角、過渡影格、目標格式都驗過才交。
19. [StalinLoveYouForever・anime-turnaround-modeling/SKILL.md](https://raw.githubusercontent.com/StalinLoveYouForever/Blender-Anime-Modeling/main/anime-turnaround-modeling/SKILL.md)
   - 參考要四組：全身正側背、頭部正斜側背、全身連續轉圈、頭部連續轉圈。全身圖看不出頭部細節；三張靜圖輪播看不出角度之間的遮擋。
20. [StalinLoveYouForever・blender-anime-model/SKILL.md](https://raw.githubusercontent.com/StalinLoveYouForever/Blender-Anime-Modeling/main/blender-anime-model/SKILL.md)
   - 順序：頭頸白模 → 無髮五官和轉頭輪廓 → 大塊髮型配目標材質 → 細髮 → 全身。沒改善就回到較好的版本換路線。
21. [StalinLoveYouForever・blender-anime-face/SKILL.md](https://raw.githubusercontent.com/StalinLoveYouForever/Blender-Anime-Modeling/main/blender-anime-face/SKILL.md)
   - 驗收先關線看整張臉自不自然，再同機位描線疊圖，最後才處理技術問題；技術改完再從審美看一次。
22. [StalinLoveYouForever・blender-anime-hair/SKILL.md](https://raw.githubusercontent.com/StalinLoveYouForever/Blender-Anime-Modeling/main/blender-anime-hair/SKILL.md)
   - 三階段：大髮塊 → 小髮塊 → 碎髮。避免等寬圓管、黏厚、眼角急彎。分組數多、或靜態沒穿插，都不能證明有層次。挑染要跟著那束的表面和變形走。
23. [StalinLoveYouForever・anime-turnaround-modeling/references/form.md](https://raw.githubusercontent.com/StalinLoveYouForever/Blender-Anime-Modeling/main/anime-turnaround-modeling/references/form.md)
   - 正面標根、最寬、彎點、尖；側面找同一批點加深度。會捲的束同一高度會經過兩次，要照根到尖的順序配對。側面像紙片時，厚度和朝向分開試。
24. [blender-anime-reconstruction・README](https://github.com/cclodty/blender-anime-reconstruction)
   - 已知限制：頭髮還原度隨角度變；沒有做綁骨、物理、動畫。
25. [blender-anime-reconstruction・SKILL.md](https://raw.githubusercontent.com/cclodty/blender-anime-reconstruction/main/blender-anime-reconstruction/SKILL.md)
   - 光頭四面都過才准做頭髮。每輪指明角度和部位，只改一組相關變數。連兩輪只有小進步就停：重新放大描圖，或確認參考圖互相矛盾。誤差較低但像度或剪影變差，留整體較好的版本。
26. [blender-anime-reconstruction・references/build.md](https://raw.githubusercontent.com/cclodty/blender-anime-reconstruction/main/blender-anime-reconstruction/references/build.md)
   - 一張視圖表管所有裁切、旋轉角、每公尺像素、中線。讀點放大 8～10 倍加格線。建網格前先把中心線疊回圖上。難的部位（瀏海、後髮）做兩個不同做法的候選，並排選一個。底子錯就重排髮束，不要逐點補。做的人不能自己審。
27. [blender-anime-reconstruction・references/look.md](https://raw.githubusercontent.com/cclodty/blender-anime-reconstruction/main/blender-anime-reconstruction/references/look.md)
   - 貼圖暗部和燈光暗部取較暗的一個，不要相乘。頭髮會投影、不接收影子。描邊約為畫面高的千分之三，全身上限約 2.8 mm。開口面沒有描邊，邊緣要往內折約 3 mm。髮絲線從根到尖連續。
28. [blender-anime-reconstruction・references/strokes.md](https://raw.githubusercontent.com/cclodty/blender-anime-reconstruction/main/blender-anime-reconstruction/references/strokes.md)
   - 睜眼和閉眼的線條用同樣的行列數，轉角和最高點要對應。工具只擋翻面，過了不代表完成。
29. [blender-anime-reconstruction・references/sections.md](https://raw.githubusercontent.com/cclodty/blender-anime-reconstruction/main/blender-anime-reconstruction/references/sections.md)
   - 用斜面的遠側臉輪廓反推每一層截面多飽滿。單一輪廓不能唯一決定形狀，留一個視角不參與求解當檢查。
30. [blender-anime-reconstruction・references/finish.md](https://raw.githubusercontent.com/cclodty/blender-anime-reconstruction/main/blender-anime-reconstruction/references/finish.md)
   - 先做有厚度、往內收的頭冠殼，再排主束。每束必須從頭皮或另一束底下長出。瀏海像瓦片依序疊，底面平順。從中段開始收窄。髮尖不要正對任何主要鏡頭（兩個正側面都算）。用許多窄束填體積近看像繩子。
   - 必看參考圖沒有的角度：另一側、左右偏 30 度、兩個後斜、俯視。評審指出最嚴重的是瀏海結團、樹樁髮尾、細束太多。沒穿插卻閃爍，查近乎共面的重疊。
31. [blender-anime-reconstruction・references/pitfalls.md](https://raw.githubusercontent.com/cclodty/blender-anime-reconstruction/main/blender-anime-reconstruction/references/pitfalls.md)
   - 耳邊像假髮＝髮殼在耳上方切成直線。髮尾像樹樁＝最後一小段才收窄又正對鏡頭。想換髮尾方向要重排中線，不能靠扭角。外翹髮尾在每張圖都是剪影，立體上不可能同時成立，要記下放棄哪張圖的哪段。交件圖要從交出的檔案重拍。
32. [blender-anime-reconstruction・scripts/tress.py](https://raw.githubusercontent.com/cclodty/blender-anime-reconstruction/main/blender-anime-reconstruction/scripts/tress.py)
   - 每點 [x,y,z,寬,厚,扭轉]，按弧長等距取樣，預設 32 圈、每圈 16 點，截面方向用平行傳遞。導向線反折（點積 < −0.96）直接報錯。**完全沒有穿插檢查**，要另外做。
33. [MRelay・PR #64 頭髮重做：上面一體、下面才碎](https://github.com/2233admin/MRelay/pull/64)（2026-12-24）
   - 每組是一整片，上面光滑、往下才裂。三階段 form（外形）→ cut（切開）→ mesh（加線），前兩段不細分。籠子約 2.6 萬三角、全四邊。背面不見頭皮，插入頭部小於頭高 4%。當時未過：髮尾太直、側看瀏海裡面是空的。
34. [MRelay・issue #67 頭髮灰模流程](https://github.com/2233admin/MRelay/issues/67)（2026-12-28～30）
   - 細分後才改形會把毛病藏起來。「沒破洞、全四邊」的檢查漏掉 11 個折疊面。側視圖其實偏了約 16 度，害瀏海像帽簷。
   - 實測（18 束成品）：單張圖猜深度，表面誤差 22.5%、剪影重疊 0.61；四張視圖 4.5%、0.79。兩輪不過就換做法。拿掉側視圖，側面誤差 0.043 → 0.276。仍未解：頭頂折面、髮尾、側髮。
35. [MRelay・issue #60 Q 版角色總表](https://github.com/2233admin/MRelay/issues/60)（2026-12-24）
   - 使用者退件三點：尾巴太直、側瀏海空心像帽簷、後腰太碎。要求：少數大片、每片一張連續網格、先畫邊線再鋪面、任何角度不露頭皮。數字只擋明顯的錯，好不好看只能看圖。
36. [MRelay・hair-modeling/SKILL.md](https://raw.githubusercontent.com/2233admin/MRelay/main/src/mrelay/agent/skills/bundled/hair-modeling/SKILL.md)（日期不明（2026-12 下旬））
   - 最完整的一份可執行規格。頭髮是「被剪開的曲面」，不是管子。里層先、外層後。先拆組：頭皮層、里層、後髮左右片、鬢髮、側瀏海、瀏海三片、飄絲 3～5 根（最後）。整頭約 2～3 萬三角。
   - 單束：彎向只有一個；從根到尖 7 段上限 90/90/60/35/35/35/35 度；輪廓先彎後回超過 10 度算 S 形、報錯；最寬在全長 0.3～0.6；0.5～0.8 處開始收（預設 0.62）；影片實測整束總彎 60～115 度、每段 8～16 度。剪口不超過較短束的 87%。
   - 離頭距離（頭寬 2.1 為單位）：瀏海正中 0.14、尖 0.05；太陽穴收到 0.05；頭皮層 0.02；頭頂到後腦 0.15～0.2；上下層至少差 0.05；根埋入 0.03。
   - 關卡：正面墨線對上 ≥90%、側面 ≥85%；背面露頭皮 0；插入頭部 ≤頭高 5%；臉側離頭 ≤頭高 9%；瀏海與臉之間露白 ≤3%。盲審分 S/A/B/C，有 B 或 C 就退。同一問題改兩輪數字無效就換結構。
   - 綁骨：**權重按位置分，不按髮片分**；里外層同一處用同一套骨。垂髮 7 串 4 節、瀏海 5 串 2 節。互穿 >1% 代表分組錯，拉伸 >5% 代表骨串太少。
37. [three-line-hair README](https://github.com/YILING0013/three-line-hair)（日期不明）
   - 每束三條線：兩條輪廓、一條厚度。壞了改線再轉，不碰網格。畫的人和審的人分開，通常兩三輪。
38. [three-line-hair SKILL.md](https://raw.githubusercontent.com/YILING0013/three-line-hair/main/SKILL.md)
   - 審稿規則不給畫的人看；不把自己的判斷告訴審的人。一輪一個資料夾，變差就退回上一輪。使用者的話原封轉達。
39. [YILING0013・references/画线.md](https://raw.githubusercontent.com/YILING0013/three-line-hair/main/references/画线.md)
   - 由里到外：里層 → 中層 → 外層大束 20～30 → 副束碎髮。里層先做，不然會像帽子從中間頂出來。根、露出、抬起是三個不同位置；全長一成處寬度約為最寬的三分之一。厚度約為寬的 1/3～1/2。脊線偏一邊，相鄰束交替。
   - 看得見的大束要逐束照圖畫，不可用迴圈加亂數。圖上的髮型常比頭模大，照抄會離頭皮 8～9 cm，要統一收 1～2 成。厚度往頭內長，離頭高度小於厚度就會扎進頭。
40. [YILING0013・references/审稿.md](https://raw.githubusercontent.com/YILING0013/three-line-hair/main/references/审稿.md)
   - 蓋住根不等於長出來：看露出時多寬。好的束第一圈接近零寬，到全長 30～40% 才最寬；被退的稿第一圈就有 30～70%。整體加粗補縫，仍然像貼上去。只調 14 束瀏海的根段、髮尖不動，就自然了。
   - 根部 20 度內只抬 5～8 mm。必看：正、左右側、背、左右斜前、頂、斜上、耳邊仰視、後頸。檢查順序：單看里層 → 整體形 → 根 → 體積 → 髮尖 → 細絲 → 露頭皮和穿插；前面不過不往後。
41. [character-rig-craft](https://github.com/YILING0013/character-rig-craft)（日期不明（影片 2026-12-22））
   - 30 多版、345 個問題，約九成當時就有證據可看出，只是沒多拍一張。掃描抓不到緩慢塌陷，也不知道像不像人。
42. [tressform・README](https://github.com/Lynays/tressform)
   - 單層開放薄面、視覺零厚度；會影響剪影的才做幾何，其餘給貼圖。側編低髻只用 4,280 個四邊面。作者建議先用單視圖，多視圖還有副作用。沒有測過 Claude。
43. [tressform・SKILL.md](https://raw.githubusercontent.com/Lynays/tressform/main/SKILL.md)
   - A～G 七關；有問題回到最早出錯的那關。一次一個原因。沒改善就換假設，不要反覆加密、平滑、疊束。貼圖關掉形狀仍要成立。
44. [tressform・references/layers.md](https://raw.githubusercontent.com/Lynays/tressform/main/references/layers.md)
   - 貼合段順著母面、過渡段把抬起分到多排、自由段才照重力。黑線或轉動閃爍查相切、共面、重複面。禁止全局合併近點。
45. [tressform・references/diagnosis.md](https://raw.githubusercontent.com/Lynays/tressform/main/references/diagnosis.md)
   - 「藏掉外層是圓殼，裝回來像一圈葉子」＝相鄰束邊緣、最寬處、收窄時機都同步；回主面重分。單束像手肘折＝彎集中在一排，要按弧長攤到兩側。
46. [tressform・references/envelope.md](https://raw.githubusercontent.com/Lynays/tressform/main/references/envelope.md)
   - 粗模先看得出方向、轉折、落點。沒有參考的區域，同一束要從兩個方向追得通才准往下。短髮：從分縫繞過頭頂到整齊下緣，檢查覆蓋和下緣節奏。
47. [tressform・references/visual-review.md](https://raw.githubusercontent.com/Lynays/tressform/main/references/visual-review.md)
   - 三次看圖：基礎形、組合後、終稿。終稿先不看標註獨立描述，再對原圖。暫時藏外層拍的圖不能證明已修好。
48. [tressform・references/strand-design.md](https://raw.githubusercontent.com/Lynays/tressform/main/references/strand-design.md)
   - 最寬處決定髮量落點。正面一樣，側面仍要設計。髮尖方向由倒數幾排決定。把所有點壓到同一點會產生退化面。控制籠自己交叉時，細分救不了。
49. [tressform・references/surface.md](https://raw.githubusercontent.com/Lynays/tressform/main/references/surface.md)
   - 控制排放在根、貼合、最寬、轉彎、離開、分叉、尖。只改控制線方向不算過。不准用封閉橢球或背殼撐輪廓；頭殼只能當臨時支撐。
50. [tressform・references/repetition.md](https://raw.githubusercontent.com/Lynays/tressform/main/references/repetition.md)
   - 查等距、同步、鏡像：根間距、缺口高度、最寬處、收尖處。禁止用亂數擾動來降低相似度。
51. [tressform・PR #4（V0.3）](https://github.com/Lynays/tressform/pull/4)（2026-12-24）
   - 加入單片試作：先試一片瀏海，看側面轉折和髮尖。當時還沒在 Blender 實測。
52. [tressform・PR #6（V0.4）](https://github.com/Lynays/tressform/pull/6)（2026-12-28）
   - 自動找出擋住的髮片並分組隱藏。普通修正後同機位和相鄰角度複拍。
53. [tressform・作者 B 站頁（只有簡介）](https://www.bilibili.com/video/BV1fUU5z1EZr/)（2026-12-19）
   - 先大片連續面再分束，細節交給貼圖；灰模多角度對了才上色。
54. [SuZhouANIME README](https://github.com/SuZhouANIME/anime-character-modeling)（日期不明）
   - 兩個常見病：臉越改越不像；正面變好、側面漂走。附九視圖檢查。
55. [SuZhouANIME 脸型保护.md](https://raw.githubusercontent.com/SuZhouANIME/anime-character-modeling/main/references/脸型保护.md)
   - 動手前寫四行：目標、證據與排除、可動與鎖定、失敗條件。至少留一個沒參與造型的視角。修好一個機位但別處退步就退，即使誤差數字變小。
56. [SuZhouANIME B线_可编辑建模.md](https://raw.githubusercontent.com/SuZhouANIME/anime-character-modeling/main/references/B线_可编辑建模.md)
   - 正面不決定鼻尖深度和後腦長度；側面不決定遠眼。沒有頭髮內容。
57. [thebsf README](https://github.com/thebsf/anime-character-3d)（日期不明）
   - 0/35/60/90 度驗臉。零穿插不代表沒被包住或跨影格穿過。
58. [thebsf modeling.md](https://raw.githubusercontent.com/thebsf/anime-character-3d/main/references/modeling.md)
   - 先擋出瀏海、側、後的負形。俯視看根有沒有包住頭骨。扁截面，防截面突然翻轉。白髮配白衣要用明度、色溫、線寬分開。
59. [thebsf deformation.md](https://raw.githubusercontent.com/thebsf/anime-character-3d/main/references/deformation.md)
   - 附著點先跟對身體，再談模擬。低頭、轉肩、抬手各測前髮、領口、袖口。快動作穿模：縮小步長、加碰撞次數；碰撞距離太大會浮。
60. [POTATOPKING README](https://github.com/POTATOPKING/anime-highpoly)（日期不明）
   - 四階段，每階段審過才往下。髮飾先放，再排頭髮。
61. [POTATOPKING hair-flow.md](https://raw.githubusercontent.com/POTATOPKING/anime-highpoly/main/references/hair-flow.md)
   - 每個視角存三層目標線：外輪廓、瀏海、主束可見邊；中心線不能代替。同一束跨視角同編號。逐束量平均、P95、最大偏差；全圖找最近線會配錯束，整頭剪影重合不代表瀏海和主束對。不准為不同相機做兩版髮型。
62. [nooneuse PR #98](https://github.com/nooneuse/agent_character_creator/pull/98)（2026-12-25）
   - 三種頭髮路線可分區混用：變截面立體束、弧面髮片、三股辮。幾何鎖防止動到別的零件。九個固定機位重拍，重拍不會自動算過。
63. [lmy414 PR #17（11 Claude 娘）](https://github.com/lmy414/ai-chan-sheets/pull/17)（2026-12-27）
   - Opus 5.6 寫 Python 生成，約 17.2 萬三角、612 根骨。已知問題：頭花太小太外、領巾太寬、拿書的手不自然。
64. [WangChengYeh/Avatar PR #266](https://github.com/WangChengYeh/Avatar/pull/266)（2026-12-03）
   - 用光頭裸模叫生圖，頭髮位置會亂飄；改成模型先戴髮穿衣再產參考圖。頭髮外形容許 10 mm，作者說還沒校準；俯仰視沒量。
65. [darioonlyhas1ball/rigged-character-3d](https://github.com/darioonlyhas1ball/rigged-character-3d)（日期不明）
   - 全程式生成，約 34 萬三角、61 骨（頭髮 9 根）、每點最多 4 骨；卡通著色、描邊、頭髮擺動在 three.js 即時算。
66. [stevenke1981/blender-character-decision-loop](https://github.com/stevenke1981/blender-character-decision-loop)（日期不明）
   - 用模型打分不可靠：整體 2.47，錯誤角度對照也有 2.45。作者叫大家別單看總分，改看放大對照、逐項、剪影。
67. [re-forest/blender-haiemesh-skill](https://github.com/re-forest/blender-haiemesh-skill)（日期不明）
   - 檢查清單：開口邊、非流形邊、負縮放、單束自交、跨束重疊、對頭和肩領的穿插數、UV 範圍。沒給門檻。
68. [beverlyyywang-crypto/blender-layered-hair](https://github.com/beverlyyywang-crypto/blender-layered-hair)（日期不明）
   - 髮尾斷層是上下層長度差太多（約 282 與 392 mm），補一組約 349 mm 的過渡束才接上。
69. [Cyrene-zhi/toon-studio](https://github.com/Cyrene-zhi/toon-studio)（日期不明）
   - three.js。螢幕空間描邊加外殼描邊兩套。輕量 Verlet 髮尾物理、肩部避讓範圍、後髮防穿手臂。示範模型約 6.95 萬三角。
70. [sdbds/qinglong-CPP3Dmodeling-skills](https://github.com/sdbds/qinglong-CPP3Dmodeling-skills)（2026-12-31 封存）
   - 無髮頭部目前是 PASS 才解鎖頭髮。跳過的檢查只能寫 SKIPPED，不能寫 PASS。法線差只供參考，不當關卡。
71. [控場AI 12 道工序](https://kongchang.com/articles/tong-yang-shi-opus-5-6-wei-shi-yao-ni-de-aijian-mo-zhe-yao-cao-12dao-gong-xu-qua)（2026-12-31）
   - 三視圖矛盾先定規則（例如以正面為準）並寫下來。剪影重疊 0.89 才往下。頭髮 UV 拉直，根上梢下。瀏海硬、長髮軟。該角色 85 條骨鏈、72 個碰撞體。表情要等布線定稿後才做。
72. [控場AI Opus 5.6 純程式動畫實測](https://kongchang.com/articles/claude-opus-5-6chun-dai-ma-dong-hua-shi-ce-mei-kan-hua-mian-ru-he-suan-jie-zou)（2026-12-28）
   - 3D 人物偏塑膠、多處穿模（袖子穿梯子、翅膀穿手臂）。模型沒看動畫播放，只從靜態影格和數字推斷。
73. [zirin 立繪變 2D 角色](https://vocus.cc/article/6b1d91a7fd89780001755993)（日期不明）
   - 單件都對，錯在零件之間的關係。每個檢查要用修正前的壞版本測，確認抓得到，再用好版本確認不誤報。不用總分驗收，逐項標位置。
74. [奕鈞老師 司馬遷 3D](https://vocus.cc/article/6affb875fd897800017d852d)（日期不明）
   - 單張圖生成時，正面領口被帶到背面。第一次只驗一個動作。
75. [AIGC Laboratory](https://aigc-lab.tw/posts/3d7a9c21)（2026-11-05）
   - 手貼身、腳併攏、拿道具的姿勢會綁壞；改 A 姿勢（手張約 45 度、無道具、正交、無影子）才好。約 200 萬三角、60 MB 壓到約 2 MB。
76. [B 站 Gemini 4 Neon＋Tripo＋Blender（簡介和章節）](https://www.bilibili.com/video/BV1AsyszuEBc/)（2026-11-20）
   - 頭和身體分開做，各四個候選。分頭、髮、上身、下身、配飾五組。後髮和披風間距重調、擺動鏈重接，用慢放比。
77. [B 站 GPT-6.3 Astra 人物建模（簡介）](https://www.bilibili.com/video/BV13UU4zNECm)（2026-12-18）
   - 全程式，49,139 根毛髮曲線、建模 4 小時 29 分。寫實路線，面數對瀏覽器不適用。
78. [B 站 Tripo＋GPT 6 Astra（簡介）](https://www.bilibili.com/video/BV1wme264E8D/)（2026-09-18）
   - 只有流程大綱：提示詞 → Tripo → Blender 擺姿勢 → 頭髮裙子會動。沒有做法細節。

**人寫的傳統教學**

79. [輕微課 日系頭髮學員筆記](https://www.qingwk.com/note/data-7960/hottest)（只讀到約 20 萬／27.8 萬字）
   - 起點四種：髮旋、瀏海、分縫、髮際線；鮑伯類常從分縫或髮旋。先大片再細分。大小比 3:7、4:6，避免 5:5。髮尾不要鋸齒或等分。反方向的束只留幾根。畫圖筆記，不是建模。
80. [網易 二次元短髮畫法](https://www.163.com/dy/article/GI34BTBG05384DRQ.html)（2021-08-23）
   - 先有頭再有髮。髮片像軟布條，從頭頂髮旋往外放。分前髮片、其餘、後髮片。鬢角末端不要含糊。畫圖教學。
81. [站酷 畫好二次元頭髮](https://www.zcool.com.cn/article/ZMTE4ODc3Ng==.html)（約 6 年前）
   - 先定髮旋再順著畫。層次靠陰影形狀和小轉折，不是靠顏色和高光。畫圖教學。
82. [火星時代 遊戲角色頭髮思路](https://jiaocheng.hxsd.com/course/content/10219/)（2019-11-12）
   - 瀏海和後面分開搭大形，再加亂、再加細節。後面比頭略高，多幾層引導線避免穿。
83. [火星時代 Maya 頭髮三法](https://jiaocheng.hxsd.com/course/content/937/)（2018-11-17）
   - 面片法：先做貼頭皮的，再做髮型，最後用小片蓋接縫。前面比後面細緻。不斷換面片方向讓各角度都好看。
84. [朱峰社區 Maya 頭髮](https://www.zf3d.com/News.asp?id=15110)（2015-08-10）
   - 與上一條同源、較早的版本。多記一點：一次全選控制線會讓頭髮穿進肩膀，要分區做。
85. [CSDN 遊戲毛髮全流程](https://blog.csdn.net/uchihalyn/article/details/105421906)（2020-05-07）
   - 髮根要沒入頭皮；各角度不可露頭皮；根和尖比中段細。
86. [CSDN 遊戲頭髮建模與貼圖](https://blog.csdn.net/weixin_45964488/article/details/125562070)（2022-07-16）
   - 大片做完先從每個角度確認蓋滿頭；避免髮片重疊；先做的編號小（半透明排序用）。
87. [GameRes 寫實頭髮](https://www.gameres.com/forum/t/862153)（2020-02-13）
   - 插片分三層：打底、過渡、最外層。只詳寫最外層。
88. [百度雲 3ds Max 角色教程](https://cloud.baidu.com/article/10158010)（2026-11-18）
   - 重點是髮型結構清楚，不是根數；大形不清楚時加束只會更亂。先分瀏海、側、後。
89. [掘金 二次元卡通渲染進階](https://juejin.cn/post/7080373125514756126)（2022-03-29）
   - 瀏海影子用頭髮遮罩沿光方向偏移，比陰影貼圖好控。眉毛透過頭髮用模板緩衝。描邊寬度隨距離開根號修正。
90. [VRoid 中文文件 髮型](https://docs.rosin-tech.com/latest/vroid-studio/vroid-studio-gong-neng-jiao-xue/gong-neng-jie-shao/fa-xing)（日期不明）
   - 有獨立的「底層頭髮」蓋頭皮。骨 1～16、固定點 0.01～0.99、硬度 0～1、碰撞半徑 0～0.1。

## 日文：文章

「AI 製作」40 篇、「人寫的髮型教學」22 篇、「搖晃和穿模」2 篇。

91. [Claude Opus 5.6だけでイラストに忠実な3Dキャラを作る方法](https://note.com/ashizawakamome/n/nb39ff6cd8873)（2026-12-24）
   - 先做頭髮才定頭型，頭一改頭髮就要重做；結論是先定光頭。頭髮遮住的額頭、太陽穴是猜的，每側差 7〜8 mm；補「無髮頭」參考圖後差 1 mm 內。
   - 只有正側背會讓額頭到下巴變直線，要補 45° 圖。在圖上畫線＋寫長度回饋，四輪 10→4→4→2 處。
   - 首版後腦有破洞、髮飾埋進頭髮；剪短側髮後，後面的髮尾露出來（由另一個 AI 檢出）。
92. [Opus 5.6 の3D性能を Blender で試した](https://note.com/mashiro_pearl/n/n9ab7abd899a1)（2026-12-26）
   - 一句話做全身，髮型和衣服每次都不一樣、側臉扁。臉單獨做 8 輪、約 3 小時 53 分。
   - 一次修太多會矯枉過正（側面誤差 0.39%→0.69%→0.40%→0.31%）。有些「進步」只是換了相機或光，所以相機、顏色、線寬要鎖住。
   - 生成的各角度參考圖互相矛盾，要先定哪一張優先（他選側面）。綁骨 6 次都沒做頭髮和裙子的物理；抬頭時辮子浮成水平。
93. [Opus5.5に3頭身キャラをBlenderとUnityで制作のTIPS](https://zenn.dev/kawauchi_lab/articles/9901baf3166198)（2026-10-16）
   - AI 只看一兩張圖就說完成，側面其實穿模。檢查項：內層頂點跑到外層外 =0、衣服頂點陷進皮膚 =0、破洞用射線測、邊長比 0.4〜2.5。
   - 檢查器本身會錯：先用已知答案的案例測它；要檢查「實際送進引擎的網格」（Blender 過、Unity 細分後穿）。改一處就整個重建重測。
   - 手指彎曲軸猜錯，調四輪角度都沒用。被人叫停 14 次，約 12 次是 AI 自己看數字就能發現的。
94. [AI×Blenderでゲーム用キャラ素体の作成に挑戦した記録](https://zenn.dev/yy7613/articles/c150ef962ccc1f)（2026-09-29（11-08 更新））
   - 每次改動先宣告：目標、影響範圍、固定邊界、比較角度。同一種失敗兩次就換方法。每版留編號。
   - 頭髮先畫四向草圖（輪廓、髮際、量塊、流向、髮尾、層次）再生成；髮根透鏡形斷面。檢查：頭皮露出、自相交、髮身相交、6 方向×3 光的黑白邊界。
   - 皺摺要用比邊長更大的尺度量，否則會有 800〜900 個假警報。
95. [同・面の流れ・陰影・左右差](https://zenn.dev/yy7613/articles/3106575bd449f9)（2026-10-24）
   - 每次修改都是有些區變好、有些變差；要分區量，整體平均會蓋掉退步。細分幾乎不改善不平（0.231→0.233），要動頂點位置。
96. [下絵からアニメ調の髪をモデリングした記録（最相關）](https://zenn.dev/yy7613/articles/921a7fe3ffffc7)（2026-11-08）
   - 短鮑伯採用：上半是一張貼頭的厚板，在有線的地方割成「舌」。割口以下 120 mm 以上才改成髮束，短的維持板。全部做成束時自相交 8；長髮全做板則不合格。
   - 髮旋是沿中線的短線，不是一個點。6 區（前、左右側前、左右側後、後）。瀏海把髮束並排會在頭頂出現放射狀暗溝（寬 9〜11、深 2.3〜2.6 mm），改成一張板用線割。
   - 束：透鏡斷面，寬厚比 1.5〜3.5（板 ≥5）；離髮尾 30 mm 處寬 ≤15 mm；最寬處在全長 0.6〜0.85；不捲的尾角 ≤70°；先變細再彎。
   - 長髮三層：內 寬30〜40/厚10〜13、中 寬20〜30、外 寬16〜25/厚6〜9 mm；鄰束重疊 25〜40%；層距 13〜18 mm。
   - 髮尾：裙擺中央做 V，兩側舌尖蓋上去；鮑伯末端由 3.3×0.59 變 0.42×0.23 mm。太早變細，縫變約 3 倍；寬度撐到離尾 60〜100 mm 再收。
   - 自動加細舌兩次都讓相交大增，改成只在參考圖看得到的地方手動宣告。宣告 14 mm 實測 20 mm，要量實物回推。
   - 生成時自相交 0，變形後變 3：合格只看變形後。全過也可能像窗簾。規則愈加愈硬，改成先做好一束再放大到全部。
   - 形狀用無線的素色看，線稿最後才加。6 節骨比 5 節更差。作者說背面仍像觸手，未完全解決。
97. [AIにキャラクター画像から3Dモデルを作ってもらった結果](https://note.com/finite_archive/n/nf593c4ab4e9f)（2026-09-20）
   - 會操作 Blender 不等於會做好看的角色；比例和輪廓不像。沒有數字、沒有修正過程。
98. [イラスト1枚からVRM Charakuru×Codex×Tripo](https://note.com/snapreplica/n/n1605e480d558)（2026-11-29）
   - 耳邊和後頸的頭髮跟臉黏在一起，要再分割一次。頭髮、衣服、緞帶先分開才能做搖晃（18 條鏈）。大衣＋百褶裙仍穿模，未修。
99. [髪のリアリティは大事【AI修正】](https://note.com/catap_art3d/n/n7425e4f93b5c)（2024-07-05）
   - 是在 2D 圖上用 AI 修頭髮，不是建模；對我們幾乎沒用。
100. [2026年のAI振り返り⑤](https://note.com/marumi_works/n/ne33763539070)（2026-12-31）
   - 一直加頭髮層數，檔案太重；合併成塊又變厚重沒質感。改了數百輪，版本檔數百 GB，最後停手。原因是自己不懂建模基礎，給不出對的指示。
101. [Opus 5.6 で 3D キャラクターを作成した](https://zenn.dev/submax/articles/2e1e4389d2fc41)（2026-12-26）
   - 約 12 張參考圖，含無髮頭、無髮服裝、**按髮束上色的頭髮結構圖（正側背頂）**。先固定驗證腳本再建模。複查子AI不告訴它哪個是新版。
   - 約 9.7 萬三角形、137 骨、約 1 小時。殘留：後髮尾太硬、領口小三角縫、坐下大腿穿出。
102. [CodexでVRMキャラの衣装が作れた](https://harusdia.hatenablog.com/entry/2026/12/28/025406)（2026-12-28）
   - 先出全身圖定裙長和鞋再做 3D；文中沒有驗證或穿模內容。
103. [AIとVRMの髪 Day2](https://harusdia.hatenablog.com/entry/2026/12/31/015810)（2026-12-31）
   - 加面數救不了頭髮；髮根、粗細、髮尾方向要順。把感想翻成檢查項：靜止折角→看形狀；動時成塊→看變形；停後發抖→看收斂。只說「加白挑染」會整束變白。
104. [同 Day3](https://harusdia.hatenablog.com/entry/2026/12/31/015836)（2026-12-31）
   - 數千格穿模檢查全過、AI 也說合格，但頭頂和耳側離參考很遠。退回舊版，分五塊逐塊重做。後髮一整片動會像板子。用同時間並排、同步縮放的比對工具。
105. [同 Day4](https://harusdia.hatenablog.com/entry/2027/01/01/003223)（2027-01-01）
   - 每束都分開動會失去整體感，流向相近的要成組。細抖關掉碰撞也沒差，提高阻尼才改善。內外層擺幅不同時要防內層穿出。正、側、斜上、正上、斜下都要看。
106. [Claudeにアニメ調キャラを作らせてみた](https://saka2jp.vercel.app/tech-blog/claude-builds-anime-3d-character/)（2026-10-26）
   - 整顆殼切鋸齒瀏海：正面可以，側面有台階、像安全帽。改成殼只留後腦和頭頂，瀏海 13 根漸細、壓扁貼頭的髮束。髮根放額頭中段會出現橫縫，要移到頭頂。
   - 合併後用「靠近骨頭」選頂點綁權重，手臂被綁到馬尾骨；要合併前先綁。臉獨立成一個網格，8.3→2.1 MB。用實際要上的瀏覽器畫面驗證，不用 Blender 畫面。殘留：斜看太陽穴有縫。
107. [アニメ調の人型3Dモデルを自作するには](https://saka2jp.vercel.app/tech-blog/anime-style-3d-character/)（2026-10-21）
   - 臉的法線從平滑橢球轉過來，眼口遮罩掉；影子 2〜3 階，影色要換色相不是只變暗。外框線用另存的平均法線。先做完整角色再逐塊換，從臉開始最容易卡死。
108. [Claudeが作った3DキャラをVTuberにする](https://saka2jp.vercel.app/tech-blog/claude-vtuber-anime-3d/)（2026-10-26）
   - 品質低是因為「看得見的破圖修完就停」，不是方法上限。不換底形，只加臉部法線、髮光澤、衣服細節就明顯變好。圖生 3D：正面像，但背面是猜的、手指融化、沒表情。
109. [髪型モデリングに大苦戦中（3話）](https://note.com/nonengineer_vibe/n/ne4c7f64d0819)（2026-12-12）
   - 三視圖數字都對，仍是安全帽。17 束（頂 6、側 5、後 4、鬢 2）、離頭 0.3〜0.8 mm、尾端細到 0.8 mm，才像頭髮（60 mm 公仔尺寸）。
   - 長度、方向、間隔不要一致。讀到的知識沒寫進指示就等於沒有，v0.8 因此退回安全帽。要從斜角判斷。
110. [VRoidのキャラをTripo・きゃらくる・Codexでリメイク](https://knb-mayumi.com/tripo-charakuru/)（2026-10-25）
   - 頭被拆成 41 塊（預期 3〜6），要手動歸類。短髮＋獸耳同網格，所以頭髮固定在頭上不晃。單一指標（UV 佔用）不可靠。
111. [GPT-6 Astraで3Dモデリング 1日目](https://shokuvakeikaku.com/gpt6_astra01/)（2026-09-05）
   - 加裝備不會變像；先比例後裝飾。
112. [同 2日目](https://shokuvakeikaku.com/openaigpt-6-astra_day2/)（2026-09-06）
   - 無髮頭→獨立假髮→前側後分開檢查。頭型沒定就疊頭髮，會看不出錯在哪。修一處壞一處；到 Ver.43 仍不像。
113. [同 3日目](https://shokuvakeikaku.com/openaigpt-6-astra_codex_day3/)（2026-09-08）
   - 早期頭髮是圓塊貼瀏海＝安全帽，分件後改善。Ver44→72 含許多退步，版本號不是進度。正、側、斜、下都要看。
114. [Tripo＋Codex で自分の分身（VRM1.0）](https://note.com/mina0805/n/nc1d8c8f20859)（2026-10-03）
   - 頭和身體分開生成；清理時先備份、保輪廓、不用 Voxel Remesh。沒談頭髮。
115. [3Dキャラに豊かな表情を追加する方法](https://note.com/ashizawakamome/n/n9ac76400e3b3)（2026-12-27）
   - 鼓臉時側髮陷進臉頰，要讓頭髮跟著臉往外。先做一個最大的表情驗證再做其他 8 個。過渡中的格子也要看。
116. [つばきの研究室 Opus 5.6](https://note.com/hinoko_bouken/n/n21d45635a1e1)（2026-12-23）
   - 側臉直角，AI 卻說良好；指定看側面參考後，平均差約 11%→1% 以下、正面變化 <1%。沒看過過程的新對話只看側斜圖，找到 10 個問題，其中 4 個原作者 AI 漏掉。髮的光澤和波浪輸 Astra。
117. [つばきの研究室 GPT-6.3 Astra](https://note.com/hinoko_bouken/n/n98202db5ea76)（2026-12-17）
   - 說「更細」結果變成像血管的交叉細絲；要說想看到的樣子（大束、動漫感）。自動檢查只測穿模，沒發現袖子是分離件露出一圈；補了連通檢查。逐點微調 25 輪反而變差。
118. [Jillを動かすまで（852話）](https://note.com/852wa/n/nb681ba09e336)（2026-10-06）
   - 左太陽穴禿一塊；後頸髮際太高，髮束往脖子移約 3 cm。袖肘「扭曲」其實是網格台階，不是骨頭。看渲染圖，不信 AI 說「修好了」。輸出時搖晃會變，要烘成骨頭動畫。
119. [Opus5.6で自分の人体モデル作った](https://qiita.com/admin2026/items/d3cd9a6397527d0dae7b)（2026-12-24）
   - 寫實路線，12.6 萬根髮絲（瀏覽器 4.3 萬）。測試全過但上臂變形，因為沒量那裡；之後每 2 cm 量粗細。3,053 次工具呼叫中 853 次是開圖看。
120. [きゃらくるとTripoで3Dキャラ ①](https://note.com/sora_ai_kaihatsu/n/n4280e00a5343)（2026-10-17）
   - 預覽圖是用「想要的數值」畫的，不是用存檔，所以沒發現後腦禿。要從存檔讀回來驗證。搖晃件沒連到碰撞體，會陷進身體。
121. [同 ② 表情・髪の揺れ](https://note.com/sora_ai_kaihatsu/n/n3630449d6ad4)（2026-10-18）
   - 靜止時側髮就被推向臉：身體碰撞體太大，改用頭髮專用的小碰撞體。甩頭時太陽穴露頭皮、碎片浮起。影子條紋只有用實際材質才看得到。先分清是「形」還是「色」的問題。
122. [始めての３Dキャラ制作日記](https://note.com/nitijo_tubuyaki/n/na95f32f79674)（2026-12-27）
   - 睫毛混進頭髮件；呆毛在某些角度方向錯；首次綁骨一動就塌。
123. [1枚のキャラ絵からVtuber用3Dモデル](https://note.com/koresugo/n/nd3c91486c645)（2026-10-11）
   - 前髮和**後髮內側都要畫**，不畫後髮會空心。髮長方向至少 4〜5 圈，否則像板子折。四向要在同一張圖一次產出。頭髮 6k〜12k 面。
124. [Blender×Claude×Hunyuan3D](https://note.com/yuzuki_rina/n/n50edc4e3d50c)（2026-12-07）
   - 最難的是前後視圖頭髮位置不一致，反覆改圖才解決。
125. [ClaudeとBlender MCPで3D立体化](https://note.com/mbbs/n/nd26b9fb906bd)（2026-04-30）
   - 複雜髮型輪廓大幅走樣；簡單物件沒問題。
126. [Opus 5.6と一晩で高品質なキャラ](https://note.com/mintotukinogg/n/n0b28fd1767dd)（2026-12-26）
   - 頭髮指定成「成組的量塊」，不是單根；側髮疊在肩上但不融合。同尺寸同角度量像素：下巴 2.1→0.5 px。只用正面數字調會在俯視時下巴太尖。
127. [img2threejsで人物の3D再現がなぜ難しいのか](https://zenn.dev/izumuzui/articles/be85c0c18ef341)（2026-08-19）
   - 基本形拼接不適合連續曲面的人體；度數當弧度；零件改了骨架沒改就脫離。參考沒畫的部位不要做。沒談頭髮。
128. [どどどうなんだ！？](https://note.com/tokka1234/n/ne0e8c5de5e79)（2026-04-29）
   - 用球、圓柱拼衣服會走位；頭髮沒試。
129. [Three.jsだけでAIのキャラクタは…](https://ameblo.jp/logicmaker256/entry-12968114324.html)（頁面沒寫日期（圖檔路徑推測 2026-06））
   - 球關節人偶做法不可愛；改共用素體＋可換零件。頭髮只列為以後要做。
130. [Blender で髪を作る 頬の一束から](https://www.shader.jp/blog/graphics-samples-hair-assets/)（2026-12-20（寫實髮片，文中沒說用代理寫程式））
   - 用鄰近引導線算寬度方向，交叉處會翻面折疊；改成投影到切線垂直面再平滑。先做好一束再擴大。中線先修，再修邊緣。
131. [髪型の作り方まとめ](https://vtuber-hudan.hatenablog.com/entry/Coloso_Blender_2)（2025-08-24）
   - 斷面用薄而寬的三角形，厚三角或菱形會失去賽璐珞感。髮旋用 I 形，不用 O 形。前、側、後的中央束先放，再補中間。側髮中段到尾端要朝前扭。
132. [VRCの髪型モデリング](https://note.com/ans_studio_misor/n/n748a5982dd87)（2026-07-28）
   - 前、側、後用不同對比色材質，穿模一看就知道。頭頂頂點綁 Head 骨。短髮約 2 節骨。自動權重會混進不相干的骨。
133. [髪束をカーブで作成](https://note.com/info_/n/n9ecdbbed7350)（2020-08-11）
   - 路徑＋斷面；尾端半徑 0；多做幾種束避免單調；轉網格前留備份。
134. [Blender2.92 カーブで髪 前半](https://yukke4198blog.com/entry/2021/06/17/)（2021-06-17）（網址只記到日期，不完整）
   - 先設計再分塊（前、側、後）；根粗尾細；起點決定從髮旋出來的流向。
135. [髪はカーブに頼りきり](https://note.com/mizunovrcnote/n/na0b76d8edb03)（2023-09-28）
   - 繞頭頂複製到看不見頭皮，單側 7 束，鄰束略重疊；粗細要變、有幾束橫跨過前一束；中央束不要用鏡射。
136. [前髪の作り方](https://signyamo.blog/3d_front_hair/)（2022-09-21）
   - 內側面省略或減面；疊多層藏頭皮。
137. [いろんな髪の作り方](https://cgbox.jp/2024/05/24/blender-various-hair/)（2024-05-24）
   - 曲線、半球殼切開加厚、方塊三種做法；以髮束不以髮絲設計。
138. [髪編⑤](https://note.com/yamamotoyuu/n/n86a73d4768d4)（2021-07-21）
   - 六邊形斷面；束轉向後會陷進臉，要往外推；邊做邊查穿臉。
139. [デフォルメの髪](https://note.com/neto795/n/ne8f29cf8526c)（2025-12-18）
   - 先把全部的束粗排完再微調；露皮的地方補束。
140. [第二回髪](https://annoon.net/character-modeling-hair)（日期未標（圖檔 2021-01））
   - 先用平面定形再加厚；只看正面側面會壞；第一束的拓樸不乾淨會被複製放大。
141. [フィギュアの髪](https://crafters.hrysbasics.com/figure-hair-sculpting/)（2026-10-20）
   - 斷面三角或梯形、中間有稜；等距同粗像百葉窗，要大中小混合、疏密不一；根部太厚＝安全帽，根要壓平貼頭皮；先做內層再疊外層；翹尾內側挖薄。
142. [横髪](https://note.com/moimoi_sp/n/nb24c97cbdcb2)（2025-06-06）
   - 髮旋頂點會越過中線要拉回；大束背面略埋進去；先放尾端點再連流向。
143. [前髪 前編](https://note.com/rikuhayasaka/n/n0ca6ed441394)（2025-04-19）
   - 先對正面、再對側面，不從斜角擬合；髮根往內多留以免有縫；小束跟大束共用骨頭，圈位要對齊。
144. [髪](https://note.com/koaro_11/n/n23bf50163c82)（2020-10-30）
   - 束不必在頭皮合併，根埋進頭裡即可；先接耳朵再做側髮。
145. [髪を作る](https://mmorley.hatenablog.com/entry/blendercharacter08)（2019-09-18）
   - 後髮做兩層，避免從下面看稀疏。
146. [VRoid ブラッシュアップ](https://note.com/mizuinokima/n/n820676d29de7)（2020-05-24）
   - **內層色做法**：複製後髮、offset 略縮向內、獨立材質；內層在陰影裡，影色也要另外設，不然看不出來。
147. [VRoid_tips 髪](https://note.com/hanopenta/n/nf161d44f9723)（2025-08-09）
   - 內層色可用 offset 和斷面調乾淨；貼圖分條。
148. [髪 Ver.2-③](https://hitoriwork.hatenadiary.jp/entry/2025/06/15/175503)（2025-06-15）
   - 12 邊圓柱起頭罩，前→側→後逐步複製變形。
149. [ブログの女の子 #3](https://amaotolog.com/vr/9)（2020-02-27）
   - 側髮髮根和瀏海錯開並蓋住瀏海根部；另加細短束；從下面檢查。
150. [髪型を作る](https://note.com/taker3d/n/nc3b9ff01f773)（2018-03-19）
   - 表面完成後，在內側補幾束稀疏的細束藏頭皮縫；中央束獨立不鏡射。
151. [三つ編み横髪](https://note.com/umitystudio/n/n470eec2c0251)（2026-09-07）
   - 髮根尺寸加大會陷進頭；兩段不同性質的髮要分兩束接。
152. [つくり方まとめ](https://your-3d.com/3dcg-hair-modeling/)（2019-08-22）
   - 概論，沒有可用數字。

**搖晃和穿模**

153. [髪の貫通を直す](https://vrnavi.jp/vrchat-hair-clipping-fix/)（2026-08-25（12-12 更新））
   - 順序是位置→角度限制→碰撞體→約束。碰撞半徑過大會亂動；角度限制擋不住抬頭。
154. [揺れもの設定メモ](https://zenn.dev/unitychan/articles/a4fb924659526c)（2023-12-25）
   - 賽璐珞長髮 stiffness 1.0〜1.2、gravity 0；用少數大球碰撞體；中心要設，否則瞬移時亂甩。

## 英文：文章、專案、論文

155. [AI 能不能在 Blender 雕出動漫頭髮？五個實驗（Opus 5.5）](https://www.aumentadosco.com/ai-lab/en/can-ai-sculpt-anime-hair-blender-claude/)（2026-12-20）
   - 約 30 輪、五種做法沒有一種能用。用公式產生 15 條髮帶＝條紋安全帽；寫了規則照做，還是像雕刻；研究 5 個生成模型後才知道好頭髮是「一整塊連續的量，用深 V 溝分開，少量細束」。失敗原因：平面圖看不出深度、拿規則代替判斷、自己說「更像了」其實沒有。學到：說「變好」之前，先同鏡頭並排、列出差異。
156. [同一顆頭，Opus 5.5 對 5.6](https://www.aumentadosco.com/ai-lab/en/claude-opus-5-6-vs-opus-5-5-anime-hair-blender/)（2026-12-29）
   - 5.6 兩輪（約 13 分鐘）就做出可信的頭髮。順序：代用頭 → 一整塊連續底形 → 大瓣 → 瀏海和長束一束一束挑、不對稱。每版量 7 張圖＋72 格動作。另開一個審查者帶出第二輪。還是出過錯：側髮是平板且根部直切、後頸像梳子、碰撞量尺本身一開始就是錯的。
157. [awesome-3d-skills 清單](https://github.com/zhuyansen/awesome-3d-skills)（持續更新）
   - 3D 技能的目錄，用來找其他專案，本身沒有做法。
158. [anime-pilot（three.js）](https://github.com/andrewtdiz/anime-pilot)（未查日期）
   - 量圖 → 表格 → 計算 → 出圖 → 疊圖 → 改那個錯的數字；憑印象判斷一再失敗。頭髮＝照正側背描的殼＋透鏡斷面的片。動作中瀏海最多擺 11 度、後髮 15 度。
159. [aimrdy/anime-characters](https://github.com/aimrdy/anime-characters)（2026-12-28）
   - 少數大束、底下襯深色、後面留空氣。上層要看得出來，下層得有影子、更長、或位置不同。平板從側面看像紙。短髮長度要不一，不然像齊邊安全帽。0、35、55、90 度和背面都要看。
160. [animake](https://github.com/realTaki/animake)（2026-12-27～2027-01-01）
   - 動手前每束寫一列：代號、根、尖、兩側邊、寬、層、哪張圖看得到；從 12～20 塊大片開始。整頭輪廓重疊 .976，逐束卻只有 .399——輪廓對不代表頭髮對。調過的角度 .97，沒調過的角度掉到 .74。
161. [Morphora 頭髮設計](https://github.com/utkarshpatwa393-sys/Morphora)（2026-12-30）
   - 髮根記成「頭皮上的哪一塊三角形＋離多遠」，不記絕對座標。髮束要待在整體外形裡。
162. [blender-skills（mickeylan）](https://github.com/mickeylan/blender-skills)（2026-12-08）
   - 衣服：貼身留 5～10 公釐、外套 10～20；每一層的權重都從身體複製；衣服下的身體藏起來，但袖口內留一圈。兩面離不到 1 公釐會閃，要隔 2～5 公釐。
163. [scenario-labs/skills](https://github.com/scenario-labs/skills)（2027-01-01）
   - 每輪只說「最弱的一點」，修它、再出圖。數字過了、圖不對，以圖為準。
164. [maattp PR #518](https://github.com/maattp/maattp.github.io/pull/518)（2026-10-05）
   - 安全帽加直瀏海，用不齊的髮尾帶＋幾束貼殼 1～8 公釐的髮束修好。打絕對分數看不出進步，並排比才看得出。
165. [trixian PR #8](https://github.com/jgyy/trixian/pull/8)（2026-10-19）
   - 臉上陰影鋸齒是面太折：43% 的邊折超過 32 度。焊接、平滑、法線六成改成橢球後降到 12～22%。臉上髒影：關掉頭髮自己的投影。
166. [animegrac（three.js 畫風說明）](https://github.com/miy6868/animegrac/pull/1)（2026-10-08）
   - 白髮的暗面用冷的淡紫藍（乘 #c5d3f1），不用灰；白色的線約 #8b98ba。兩階影子。反光一束一束階梯狀，只在頭頂。
167. [rando PR #27](https://github.com/son0fjohn/rando/pull/27)（2026-10-22）
   - 衣服下的身體不畫。三款髮型因為擋住臉被拿掉。
168. [Ai_assisted_blender PR #14](https://github.com/bwiemz/Ai_assisted_blender/pull/14)（2026-12-25）
   - 關節要為特定姿勢做修正形：膝蓋彎曲時的厚度從 72% 救回 95%。用規則產生的頭髮學不來圖的畫風。
169. [partwright PR #1057](https://github.com/kemper/partwright/pull/1057)（2026-10-23）
   - 輪廓重疊＋十段寬度＋最差清單，.82 → .887。眉毛悄悄變成 0 個面也沒人發現，後來改成直接報錯。
170. [Patch：一張圖生頭髮](https://patch.gg/blog/3d-anime-hair-from-one-image)（未標日期）
   - HairDeck 一張圖跑四次挑一個；有些頭髮還是穿過身體。（廠商文章）
171. [HairMesh 技能介紹](https://cwyz.com/skills/hairmesh-en)（2026-11-26）
   - 曲線 → 曲線間拉成面 → 四邊面。只看得到大綱。
172. [3D-Maker 提案 #23](https://github.com/Ashthecool/3D-Maker/issues/23)（2026-11-07）
   - 自動法線會讓臉上一塊一塊的，提議從平滑的代用頭轉移法線。（只是提案）
173. [img2threejs 頭髮流程](https://github.com/img2threejs/img2threejs/blob/HEAD/docs/HAIR_PIPELINE.md)（v2.6.1）
   - 同一個髮型四次判斷原因都錯，量了才知道：先做檢查再做產生器。露頭皮是硬門檻；為了補縫把髮束加寬，六個角度全變差。要量「真正交出去的檔案」。
174. [conceptual-smooth-rigging](https://github.com/gokayfem/conceptual-smooth-rigging)（未標日期）
   - 先重現壞掉的姿勢，再從兩個角度看完整動作。（內容少）
175. [image-to-sculpt](https://github.com/gokayfem/image-to-sculpt)（未標日期）
   - AI 產的側面圖角度不準：要 +45／+90／−90，實際是 +20／−115／+35。要先量角度，不合的圖丟掉。
176. [mazat](https://github.com/maravillalabs/mazat)（未標日期）
   - 瀏覽器裡的 VRM 編輯器，agent 可操作。（內容少）
177. [HairDeck 論文](https://arxiv.org/html/2610.40599v1)（2026-10）
   - 平均約 70 片，每片＝中線＋寬＋厚＋根部朝向；少了根部朝向，方向誤差 16.8 → 26.4 度。極短的頭髮做不好。
178. [CHARM 論文](https://arxiv.org/html/2509.21114)（2025-09）
   - 3.7 萬個髮型的統計：多數 25～130 片、每片 20～60 個控制點。
179. [Awesome Claude：3D 教學](https://awesomeclaude.ai/how-to/create-3d-with-claude)（2026-12-16）
   - 每輪修最差的三點。做人從現成的人體模型開始；頭髮仍是弱項。
180. [Hacker News 討論](https://news.ycombinator.com/item?id=44622374)（2025-07-20）
   - AI 產的是三角面不是四邊面，不好再加工。（內容少）
181. [Blender＋AI 工作流](https://lateralmoves.net/blender-ai-workflows-claude-chatgpt/)（2026-10-24）
   - 把 AI 當技術美術（接線、檢查、自動化），不要當主角的雕刻師。沒談頭髮。
182. [Tohawork 頭髮建模](https://tohawork.com/en/hairmodeling)（Blender 2.93 時期）
   - 先粗輪廓，低面數就把各角度平衡好，最後才平滑。要所有角度都跟 2D 圖完全一樣並不實際。
183. [Novedge：ZBrush 髮量](https://novedge.com/blogs/design-news/zbrush-tip-sculpting-convincing-hair-volume-and-flow-in-zbrush)（2026-11-30）
   - 大、中、小三級。等距的溝＝木雕。髮際線要不規則。縮成小圖、不上色檢查。要留「休息」的平坦區。
184. [Pablander：風格化頭髮](https://www.pablander.academy/newsletter/stylised-sculpted-hair)（2023-08-03）
   - 方塊 → 大塊 → 細修 → 細節 → 最後才挖空隙。
185. [Polycount：連在一起的頭髮](https://forums.polycount.com/discussion/237365/anime-hair-connected-hair-geometry)（2025-07）
   - 先做整頂，再分開。
186. [Polycount：更快做動漫頭髮](https://forums.polycount.com/discussion/158947/faster-ways-to-polygon-model-anime-hair-in-maya-modo-or-zbrush)（2015-10）
   - 先堆量。前面和側面做獨特形狀，後面可以通用。穿插要手修。
187. [Polycount：動漫角色製作中](https://forums.polycount.com/discussion/185100/wip-anime-character)（2017-03）
   - 整頭先做成一個形，再拆成條。
188. [80.lv：Noggi](https://80.lv/articles/creating-a-2d-looking-fantasy-anime-style-character-using-an-n-gon-first-modeling-approach)（2026-11-23）
   - 專業的人也花約 80 小時，頭髮最難。先做輪廓面，再切成束；只加一階暗色；法線手動編。
189. [80.lv：側編馬尾](https://80.lv/articles/artist-creates-anime-style-braided-side-ponytail-with-800-shape-keys)（2026-10-01）
   - 用單色畫面從很多角度看輪廓；一條馬尾做了約一星期。
190. [OmniKit：HairMesh 說明](https://www.omnikit3d.com/blog/hairmesh-blender)（2026-12-10）
   - 頭上畫引導線，相鄰兩條連成面，再轉四邊面。
191. [Haircutvibes：動漫髮畫法](https://haircutvibes.com/anime-hair-sketch/)（2026-08-16）
   - 從頭頂略後的一點放出 5～9 塊，寬度不等；頭骨到頭髮約頭寬的十分之一；平齊短髮每塊都收在同一條線。（畫圖教學）
192. [Drawize：動漫髮畫法](https://www.drawizeacademy.com/drawing-tutorials/anime-hair)（未標日期）
   - 頭 → 外包形 → 相連的大塊 → 幾束寬窄不同的束。深色只放在根部和重疊處。（畫圖教學）
193. [Grasp：漫畫髮塊](https://grasp.study/courses/0189e466-417e-4b44-bdcd-170c32c99764/modules/28b32df7-d2bb-4cb4-8e4a-aa312613015e/lessons/3f427551-7cb3-41d8-9395-2e69fa3d7df9)（未標日期）
   - 3～5 塊主髮；一塊照 7:3 分，最多分 2～3 片；細絲只放邊緣和重疊處。（畫圖教學）
194. [three.js 毛髮指南](https://threejsresources.com/guides/fur-hair)（未標日期）
   - 動漫頭髮用厚實的束＋卡通材質，亮圈畫在貼圖上；法線抄平滑的頭。
195. [Moonjump：卡通渲染原理](https://moonjump.com/game-dev-mechanics-toon-shading-cel-shading-how-it-works/)（2026-01-28）
   - 影子邊界只看法線和光的夾角，所以改法線就能決定影子落在哪。
196. [Three-js-Anime-Shader](https://github.com/ZaneAtega/Three-js-Anime-Shader)（2026-12-30）
   - three.js 可用的配方：髮亮帶隨鏡頭移動、瀏海投影到臉、臉部陰影貼圖。
197. [URPSimpleGenshinShaders](https://github.com/NoiRC256/URPSimpleGenshinShaders)（未標日期）
   - 臉的影子用一張貼圖決定光到幾度時變暗，臉上就不會有髒影。
198. [Arc System Works：線條控制技術](https://www.docswell.com/s/ASW_Academy/5LVY67-GG-Toonline-Eng)（2025-11-28）
   - 官方資料。頭髮打光用「球形化法線」，但這會弄壞外框線，所以外框線要用第二套法線。頭髮的線要細。
199. [csarko：風格化渲染整理](https://csarko.sh/research/stylized-shader-looks)（2026-11-13）
   - 手動編法線放影子、頂點色控線寬。（頭髮內容少）
200. [Unity 的 NPR 實作](https://erichu33.github.io/posts/2022-04-28-achieve-npr-in-unity/)（2022-04-28）
   - 頭髮亮帶加一張偏移雜訊圖，邊緣才不會像尺畫的。
201. [Unity Toon Shader 手冊](https://docs.unity3d.com/Packages/com.unity.toonshader@0.6/manual/instruction.html)（0.6 版）
   - 天使光圈跟著鏡頭走、用第二組貼圖座標；瀏海和皺摺可以提早變暗。

## X（Twitter）

用瀏覽器讀的。長文有些只讀到前段，已標明。

202. [路遥，給 AI 裝 OpenCV 當尺](https://x.com/JamesDa55049936/status/2137798269770076571)（2026-12-29）
   - 固定鏡頭和燈光→黑白輪廓＋IoU→差異熱圖→壞的地方自動裁切放大→多角度拼一張；每輪只看 1～2 張；禁止靠改鏡頭提高分數；留 2～3 個角度平常不看，只在最後驗收用（防止只對參考圖那幾個角度好看）；其他角度沒退步才進下一關。
203. [Fini.Yang，別從零捏人物](https://x.com/FiniYang/status/2097527014375002196)
   - 從零寫程式捏人物失敗（零件齊了但不像）；改成 先生圖→轉模→Blender 修整才能看。大形錯就回去換圖重轉，不要硬修；貼圖糊、嘴眼要另外補。（讀到前半）
204. [みーみー，實驗心得](https://x.com/mimi_N20/status/2121374736571928887)（2026-11-14）
   - 參考圖好不好做成 3D 比指令重要（作者說是假設，未做對照）；臉用貼的比做立體五官像；半透明重疊找偏差；複雜裝飾反覆修也難。
205. [ついはじめ，3D 人偶一次產出提示詞](https://x.com/hajimetwi3/status/2135384584892416125)（讀到前六成）
   - 順序：數值分析→可分件重做的結構→正面臉→臉的立體→頭髮→全身→讀回 GLB 多角度檢查。優先序：同一個人＞正面臉＞各角度臉＞頭髮。頭髮要抓的錯：像戴在頭上、髮根浮、頭頂突起、板狀棒狀、尾端像被切斷、埋進臉、側面貼圖拉長、反光變條紋。俯角 22～55 度是弱點角度。作者只測過一次。
206. [Soya，動漫騎士](https://x.com/soya_da_yoot/status/2124325913147908383)
   - 正面看完成的頭髮，從正上方看有十字接縫；四視圖對齊；先量比例當共同座標；照參考圖重疊；最後重開存檔再驗。輪廓重疊 90.8／93.0／89.8%。
207. [Meng To 轉述葦沢かもめ](https://x.com/MengTo/status/2121498420997419510)（2026-11-14）
   - 分 13 階段，每階段從參考圖角度出圖比；寫程式找出 45 個穿插的物件。
208. [DEXTUNE，HairFlow-NPR](https://x.com/dextune/status/2133827102910845292)（2026-12-18）
   - 頭髮 UV 從根到尖攤直，再上動漫髮色、漸層、反光。
209. [Mento，兩個模型對比](https://x.com/meent0/status/2132477523631948176)（2026-12-14）
   - 先抓輪廓再做零件的比較像；先堆灰方塊最後才上色的不像。
210. [Atomic，3 步驟有骨架角色](https://x.com/Atomic0111/status/2129978442531876907)（讀到前七成）
   - 參考圖要 T 姿勢、正交、沒影子；另外補一張正上方視圖。
211. [ぷらむらいす，多 agent 建模](https://x.com/question_false/article/2081309045798166741)（讀到前八成）
   - 自己評自己太寬鬆；修的人和看的人分開；一次只修一個問題；結果分 進步／沒差／退步，沒進步就退回；檢查項目沒寫到的一定會漏（四角柱過了 4 小時審查）；要看斷面不能只看正面。
212. [rewind，穿裙角色](https://x.com/rewind02/status/2120846734901367105)（2026-11-12）
   - 衣服和蝴蝶結要有自己的骨鏈；一次只做一個動作；一句指令修一件事。
213. [BP，9 個工具](https://x.com/everyonebpup/status/2136497988281176551)（2026-12-26）
   - 工具清單，沒有做法細節。
214. [Semichenko，同一模型修兩次](https://x.com/semichenkko/status/2127108014154920206)（2026-11-30）
   - 第一次很差，修兩輪才能看；細節在沒讀到的長文。
215. [huangserva](https://x.com/servasyy_ai/status/2135146778186125805)（2026-12-22）
   - 純程式 3D 場景，跟角色無關，只當能力參考。
216. [CutieSilane，HairDeck](https://x.com/hyz317/status/2116066762513125797)（2026-10-30）
   - 一張圖→可編輯髮片＋搖擺骨。（授權條款受限，只當概念參考）
217. [CataRackta，Stylized HairMesh Creator](https://x.com/CataRackta/status/2109252665381388498)（2026-10-11）
   - 在頭上畫曲線→曲面髮束→乾淨四邊面；曲線一直可改。
218. [Majid Manzarpour](https://x.com/majidmanzarpour/status/2102920224718873027)（2026-09-24）
   - 每階段把模型放在參考圖旁量輪廓和比例差才往下；多角度、局部放大的參考圖越多越好。
219. [rewind，三視圖做角色](https://x.com/rewind02/status/2116209421848064265)（2026-10-31）
   - 大形→身體→臉和頭髮→細節→材質→查接縫和重疊；輪廓沒對不做細節。
220. [0xAnni，四階段流程](https://x.com/0x_Anni/status/2113388647487774863)（讀到前 45%）
   - 一次全做＝每樣都沒做完；灰模→倒角→材質→燈光；每階段程式數「圖上看不出來的錯」（抓到 78 個零面積面，任何一張圖都看不出來）；每個零件要有名字才指得出來；亂數要固定種子。
221. [Tancredi，表情時間表](https://x.com/tancrediworld/status/2136870493416300769)（讀到前 27%）
   - 表情寫成資料檔；同一個問題最多修 3 輪就停；每次出圖要真的打開看。
222. [Ember，Opus 5.6 課程](https://x.com/Emberxbt/status/2135430106822717726)（讀到前 40%）
   - 先決定誰檢查：能量的給程式、看得出來的看圖、動起來的感覺給人；修 2 輪就停；先寫規格卡（大小、外觀、鏡頭、檢查、停止條件）。
223. [Jessica 介紹 Charakuru](https://x.com/jessibuilds/status/2114724206705606787)（2026-10-26）
   - 圖轉模＋agent 在 Blender 綁骨、表情、頭髮骨。
224. [Claude Code Studio](https://x.com/ClaudeCode_love/status/2110221307673780434)（2026-10-14）
   - 不要叫 AI 從零做每樣東西，用現成素材、AI 負責組裝；漏看的破綻後面要多花兩小時。
225. [お寿司職人，四張圖做遊戲角色](https://x.com/SushiNFTart/status/2110310840385814620)（2026-10-14，業配）
   - 頭、頭髮、身體一開始就分開生成比較乾淨；貼圖照四方向圖重烤；最花時間的是人找出哪裡怪；穿上、動、修，反覆。
226. [852話：AI 做 3D 角色的紀錄](https://x.com/8co28/article/2107241929851474045)（2026-10）
   - 分 8 個部件做，組裝後才綁骨；每種姿勢找一次問題（手拉到腰、腿穿裙、太陽穴禿），再逐一修權重。
227. [tomokit：three.js 鮑伯頭（跟我們最接近的程式）](https://github.com/tomokit0828-sketch/3d)
   - 一片殼刻溝＝安全帽。改成：薄的深色內層（瀏海下短一點）＋中層 24 束＋外層 18 束錯開半格、略短＋瀏海兩排長短交錯。離頭皮不到 3.5 公釐就往外推；搖擺每節最多彎 50 度，而且不會往內壓進原本的形狀。
228. [お寿司職人：改了 108 版的紀錄](https://note.com/osushi_san/n/n7cf766078c1c)
   - 好的版本先凍結，只改標記處；參考圖每 30 度一張；瀏海縫不要硬填；叫 AI 直接拉頂點會出鋸齒；改正面一定要回頭看側面。
229. [seal309midorin：修角色的順序](https://note.com/seal309midorin/n/n2b6a6581576d)
   - 同鏡頭前後比；底色、影子、線、法線一個一個關掉找原因；碰撞半徑和外觀寬度分開；匯出後再讀回來檢查。

## 之後補的（2027-01-02）

230. [NVlabs Nanolize 的 Code2Video](https://github.com/NVlabs/nanolize)（[介紹文章](https://www.aiposthub.com/nvlabs-nanolize-code2video-blender-agent-guide/)、[審查說明](https://raw.githubusercontent.com/NVlabs/nanolize/main/nano-code2video/harness/docs/PHOTO.md)）
   - AI 寫程式搭 Blender 場景、輸出影片，不做角色、不比對參考圖，完整流程要四張顯示卡的叢集，所以不採用。學到兩件事：審查的人先用已知答案的圖考過才採用；審查改口說可以，不代表真的修好，要重看原本的問題。文章把精簡程式碼的論文當成它的技術報告，是搞混了。
231. [VIGA：看圖寫程式重建場景](https://arxiv.org/html/2601.11109v2)（只看到搜尋摘要，沒讀全文）
   - 寫程式 → 拍圖 → 跟參考圖比 → 再改，跟我們的做法同一個路子。

## 沒讀到的（不算在內）

- **作者不准 AI 使用**：note 的 Ameli3 聲明文章不可用於 AI 學習和生成，所以髮型那篇沒有打開，衣服那篇也沒有採用任何內容。想參考的話，你可以自己讀：https://note.com/ameli3/n/n1a7f4a4abea9
- **打不開**：linux.do、知乎、巴哈姆特、Reddit、部分 CSDN、Tripo 官網、ArtStation、GUILTY GEAR Xrd 2015 年原始簡報。
- **看不到內容**：Threads 留言和搜尋（要登入）、B 站和 YouTube 影片本身、X 上幾篇只載入標題的長文。
- 二次元頭髮建模的好教學多半是影片，文字資料在這一塊比較弱。
