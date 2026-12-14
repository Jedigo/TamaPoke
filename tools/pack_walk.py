#!/usr/bin/env python3
"""Walking toward the camera and away from it, for pets that roam up and down.

pack_pmd.py only has the walk to the left and right. This packs rows 0 (toward
the camera) and 4 (away) of the PMD SpriteCollab Walk sheets into /mons/wNNN.bin
(wsNNN.bin shiny): TPK2 with the action ids 12 (down) and 13 (up). Only the web
app reads these files.

  python3 tools/pack_walk.py            # all 151, normal + shiny
  python3 tools/pack_walk.py 4 25       # some
"""
from pack_battle import main

if __name__ == '__main__':
    main(actions=[(12, 'Walk', 0), (13, 'Walk', 4)], prefix='w')
