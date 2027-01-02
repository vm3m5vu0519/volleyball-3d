# AI 做 3D 角色：第二批資料和學到什麼（2027-01-02）

接在 [第一批 231 條](ai-3d-sources.md) 後面，這批 252 篇，網址都不重複。先看下面「真的改變做法的」，想查來源再往下找。

**可信程度**：多數網頁是工具整理過再讀的，不是逐字原文；圖片和影片沒看。數字要寫死進程式之前，先回原頁核對。只讀到一部分的、打不開的，各節都有註明。別人的模型和程式碼只學方法，不複製。

## 真的改變做法的

- **手臂像紙**：不是渲染做不到，是我們早期把手臂設成不准有影子。該做的是增加影子面積，不是把顏色加深（加深會像塑膠）。
- **腋窩、領子下、衣襬下的影子用畫的**：全部交給光去算會沒有立體感；指定位置的影子也不怕關節彎曲。
- **腋下的修正形狀**：修正量不要用固定公式分配，要看「離哪個學過的姿勢近就多用誰的」；學習姿勢照比賽裡真的出現的來挑（手多半在前下方和後下方，不是舉高）。
- **修正量不要再抹勻**（自己試出來的，文章沒寫）：折點兩側本來就要往不同方向移，抹了就留下一顆結。
- **髮尾**：厚度要跟寬度一起收，最後併成一點；邊是直的或往內凹，越外側越往脖子中央斜。
- **耳朵**：整圈外緣都要看得到，頭髮從耳朵後面過；內部只留三組線。
- **俯視的下巴**：正面輪廓和側面輪廓不動，只補中間的飽滿度，而且不能補過頭。
- **複查**：開放式問「哪裡不一樣」，最好的模型也只找得到四成，所以「沒人提到」不等於沒問題。改成一題一個角度加一個部位，寫出好和壞的樣子，答「過／不過／看不到」；新版跟目前最好的一版比，不打分數；修完拿同一格回頭驗。

## 肩膀和腋下（76 篇）

**怎麼讀的**

- 網頁多半是工具開頁後由小模型整理給我看，不是逐字原文；**數字要寫進程式前，請先回原頁核對**。圖片和影片沒看。
- 「整頁」＝整理稿涵蓋整頁文字。「部分」＝只讀到一部分，原因寫在括號裡。PDF 有標「自己抽文字讀」的，是看原文。
- 有 4 篇（28、29、30、65）跟角色肩膀沒有直接關係（人體動作研究、裁縫），是拿來對角度和尺寸的。
- 中文資料很弱：知乎、多數 CSDN、B 站專欄打不開，只讀到 4 篇，而且都不是專講肩膀。

### 對照我們自己的程式（只讀沒改，以 2027-01-02 16:47 之後的版本為準）

1. **往後甩臂：開關的問題已經改掉了。** 我開始讀的時候，舊的 `pushFeat` 對往後甩的三個真實姿勢只開 0.60、0.26、0.00，而且手高過水平後 9 個特徵只剩 6 個有用。16:47 的新版（以放下手的方向為準、完整二次式、加了 `LOW` 姿勢）我重算過，同三個姿勢是 1.00、0.88、0.95，特徵也不再重複。這兩點不用再處理，只要看畫面驗收。
2. **皮膚沒有明暗，有兩個原因都還在。** `weld.js` 的 `glow` 給肩膀到腋下 −1.1 的偏移，`cel.js` 用 `dot(n, light) - shade` 判斷，等於強制全亮。另外修正形狀只移動位置（`world.xyz +=`），法線 `vN` 還是骨頭算完的舊方向。
3. **修正量只看上臂方向，沒看鎖骨；位移是骨頭彎完之後才加。** 這兩點跟下面第 35 條原作者的建議不同。

### 日文

1. **鉄拳8 進化した補助骨（CEDEC2024 簡報）** — https://speakerdeck.com/bandainamcostudios/cedec2024-tie-quan-8dejin-hua-sitabu-zhu-gu-tosonoying-yong-li-noshao-jie — 2024-12-24 — 整頁（投影片文字）
   - 全身補助骨 34 → 245 根。RBF 一律用線性曲線；把輸入夾在登錄姿勢的最小到最大之間，並設「沒有姿勢時的基準值」，才不會在範圍外亂跑。拆節點、刪掉無效姿勢後，負荷降到 45%。
2. **鉄拳8 RBF 骨筋肉表現（CGWORLD CEDEC 報告）** — https://cgworld.jp/article/202412-cedec-libzent.html — 2024-12 — 整頁
   - 上半身約 30 個取樣姿勢、下半身約 8 個。**一定從最極端的姿勢開始做**，從中間做會有分離感。雙手舉高時三角肌會殘留在前面，所以單獨登錄成特殊姿勢往後調。扭轉骨三根固定跟 25%、60%、100%。取樣範圍故意超過解剖極限（上臂扭轉 120 度）。RBF 很花工，末端改用簡單驅動。
3. **CGWORLD リグ連載 第12回** — https://cgworld.jp/regular/202112-coyote-ta12.html — 2021-12 — 整頁
   - 肩關節放在比腋下正上方稍微偏內的位置，抬肩時才不會凹；鎖骨被權重拉長縮短，輪廓就會壞。
4. **アクションのためのボーン配置TIPS（アークシステムワークス）** — https://www.docswell.com/s/ASW_Academy/KMVEWW-GG-BonePlacement — 整頁
   - 上臂的轉軸用「腋下位置＋手臂粗細」反推。放下手時要像**腋下夾得住體溫計**，手臂內側稍微陷進身體才自然，背闊肌發達的角色陷更多。鎖骨轉軸放在靠胸口中央，半徑大動作才大。肩、肘、腕、大腿根、膝、踝都有轉一半的補助骨。
5. **リギング入門TIPS（同上）** — https://www.docswell.com/s/ASW_Academy/Z6JXM7-GG-RiggingBasics — 整頁
   - 兩邊各 50% 權重還是會凹，所以加一根「位置取兩點中間、旋轉也取一半」的補助骨，把凹的點**往外頂**。旋轉各半在某些角度會突然翻面，要走最短路徑。
6. **ギルティギア アニメ調キャラモデリングTIPS（同上）** — https://www.docswell.com/s/ASW_Academy/5D2VY6-GG-Modeling — 整頁
   - 法線有三種做法：靠形狀、轉印、手動。手動只用在臉，全身手動不實際。缺點：骨頭一轉，改過的法線會跟著轉，影子會跑掉。
7. **関節を綺麗に曲げる2つの技法（ゲームメーカーズ）** — https://gamemakers.jp/article/2025_06_24_108111/ — 2025-06-24 — 整頁（細節在影片，沒看）
   - 兩招：故意讓皮膚陷進去來保持外形；彎折內側的點放疏、外側放密。文章舉的是膝蓋，沒有直接講腋下。
8. **肩の可動域とボーン配置（ゲームメーカーズ）** — https://gamemakers.jp/article/2025_07_28_112365/ — 2025-07-28 — 整頁（細節在影片）
   - 肩膀的轉軸離開肩頭、放在鎖骨附近，結構簡單但動得大，情緒動作也靠它。
9. **西川善司 ゲームの仕組み Vol.6（內骨骼手法）** — https://gamemakers.jp/article/2026_04_01_133251/ — 2026-04-01 — 整頁
   - 現在的遊戲多用扭轉補助骨，少用雙四元數；補助骨也拿來做肌肉鼓起。
10. **GUILTY GEAR Xrd 技術解說・前篇（4Gamer）** — https://www.4gamer.net/games/216/G021678/20140703095/ — 2014-07-03 — 整頁
    - **「容易變影子的程度」手工畫在頂點顏色的紅色欄**，凹處、被遮住的地方給高，同樣的值也放在明暗貼圖的綠色欄；開到最大就是永遠的影子。例子是下巴底下和脖子。衣服和頭髮的法線從簡單形狀轉印過來。
11. **同・後篇** — https://www.4gamer.net/games/216/G021678/20140714079/ — 2014-07-14 — 整頁
    - 為了讓每個部位可以三個方向分開縮放，寧可改引擎，也不把骨頭數變成 4 倍。沒有提到肩膀。
12. **MMD・肩周り追加補助ボーン（半眼訥々）** — https://yamabatoo.hatenablog.com/entry/2016/08/16/MMD%E3%83%BB%E8%82%A9%E5%91%A8%E3%82%8A%E8%BF%BD%E5%8A%A0%E8%A3%9C%E5%8A%A9%E3%83%9C%E3%83%BC%E3%83%B3%E3%81%A8%E3%82%BB%E3%83%83%E3%83%88%E3%82%A2%E3%83%83%E3%83%97 — 2016-08-16 — 整頁（設定圖看不到）
    - 在細的模型上刷權重怎麼刷都破，**先在粗模上調好，再轉到細模**，肩膀就動得漂亮。另外加一根「不想被肩膀拖走、也不完全屬於上胸」的腋下骨。
13. **PmxEditorで腕肩捩り補助（同上）** — https://yamabatoo.hatenablog.com/entry/2016/06/23/PmxEditor%E3%81%A7%E8%85%95%E8%82%A9%E6%8D%A9%E3%82%8A%E8%A3%9C%E5%8A%A9FK%E3%83%9C%E3%83%BC%E3%83%B3%E3%82%92%E8%BF%BD%E5%8A%A0%E3%81%97%E3%81%A6%E3%81%BF%E3%82%8B — 2016-06-23 — 整頁
    - 上臂扭轉分三根，跟 0.25、0.5、0.85（不是平均分）。腋下骨掛在上胸，完全跟肩膀；作者自己說沒有也行。還在試做階段。
14. **腕の補助ボーン（伊鷹いあ）** — https://note.com/caffeinemanaita/n/n2b6d23d735e0 — 整頁
    - 上臂、前臂各切成 4 段（有時 6 段），只讓長軸扭轉傳過去，權重 0.5。沒有講腋下。
15. **VRChatアバター備忘録 19（みずの）** — https://note.com/mizunovrcnote/n/ncea6f155001e — 整頁
    - 肩膀夾在脖子、胸、上臂中間，權重怎麼刷都不行，最後**改用形狀修正**，破的地方就看不到了。
16. **Rigify でシェイプキーとドライバ（msb）** — https://note.com/tnct/n/nc4a5cd4198cf — 整頁
    - 肩膀修正用單一角度、兩點直線驅動。這是最簡單的版本，說明單軸做法的上限。
17. **Corrective Shape Keys（飴猫）** — https://note.com/candy2cat/n/n08895aab02de — 部分（後半要付費）
    - 關節凹是因為骨頭混合讓點走直線；極端姿勢擺到 120～140 度來雕。
18. **姫のモデリング修行 #43（江戸レナ）** — https://note.com/edolena/n/n5b84b283ef3f — 整頁
    - 肩頭那根骨頭把扭轉完全抵銷（−1），中段抵一半（−0.5）。跟我們的 `upT0`、`upT1` 同一招。
19. **blenderでMMDモデル 2-4（うさこ）** — https://usausakokoko.hatenablog.com/entry/2018/09/10/080246 — 2018-09-10 — 整頁
    - 身體被肩膀拖走：在上胸旁邊暫時加 4 根骨頭搶權重，算完再併回上胸。
20. **RBFを用いたMuscle表現（BACKBONE）** — https://backbone-studio.com/blog-rbfweightdriver/ — 整頁
    - 7 個姿勢、兩個輸入。單一驅動會在初始姿勢誤動作，兩個輸入一起看就不會。建議限制使用範圍。
21. **アバターのリギング 補助ボーン（コムフォート）** — https://blog.comfort-inc.co.jp/2024/08/08/%E3%82%A2%E3%83%90%E3%82%BF%E3%83%BC%E3%81%AE%E3%83%AA%E3%82%AE%E3%83%B3%E3%82%B0%E3%81%AB%E3%81%A4%E3%81%84%E3%81%A6%E8%A3%9C%E5%8A%A9%E3%83%9C%E3%83%BC%E3%83%B3/ — 2024-08-08 — 整頁
    - 腋下放一根不動的骨頭，把放下手會凹的點分給它，等於把皮膚「釘」在身體上。沒有數字。
22. **YM Arm Patch（BOOTH 說明頁）** — https://booth.pm/ja/items/8189252 — 2026-05-30 起 — 整頁
    - 不改原骨架，只用偏移的加骨修肩膀外形；皮膚跟扭轉、袖子不跟，兩者分開。多約 30 個約束。
23. **anime-body（開源，介紹＋程式說明）** — https://gamemakers.jp/article/2026_12_28_156209/ 、 https://raw.githubusercontent.com/aigamedev916/anime-body/main/body_gen/README.md — 2026-12-28 — 兩頁都整頁（沒看程式碼）
    - 上臂靠肩那側有 **6 根抵銷扭轉的骨頭，從 −1 遞減到 −1/6**，每點最多 4 根骨，載入時自動組權重。作者也承認深彎時皮膚會陷進自己裡面。只學方法，模型有另外的條款。
24. **lilToon 影設定（官方）** — https://lilxyzw.github.io/lilToon/ja_JP/color/shadow.html — 整頁
    - 「AO Map」越暗的地方越容易變影子，三層影子各用一個顏色欄，還能重設最小最大值。另有「平面化」遮罩：法線壓平、減少立體感。
25. **MToon 1.0 規格（日文）** — https://raw.githubusercontent.com/vrm-c/vrm-specification/master/specification/VRMC_materials_mtoon-1.0/README.ja.md — 整頁
    - 影子邊界可以用貼圖逐點偏移（加在偏移值上），邊界軟硬另外一個數字（預設 0.9）。目的就是讓凹凸不要亂長影子。
