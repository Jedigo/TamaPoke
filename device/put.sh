#!/usr/bin/env bash
# Puts the game on the board (put.sh all: the flash drive too, WITHOUT the save: back it up and see clean.py first).
# If it does not start, the last version that did goes back (out-device/last-good.bin), else the original TamaPoke.
T=~/.local/share/esp; E=$T/venv/bin/esptool; O=$T/out-device; D="$(cd "$(dirname "$0")" && pwd)"
port() { for i in $(seq 40); do P=$(ls /dev/ttyACM* 2>/dev/null | head -1); [ -w "$P" ] && { echo "$P"; return; }; sleep 0.25; done; return 1; }
put() { timeout 200 $E -p "$(port)" -b 921600 write-flash "$@" 2>&1 | tr '\r' '\n' | grep -E "Hash|rror"; }
back() { local B=$O/last-good.bin; [ -f $B ] || B=$T/out-tamapoke/TamaPoke.ino.bin; echo "putting $(basename $B) back"; put 0x10000 $B; exit 1; }
N=$O/build/PokeDevice.ino.bin; SIZE=$(stat -c %s $N); [ $SIZE -le $((0x300000)) ] || { echo "TOO BIG: $SIZE bytes, there is room for $((0x300000)). Nothing written: it would not start and run into the flash drive"; exit 1; }
A=(0x10000 $N); [ "${1:-}" = all ] && A+=(0x310000 $O/storage2.littlefs.bin)
[ "$(put "${A[@]}" | grep -c Hash)" = $((${#A[@]} / 2)) ] || { echo "not written well"; back; }
$T/venv/bin/python "$D/talk.py" --reset 40 TIME || { echo "DID NOT START"; back; }
cp -f $N $O/last-good.bin.new && mv -f $O/last-good.bin.new $O/last-good.bin  # it started: the new safety net
