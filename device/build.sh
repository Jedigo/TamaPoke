#!/usr/bin/env bash
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(dirname "$HERE")"; S="$HERE/PokeDevice"; T=~/.local/share/esp
export PATH="$T/bin:$PATH"; OUT="$T/out-device"; mkdir -p "$S/engine" "$OUT/build"
cp -u "$T"/dl/quickjs-0.19.0/src/* "$ROOT/bootbutton.h" "$S/engine/"
bash "$HERE/host.sh" fast; $T/venv/bin/python "$HERE/pack.py" "$ROOT" "$S" $T/host/js
echo "#define BUILD_TIME $(date -u -d "$(date +"%F %T")" +%s)LL" > "$S/buildtime.h"
P="$ROOT/boards/175c/partitions.csv"
for o in quickjs.c.o PokeDevice.ino.cpp.o; do [ "$OUT/build/sketch/$o" -nt "$HERE/hot.txt" ] || rm -f "$OUT/build/sketch/$o"; done  # hot.py changes them
arduino-cli compile --fqbn "esp32:esp32:esp32s3:CDCOnBoot=cdc,FlashSize=32M,FlashMode=qio,PSRAM=opi,PartitionScheme=custom" --build-path "$OUT/build" \
  --build-property "compiler.optimization_flags=-O2" --build-property "compiler.c.extra_flags=-DQJS_FREERTOS -D_GNU_SOURCE -DNDEBUG -w -mtext-section-literals -mauto-litpools" --build-property "compiler.cpp.extra_flags=-mtext-section-literals -mauto-litpools" \
  --build-property "recipe.hooks.linking.prelink.1.pattern=python3 \"$HERE/hot.py\" move \"{build.path}\"" \
  --build-property "recipe.hooks.prebuild.1.pattern=cp -f \"$P\" \"{build.path}/partitions.csv\"" "$S"
L="$OUT/image"; F="$OUT/storage.littlefs.bin"; SRC="$ROOT/tools/sdcard/mons"
if [ ! -f "$F" ]; then  # the flash drive: what the original TamaPoke needs, and z.pak for this game
  mkdir -p "$L/mons"; cp -u "$SRC"/p[0-9]*.bin "$SRC/thumbs.bin" "$L/mons/"; python3 "$HERE/spritepack.py" "$SRC" "$L/z.pak"
  ~/.arduino15/packages/esp32/tools/mklittlefs/*/mklittlefs -c "$L" -b 4096 -p 256 -s $((0x1CE0000)) "$F" | tail -1
fi