26. **2Dライクなルック③（gorouya_cg）** — https://note.com/famous_oxalis656/n/n49a60b0b6d50 — 整頁
    - 有些影子做成**不管光從哪來都在**，更像手繪。脖子就是用「容易變影子」的貼圖，正面打光也留影子。
27. **コスチュームの法線を整える（霧島みけ）** — https://note.com/mikekirisima/n/nbee15abd8b15 — 整頁
    - 複製一份細分 2 級的平滑版，把它的法線轉印回來。四邊形在引擎裡切成三角形後法線會變，要先切好再調。
28. **Scapulohumeral rhythm（Physiotutors 日文版）** — https://www.physiotutors.com/ja/wiki/scapulohumeral-rythm/ — 整頁（人體）
    - 0～30 度肩胛骨幾乎不動，之後手臂和肩胛骨約 2:1。鎖骨先抬約 15 度、後段再抬 15 度，並往後轉 30～50 度。上臂要往外轉約 90 度才舉得上去。頁面沒附原始論文。
29. **なで肩・いかり肩の肩甲上腕リズム（理学療法学会）** — https://www.jstage.jst.go.jp/article/cjpt/2016/0/2016_0062/_article/-char/ja — 2016 — 整頁（摘要頁，26 人）
    - 30～120 度的比例：普通肩 1.8、斜肩 2.7、平肩 1.6。同樣舉手，斜肩的人肩膀抬得少。
30. **上肢挙上と上腕外旋（同學會）** — https://www.jstage.jst.go.jp/article/cjpt/2011/0/2011_Aa0155/_article/-char/ja — 2011 — 整頁（摘要頁，20 人）
    - 舉手時上臂平均外轉 48～58 度，往旁邊舉一開始就要轉。跟我們量到比賽中位數 66 度接近，自轉是真的動作。
31. **バンザイしている人の描き方** — https://quirkydrawingclassroom.com/how-to-draw-raised-arms-banzai — 整頁
    - 舉手時鎖骨從水平變成**倒八字**，胸大肌從方形變菱形，正面看到的從二頭肌換成三頭肌。腋窩＝背闊肌、胸大肌、三頭肌三塊圍出來的凹。
32. **脇の描き方（お絵かき図鑑）** — https://oekaki-zukan.com/articles/11013 — 整頁
    - 正面：鎖骨到胸的線收成三角形；側面：腋下畫一條皺褶線。作者提醒這是個人畫法。
33. **腋の描き方 Y 字** — https://manga.jpn.org/wakinoegakihoukkinahyougentekunikku.html — 整頁（沒寫作者，可信度普通）
    - 腋下畫成 Y 字：胸大肌／三角肌、三角肌／二頭肌、背闊肌／二頭肌三條交界，粗細濃淡分開控制。
34. **人型モデルのスキニング（Roblox 日文文件）** — https://create.roblox.com/docs/ja-jp/art/modeling/skin-a-humanoid-model — 整頁
    - 先刷腋下、再用 0.25 的輕筆刷肩膀；每點 4 根骨。官方也承認極限角度的擰糖果常常避不掉。

### 英文

35. **Pose Space Deformation Notes（J.P. Lewis，原作者）** — https://www.scribblethink.org/Work/PSD/PSD_WEBNOTES/PSDwebnotes.pdf — 自己抽文字讀，讀到九成
    - 肩膀只看上臂兩個角度**可能不夠，要加鎖骨**。底下墊多項式趨勢不一定好：修正離開原姿勢後不會消失，反而越來越大。解方程時對角線加 0.001～0.01 比較穩。位移最好存在**骨頭彎之前**（先加位移、再過骨頭），品質比彎完再加好。
36. **EigenSkin（SCA 2002）** — https://www.cs.mcgill.ca/~kry/pubs/eigenskin/eigenskin.pdf — 2002 — 自己抽文字讀，讀到方法和結果
    - 每個姿勢的位移先做主成分，只存幾份「基本位移」；份量用 RBF 在 CPU 算，顯示卡只做加總。拇指根部的相對誤差：1 份 0.161、3 份 0.100、5 份 0.065。**法線的修正也用同樣方法存一份**（5 份位移＋5 份法線）。
37. **STAR（ECCV 2020）** — https://arxiv.org/pdf/2008.08535 — 2020 — 部分（讀摘要和修正形狀相關段落）
    - 修正形狀要限制在關節附近，不然彎一邊手肘、另一邊會鼓。用四元數當輸入，207 份減到 23 份，沒有變差。
38. **PSD 課程頁（INRIA）** — https://imagine.inrialpes.fr/people/Francois.Faure/htmlCourses/PoseSpaceDeformation.html — 整頁
    - 直接點名：手臂舉得比原始姿勢高很多時，腋下會鼓，換雙四元數也一樣。位移要存在局部座標。
39. **Authoring RBF in Maya（Epic）** — https://dev.epicgames.com/documentation/metahuman/authoring-rbf-in-maya — 整頁
    - 擺動和扭轉可以分開量距離；半徑可自動取平均距離；建議永遠正規化；份量太小的姿勢設門檻不啟動。
40. **MetaHuman Stylized Body Rig Editing（Epic）** — https://dev.epicgames.com/documentation/metahuman/metahuman-stylized-character-body-rig-editing?lang=en-US — 整頁
    - 上臂六根修正骨：外、內、前、後＋兩根扭轉（放三分之一、三分之二）。**從極端姿勢往內做**。衣服寬的話修正骨要移到衣服表面。
41. **UE 5.8.3 MetaHuman 肩膀腋下變形（論壇）** — https://forums.unrealengine.com/t/ue-5-8-3-native-metahuman-shoulder-and-underarm-deformation-during-gameplay-animations/2887449.md — 2026-12-24 — 整頁
    - 連原廠模型舉手腋下都會夾，試了十種沒全解。回覆的檢查法很好用：**停在最糟那格，手動把鎖骨抬高**；夾的情形消失的話，是動作少了鎖骨，不是權重。官方沒有回。
42. **GPU Gems 第 42 章 Deformers** — https://developer.nvidia.com/gpugems/gpugems/part-vi-beyond-triangles/chapter-42-deformers — 整頁
    - 變形後的法線：把兩條切線各自用變形的微分轉過去，再做外積，不用知道旁邊的點。變形縮到零的地方法線會亂跳，一定要重新正規化。
43. **GPU Gems 第 4 章 Dawn** — https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-4-animation-dawn-demo — 整頁
    - 每份形狀同時帶位置差和法線差，**法線的第四欄順便放「被遮住的程度」**，形狀一動影子跟著變，幾乎不花成本。
44. **MeshDeformUnity（開源）** — https://github.com/PacosLelouch/MeshDeformUnity — 整頁（沒看程式碼）
    - Direct Delta Mush 五種變體。第 0 種形狀最好；純骨頭混合還是最快。說明文字沒給毫秒數，也沒提法線。
45. **Enhanced Direct Delta Mush** — https://arxiv.org/pdf/2101.02798.pdf — 2020-12 — 自己抽文字讀，讀到大部分（2 頁短文）
    - 原版遇到縮放會壞；大動作時算出的旋轉可能翻成鏡像，要檢查行列式；複雜形狀要用雙精度。對網頁來說風險不小。
46. **Corrective Shape Keys for Shoulders（Blender Artists）** — https://blenderartists.org/t/any-info-on-how-corrective-shape-keys-are-done-for-shoulders-or-thighs/1412695 — 整頁
    - 只用一個高度值驅動不夠，斜舉時會抖。另一派：把旋轉分散到骨盆、軀幹、肩、臂，每節轉最少。
47. **Human Progress（Blender Artists）** — https://blenderartists.org/t/human-progress/1143224/344 — 整頁（單篇貼文）
    - 目標就是「手舉直時腋下不鼓、肩膀不塌」。事後檢討：**修正骨、修正形狀、體型互相搶**，重來的話會拿掉修正骨，權重抹勻、全靠形狀。
48. **Shoulder caving in（Blender Artists）** — https://blenderartists.org/t/how-do-you-fix-a-shoulder-caving-in-on-itself/1381101 — 整頁
    - 有人說好肩膀只能靠修正形狀，純骨頭要很多根。也有人說手臂本身只到 90 度，其餘是肩膀的事。
49. **Techniques to solve shoulder deformations（Blender Artists）** — https://blenderartists.org/t/techniques-to-solve-shoulder-and-arm-deformations-2-56a/500579 — 整頁
    - 順序：布線 → 骨頭位置 → 權重 → 最後才修正。上臂要有自轉，三角肌才會留在肩膀上面。
50. **Chubby arms into round body（Blender Artists）** — https://blenderartists.org/t/join-chubby-separate-arms-into-a-round-body-seamless-mesh-for-animation/1654336.md — 整頁
    - 手臂根部繞 **2～3 圈同心環**、把多邊匯集的點移出腋下和肩頂後，舉過頭和揮手的摺痕都消失。起始開口 12 點。
51. **Rigging Buff Characters（Blender Artists）** — https://blenderartists.org/t/rigging-buff-characters/617255 — 整頁
    - 上臂的影響伸進軀幹太多是常見主因；先讓肩膀骨跟著轉，再考慮補助骨。
52. **Shoulder blender tip（Blender Artists）** — https://blenderartists.org/t/blender-tip/654491 — 整頁
    - 手超過肩高一定要有鎖骨和肩胛；混 2～4 個旋轉不可能做出所有形狀。
53. **Shoulder distortion, sleeve（Blender Artists）** — https://blenderartists.org/t/shoulder-distortion-problem-and-vertex-groups/629348 — 整頁
    - 袖子和衣服留小縫：舉手時袖子會浮。最後是把**衣服和皮膚的肩膀都照同一種布線重做**，兩小時解決。
54. **More realistic shoulder movement（Lewdineer，PDF）** — https://blenderartists.org/uploads/short-url/4iLtUfK4MR16Q2cWR1vliwI0Qv1.pdf — 2022-02-19 — 自己抽文字讀，整篇
    - 胸大肌做成每邊 3 根骨，從胸口中央連到上臂接點並跟著拉長，**限制不能短於原長**（放下手才不會擠扁）。側面和背後各再加一根，接點放在手臂下側。
55. **Shoulders from Japan（Polycount）** — https://polycount.com/discussion/46031/shoulders-from-japan（讀的是 forums.polycount.com 同一串）— 整頁（圖沒看）
    - 日本遊戲常用「吸管式」一圈圈的肩膀，極端姿勢好調、舉高最穩；照肌肉走的布線靜態好看但難調。折衷：前後照肌肉、其餘一圈圈。原始姿勢用 45 度。手臂和軀幹之間要多一圈。
56. **Skinning on shoulder（Polycount）** — https://forums.polycount.com/discussion/189316/how-to-deal-with-skinning-on-characters-shoulder — 整頁
    - 腋下那片要多給軀幹。拉伸消不掉，只能分散。pior 認為鎖骨要等手到水平才開始抬。「你的模型沒有腋窩，所以一定變形不好」。
57. **Serious help rigging topology（Polycount）** — https://forums.polycount.com/discussion/169678/need-serious-help-rigging-topology — 整頁
    - 鎖骨關節放在肉裡面，不照解剖書的位置；照真人結構重做上半身布線後，摺痕和凹都解掉。
58. **Shoulder rigging（Polycount）** — https://forums.polycount.com/discussion/118989/shoulder-rigging — 整頁
    - 腋下、斜方肌、胸大肌各加補助骨；沒有骨頭支援，權重會刷不完。
59. **Good shoulder deformations（Polycount）** — https://forums.polycount.com/discussion/36773/getting-good-shoulder-deformations — 整頁
    - 肩膀加一根只繼承部分角度的骨頭；自己固定肩胛骨動手臂，會發現手臂本身能轉的角度很小。
60. **Polycount Wiki ShoulderTopology** — http://wiki.polycount.com/wiki/ShoulderTopology — 整頁（主要是圖，沒看）
    - 舉手超過原始姿勢時用鎖骨抬，不要只轉上臂。
61. **Arm pit topology help（Polycount）** — https://forums.polycount.com/t/arm-pit-shoulder-topology-help/2468 — 整頁
    - 加圈，並以約 45 度姿勢建模，減少離原始姿勢的距離。
62. **Shoulder and hip rigging（Tech-Artists）** — https://www.tech-artists.org/t/shoulder-and-hip-rigging-advice-discussion/4529 — 整頁
    - 腋下前緣由「鎖骨中段 → 上臂四分之一處」的前三角肌骨和胸大肌骨共同帶。那根骨頭**往前跟、往後甩不跟**。骨頭縮到接近零會爆開。
63. **Corrective Blendshapes（CAVE Academy）** — https://caveacademy.com/?p=91391 — 整頁
    - 修正順序：放下 → 水平 → 往前 → **往後** → 聳肩 → 肩往後（補背部的量）。上臂和肩膀兩個關節都當驅動。權重沒調好不要開始。
64. **Shoulder Rigging Woes（Sam Leheny）** — https://www.tumblr.com/samleheny/168917895499/shoulder-rigging-woes — 2017-12 左右（由網址推算）— 整頁
    - 鎖骨活動範圍：前 45、後 17、上 30、下 16 度。
65. **Going Sleeveless（裁縫）** — https://kinshiphandwork.com/pattern-drafting/going-sleeveless/ — 整頁
    - 有袖改無袖：腋下那點要**往上提、往身體側收，各 3/8 英吋（約 1 公分）**，因為不再需要留給袖子活動的布，不收會開口。
66. **Armpit drawing notes（Pastebin）** — https://pastebin.com/5GCZzkyJ — 整頁（匿名整理某本畫冊，可信度低）
    - 手舉直時常常省略腋下前線，改讓背部的線從身體和手臂之間伸出來；接點畫成三角形凹；影子邊界要彎，表現手臂是圓的。
