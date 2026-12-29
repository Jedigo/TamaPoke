#!/usr/bin/env bash
# Builds the computer version, host/src (reads the game's files) and host/bc (compiled ones, as on the board)
set -euo pipefail
D="$(cd "$(dirname "$0")" && pwd)"; T=~/.local/share/esp; H=$T/host; Z="$T/venv/bin/python -m ziglang"; mkdir -p $H/p1 $H/p2 $H/js
one() { $T/venv/bin/python "$D/pack.py" "$(dirname "$D")" $H/$1 ${3:-}; $Z c++ -std=c++17 -O2 -fno-sanitize=all -w "-DPACK_H=\"$H/$1/pack.h\"" -c "$D/host.cpp" -o $H/$1/host.o; $Z cc -c $H/$1/pack.S -o $H/$1/pack.o; $Z c++ $H/$1/host.o $H/qjs.o $H/assets.o $H/$1/pack.o -lm -lpthread -o $H/$2; }
python3 "$D/engine.py" "$D/PokeDevice/engine"
[ $H/qjs.o -nt "$D/PokeDevice/engine/quickjs-rom.c" ] && [ $H/qjs.o -nt "$D/PokeDevice/romnames.h" ] || $Z cc -c -O2 -D_GNU_SOURCE -DNDEBUG -w "$D/PokeDevice/engine/quickjs-rom.c" -o $H/qjs.o &
[ $H/assets.o -nt "$D/PokeDevice/assets.cpp" ] || $Z c++ -c -O1 "$D/PokeDevice/assets.cpp" -o $H/assets.o & wait
Q=$T/sprites; [ $Q/z.pak -nt "$D/spritepack.py" ] || { mkdir -p $Q; python3 "$D/spritepack.py" "$D/../tools/sdcard/mons" $Q/z.pak $Q/mons; }
N=$T/native; [ $N/a.pak -nt "$D/nativepack.py" ] && [ $N/a.pak -nt "$D/../app/anims.json" ] && [ $N/a.pak -nt "$D/artpack.py" ] && [ -z "$(find "$D/../app/tools/art_src" -newer $N/a.pak | head -1)" ] || python3 "$D/nativepack.py" "$D/../tools/sdcard/mons" $N
one p1 src; echo "compile $H/js" | $H/src "$D/../tools/sdcard/mons"; echo "compile $H/js" | NAMES=$H/js/names.bin $H/src "$D/../tools/sdcard/mons";  # twice: first all names are listed, then compiled with their numbers
 [ "${1:-}" = fast ] || one p2 bc $H/js
