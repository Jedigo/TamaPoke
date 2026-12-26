#!/usr/bin/env bash
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(dirname "$HERE")"; S="$HERE/PokeDevice"; T=~/.local/share/esp
export PATH="$T/bin:$PATH"; OUT="$T/out-device"; mkdir -p "$S/engine" "$OUT/build"
cp -u "$T"/dl/quickjs-0.19.0/src/* "$S/engine/"
python3 "$HERE/pack.py" "$ROOT" "$S"
P="$ROOT/boards/175c/partitions.csv"
arduino-cli compile --fqbn "esp32:esp32:esp32s3:CDCOnBoot=cdc,FlashSize=32M,FlashMode=qio,PSRAM=opi,PartitionScheme=custom" --build-path "$OUT/build" \
  --build-property "compiler.optimization_flags=-O2" --build-property "compiler.c.extra_flags=-DQJS_FREERTOS -D_GNU_SOURCE -DNDEBUG -w" --build-property "compiler.cpp.extra_flags=-DBOARD_AMOLED_175C=1" \
  --build-property "recipe.hooks.prebuild.1.pattern=cp -f \"$P\" \"{build.path}/partitions.csv\"" "$S"
