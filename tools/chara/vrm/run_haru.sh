#!/usr/bin/env bash
# 重建「晴」的暫時版 VRM 並驗證算圖（Git Bash）：bash tools/chara/vrm/run_haru.sh
cd "$(dirname "$0")/../../.." || exit 1
BL="${BLENDER:-$LOCALAPPDATA/Programs/Blender/blender-5.3.0-windows-x64/blender.exe}"
"$BL" -b --python tools/chara/vrm/build_haru.py 2>&1 | grep -E "^(tops|deleted|hair|shell|export|WROTE)|Error|Traceback|line " | cut -c1-400
"$BL" -b --python tools/chara/vrm/verify_render.py -- haru 2>&1 | grep -E "^(CHECK|DONE)|Error|Traceback|line " | cut -c1-400
