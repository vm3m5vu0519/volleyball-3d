#!/usr/bin/env bash
# Q 版小人去背並放進遊戲（暫時分類）：bash tools/chara/chibi-cut.sh <代號>:<種子> [<代號>:<種子> …]
# 來源 art/originals/<代號>/cand/chibi-<種子>.png → art/originals/<代號>/chibi.webp → skins/_temp/art/chibi/<代號>.webp（有 out/play 就一起更新）
PY="$LOCALAPPDATA/chara-local/venv-cut/Scripts/python.exe"; mkdir -p skins/_temp/art/chibi
for p in "$@"; do id=${p%%:*}; s=${p##*:}
  "$PY" tools/chara/cutout.py art/originals/$id/cand/chibi-$s.png art/originals/$id/chibi.webp --h 420 --white 1 --check out/lobby/chibi-$id 2>&1 | grep "輸出"
  cp art/originals/$id/chibi.webp skins/_temp/art/chibi/$id.webp; [ -d out/play/skins/_temp/art/chibi ] && cp art/originals/$id/chibi.webp out/play/skins/_temp/art/chibi/$id.webp
done
