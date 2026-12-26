#!/usr/bin/env bash
# Puts the game on the board (put.sh all: the flash drive too). If it does not start, the original TamaPoke goes back.
T=~/.local/share/esp; E=$T/venv/bin/esptool; O=$T/out-device; D="$(cd "$(dirname "$0")" && pwd)"
port() { for i in $(seq 40); do P=$(ls /dev/ttyACM* 2>/dev/null | head -1); [ -w "$P" ] && { echo "$P"; return; }; sleep 0.25; done; return 1; }
put() { timeout 200 $E -p "$(port)" -b 921600 write-flash "$@" 2>&1 | tr '\r' '\n' | grep -E "Hash|rror"; }
SIZE=$(stat -c %s $O/build/PokeDevice.ino.bin); [ $SIZE -le $((0x300000)) ] || { echo "TOO BIG: $SIZE bytes, there is room for $((0x300000)). Nothing written: it would not start and run into the flash drive"; exit 1; }
A=(0x10000 $O/build/PokeDevice.ino.bin); [ "${1:-}" = all ] && A+=(0x310000 $O/storage.littlefs.bin)
[ "$(put "${A[@]}" | grep -c Hash)" = $((${#A[@]} / 2)) ] || { echo "not written well"; put 0x10000 $T/out-tamapoke/TamaPoke.ino.bin; exit 1; }
$T/venv/bin/python "$D/talk.py" --reset 40 TIME || { echo "DID NOT START, putting TamaPoke back"; put 0x10000 $T/out-tamapoke/TamaPoke.ino.bin; exit 1; }
