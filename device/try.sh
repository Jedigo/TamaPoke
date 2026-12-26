#!/usr/bin/env bash
# Puts the test on the board, prints what it says, and ALWAYS puts the original TamaPoke back.
T=~/.local/share/esp; E=$T/venv/bin/esptool; HERE="$(cd "$(dirname "$0")" && pwd)"
port() { for i in $(seq 40); do P=$(ls /dev/ttyACM* 2>/dev/null | head -1); [ -w "$P" ] && { echo "$P"; return; }; sleep 0.25; done; return 1; }
put() { timeout 60 $E -p "$(port)" write-flash 0x10000 "$1" 2>&1 | grep -q "Hash of data verified"; }
back() { for i in 1 2 3; do put $T/out-tamapoke/TamaPoke.ino.bin && { python3 "$HERE/listen.py" 8 "miniaturas" | grep -E "TamaPoke fw|miniaturas"; echo "TAMAPOKE IS BACK"; return; }; sleep 1; done; echo "!!! TAMAPOKE NOT RESTORED"; }
trap back EXIT
put $T/out-device/build/PokeDevice.ino.bin || { echo "could not load the test"; exit 1; }
python3 "$HERE/listen.py" "${1:-70}" "${2:-BENCH done}" | grep -vE "^(load|mode|SPIWP|Build|Saved)" | cut -c1-500