67. **How to Draw an Arm（CLIP STUDIO）** — https://www.clipstudio.net/how-to-draw/archives/164594 — 整頁
    - 舉手時胸大肌、背闊肌、鎖骨一起往上，側邊露出前鋸肌。沒講影子。
68. **How to fix rig's shoulder（Roblox DevForum）** — https://devforum.roblox.com/t/how-to-fix-rigs-shoulder/2846672 — 整頁
    - 常見偷懶法：衣服蓋住腋下。我們是無袖，用不上。
69. **修形狀法線的匯入腳本（Gist）** — https://gist.github.com/xabblll/c0e4cfbf025a02e8dfb7a8deb17657f5 — 整頁
    - 沒有移動的點，法線差要歸零，不然會留雜訊造成髒影子。我們若加法線表要記得。
70. **shoulder bones PR #95（three 系的健身人偶專案）** — https://github.com/IannTao/raiden-health/pull/95 — 整頁（沒看程式碼）
    - 推舉、側平舉時肩膀自動分擔抬高，上限 0.20 弧度（約 11.5 度）。
71. **KineFX Scapula（Houdini 文件）** — https://www.sidefx.com/docs/houdini/character/kinefx/rig_components/scapula.html — 整頁
    - 肩胛骨沿著背部表面滑動，滑多少由鎖骨角度決定。
72. **Corrective Joint Setups（Kiel Figgins）** — https://www.3dfiggins.com/writeups/corrective/ — 整頁
    - 遊戲每點 4 根骨，補助骨不能一直疊。摺痕處用三根。肩膀只指向別人的做法，沒有細節。

### 中文

73. **角色绑骨与蒙皮检查（CSDN）** — https://blog.csdn.net/weixin_69939940/article/details/166369040 — 整頁
    - 進骨架前先看腋下有沒有連續的面、衣服和身體有沒有完全穿插；模型階段不能代替權重修正。只有原則沒有數字。
74. **仿原神渲染 2.0 角色篇（himoqiuhan）** — https://himoqiuhan.github.io/2023/12/07/Projects-GenshinLikeRenderingInURP2-Avatar/index.html — 2023-12-07 — 整頁
    - 身體固定影子畫在明暗貼圖的綠色欄，先乘上受光量再決定明暗（遮罩門檻 0.02）。只靠漸層表的固有影子**不夠明顯**，要另外加深色。脖子用頂點顏色另外處理。
75. **卡通渲染技术详解：描边与着色（CSDN）** — https://blog.csdn.net/the_shy33/article/details/119462015 — 整頁
    - 「受光量＋綠色欄−門檻」直接取整，做出兩層影子；皺褶處塗全黑。
76. **三渲二技术入门（百度云）** — https://cloud.baidu.com/article/12616598 — 整頁
    - 明暗 2～4 階。影子顏色往冷調、降飽和，不要只變暗，不然會像髒。沒有數字。

### 打開了但沒有肩膀內容（不算篇數）

CGWORLD 的名探偵プリキュア、ロックは淑女、神椿、rururig 第 4 回、リグナイト報告；Hi-Fi RUSH 粗讀（機核）；Polycount 76343、44489；80.lv 三篇（只有介紹）；Unity 731379；three.js 論壇 44657；Zenn kento_o；shiragai 法線；てさぐり 65；西川 2015 GAME Watch；PMC4712143；Maya Pose Editor 日文頁。

### 只看到搜尋摘要（不算篇數）

- **SMPL**（https://is.mpg.de/publications/smpl-2015）：修正形狀直接跟旋轉矩陣的數字成正比；數字有上限，離開學習範圍也不會爆掉。
- **Unity 問題單 corrective-blend-shapes**：Unity 先套形狀再彎骨頭，所以照「彎完再加」做的修正形狀會不對。
- **B 站 BV1NkCJztEm6**：簡介寫「全補助骨修形，除臉外沒有形狀鍵」。影片沒看。
- **知乎 113689969**：舉手時肩胛上轉 60 度裡，鎖骨抬約 25 度。

### 打不開

- SQUARE ENIX 補助骨 KineDriver（CEDEC 2010）：原網址轉到別頁，存檔站也不能讀
- GUILTY GEAR Xrd 官方 GDC 簡報 PDF（ggxrd.com）：連線中斷
- 向井「補助骨の例示ベース構築」論文（情報處理學會）：502，第二次逾時
- Blender Studio 的形狀鍵文章、UE 4.27 Pose Driver、Joint Fix、JointForge、Physiopedia、Eurographics 2024 教材、ichi-up 腋下教學：拒絕讀取（403）
- entry.cgworld 瑪克羅斯 Δ／AKB0048 姿勢文（搜尋摘要說舉手會自動帶鎖骨）：503
- 知乎 3 篇、簡書 1 篇：403；CSDN 2 篇：521；CSDN 另 1 篇：404；網易伏羲：500；B 站專欄 2 篇：內容空白
- BOOTH「胸脇フィットなおし」（唯一專做袖口腋下的工具）、note wanijima_fuka「肩回りの挙動」、mrchenlearnspace：404
- Havok Cloth 補助骨應用篇（摘要說有肩膀 RBF）：被年末休業公告蓋掉
- EA 的 Direct Delta Mush 簡報、北大論文：檔案太大
- asahi-net 人體畫法：亂碼

### 互相矛盾的地方

| 題目 | 一派 | 另一派 | 我的看法 |
|---|---|---|---|
| 鎖骨何時開始抬 | 手到水平才抬（56） | 30 度以後就約 2:1 跟著抬（28、29） | 人體數據支持後者，但比例因肩型 1.6～2.7，兩種都可能好看 |
| 補助骨還是修正形狀 | 全靠骨頭（1、2、80.lv 那篇也是） | 拿掉修正骨、全靠形狀（47、48、15） | 我們每點只有 4 根骨，形狀不佔名額；兩者已經並用，不要再加位移用的骨頭 |
| 份量怎麼算 | 依姿勢距離（RBF：1、2、35、36、39） | 依旋轉數字成正比（37；SMPL 只看摘要） | 我們是手排好的少數姿勢、不是上千筆掃描，RBF 比較合；但一定要夾範圍 |
| 修正量要不要正規化 | 永遠正規化（39） | 正規化會讓遠處仍全開（35） | 把「放下手、修正為零」也當成姿勢放進去，兩邊的問題都避開 |
| 位移加在彎之前還是之後 | 之前比較好（35、36） | 我們現在是之後 | 值得改，但骨頭混合接近壓扁的點反推會爆，要設上限 |
| 腋下皮膚 | 故意陷進去（4、7） | 完整連續、多繞幾圈（50、55、56） | 放下手時陷、舉手時攤開，兩者不衝突；描邊要避開陷進去的部分 |
| 布線 | 一圈圈（55 多數） | 照肌肉走（57） | 我們是程式取樣的網格，沒有圈，先別重做 |
| 腋下影子 | 固定畫上去（10、24、26、74） | 我們現在強制全亮 | 強制全亮是為了蓋掉碎影，法線修好後就不需要 |

### 沒找到的

- 專講「動漫風、無袖、舉手」的袖口做法：沒有。只有裁縫的尺寸、Blender Artists 一串和一個打不開的工具。
- three.js 現成的姿勢驅動修正形狀程式：沒有。
- 專講「往後甩臂時腋下缺口」的文章：沒有；只有 62、63 各提到一句。
- 鎖骨、腋下固定影子的公開畫法和數值（特別是原神類角色的身體）：沒有，只有原理。

## 皮膚明暗和卡通渲染（54 篇）

**可信程度**

- 網頁是用抓取工具讀正文、再由工具整理給我的，不是我逐字看原文；圖片和影片都沒看。標「全文」＝工具有抓到正文。很多畫圖教學的重點在圖裡，文字沒寫就是沒讀到。
- 標「已回查」＝我又抓一次、要求照抄原句，數字或說法對得上。其他數字要寫死進程式前請回原頁核對。
- 別人的程式只記方法，沒有複製。沒有下載檔案、沒有登入。
- 都跟 `docs/ai-3d-sources.md` 的 231 條比對過，沒有重複網址。

### 一、有學到東西的（39 篇）

#### 製作者和公司講的（身體怎麼做）

1. **4Gamer：GUILTY GEAR Xrd 的動畫風 3D（西川善司）** https://www.4gamer.net/games/216/G021678/20140703095/ （網址日期 2014-07-03）全文，已回查
   - 頂點顏色的紅色欄存「容易變暗的程度」，凹的、被擋住的地方設高一點。看起來像下巴投在脖子上的影子，其實是這個數字做的。形式上像環境遮蔽，但是美術手動設的。另一張控制圖的綠色欄放同樣的值，開到最大就等於永遠是影子。
   - 長褲的法線是從差不多大的圓柱抄過來；臉頰的法線拉向太陽穴，讓兩處同時變暗。數值太靠近門檻時，明暗會一動就翻、碎成一塊塊。
2. **polycount：上面那篇的英文整理（Chev）** https://forums.polycount.com/discussion/comment/2099538 （2014-07-13）全文
   - 角色不投影子在自己身上，只投在地上。暗面＝環境光 × 底色 × 另一張暗面色圖，所以暗面可以換色相。模型轉檔時法線被重算過，他們得改引擎才保得住。
3. **CGWORLD：CEDEC 2016 手繪動畫感的圓桌（本村等）** https://cgworld.jp/article/201609-cedec-cell.html （2016-09-21）全文
   - 下巴下、領子內側、皮帶下用頂點顏色指定深影子。有對照：全部交給電腦算的版本沒有立體感，加上指定的影子後立體感和輪廓都變強。皮膚分「亮、1 號影、2 號影」三色時交界容易變鋸齒，靠調法線解決。
4. **Famitsu：BLUE PROTOCOL 卡通著色（CEDEC 2021）** https://www.famitsu.com/news/202108/25231530.html （講演 2021-08-25）全文，已回查
   - 頂點顏色同時存兩種值：「不容易變暗」和「要變暗」。角色不用真的自我投影，改用位移畫出來的影子，例如衣服的影子落在腿上。
   - 影子色不只是調暗，要稍微換色相；皮膚有自己的換色表，會偏紅。法線存兩套，一套給影子用。
5. **Game Watch：賽馬娘角色模型（Cygames）** https://game.watch.impress.co.jp/docs/kikaku/1366154.html （2021-11-13）全文
   - 控制影子的遮罩圖對品質影響最大，貼圖工作大半花在調它。法線調給影子用，外框線會斷；調給外框線用，影子會亂，所以要存兩套。
6. **CGWORLD：GUILTY GEAR Xrd REVELATOR** https://cgworld.jp/feature/201607-cgw215t2-guilty.html （2016-07-19）全文（第 2、3 頁正文抓不到）
   - 先用環境遮蔽算出大概的影子，再用手修（講的是金屬）。貼在衣服上的小零件，法線要跟底下那一面一致，不然影子對不起來。
7. **Game Watch：GDC 2015 講 Xrd** https://game.watch.impress.co.jp/docs/news/20150307_691725.html （2015-03-07）全文
   - 方針是「去掉所有 3D 感」。臉有自己的光，永遠偏亮。約 4 萬面，不靠法線貼圖。
8. **polycount：Anime Process + Shader Techniques** https://forums.polycount.com/discussion/comment/2567372/ （2017-08-11）全文（只看到這一則）
   - 影子資料放在頂點比放在貼圖好：頂點之間會平滑內插，邊緣不會有格子。法線只改需要乾淨的部位。暗面＝底色 × 暗面色。

#### 照著遊戲還原、有公式和數字的

9. **掘金（轉載）：原神角色渲染分析還原** https://juejin.cn/post/7207631397094948920 （2023-03-07）全文
   - 分兩種影子：第一種隨光移動，第二種固定不動，所以不能只靠「法線和光的夾角」一刀切。皮膚在材質編號裡是 255，用自己那一列暗面色。臉的光要壓成水平。
10. **掘金（轉載）：原神著色器分解** https://juejin.cn/post/7206577654933569596 （2023-03-04）全文
    - 有實際數字：交界寬 `smoothstep(0, 0.1)`；影子色乘 (0.87, 0.73, 0.69)，亮面乘 1。外圈再疊一層位置稍微錯開、邊更硬的影子，顏色相近。壓縮亮度的後製會讓顏色變灰。
11. **GitHub：ZZZ_QianXia 絕區零風格** https://github.com/ewpao/ZZZ_QianXia （日期沒寫）README 全文，已回查
    - `ao = lerp(1, ao, 強度)`，`shadow = (夾角×ao + 夾角) × 0.5`，也就是遮蔽只算一半份量；小於 0.05 直接當 0、大於 0.95 直接當 1，交界才乾淨。不同部位用不同列的暗面色。值域沒對好時，身體影子會整塊變黑。
12. **NiloCat：URP 卡通著色範例（光照公式檔）** https://raw.githubusercontent.com/ColinLeung-NiloCat/UnityURPToonLitShaderExample/master/SimpleURPToonLitOutlineExample_LightingEquation.hlsl 全文
    - 臉的明暗只給一半：`lerp(0.5, 1, 明暗)`，註解寫「臉照夾角算通常很醜」。遮蔽直接乘在明暗上；環境光最多只壓暗 50%。
13. **站酷：UE5 零代碼二次元渲染** https://www.zcool.com.cn/article/ZMTY3NjE3Ng==.html （頁面只寫 1 年前）全文
    - 門檻 0.5。另外手畫一張黑白圖，把脖子、腋下、頭髮投影畫死，跟光影相乘。暗面乘 (0.8, 0.8, 1.2) 偏冷紫，跟多數「皮膚要偏紅」的說法相反。
