#!/usr/bin/env python3
"""Eight directions: the diagonal walks and standing in every direction (web app only).

pack_pmd.py and pack_walk.py give walking left, right, toward the camera and away, and
standing toward the camera. This packs the other rows of the PMD SpriteCollab Walk and
Idle sheets into /mons/dNNN.bin (dsNNN.bin shiny), TPK2 with these action ids:
  14 walk down-right (row 1)  15 walk up-right (3)  16 walk up-left (5)  17 walk down-left (7)
  18 stand down-right (1)  19 right (2)  20 up-right (3)  21 up (4)  22 up-left (5)
  23 left (6)  24 down-left (7)
The file is optional: without it the game uses four directions as before. The firmware's
files are not touched.

  python3 tools/pack_dirs.py            # all 151, normal + shiny
  python3 tools/pack_dirs.py 4 25       # some
"""
from pack_battle import main

WALKS = [(14, 'Walk', 1), (15, 'Walk', 3), (16, 'Walk', 5), (17, 'Walk', 7)]
STANDS = [(18, 'Idle', 1), (19, 'Idle', 2), (20, 'Idle', 3), (21, 'Idle', 4), (22, 'Idle', 5), (23, 'Idle', 6), (24, 'Idle', 7)]

if __name__ == '__main__':
    main(actions=WALKS + STANDS, prefix='d')
