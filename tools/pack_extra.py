#!/usr/bin/env python3
"""More native animations, facing the camera (web app only).

From the PMD SpriteCollab sheets (row 0, toward the camera) into /mons/xNNN.bin
(xsNNN.bin shiny), TPK2 with these action ids, each only where the species has it:
  25 Charge (all 151)  26 Rotate (all)  27 Faint  28 Wake  29 Laying  30 LookUp
  (27-30: the 29 species that were starters or partners in the PMD games)
  31 Hover  32 FlapAround  33 Withdraw  34 RearUp  35 Twirl  36 Dance  37 Lick
  38 TailWhip  39 Shake   (species-specific gestures)
The file is optional; the firmware's files are not touched.

  python3 tools/pack_extra.py            # all 151, normal + shiny
  python3 tools/pack_extra.py 4 25       # some
"""
from pack_battle import main

EXTRA = [(25, 'Charge', 0), (26, 'Rotate', 0), (27, 'Faint', 0), (28, 'Wake', 0), (29, 'Laying', 0), (30, 'LookUp', 0),
         (31, 'Hover', 0), (32, 'FlapAround', 0), (33, 'Withdraw', 0), (34, 'RearUp', 0), (35, 'Twirl', 0), (36, 'Dance', 0),
         (37, 'Lick', 0), (38, 'TailWhip', 0), (39, 'Shake', 0)]

if __name__ == '__main__':
    main(actions=EXTRA, prefix='x')