14. **Godot Shaders：動漫皮膚／頭髮／衣服** https://godotshaders.com/shader/anime-stylized-skin-hairs-clothes/ （2025-01-05，CC0）全文
    - 假影子用「鏡頭方向＋固定偏移」當光，跟我們的光跟著鏡頭走是同一個路子。底色 (1, .84, .71)，影子色橘 (1, .447, 0)，分 4 階。
15. **ASP 文件：角色卡通渲染範例** https://erichu33.github.io/ASPDocs/en/articles/character-rendering-example-cel-shading.html （提到 2025-11-15 的版本）全文
    - 腿、手、脖子另外加一張「很淡」的紅色透光漸層；臉關掉它、改用臉專用的影子圖。預設的投影要關掉，不然自己的影子會髒。
16. **UE 論壇：Toon Shading Models** https://forums.unrealengine.com/t/toon-shading-models-stylized-rendering-experiments/218895 （2018-10-08 起）全文
    - 用頂點顏色移動明暗交界：臉往後推、凹處提早變暗。後來把範圍放寬到可以「整個全暗或全亮」。
17. **Houdini Labs 卡通著色文件（照 GDC 2015 做的）** https://www.sidefx.com/docs/houdini/nodes/shop/labs--toon_glsl_shader.html 全文
    - 遮蔽圖是去調「門檻」，不是去調暗顏色，所以邊緣仍然是銳利的。
18. **CSDN：日式卡通渲染－陰影篇（二）** https://blog.csdn.net/csuyuanxing/article/details/123525635 （2022-05-04）全文
    - 每種影子各自指定顏色，程式只算份量。預設投影直接套上去會很醜；建議用頂點顏色決定哪裡的自我投影要弱一點。
19. **CSDN：三渲二臉部陰影** https://damodev.csdn.net/6a424457662f9a54cb85b01f.html （2024-05-24）全文
    - 臉頰凸、嘴部凹，照模型法線算一定很怪；光的上下角度要忽略，只看水平轉了多少。

#### 日本創作者的紀錄

20. **gorouya_cg：VRChat 2D 感 ①法線和外框線** https://note.com/famous_oxalis656/n/n158bd9c44951 （日期沒查到）全文，沒有禁止 AI 的聲明
    - 照著複雜形狀跑的影子會讓模型更像 3D，所以要先簡化。用半球等簡單形狀把法線抄過來，再用份量控制哪裡抄多少：臉正面抄，耳朵不抄。外框線用另一套平滑法線。
21. **gorouya_cg：同 ③ SDF 影子** https://note.com/famous_oxalis656/n/n49a60b0b6d50 （2026-05-17）全文，沒有禁止 AI 的聲明
    - 跟我們的問題最像。**脖子的影子用遮蔽圖固定，不管光從哪來都在**；睫毛、眉毛的影子用面片；瀏海影子另外做。身體份量 1、臉約 0.6。臉的影子邊比身體軟會不搭，要調到一致。
22. **scrapbox：lilToon 的臉影子圖** https://scrapbox.io/onigiri-tiken/%E3%80%90Unity%E3%80%91%E3%82%B7%E3%82%A7%E3%83%BC%E3%83%80%E3%83%BC%EF%BC%9AlilToon%E3%81%A7SDF%E3%82%92%E4%BD%BF%E3%81%A3%E3%81%9F%E9%A1%94%E5%BD%B1 全文
    - 缺點：這種圖做不出「永遠是影子」的地方，臉和脖子的接縫很難接。頭轉動多的場合，改法線反而比較適合。
23. **lilToon 官方：影設定** https://lilxyzw.github.io/lilToon/ja_JP/color/shadow.html 全文
    - 最多三層影子；遮蔽圖越暗越容易出影子，三個色版分別管三層。「平面化」遮罩可以把某些部位的法線壓平、減少立體感。模糊 0＝動畫風。交界可以另外加顏色做透光感。
24. **月白チェー：肌マテリアル** https://note.com/tsukishiro_chee/n/n76ec31ade050 （2021-12-30）全文，沒有禁止 AI 的聲明
    - 實際數字：1 影交界 0.25、2 影交界 0.11、模糊 0.15（不同著色器，只能當比例參考）。淺膚色加反光很容易像塗了油。
25. **dskjal：Blender 手繪動畫感做法總整理** https://dskjal.com/blender/toon-shading.html （內文引用到 2024-03）全文
    - 列出改法線、改門檻、用面片放影子等做法。電影感的色彩轉換會讓卡通色變掉，要用標準。
26. **スタジオQ：卡通著色器（前篇）** https://cgworld.jp/regular/studio-q-02.html （2022-07-05）全文
    - 1 影、2 影的門檻各自獨立；黑白圖乘在明暗上，控制哪裡容易出影子。
27. **霧島みけ：衣服的法線** https://note.com/mikekirisima/n/nbee15abd8b15 （2021-10-15）全文，沒有禁止 AI 的聲明
    - 影子鋸齒的原因：邊緣法線不好、五邊形或歪掉的面、四邊形被自動切成三角形。先切三角再調法線。
28. **PIP_MMD：HAToon2 的平塗** https://pip-mmd.hatenablog.com/entry/2022/07/16/004039 （2022-07-16）全文
    - 皮膚的影子色帶紅，血色才好；不同底色要各自修正影子的色相。
29. **80.lv：法線混向圓柱，影子移動更穩** https://80.lv/articles/making-3d-cel-shading-move-more-naturally-stay-consistent （2025-11-12）全文（短文）
    - 把**軀幹**法線往圓柱混，影子掃過表面變慢、細節不會一閃一閃。作者說還在實驗，效果不大。
30. **BNPR：法線球形化** https://bnpr.gitbook.io/bnpr/shaders/toon-shading-nbpr-abnormal-normal-sphering 全文
    - 頭和身體分開處理比較有動畫感。身體要怎麼放沒寫。

#### 畫師怎麼決定影子在哪

31. **CLIP STUDIO TIPS 3037：身體的影子** https://tips.clip-studio.com/en-us/articles/3037 全文
    - 腋下：手臂和身體相接處有一塊深影子，**上緣是手臂的輪廓、要銳利，只有下緣可以模糊**。下巴下是全身影子最重的地方之一，可以疊三層。耳朵整個用影子塊做、不畫線。
32. **パルミー 315：女性皮膚** https://www.palmie.jp/lessons/315 全文
    - 脖子、肩、手臂當圓筒，胸當球。最深的 3 影只點在**脖子根、鎖骨的端點、腋下**，放多了顏色會髒。2 影一定要在 1 影範圍裡面，超出去會浮。越深的影子越偏紅。
33. **パルミー 79：膚色和部位** https://www.palmie.jp/lessons/79 全文
    - **脖子下和鎖骨影子強，肩、胸、腰影子弱。**大腿上面提亮，大腿根、膝蓋、後面那條腿加一層影子。淺膚色的影子要偏紅、少用亮點。
34. **CLIP STUDIO TIPS 2964：動畫風影子** https://tips.clip-studio.com/en-us/articles/2964 全文
    - 小影子是三角形或水滴形，貼著線或放在線的末端；**膝蓋彎曲處放水滴形**。自己的暗面和投下來的影子用同一個顏色。皮膚影子偏粉。手肘、指尖用淡淡的漸層。
35. **CLIP STUDIO 149908：光源和陰影** https://www.clipstudio.net/oekaki/archives/149908 （日期沒寫）全文
    - **鎖骨的影子是三角形的凹陷**（光從左上）。瀏海有厚度時，額頭上會落影子。
36. **パルミー 260：動畫塗法** https://www.palmie.jp/lessons/260 全文
    - 手臂當圓柱、身體當方塊、胸當兩顆球。落下的影子放在脖子、手臂下面、衣襬下、裙子下的大腿。遠側的手腳整個塗影子色。
37. **MediBang：臉的影子** https://medibangpaint.com/en/use/2022/09/facial-shadows （2022-09-08）全文，色碼已回查
    - 少數有色碼的：影子 #E29E99、正片疊底、50%；暖色漸層 #FAD6B3；亮處 #FFE9D5。白髮、藍髮的頭髮影子改用 #778CDA。
38. **CLIP STUDIO 151736：影子色怎麼選** https://www.clipstudio.net/oekaki/archives/151736 全文
    - 只降亮度會髒、整張變暗；提高飽和度，印象保持明亮；色相稍微往紅，底色看起來血色更好。
39. **CLIP STUDIO TIPS 16821：皮膚三種層次** https://tips.clip-studio.com/en-us/articles/16821 全文
    - **對比太強是皮膚像塑膠的原因**，皮膚對比要比金屬、塑膠低。影子偏暖、偏紅；影子和亮面的交界有一道橘色。

### 二、讀了但只有一小部分有用（15 篇）

40. **ブラシ塗り（パルミー 269）** https://www.palmie.jp/lessons/269 全文。影子色＝底色往粉紅轉、飽和度提高。近的東西投下的影子不模糊，遠的才模糊。
41. **Mika Pikazo 皮膚（CLIP STUDIO 151587）** https://www.clipstudio.net/oekaki/archives/151587 全文。影子是「偏粉、稍暗的膚色」，放在頭髮蓋住處、凹處、衣服下、上睫毛下；大腿中央再提亮 30%。
42. **CLIP STUDIO 151604：影子怎麼放** https://www.clipstudio.net/oekaki/archives/151604 全文。光從正上方時，影子在腳下、瀏海下的額頭、裙子下的大腿、下巴下的脖子、鼻子下。
43. **CLIP STUDIO 158695：滑順皮膚** https://www.clipstudio.net/oekaki/archives/158695 全文。脖子的影子最深；深影子放在淺影子內側一點。數值在圖裡，沒讀到。
44. **CLIP STUDIO 161037：動漫皮膚** https://www.clipstudio.net/how-to-draw/archives/161037 全文。耳朵外圈亮、裡面暗；淡紅可放手肘、膝蓋、手指、肩膀。
45. **CLIP STUDIO TIPS 16820** https://tips.clip-studio.com/en-us/articles/16820 全文。影子邊緣加鮮紅，離邊越遠越冷。鎖骨：骨頭上偏紅、凹處打亮（作者自己說跟一般相反）。
46. **CLIP STUDIO TIPS 16719** https://tips.clip-studio.com/en-us/articles/16719 全文。骨頭突出處邊要硬、肉多處邊要軟；把形狀想成折過的紙，不要當氣球，不然會像塑膠。
47. **CLIP STUDIO TIPS 4331** https://tips.clip-studio.com/en-us/articles/4331 全文。膝、踝、肩、肘淡淡加紅。
48. **CLIP STUDIO TIPS 3054：動畫電影的塗法** https://tips.clip-studio.com/ja-jp/articles/3054?org=1 全文。每種材質只用兩個值（亮、暗），層數越多越不像動畫。
49. **CLIP STUDIO TIPS 4413** https://tips.clip-studio.com/en-us/articles/4413 全文（只講臉）。頭髮下的深影子用偏紫的粉紅。
50. **CLIP STUDIO 152526：身體畫法** https://www.clipstudio.net/oekaki/archives/152526 全文。膝蓋可以不畫線、只用影子表現；想要可愛的動畫風，也可以整個不畫。
51. **CLIP STUDIO 149639：耳朵** https://www.clipstudio.net/oekaki/archives/149639 全文。耳朵裡面的線簡化成「？」形，更簡單的只畫「の」。
52. **CLIP STUDIO 161323：耳朵順序** https://www.clipstudio.net/oekaki/archives/161323 全文。外圈一筆到耳垂 → 裡面分岔的兩條 → 最後才是耳洞前的小凸起。
53. **スタジオQ（第 3 回）** https://cgworld.jp/regular/studio-q-03.html （2022-07-06）全文。臉和身體可以各用一盞光。
54. **どんもの：臉法線研究** https://note.com/kakeu_don/n/n0de7e8809592 （2024-12-13）全文，沒有禁止 AI 的聲明。臉的影子圖用 8 張不同光角度合成。

### 三、讀了但幾乎沒用到（13 篇，不算進篇數）

- MediBang 肚子的影子 https://medibangpaint.com/en/use/2022/08/how-to-paint-stomach （2022-08-22）：主張影子用咖啡色、不要偏紅，跟多數相反。
- CLIP STUDIO 164836 手臂解剖 https://www.clipstudio.net/oekaki/archives/164836 ：舉手時胸肌、背闊肌、鎖骨會一起抬高；沒講影子。
- 學園偶像大師 CEDEC 2024，Famitsu https://www.famitsu.com/article/202408/15047 、Game Watch https://game.watch.impress.co.jp/docs/kikaku/1617554.html ：鼻尖的點側看時往後縮掉；皮膚著色沒有細節。
- Poiyomi 文件 https://www.poiyomi.com/general/substance-painter ：交界 0.4～0.7、模糊 0.4～0.6，是偏柔的寫實用法，不適合我們。
- Unity Toon Shader 0.15 https://docs.unity3d.com/Packages/com.unity.toonshader@0.15/manual/Basic.html ：有「固定影子位置圖」，沒有數字。
- polycount 2666647 https://forums.polycount.com/discussion/comment/2666647 （2019-01-07）：一則回覆，說門檻是頂點顏色控制的。
- CSDN 120601015 https://blog.csdn.net/PopHazel/article/details/120601015 、CLIP STUDIO 162911 https://www.clipstudio.net/how-to-draw/archives/162911 、TIPS 3044 https://tips.clip-studio.com/de-de/articles/3044?org=1 、Qiita https://qiita.com/MuRo_CG/items/c417ef6d6cbeed3dd42b （2015-11-19）、80.lv 法線工具 https://80.lv/articles/get-clean-normals-for-stylized-shading-with-this-free-blender-tool （2025-04-25）、UE 論壇問鳴潮著色 https://forums.unrealengine.com/t/deconstructing-replicating-wuthering-waves-post-process-anime-shader-model-in-ue5/2739985 （2026-08-01，只有提問、沒有回答）：太一般或沒有內容。

