#!/usr/bin/env python3
"""Fight extras, facing right like the battle sprites (web app only).

From the PMD SpriteCollab sheets, row 2 (facing right), into /mons/yNNN.bin
(ysNNN.bin shiny): 25 Charge (all 151: winding up a charged attack) and 27 Faint
(the species that have it: losing a fight, lying there before a capture).
Optional; the game falls back to what it did before.

  python3 tools/pack_battle_extra.py            # all 151, normal + shiny
  python3 tools/pack_battle_extra.py 4 25       # some
"""
from pack_battle import main

if __name__ == '__main__':
    main(actions=[(25, 'Charge', 2), (27, 'Faint', 2)], prefix='y')
