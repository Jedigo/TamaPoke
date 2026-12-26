#!/usr/bin/env bash
# Speed on the board, place by place (changes the game on it: wipe afterwards)
D="$(cd "$(dirname "$0")" && pwd)"; Y=~/.local/share/esp/venv/bin/python; A=(0.3 "JS __setup()"); for p in ${@:-world pasture cafe apps}; do A+=("JS __go('$p')" "WAIT 3" STAT "WAIT 4" STAT); done
$Y "$D/talk.py" "${A[@]}" | grep -vE "^$" | awk '/^STAT/{if(++n%2==0)print;next}{print}'