### 四、只看到搜尋摘要，沒讀到全文（不要當定論）

鳴潮的資料幾乎都在知乎，知乎擋自動讀取：

- 鸣潮角色效果分析还原 https://zhuanlan.zhihu.com/p/1949892894237389264 ：摘要說用一張對照表，橫軸是夾角、縱軸是部位編號。
- Unity BRP ASE 还原鸣潮人物渲染 https://zhuanlan.zhihu.com/p/787922179 ：摘要說**沒看到漸層圖**，皮膚的透光感像是用一張輕微壓暗皮膚的圖做的。跟上、下兩篇說法相反。
- 在 UE5 中完整还原鸣潮角色绯雪 https://zhuanlan.zhihu.com/p/2043901182503019512 、URP 仿鸣潮绯雪 https://zhuanlan.zhihu.com/p/2049253489818314193 ：摘要提到臉的影子圖有三個用途、皮膚和頭髮各一張漸層圖。
- UF2025 鸣潮光追分享 https://zhuanlan.zhihu.com/p/1994601108010713503 ：摘要說角色不投影子在自己身上，因為會顯得「髒」。
- 原神 Ramp＋AO＋Double Shadow https://zhuanlan.zhihu.com/p/551104542 、罪恶装备渲染 https://zhuanlan.zhihu.com/p/341611196 ：摘要說頂點紅色欄當假遮蔽，下巴和脖子的影子主要靠它。
- いちあっぷ「肌の塗りは1影を極めろ」 https://ichi-up.net/2016/120 ：摘要說 2 影放瀏海髮際、脖子根、腋下、衣服投影，顏色偏紅、飽和度低。
- いちあっぷ「影を削って陰影をつける」 https://ichi-up.net/2024/30 ：摘要說脖子和鎖骨的影子削太多會變瘦、變肌肉。

### 五、打不開

- 403：知乎（試了 1949892894237389264、2043901182503019512、551104542 三篇，其餘沒再試）、いちあっぷ（2016/120、2024/30、2019/60）、ArtStation（bjayers、juansalice）、AnimeOutline、gamer.ne.jp、Unreal 官網的鳴潮訪談、Blender Studio 部落格
- 521：CSDN shengtianzhu 102590379。404：xcupsilon 的 UE 原神著色器、squarespace 肌肉教學
- 連線中斷：ggxrd.com 的 GDC 簡報 PDF（改讀 4Gamer 和 polycount 的整理；PDF 也算下載檔案，所以沒再試）
- 有開但沒有正文：CGWORLD Xrd REVELATOR 第 2、3 頁、CGWORLD UTS2 那篇、B 站專欄 cv11841147（驗證碼）和 cv3347514、MuRo fanbox 1657633、HoyoToon wiki、StarRailNPRShader 首頁、CLIP STUDIO TIPS 6689（已刪除）
- 照規定沒開：note 的 Ameli3

### 六、沒找到

- 長離、柯萊塔本人的皮膚著色細節、色碼、門檻。
- 站直時膝蓋影子的確切形狀；腋下、鎖骨影子佔多大的數字。
- 淺膚色的「亮／1 影／2 影」官方色碼表。
- 瀏海影子該多淡的標準答案。
- three.js 裡做動漫身體影子的專文。

## 短髮、耳朵、臉型（77 篇）

跟 `docs/ai-3d-sources.md` 已有的 231 條不重複。

**怎麼讀的（影響可信度）**

- 「全文」＝打開該頁、讀到頁面上的全部文字。但網頁工具是先由小模型整理再給我，不是逐字原文；**頁面裡的圖和影片都沒看到**。數字要寫進程式前先回原頁核對。
- 「部分」＝只讀到一段（付費牆、頁面太長、只有投影片文字）。
- 多數是一個人的經驗，不是實驗。有數字比例的很少，沒有寫數字的我不補。
- 沒有任何一篇專門講「3D 動漫鮑伯頭＋耳後細髮」或「呆毛圈怎麼接進分線」，這兩題是用相鄰主題拼的。

### 一、髮尾：尖、有厚度

1. 【Blender】髪の毛のモデリング（六色）https://note.com/rikuhayasaka/n/n5ab4a25233d1 （2025-04-12）**全文，最有用**
   - 髮尾的點原則上要**合併成一點**，這樣背面法的描邊才會連起來。頂部點少、髮尾點多。
   - 斷面：直髮、大塊的幾乎都用「接近梯形」；三角形只用在不需要某方向厚度的地方（瀏海、後髮點綴）；四邊形用在會扭的細束。用加厚功能時，用權重讓髮尾變薄。
2. CGWORLD：美少女遊戲公司的角色建模 https://cgworld.jp/feature/201812-cgwcc01-ivr.html （2018-12-26）全文
   - 半寫實的髮束是扁的「笹魚板」形，動畫風要更厚，叫「香蕉形」，但不能做到沉重。想俐落的地方加硬邊；髮尾不能單調。
3. CGWORLD：腱鞘炎と戦うデザイナー 訪談 https://cgworld.jp/flashnews/202406-kensyouen.html （2024-06-07）全文（很短）
   - 一束的尾端分岔幾次，再接上事先做好的幾個「J」形小尾；後髮全部是這種束的集合。瀏海是一片板畫出外形、切出邊、再加厚。
4. CGWORLD：名探偵プリキュア 建模篇 https://cgworld.jp/article/335-meitanteiprecure02.html （2026-07-23）全文
   - 設定圖的髮尾有拉長的線。用曲線畫線會跟髮尾錯開，放棄；最後在髮尾疊十字形薄片來產生線。
5. CGWORLD：七尾の狐 製作（前篇）https://cgworld.jp/feature/1502-nicosolid-making1.html （2015-02-10）全文
   - 髮尾收圓、邊緣倒角做出強弱；尖端保留四邊形、不留洞。也承認側臉沒做到滿意。
6. Autodesk AREA：賽璐珞角色 第 3 回 https://area.autodesk.jp/column/tutorial/celllook-character-modeling/03-detailed-modeling/ （2021-08-25）全文，無數字
   - 順序：先調好片的形狀 → 再加厚度 → 再調形 → 最後補硬邊。
7. Autodesk AREA：賽璐珞角色 第 4 回 https://area.autodesk.jp/column/tutorial/celllook-character-modeling/04-texture-rigging-skin-weight/ （2021-10-18）全文
   - 瀏海**越靠根部越厚**，髮尾薄；左右往外翹一點填掉和頭之間的縫。複製平滑法線後，下巴、臉頰的立體影子會變平。
8. Autodesk AREA：Maya 角色 第 2 回 https://area.autodesk.jp/column/tutorial/chara_maya/02/ （2015-05-15）全文
   - 圓柱彎成香蕉形一根根排，排完把**相鄰的接起來合成幾大塊**。縫不要太多、也不要疊太多。
9. MRが楽しい：加厚＋權重 https://bluebirdofoz.hatenablog.com/entry/2017/11/25/200039 （2017-11-25）全文
   - 加厚功能預設整片一樣厚；要用權重把髮尾變薄。厚度為 0 的尖端，上下兩點會重疊，要合併。
10. LITA：キャラ作り 髪の毛 https://note.com/litaruismart/n/n53fe682bcbd9 （2024-06-06）全文，踩坑
    - 加細分後髮尾全變圓，想要的尖角不見。用反覆擠出做髮尾，沒解決、先擱著。
11. hono：髪の作り込み Ver.2-⑨ https://hitoriwork.hatenadiary.jp/entry/2025/08/02/095256 （2025-08-02）全文，踩坑
    - 先整片加厚，再把下緣**撕開、分成一束束、補上側面**。少了硬邊設定後，跟範本的成束感差很多；內側沒處理會露出反面。
12. Tina Kuang：3D Character Hair https://tinakuang.myblog.arts.ac.uk/2024/03/26/3d-character-hair/ （2024-03-26）全文，踩坑
    - 第一次用不規則的寫實斷面，跟臉不搭；改三角形斷面才像動畫。三層：頭皮底色、中長短髮、外形。
13. ニワトリ再生産：3DCG 舞台少女 https://takubokubird.hatenablog.com/entry/2024/12/19/235943 （2024-12-19）全文，踩坑
    - 後髮從半球做，會是「一層薄皮」，一定要加厚度。側髮正面側面的底圖沒先對齊，後面會大錯。
14. なか吉屋：ZBrush 髪を作る https://ameblo.jp/naka-yoshi-ya/entry-12585639267.html （約 2020-03，由圖檔路徑推測）全文
    - 只縮小髮尾讓它變尖；瀏海分粗、中、細三級；三束並排就把兩束併掉，減少束數。
15. 80.lv：MT Hair Taper https://80.lv/articles/get-this-free-blender-add-on-that-makes-hair-meshes-thinner-at-the-ends （2026-10-24）全文
    - 只縮寬度、不動長度和走向。只適用格子狀網格（找得到一排排橫列）。
16. Blender Artists：N64 風尖髮 https://blenderartists.org/t/how-would-you-model-spikey-anime-hair-in-an-n64-style/1387855 全文
    - 三角形擠出、往尖端縮、最後**三點併成一點**。束數減少反而好看。
17. Polycount：平滑髮＋尖髮怎麼合 https://forums.polycount.com/discussion/203587/spiky-hair-smooth-hair-how-might-i-effectively-combine-them-when-modeling （2018-08）全文
    - 各束不必全部焊在一起，留著分開也可以。沒有人給出平滑頭頂接尖尾的確切做法。
18. 大觸來了：二次元少女技法 https://www.cnblogs.com/hdsj/p/24117659 （2026-12-30）全文
    - 一束先鋪成「中間寬、末端收」的帶狀再切尾；大中小約 **6:3:1**；翹的高度要錯開；耳朵要補 Y 形。
19. MediBang：髮的 Q&A https://medibangpaint.com/use/2023/04/how-to-draw-hair-for-beginner/ （2023-04）全文
    - 毛病有兩種：髮尾太尖，或又粗又沒動感。等距鋸齒像便當隔葉。建議稍微圓一點（跟別篇相反，見下）。耳後梳的重點是**瀏海和側髮的分界**，線要往後流。
20. お絵かき図鑑：髮 https://oekaki-zukan.com/articles/1027 （2018-05-08，2020 更新）全文
    - 束像緞帶疊起來；粗細、長度都一樣就會僵硬、沉重。
21. Clip Studio：立體的髮 https://www.clipstudio.net/oekaki/archives/160962 全文
    - 束和束之間一直有空間，髮不黏在頭上，後腦有好幾層。
22. 80.lv：捲長髮 https://80.lv/articles/modeling-long-curly-hair-for-a-3d-anime-style-character （2024-12-18）全文（短）
    - 先做內層、這時就先排一部分骨頭，外層後加；權重分散，才不會陷進去。

### 二、耳後細髮、髮際線、分線、呆毛

23. 木村元晴：鬼方カヨコ #03 頭 https://note.com/kimura_motoharu/n/n8f17804bf1ea （2023-06-24）全文，**最有用**
    - 不照「瀏海、側髮」分，照「從頭的哪裡長出來」分三層：①髮際線 ②擋住三層縫隙的中間層 ③最外層。②要沿著①的尖端排。髮際線是「東西的邊界」，要最仔細做，後面再加幾根散髮。
24. Clip Studio：分線和髮旋 https://www.clipstudio.net/oekaki/archives/152318 全文
    - 先從額頭到耳上畫一條髮際線；梳上去的髮際線要畫成「像尖針長出來」的鋸齒。髮旋＝兩耳連線和頭中線的交點。幾根散髮決定自不自然。
25. Cytrus：髮的畫法 https://note.com/cytrus/n/nb4f63d80fab9 （2024-06-13）全文
    - 先畫一條**通過耳後**的線，把前＋側髮和後髮分開。髮離頭有一層厚度。
26. Laovaan 髮教學 https://www.clipstudio.net/how-to-draw/archives/171638 全文
    - 有分線時，髮旋那一點會**變成一條線**，所有髮線都要大致指回它。耳朵、脖子旁的線常常不封口。
27. GG9RG：髮型基礎 https://tips.clip-studio.com/ja-jp/articles/2209 全文
    - 有一張單側鬆鬆塞到耳後的捲鮑伯範例；文字只說從頭頂流下，細節在圖裡。
28. 古風次世代角色 https://www.zcool.com.cn/article/ZMTI3MjYxNg==.html （約 5 年前）全文
    - 髮不是貼著頭皮切線長，是**先往上長再往下垂**。先定髮際線；散髮大致跟主流向。
29. 動かすと崩れる3Dモデルを AI と直す https://zenn.dev/yoshitetsu/articles/kurara-3d-motion-repair （2026-10-14）全文，踩坑
    - 太陽穴的髮一閃一閃：髮根綁到搖擺骨的中間節。固定瀏海、改眉毛、改遮罩都沒用；把髮根改綁頭才好。下巴底的菱形皺褶是脖子頂端權重突然切換。量下巴的點選錯，害脖子被縮短。
30. blenderでアホ毛 https://dokoto.hatenablog.com/entry/2017/12/24/002346 （2017-12-24）全文
    - 曲線＋控制點逐點調粗細，末端要封口；中間點合併。**沒寫根部怎麼接頭**。
31. yelzkizi：ahoge https://yelzkizi.org/ahoge-hair-meaning-3d-modeling-anime-culture/ （2026-02-04）全文，品質偏低
    - 收尖的管子、分段要夠；從頭頂或髮際線長出、不可浮空；粗細和其他頭髮一致；1～3 節骨。沒有數字。
