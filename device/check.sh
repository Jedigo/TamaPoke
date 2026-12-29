#!/usr/bin/env bash
# The shortcuts must not change the picture: the same run with and without them, every shot compared. check.sh <commands> <folder> (check.txt: the game, world.txt: the expansion)
set -uo pipefail
H=~/.local/share/esp/host/${3:-src}; M=${MONS:-~/.local/share/esp/sprites/mons}; D="$(dirname "$0")"
O=$(find "$D/../app/js" "$D/pack.py" "$D/shim.js" "$D/native.js" "$D/paint.js" "$D/trainerpic.js" "$D/host.cpp" -type f -newer $H | head -3); [ -z "$O" ] || { echo "OLD COPY, run host.sh first and look at its errors. Newer: $O"; exit 1; }
mkdir -p $2/f $2/p; rm -f $2/[fp]/*.ppm
for v in f p; do ( [ $v = p ] && export PLAIN=1; sed "s#SHOTS/#$2/$v/#" $1 | timeout 60 $H $M > $2/$v.txt; e=$?; [ $e = 0 ] || echo "$v ended with $e" ) & done; wait; grep -h ERR $2/f.txt $2/p.txt | head
n=0; for f in $2/f/*.ppm; do cmp -s $f $2/p/$(basename $f) && n=$((n+1)) || echo "differs: $(basename $f)"; done; t=$(ls $2/f/*.ppm | wc -l); echo "$n of $t pictures the same"; [ $n = $t ]
