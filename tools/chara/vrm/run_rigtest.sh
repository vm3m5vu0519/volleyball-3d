#!/usr/bin/env bash
# 重跑 rig_glb.py 的替身測試（Git Bash）：bash tools/chara/vrm/run_rigtest.sh [make]
#   make：先重做兩個替身 GLB。結果在 out/chara3d/rigtest/。一次只跑一個 Blender。
cd "$(dirname "$0")/../../.." || exit 1
BL="${BLENDER:-$LOCALAPPDATA/Programs/Blender/blender-5.3.0-windows-x64/blender.exe}"
O=out/chara3d/rigtest
F='^RIG|^CHECK|^SHOT|^DONE|^STANDIN|Error|Traceback|line [0-9]|rror:|Bone Heat'
if [ "$1" = make ]; then
  "$BL" -b --python tools/chara/vrm/make_standin.py -- $O/standin.glb 2>&1 | grep -E "$F" | cut -c1-300
  "$BL" -b --python tools/chara/vrm/make_standin.py -- $O/standin_dirty.glb --dirty 1 2>&1 | grep -E "$F" | cut -c1-300
fi
"$BL" -b --python tools/chara/vrm/rig_glb.py -- $O/standin.glb $O/standin.vrm --name rigtest 2>&1 | grep -E "$F" | cut -c1-900
"$BL" -b --python tools/chara/vrm/verify_rig.py -- $O/standin.vrm $O standin 2>&1 | grep -E "$F" | cut -c1-300
# 髒的那個順便測減面（門檻調低）
"$BL" -b --python tools/chara/vrm/rig_glb.py -- $O/standin_dirty.glb $O/standin_dirty.vrm --name rigtest-dirty --max-tris 16000 --target-tris 14000 2>&1 | grep -E "$F" | cut -c1-900
"$BL" -b --python tools/chara/vrm/verify_rig.py -- $O/standin_dirty.vrm $O dirty 2>&1 | grep -E "$F" | cut -c1-300