32. レント3D：曲線做髮 https://note.com/rento_o/n/n435239965802 （2025-05-31）全文，踩坑
    - 自認失誤：內側的髮也從頭頂長出來。根部要一點一點貼著頭調。
33. パルミー：髮型別畫法 https://www.palmie.jp/lessons/63 全文
    - 側面時髮際線要仔細畫；直髮髮尾碰到肩容易往內收。沒有鮑伯和耳邊。
34. みずの：看影片建模 https://note.com/mizunovrcnote/n/n9074abe176e3 （2023-09-19）全文
    - 瀏海從板子起頭難以控制整體；會碰到衣服的長束等衣服做完再做。

### 三、耳朵

35. Clip Studio：迷人的耳朵 https://www.clipstudio.net/oekaki/archives/149639 （中文版 https://www.clipstudio.net/painting/archives/164275 ）全文
    - 上緣＝眉毛、下緣＝鼻底；接在下顎線延長上、略斜。內部線稿常簡化成「？」或「の」。看起來怪多半是**位置錯**，不是洞的形狀。正面看不太到耳洞；正後方看到梯形的耳根。
36. Clip Studio：耳朵指南 https://www.clipstudio.net/painting/archives/162032 （英文版 https://clipstudio.net/how-to-draw/archives/160418 ）全文
    - 順序：外圈到耳垂一筆 → 從耳垂往上分岔的 Y → 耳屏三小筆。動漫可以只留「X」或「6」。角度跟著下顎線。
37. 耳が描けない人へ https://note.com/shiroikarasu999/n/n07c2a28ef537 （2026-09-22）全文
    - C → 耳洞小影 → Y，「**只要 Y 就夠，不要畫太細**」。耳根高度＝眼尾；傾斜跟下顎線平行。
38. Blenderで「耳」はじめました https://note.com/challenge3_2025/n/n1865764f21bb （2025-04-22）全文，踩坑
    - 拆四塊：耳甲（底座）、對耳輪＋耳屏一串、耳輪＋耳垂一串。外圈往中間鑽進去的那段最麻煩，**做成另一件蓋上去、不接**。平面做完最後才加厚。
39. 山元ゆう #19 https://note.com/yamamotoyuu/n/nfb8f6f4fe822 （2021-07-12）全文，踩坑
    - 耳朵只看正面做，做完轉側面嚴重跑位，只能整顆移動、縮放、旋轉。
40. Vtuberの雑学メモ帳：頭部 https://vtuber-hudan.hatenablog.com/entry/Coloso_Blender_H1 （2025-11-01）全文，踩坑
    - 有透視時耳朵比平行投影看起來大，要做小一點。耳朵往前、脖子往後會更可愛。側面下巴到脖子的線「**太水平**」是缺點。
41. お絵かき図鑑：耳 https://oekaki-zukan.com/articles/9637 （2018-12-02，2020 更新）全文
    - 不畫線也行：先把內側塗一塊圓影子，再把凸起的部分擦亮，最後只在最深的段差加深。
42. 耳の描き方 6 と y https://note.com/glad_fennel8418/n/nac6b11f95a74 （2026-07-22）全文，步驟在圖裡
    - 只用「6」和小寫「y」兩個字就能畫；配合畫風，不必照解剖。
43. AnimSchool：Modeling the Ear https://blog.animschool.edu/tag/ear-modeling/ （2025-01-17）全文
    - 耳朵分開做再併；先定耳背的弧度；從側面的平面起頭；太薄太厚最後修。
44. モーリーのメモ：耳 https://mmorley.hatenablog.com/entry/blendercharacter05 全文
    - 正面畫圓 → 擠兩次 → 切一刀壓出凹處 → 轉 45 度接到臉。沒有比例。
45. しぐにゃも：耳（note）https://note.com/siguna/n/n3da863d40915 （2026-01-17）全文，踩坑
    - 產生器做的耳洞太深，要刪掉裡面、改淺。
46. しぐにゃも：耳（部落格）https://signyamo.blog/3d_ear/ （2022-06-22，2023 更新）全文
    - 板狀也可以。耳和臉的接合處不會動，面流亂一點沒關係，**影子和形狀漂亮優先**。
47. OPIRE：顔のモデリング その2 https://note.com/opire/n/ndf64af414a69 （2025-03-09）全文
    - 方塊分四格、中心推出弧度＋細分，是最簡單的耳朵；沒有內部。

### 四、下巴、臉型（俯視、仰視）

48. Arc System Works：ギルティギア アニメ調モデリング TIPS https://www.docswell.com/s/ASW_Academy/5D2VY6-GG-Modeling （2025-07-30 公開，2018 演講）投影片文字全文，圖沒看到，**最有用**
    - 斜臉變寬的根本原因是**把正面輪廓線和下顎線當成同一條**。正面輪廓＝臉最寬處，要放在下顎線**前面**；下顎線再往內收窄。把臉前後壓扁去救斜臉，結果俯視仰視都會壞。髮尾邊可以多加一圈點控制明暗。
49. バイキング：做臉時在意的事 https://note.com/byking_blog/n/nda507ccb6e82 （2023-07-12）全文
    - 優先序「正面＝斜面＞側面」。斜面的臉頰到下巴很重要：**左右寬不動，只動前後**，只要不超過側臉線就自由。下半臉是整片彎的面。
50. 0039P：アニメ顔の最小構成 https://note.com/m_0039/n/n915c905f2e0e （2026-04-01）全文
    - 下巴要細小；嘴周圍那塊幾乎壓平；**正面和側面的分界要明確**（含臉頰）；耳朵比寫實更靠前；下顎角加一條立起來的邊。
51. AREA：セルルック美女 第 2 回 https://area.autodesk.jp/column/tutorial/maya-celllook-character/02-modeling-using-side-tmpl/ （2019-09-26）全文
    - 耳根放在前後 0 的位置。只用下顎邊的點往前後移，就能試好幾種臉型。俯視會像生氣、仰視會像難過（沒修正的話）。
52. AREA：同 第 1 回 https://area.autodesk.jp/column/tutorial/maya-celllook-character/01-ready/ （2019-07-02）全文
    - 描邊長在模型外面，臉的輪廓要做在線的**內側**，差 1～2 公釐印象就不同。
53. AREA：賽璐珞角色 第 1 回 https://area.autodesk.jp/column/tutorial/celllook-character-modeling/01-basics-preparation/ （2021-06-02）全文
    - 線會出現在「山」的地方；耳到下巴刻意做大一點的山和谷，線才穩。太寫實會線和影子都過多。
54. JJWho：各角度畫頭 https://tips.clip-studio.com/ja-jp/articles/7499 全文，**直接相關**
    - 抬頭：下巴變平、**V 字更明顯**。低頭：臉下半變平、下巴變短，一直縮到被遮住。
55. Clip Studio Tips 7410 https://tips.clip-studio.com/en-us/articles/7410 全文
    - 仰視：臉頰、下顎看起來變寬，耳上緣在眼睛**下面**、耳垂變大。俯視：額頭和頭頂變寬，耳上緣在眼睛上面。耳根到外眼角約一個手掌寬。
56. Clip Studio Tips 7494 https://tips.clip-studio.com/en-us/articles/7494 全文
    - 俯視：下面變窄、耳朵上升；仰視：頭頂變窄、耳朵下降、看得到下顎底面。
57. Clip Studio Tips 7379 https://tips.clip-studio.com/en-us/articles/7379 全文
    - 俯視額頭大於下巴；仰視下巴大於額頭，耳朵低到嘴的高度。臉是圓柱，五官跟著圓柱彎。
58. Clip Studio Tips 7468 https://tips.clip-studio.com/ja-jp/articles/7468?org=1 全文
    - 用面具形輔助線找下顎轉角：面具底邊對半分就是轉角，再接到下巴並加一點弧。仰視要可愛就不畫下顎線，改用影子。
59. パルミー：顔 17 https://www.palmie.jp/lessons/17 全文
    - 仰視時正面輪廓線**不是直接接脖子，中間有一塊面**；整體比正面更接近圓。女生、小孩的耳到下巴用影子不用線。
60. Clip Studio：角度臉 4 個訣竅 https://www.clipstudio.net/oekaki/archives/153458 全文
    - 下巴底面那塊沒畫清楚就不自然。沒有比例。
61. お絵かき図鑑：アオリ https://oekaki-zukan.com/articles/41320 （2022-04-15）全文
    - 仰視：下巴移一點、鼻子移更多；露出下巴底面；耳朵和後腦往下。
62. マエコ：アオリ https://note.com/maekoart/n/n3e6d4d78358d （2021-07-17）**部分**（後半付費）
    - 仰視臉變矮、各條線變成拱形。免費段沒講底面。
63. 柳澤：顔の向き https://note.com/willow_stream/n/n6e00e3a68143 （2026-07-12）全文，踩坑
    - 俯視時下巴畫太凸；改成「收下巴」就不怪。頭是球，但臉正面當平面看。動畫會省略下顎線。
64. jeyram：Head Up https://www.jeyram.org/head-up 全文
    - 仰視最難的是底面那個**盒子**：接在下巴線後面，影子放這裡；先用方的再修圓。
65. 925：角度 XY 在想什麼② https://note.com/925__niconico/n/n2f5aa3c0acb7 （2025-01-07）全文
    - 上下轉時輪廓像圓柱：**中間動很多、兩側幾乎不動，成弧線**。抬頭時頭頂變窄、後髮變長。
66. 愛：顔の XY 完結 https://note.com/hoshinotomoshibi/n/n46f025e5e1a6 （2026-04-23）全文
    - 低頭：輪廓下移、下巴往上收，兩側下緣收細往上吊；耳朵抬頭下降、低頭上升。
67. 朝野ねごと：上下 https://note.com/asanonegoto/n/nf2efab9628fb （2021-06-24）全文
    - 低頭把下巴變短、額頭變大；抬頭下巴略大、輪廓更圓。耳朵方向寫的跟別篇相反（見下）。
68. 抖音：仰視畫法合集 https://www.douyin.com/shipin/7579075111257409574 只讀到自動文稿，有辨識錯誤
    - 仰視：下半臉大於上半臉，嘴到下巴拉開、曲線變平緩，能直接看到下巴底。
69. Blender Artists：Anime head https://blenderartists.org/t/anime-head-need-thoughts-on-it/673580 （2016-08）全文，踩坑
    - 作者：動畫的下巴每個角度都很尖，做成 3D 就很怪。45 度被指出額頭太尖、臉頰太平。
70. Polycount：Yoko https://forums.polycount.com/discussion/188408/wip-yoko-from-gurren-lagann （2017-07）全文
    - 下顎意外地尖、外緣比顴骨退後太多；要正面側面一起對位置。
71. hono：Ver.2-① https://hitoriwork.hatenadiary.jp/entry/2025/06/07/092411 （2025-06-07）全文
    - 下巴底加一條縱向的線讓下巴收緊；下顎線整圈往後擠出，再接脖子。
72. CGWORLD：あにつく 2019（3）https://cgworld.jp/feature/202002-atsuc2019-03.html （2020-02-10）全文
    - 俯仰和斜角本來就會不好看，オレンジ照**鏡頭角度和焦距自動切換臉型**。另一家用「近距離透視」「遠距離」兩種圖檢查臉。
73. Vtuberの雑学メモ帳：男性頭部 https://vtuber-hudan.hatenablog.com/entry/%E3%82%AF%E3%83%AA%E3%82%B9%E3%82%BF_3D%E3%83%98%E3%83%83%E3%83%89 全文，踩坑
    - 極端仰視下巴變圓、變幼；耳朵的前後深度要更短、更斜。
74. cgbox：頭部編 II https://cgbox.jp/2020/12/24/lets-make-3dvtuber2/ （2020-12-24）全文
    - 下巴底用頂點倒角磨圓；正面先、側面後。
75. しぐにゃも：顔の面 https://signyamo.blog/3d_character_face_mesh/ （2021-12-26）**部分**（讀到前三分之一）
    - 下巴底**獨立先做**，往內縮再擠出，再往臉接。
76. のらだよ：アバター制作 https://note.com/nora_dayo_/n/n45489d046a1a （2025-06-28）全文
    - 越靠下巴臉頰肉越少，那邊的面要往後凸；額頭往上要往上凸。
77. 搜狐：側臉畫法 https://www.sohu.com/a/477800575_543809 （2021-07-16）全文
    - 加上頭髮頭要大一圈；耳朵只要概括；下顎和脖子的連接要平滑。

### 五、打開了但沒有可用內容（不算篇數）

80.lv 雙馬尾 https://80.lv/articles/creating-anime-inspired-3d-twintails-in-blender 、80.lv 風格化耳朵 https://80.lv/articles/learn-how-to-make-stylized-ears-using-zbrush 、80.lv 幾何節點髮 https://80.lv/articles/sculpting-stylized-hair-in-blender-with-geometry-nodes 、80.lv kensyouen 女孩頭、BlenderNation 平面做髮（只有大綱，內容在影片）、CGWORLD blender online 146／149（只有預告）、Blender Artists 5 次擠出的耳朵（只有影片連結）、Blender Artists 耳朵求助、Clip Studio Tips 6373、coca6 動畫介紹、note：okanote／chlora／chn_chn 兩篇／ancora 兩篇（真的是布偶植髮）／vicjack／himitsu_x4x／himono_vtuber／kua_illustration／mizuinokima 後編／eureka_db／925 ①／tsuzuki-color、木村元晴 #01、江戸ゲーム部、うみがめ、Live2D 官方 XY、Polycount 104553、pixiv sensei（課程內容要付費會員）、站酷 ZMTIyNjY0NA（其實是耳機建模）。

