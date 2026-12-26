# 聲音素材出處

全部是 CC0 1.0（公眾領域），可以商用、修改、轉載，不需要標示；這裡還是列出來感謝作者。
授權全文：https://creativecommons.org/publicdomain/zero/1.0/

| 檔案 | 原作 | 作者 | 來源 |
|---|---|---|---|
| music-menu.mp3 | Babe, You Look Poggers Tonight!（44.7 秒起，取 56.8 秒） | 3xBlast | https://3xblast.bandcamp.com/album/babe-you-look-poggers-tonight |
| music-career.mp3 | A Band of Jellyfish（整首） | 3xBlast | 同上 |
| music-prep.mp3 | The Best Move Is To Keep Going（157.6 秒起，取 53.3 秒） | 3xBlast | 同上 |
| music-match.mp3 | Now This Is A Waterpark!（35.3 秒起，取 60.8 秒） | 3xBlast | 同上 |
| music-point.mp3 | Let's Go, Olive Boy!（5.0 秒起，取 21.2 秒） | 3xBlast | 同上 |
| music-win.mp3 | Thanks For Listening!（整首） | 3xBlast | 同上 |
| ui.mp3 前 8 段 | Interface Sounds 1.0：select_001、select_007、back_002、confirmation_001、error_004、maximize_008、maximize_006、confirmation_004 | Kenney | https://www.kenney.nl |
| ui.mp3 後 4 段 | Short jingles：jingles_PIZZA10、09、02、01 | Kenney | https://www.kenney.nl |

- 音樂用的是作者另外放出的「Looped」無人聲版；包裡的 INFO.txt 寫明以 CC0 釋出，另外請大家不要把原檔原封不動重新上傳或轉賣（這裡是剪輯、轉檔後當遊戲配樂用）。
- 做法：`node tools/build-sound.mjs <音樂資料夾> <介面音效資料夾> <短音樂資料夾> sound`（需要 ffmpeg）。
- 擊球、哨音、歡呼不是素材，是 `src/audio/synth.js` 用程式合成的。