### 六、打不開

| 網址 | 原因 |
|---|---|
| ichi-up.net/2017/006、ichi-up.net/2020/52（俯仰臉構造，看摘要最對題） | 403 |
| animeoutline.com 動漫耳朵三種畫法 | 403 |
| jianshu.com/p/ae55b24bb7b2 | 403 |
| vroid.pixiv.help 往後梳的散髮 | 403 |
| artstation.com 動漫平面頭參考 | 403 |
| aboutcg.com/?p=551 耳朵建模 | 403 |
| bilibili.com/opus/660867275015847944 | 驗證碼 |
| cgworld.jp AMD 爆速ラボ 數位公仔 | 503 |
| cgworld.jp 201601 BREETSCHLAG | 開了但只拿到選單，正文被截掉 |
| area.autodesk.jp 賽璐珞角色 第 2 回 | 404（網址是我猜的） |

note 的 Ameli3 依規則沒有打開。

### 七、互相矛盾的地方

- **束的斷面**：三角形（12）／直髮大塊用梯形、三角只給點綴（1）／厚的香蕉形（2、8）。已讀過的資料又有人說薄而寬的三角才有賽璐珞感。共同點只有「中間有厚度、尾端變薄」。
- **髮尾要多尖**：併成一點（1、16）／收圓、留四邊形（5）／稍微圓比較好（19）。原圖是尖的，所以用前者。
- **俯視的下巴**：3D 作者說處處都尖會怪（69、70）；畫師說**仰視時 V 字本來就更明顯**（54），也有畫師說仰視更接近圓（59、67）。兩邊合起來：正面的尖保留，俯視時縮短變平，仰視時有一塊底面。
- **嘴周圍要平還是要彎**：壓平（50、63）／整片彎（49）。
- **耳朵上下**：抬頭耳朵下降（55、56、57、61、66）對抬頭耳朵上升（67）。前者多且符合幾何，採前者。3D 模型會自動對，不用做。
- **內層先做還是後做**：內層先（22）、先做髮際線（23）；大多數教學先做外形再補。

### 八、我自己量的（不是網路資料）

從 `review39/ref.jpg` 放大用眼睛量，誤差約 ±3%；現況看 `h/aa2_f.jpg` 和 `ml/b-t-haru-tilt.jpg`。

- **左耳**：高約頭頂到下巴的 23%、寬約 12%，位置和大小跟現況幾乎一樣，不用改。差在外形和裡面的線。下緣沒有圓耳垂，是從後方斜往前下、直接收進臉頰；最寬處在離上緣約四成。
- 耳內線（u：0 前緣～1 後緣；v：0 上緣～1 下緣）
  - 外圈內緣：(.32,.24)(.38,.14)(.57,.08)(.70,.10)(.84,.21)(.89,.27)(.82,.37)(.84,.45)(.74,.56)
  - 下方收線：(.86,.49)(.68,.62)(.41,.67)(.13,.75)
  - 中間的「)」：(.21,.34)(.33,.34)(.49,.37)(.58,.45)(.57,.54)(.46,.63)(.40,.66)
  - 耳屏：(.22,.37)(.30,.52)(.28,.60)(.15,.74)
  - 兩塊深膚色：上方三角窩（外圈內緣和「)」之間的前上角）、中間耳洞區（「)」和耳屏之間）。
- **耳朵和頭髮誰在前面**：原圖整圈耳朵外緣都看得到，白髮從耳朵**後面**過去。現況 `hair.js` 115～116 行的細束壓過耳朵上緣和後半，跟原圖相反。
- **背面髮尾**：切口深度原圖約髮高的 14～32%，現況約 11～28%，差不多。差在：原圖的尖端越靠外側越往脖子中央斜（中央 0 度、外側約 35 度），邊是直的或往內凹；現況切口多半垂直，兩邊往外鼓到底。
- **呆毛圈**：寬約頭寬 15%、高出頭頂約 9～11%，大小跟現況一樣。原圖根部是看得見的尖 V，尖端在頭頂外框線下方約 23 像素（頭寬約 415 像素），兩側都有線，內側面從根部就是藍影；另一端藏到頭頂後面。現況根部沒有線也沒有影子，看起來從外框線上冒出來。

## 用 AI 做 3D 角色：怎麼檢查、怎麼進步（45 篇）

- 新讀 45 篇（下面 1～45），都不在 `docs/ai-3d-sources.md` 的 231 條裡。
- 另外補讀 231 條裡的兩條：VIGA 全文（原本只看過摘要）、Nanolize 審查提示原文（列在 A 段，不計數）。
- 「讀到多少」照實寫：全文／大部分／只讀某幾段。論文多半只讀跟「評審可靠度」「改了會不會變好」有關的段落。
- 廠商自己寫的文章會註明，數字要打折看。

### A. 補讀：原清單已有的兩條（不計數）

**VIGA：看圖寫程式重建場景**，https://arxiv.org/html/2601.11109v2 （2026-01-22，讀到全文含附錄）
- 寫的人和檢查的人分開。檢查的人可以自己換鏡頭、放大、把擋住的東西藏起來，不是只看別人給的圖。
- 每輪只講「最主要的一個差異」。最後從整條過程挑最好的一版，不是拿最後一版。
- 只記最近 12 輪。自承會漏細微的形狀問題，流程一長就記不住前面的事。

**Nanolize 審查提示**，都在 https://raw.githubusercontent.com/NVlabs/nanolize/main/nano-code2video/harness/judge/ （日期不明，以下各檔都讀到全文）
| 檔案 | 怎麼問 | 可以學的 |
|---|---|---|
| LOOK.md | 兩張只比「光」這一件事，答左／右／平手＋一句主要差別 | 一次只比一件事；把問題藏在暗處或模糊裡算較弱 |
| LINEUP.md | 四張裡最多一張是電腦做的，「都不是」也是完整答案 | 要寫多確定、在圖的哪裡看到；先列出不能當依據的東西 |
| TILE.md | 切成 1:1 小塊一塊一塊看，看到邊緣 | 要回報「看到／沒看到」和「真的看到什麼」；沒問題就交空清單 |
| CHECK.md | 14 題是非題，「有疑慮就答否」 | 最多 5 個問題，每個附一個帶數字的改法；不准靠拿掉、變暗、變糊來過關 |
| CLOSE.md（face／body／hand／contact） | 一次只審一個部位，給「裁切圖＋整排全景」，逐條答 過／不過／看不出來 | 臉有 7 題，含接縫、比例、頭放在脖子上大小合不合；「看不出來」不算失敗 |
| TELLS.md | 跟三張真照片比，最多 5 個破綻 | 每個要寫哪一格、哪個東西、哪張參考圖是對的；禁用「看起來假」這種印象詞；不准湊數 |
| OUTCOME.md | 是／否／沒看到 | 只寫「觀眾要看到什麼才算好」，不寫做法 |
| OWNER_CHECK.md | 拿原圖和改過的圖回頭看同一個毛病 | 只答 治好／還在／更糟／無法確認；藏起來或看不清不算治好 |
| TRIAGE.md | 把各檢查的發現逐條判 有問題／沒問題／看不出來 | 不看有幾個評審同意；量出來的數字不能被看圖推翻 |
| VERSION.md、PAIR.md、FIXJ.md、TAKEFIX.md | 兩版比較，明講「兩版可能完全相同」 | 看不出差別就說平手；東西被拿掉才變乾淨的不算比較好 |
- docs/LIMITATIONS.md：自承特寫評審會互相矛盾、沒有共用的「已知壞圖」來校準、手掌握法明顯錯也會過；要看「沒檢查到什麼」那一欄。

### B. 研究

1. **LL3M：用代理寫 Blender 程式**，https://arxiv.org/html/2508.08228v1 （2025-08，讀到方法 3.1～3.2）
   批評的人之外還有「驗證的人」，拿改前圖、改後圖和原本的批評，逐條確認有沒有真的改到（例：消防栓三條意見只改了兩條）。

2. **Mathes：有修復記憶的場景代理**，https://arxiv.org/html/2612.10899 （2026-12-07，讀到主文、失敗分析、長任務附錄）
   追蹤 43 個嚴重錯誤：17 個從頭到尾沒人發現，10 個是中途修改弄壞本來對的，16 個改了兩次以上還沒好。對策是記「問題→每次修法→結果」，修越多次沒好的往後排、換方法。有記錄的版本持續進步，沒記錄的很快停住（每輪版面進步 0.31 對 0.01）。

3. **AgentReconArena：21 種流程元件分開測**，https://arxiv.org/html/2612.15179 （2026-12-09，主文讀到，附錄只讀部分）
   多做 10 輪 0.607→0.673；另開一個批評者 0.636，和自己審差不多；給量測工具（參考形狀、對照圖）約 0.71，三種元件組合 0.781。同一設定跑兩次就會差 0.037，比這小的差別是雜訊。

4. **3DHarnessBench**，https://arxiv.org/html/2609.06535 （2026-09，v2 12-08，讀到主文與附錄 S4）
   給清楚的相機角度幫助最大，疊格線幫助很小。加「量尺寸、列零件、切斷面看輪廓」工具後誤差 0.360→0.182。看很多張但角度重複沒有用。起點越好，後面自己修的進步越小。角色比物件難很多。

5. **3DCodeVerse**，https://arxiv.org/html/2610.22341 （2026-10-15，讀到前段與消融段落）
   只在「嚴格變好」時才留下修改版。「檢查結果是壞的」和「檢查工具壞掉」分開回報後，白跑的重試 26.6%→1.3%。計畫壞掉時，開新對話重來比在原對話修好（失敗 4.7%→0.7%）。

6. **3D-DefectBench：84 種評審設定找 3D 瑕疵**，https://arxiv.org/html/2607.10826 （2026-07，v2 10-06，讀到 6.2 節約一半）
   四個斜向＋正上＋正下共六個角度，就跟 14 個角度差不多。一定要有彩色圖。逐項檢查表加「壞的長什麼樣」對難找的形狀瑕疵有小而穩定的幫助。最好的評審跟專家的一致度也只有 0.298（滿分 1），常多報「缺零件」、少報「貼圖錯位」。

7. **去偏的 3D 評審**，https://arxiv.org/html/2606.20364 （2026-06-18，讀到約前半）
   一次給 7 張圖，評審會完全照位置回答。改成兩張圖、每張各是一個版本的 2×2 拼圖就正常。品質一樣的兩版左右對調後 94% 會翻盤，翻盤就代表沒有真差別。用「明顯好壞」和「同一版對同一版」兩種題先考評審。

8. **跨模型 3D 評審**，https://arxiv.org/html/2606.18451 （2026-06-16，讀到約前半含結果）
   約 26% 的判決會因左右對調而翻盤。明顯差異判對 .95～.97，模糊差異只有 .72。用圖文相似度分數挑好壞等於亂猜。

9. **GenArena：成對比較對單張打分**，https://arxiv.org/html/2602.06013 （2026-02-05，讀到引言、5.3 節、附錄 A.2）
   單張打分只有 58.3% 排對，23.5% 變成同分，18.2% 排反。改成兩張比，準確度多 20% 以上。允許答「平手」時，評審在近四成「人看得出差別」的題目偷懶答平手；強迫二選一，54.9%→83.9%。

10. **TRACE-Bench**，https://arxiv.org/html/2608.16765 （2026-08-17，讀到評分方法與附錄 C.1）
    同一份是非題清單，四家模型跟人一致 85.4～88.4%，四家平均 88.6%。問得具體，換誰來審差別都不大。

11. **3DCodeBench**，https://arxiv.org/html/2606.01057v1 （2026-06，讀到 5 節部分、附錄 D.2、F）
    看圖修改在「照文字做」時變好，在「照參考圖做」時四個模型全部變差一點點：起點已接近上限，修改容易帶進顏色和光的漂移（差距只有 0.006～0.009，而且作者說這個分數看不懂細部形狀，有些被判變差的其實變好）。看圖評審和人一致 77.1%，只看程式 67.7%。

12. **DiffSpot：找出兩張圖哪裡不同**，https://arxiv.org/html/2605.29615 （2026-05-28，讀到約前三分之一含主結果；題材是網頁不是 3D）
    開放式地問「哪裡不同」，最好的模型也只找到 40.7%，難的低於 23%。Claude Opus 4.7 找到 31.2%，但沒有差別時 99.6% 會說沒有：**很少亂報，但會漏掉三分之二。** 改動像素多不代表容易被發現。

13. **VLM-SubtleBench**，https://arxiv.org/html/2603.07888 （2026-03-09，讀到 4.3 節與附錄 B.2、C.6）
    位置、時間、視角的細微差別，最好的模型也輸人 30 個百分點以上。把兩張圖橫向黏成一張，十類裡九類變差；附一張「相減圖」對位置和視角有幫助，其他沒用。

14. **Render-in-the-Loop**，https://arxiv.org/html/2604.20730v3 （2026-04-22，v3 07-10，只讀引言與貢獻；題材是向量圖）
    直接把中途畫面丟給現成模型看，幾乎沒有變好，有時變差。看圖本身不等於會改。

### C. 改前改後的自動比對

15. **three.js 官方截圖測試**，https://github.com/mrdoob/three.js/tree/dev/test/e2e （README、deterministic-injection.js、image.js 全文；examples.spec.js 大部分；日期不明）
    拍之前把亂數換成固定種子、時鐘停在 0、只畫一格，這樣同一版每次拍都一樣。不合格時存三張：現在、預期、差異（不同的點標紅）。不同顯示卡會有小差別，要人看過才更新標準圖。

16. **pixelmatch**，https://github.com/mapbox/pixelmatch （README 全文，日期不明）
    `windowSize`：只看「最密的一小塊有幾點不同」，散落的雜點不算，真的改壞通常集中在一塊（文件範例：16×16 裡超過 28 點就報警）。`ignoreMask`：指定不要比的區域。還能把變亮和變暗標成不同顏色。

17. **Playwright 畫面比對**，https://playwright.dev/docs/test-snapshots （全文，日期不明）
    標準圖要在同一台機器、同樣設定下拍；可設每點容忍度和總點數上限。連拍到兩張一樣才存成標準圖。

### D. 個人與團隊實作紀錄

18. **Chase AI：Blender 到 three.js**，https://chaseai.io/blog/claude-3d-blender-threejs-workflow （2026-12-04，全文）
    零件尺寸先寫成一張表並用算術查過。28 個盲審代理，問法是「哪一個是專業做的？多確定？哪三點露餡？」。全新對話加參考圖是必要條件。

19. **Comfy 案例：代理式 3D 建模**，https://comfy.org/case-studies/agentic-3d-modelling.md （2026-11，全文）
    代理從來不會自己說「這裡不符」。在 149 張截圖上畫線修正，比用文字有效。關節能彎到哪要在做細節前先測。改壞就退回上一個核准版。

20. **Better Stack：三代 Opus 比較**，https://betterstack.com/community/comparisons/claude-opus-blender-agent-comparison.md （日期未標，全文）
    評審多不等於看得全：車頭方向錯，所有評審都漏看，靠人一句話指出。要按問題分工，方向、對齊、形狀各一題。評審也會把參考圖裡本來就有的特徵當成錯。

21. **UE 論壇：手臂彎起來像水管**，https://forums.unrealengine.com/t/day-10-of-my-first-game-i-burned-a-pile-of-tokens-on-characters-before-finding-this-limbs-bending-like-a-hose/2888352 （2026-12-26，全文含回覆）
    「看起來怪，去修」最花錢。改成「把手肘過渡長度從 17～20 公分降到 5～11 公分」，幾秒就能重量一次。回覆提醒：這個數字看不到扭轉，數字過了還是要看圖。

22. **Higgsfield：安卓頭**，https://higgsfield.ai/@higgsfield.studio/blogs/we-gave-claude-a-12-second-video-instead-of-a-picture-it-built-this-android-head-in-blender （2026-11-09，約八成；廠商文）
    給 12 秒繞一圈的影片代替單張圖，側面和背面就不用猜；表情固定、鏡頭不抬不低。

23. **Meshy：做 3D 代理學到的事**，https://hackernoon.com/lite/what-we-learned-building-an-ai-agent-for-3d-creation （2026-06-17，約八成；廠商文）
    預覽好看會騙人，要照最後用在哪裡決定檢查什麼。具體數字很少。

24. **テクノエッジ CloseBox（12/29）**，https://www.techno-edge.net/article/2026/12/29/6193.html （約一半多）
    同一個相機位置跟照片並排，一張約 3 秒，看了 350 張以上；前次 11 天，這次約 10 小時。平的上唇、眼尾角度還是要人指出。

25. **テクノエッジ CloseBox（9/11）**，https://www.techno-edge.net/article/2026/09/11/5489.html （約六成）
    平均差多少只說「有變」，說不出哪裡變，要改量具體的點。連三次出同一張圖，是貼圖根本沒換成功而警告被過濾掉。

26. **Digital Applied：Opus 5.6 3D 建模**，https://www.digitalapplied.com/blog/claude-opus-5-6-3d-modeling-agentic-work （約 2026-12，只讀前段）
    另寫一支獨立程式量成品（38 項）。模型自己寫的穿插檢查找到 4 處並修好。

27. **hashout：同題盲測結論相反**，https://hashout.jp/ai/17335/ （2026-12-31，全文；二手介紹）
    同一題，不同人盲測得到相反結論，所以單次評比不可靠。

28. **MindStudio：Opus 5.6 試用**，https://www.mindstudio.ai/blog/claude-opus-5-6-hands-on-review （2026-12-22，只讀前半）
    模型會先肯定、後來又改口。對我們幫助不大。

29. **aaa-modeling 技能**，https://claudskills.com/skills/aaa-modeling/SKILL.md （日期不明，幾乎全文）
    每輪只改一類。五輪分數沒升就換方法。低分要寫具體毛病和具體參數。

30. **awesome-astra-blender-characters（中文）**，https://github.com/icesixgod/awesome-astra-blender-characters （2026-09-10，SKILL.md 與 production-workflow.md 全文）
    **明講正面輪廓對，下巴仍可能往後捲或鼓一包。** 先藏頭髮，用灰色模型看正、側、斜側，特別查下巴底部怎麼收。修尖下巴時同時量正面下顎寬，避免變圓胖。要留沒參與調整的角度。狀態分「已改／已看過／檢查通過／使用者認可」。

31. **cc-blender-skill**，https://github.com/RobLe3/cc-blender-skill （2026-10-12，四份文件全文）
    修復佇列每項寫角度、量到的差、做法、可以動哪些檔、過關門檻。修的順序固定，前面沒過後面不算定案。同一失敗出現兩次，先補檢查方法再重做。先查幾張參考圖彼此有沒有矛盾。

32. **ループエンジニアリング：用分數選會丟掉變好的版本**，https://qiita.com/Haradasn/items/7d912498b69c6a7b345c （2026-12-30，全文）
    同一個起點跑兩次。用分數決定去留：兩個其實更好的版本被丟掉，兩輪就停。改成「新版和目前最好的版本蓋住名字並排，兩個評審都選新版才留」：連續四輪變好，差距從「明顯」變「一點點」再到意見分裂，自然看得出該停。每次換新評審，給分標準不會一致。只有一個題材、各跑一次。

33. **不會寫程式的人怎麼驗收 AI**，https://qiita.com/Waldstein/items/77c6a342797bf3dff066 （2026-12-30，全文）
    檢查的人只看成品，並寫明「不准猜用意替毛病開脫」。報告必附「檢查過的清單」和「沒檢查的清單」。「再看一次」沒有用，會漏同樣的東西，要對照外部清單。以前修過的項目每次都要重查。

34. **AI 做 Pyxel 3D 的驗證迴圈**，https://qiita.com/haruka_apps/items/5f376546737fbb37ad89 （2026-11-14，11-29 更新，大部分）
    AI 會為了過檢查而亂動零件，過檢查不等於形狀對。保留對話紀錄時四次都給一字不差的答案，每次開新對話才改得動。四個方向併成一張附比例尺，能看到背面缺塊。

35. **Codex 做寫實 3D 模型**，https://zenn.dev/lime_ivy/articles/codex-blender-aaa （2026-12-29，全文；另讀公開的 review.md）
    審查的人拿不到製作過程，只拿需求、照片、成品圖、尺寸。改前改後從同一位置拍並比深度差。**最後定案前凍結版本，用三個平常沒用過的方向再驗一次。** 差異大小不代表好壞。

36. **一張圖做出 20 隻會動的角色**，https://zenn.dev/kurigaki/articles/f6b7cfbbdd2377 （2026-11-10，幾乎全文）
    修完從五個方向拍，**量「有變化的地方是不是只有該改的那塊」**。腳尖沉進地板是量了才發現。有一次動作根本沒播放的影片直接送到他手上，之後要求先確認畫面真的有在動。

37. **Muse 房間＋Claude Code 做角色**，https://zenn.dev/toridelaw/articles/muse-3d-room-claudecode （2026-12-18，約八成）
    外型訂正了 9 次。腮紅從一開始就是全透明，沒人發現。「檢查通過」和「真的在那個條件下看過」是兩回事。每次報告分開寫哪幾張看過、哪幾張沒看。前後輪的指示會相反，要明寫出來。

38. **ChatGPT＋UE＋Blender 做 VRM**，https://qiita.com/kotetsu_yama/items/ca99e79ed13d45ff2c9f （2026-12-29，全文）
    第一個角色改臉 28 版後放棄：拍攝條件跟參考圖不同，分不出該改形狀還是改光。後來把臉型鎖住當基準，只調睫毛、瀏海縫隙、妝，就像了。匯出後讀回來才看到腋下被拉扯。

39. **きゃらくる×Tripo 做 VRM**，https://qiita.com/satouyoshiaki/items/38e8f02395e19b8dac11 （2026-12-21，全文）
    四個方向的參考圖有一張手臂不一致，沒修就往下做，結果整個身體壞掉。壞的部位單獨重做，不要全部重來。

40. **26 小時做出夏日祭典**，https://qiita.com/Uriboo_Studio/items/403c56e3c9151c6228de （2026-12-15，約三分之二）
    跟我們一樣用程式生臉：斷面加鼓起，側面中線在眉、鼻根、鼻、唇、下巴各自轉向，再依寬度融進臉頰。

41. **金屬鳥**，https://zenn.dev/tetsu_beer/articles/20261215-ai-3d-metal-bird （2026-12-16，幾乎全文）
    照圖硬捏會變黏土，改成先骨架再加零件才變好。參考價值有限。

42. **Codex＋MCP 做仙俠動畫（掘金，中文）**，https://juejin.cn/post/7725253849703448602 （2026-12-31，約三分之二；前一篇 https://juejin.cn/post/7725091525496061979 全文）
    只看頭尾兩格會說沒問題，真正出框在第 13 格，要先查動作最大的那格。把「別太擠」寫成「離邊至少 5%」就能逐格算。數字過了，手仍可能被大頭擋住，還是要看圖。

43. **不會 Blender 的人做跑車（掘金，中文）**，https://juejin.cn/post/7722383955605536811 （2026-12-24，全文）
    八大輪、124 張對比圖。整體都在了但放大還是假，靠人截圖畫箭頭指出。

44. **GPT-6 Astra＋Blender 做 Q 版角色（CSDN，中文）**，https://damodev.csdn.net/6ab475ff05257b085712a9b5.html （2026-09-24，大部分）
    指令寫法可參考：先另存，「只修尾巴，保留臉、頭髮、衣服、比例，交正側背三張並說明改了哪裡」。直接叫代理做人物差很遠，後來改用生成工具。

45. **Hacker News：Blender for AI Agents**，https://news.ycombinator.com/item?id=49171258 （2026-08-04，全文含 6 則留言；賣產品的貼文）
    討論很少。業者自承代理放骨頭還行，分配權重很差；也說現有做法缺「快又每次結果一樣」的驗證層。

### E. 沒有算進去的

- 重複：https://qiita.com/harumaxy/items/fa5c15cffcb1d11be4d5 是原清單第 101 條的轉貼。
- 只看到搜尋摘要：Planner–Actor–Critic（2601.05016）、WeGenBench（2606.20100）、Arena-T2I Hard（2606.31711）、LabInstruct（2610.14020）、MLLM-as-a-Judge（2402.04788）、EZBlender（2601.07143）、VDiff-Bench（2609.06245）、DiffCap-Bench（2605.04503）、Refine-n-Judge（2508.01543）。沒有拿來當依據。
- 打不開：en.rattibha.com/thread/2135367377093050517（403）、inside.com.tw/article/42949（403）、tripo3d.ai 中文小鹿角色頁（403）、pavankumart18.github.io/ai-blender-design-journey（憑證錯誤）、OpenAI「iterate on difficult problems」日文頁（404）。
- 依規定沒開：note.com 的 Ameli3。
- 沒找到：知乎的相關實作文；直接比較「開放式問」和「逐項問」在同一批 3D 角色圖上差多少的研究；專門量動漫角色臉的評審可靠度研究。

## 2027-01-02 補讀：展示近看的畫質

- [Guilty Gear 描邊控制（Arc System Works 簡報，英文）](https://www.docswell.com/s/ASW_Academy/5LVY67-GG-Toonline-Eng)
  學到：線寬存在每個點上（一半是標準、0 是不畫）；凹處的線會浮起或斷開，要把那一段收細；描邊用的方向可以跟受光的方向分開存；線寬照鏡頭距離和視角換算。
- [3D 模型的外框線（日文筆記）](https://scrapbox.io/motoso/3D%E3%83%A2%E3%83%87%E3%83%AB%E3%81%AE%E3%82%A2%E3%82%A6%E3%83%88%E3%83%A9%E3%82%A4%E3%83%B3)
  學到：髮尾的線裂開是硬邊造成的，解法是極小的倒角，或另外存一組平滑的方向給描邊用。
- [Blender 卡通著色（日文）](https://dskjal.com/blender/toon-shading.html)
  學到：臉的影子用多張遮罩依光的角度切換，不直接算；頭的受光方向可以從一顆球轉過來。後段只讀到摘要。
- [原神角色著色拆解（中文轉載）](https://juejin.cn/post/7206577654933569596)
  學到：明暗交界留一點可調的寬度；臉影用貼圖；頭髮高光只在受光面出現。
- [View-Dependent Geometry（Rademacher 1999，英文論文）](https://www.cs.princeton.edu/courses/archive/fall00/cs597b/papers/rademacher99.pdf)
  學到：手繪角色各角度本來就互相矛盾，做法是每個關鍵角度存一份整個模型的變形，顯示時找最近的三個角度混合。只讀了方法相關的段落。
- [852 話：用 Opus 5.6 做 3D 角色（日文）](https://note.com/852wa/n/n0a241de73fcd)
  學到：頭髮逐條對參考重描、重做過；側面的鼻、嘴、下巴線疊在參考圖上對；穿模要在動的時候查。
- [Opus 5.6 和 Fable 5.2 做同一隻怪物（英文）](https://teroxai.com/blog/opus-5-6-vs-fable-3d-blender/)
  學到：不是動漫角色，幫助小；近看頭髮是平的條狀，跟我們的弱點一樣。
- 沒讀到：arXiv 2504.05544、2609.00732（檔案太大）、HoyoToon 說明頁（只讀到首頁）。
